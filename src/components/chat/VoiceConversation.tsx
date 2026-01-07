import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Mic, MicOff, Phone, PhoneOff, Volume2, Loader2, Bot } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import '@livekit/components-styles';
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useRoomContext,
  useLocalParticipant,
  useParticipants,
} from '@livekit/components-react';
import { RoomEvent, Track, LocalAudioTrack } from 'livekit-client';

interface VoiceConversationProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
}

// Voice visualization component
const VoiceVisualizer: React.FC<{ isActive: boolean; isSpeaking: boolean }> = ({ 
  isActive, 
  isSpeaking 
}) => {
  const [heights, setHeights] = useState([8, 8, 8, 8, 8]);

  useEffect(() => {
    if (!isActive || !isSpeaking) {
      setHeights([8, 8, 8, 8, 8]);
      return;
    }

    const interval = setInterval(() => {
      setHeights(prev => prev.map(() => Math.random() * 40 + 10));
    }, 100);

    return () => clearInterval(interval);
  }, [isActive, isSpeaking]);

  return (
    <div className="flex items-center justify-center gap-1 h-16">
      {heights.map((height, i) => (
        <div
          key={i}
          className={cn(
            "w-2 rounded-full transition-all duration-150",
            isActive 
              ? isSpeaking 
                ? "bg-primary" 
                : "bg-primary/50"
              : "bg-muted"
          )}
          style={{ height: `${height}px` }}
        />
      ))}
    </div>
  );
};

// Room controls component with AI integration
const RoomControls: React.FC<{ 
  onDisconnect: () => void;
  roomName: string;
}> = ({ onDisconnect, roomName }) => {
  const room = useRoomContext();
  const { localParticipant } = useLocalParticipant();
  const participants = useParticipants();
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isAISpeaking, setIsAISpeaking] = useState(false);
  const [conversationHistory, setConversationHistory] = useState<ConversationMessage[]>([]);
  const [lastTranscript, setLastTranscript] = useState('');
  const [lastResponse, setLastResponse] = useState('');
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const silenceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isRecordingRef = useRef(false);

  // Check if AI agent is in the room
  const aiAgent = participants.find(p => p.identity === 'ai-assistant');

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (silenceTimeoutRef.current) {
        clearTimeout(silenceTimeoutRef.current);
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  // Track speaking state and record audio
  useEffect(() => {
    if (!room || !localParticipant) return;

    const handleActiveSpeakers = async (speakers: any[]) => {
      const isLocalSpeaking = speakers.some(s => s.sid === localParticipant?.sid);
      setIsSpeaking(isLocalSpeaking);

      // If user starts speaking, reset silence timeout
      if (isLocalSpeaking && !isMuted && !isProcessing && !isAISpeaking) {
        if (silenceTimeoutRef.current) {
          clearTimeout(silenceTimeoutRef.current);
        }

        // Start recording if not already
        if (!isRecordingRef.current) {
          startRecording();
        }
      }

      // If user stops speaking, set timeout to process
      if (!isLocalSpeaking && isRecordingRef.current && !isProcessing) {
        if (silenceTimeoutRef.current) {
          clearTimeout(silenceTimeoutRef.current);
        }
        
        silenceTimeoutRef.current = setTimeout(() => {
          if (isRecordingRef.current && audioChunksRef.current.length > 0) {
            stopRecordingAndProcess();
          }
        }, 1500); // Wait 1.5 seconds of silence before processing
      }
    };

    room.on(RoomEvent.ActiveSpeakersChanged, handleActiveSpeakers);

    return () => {
      room.off(RoomEvent.ActiveSpeakersChanged, handleActiveSpeakers);
    };
  }, [room, localParticipant, isMuted, isProcessing, isAISpeaking]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      
      audioChunksRef.current = [];
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.start(100); // Collect data every 100ms
      mediaRecorderRef.current = mediaRecorder;
      isRecordingRef.current = true;
      
      console.log('Started recording');
    } catch (error) {
      console.error('Error starting recording:', error);
    }
  };

  const stopRecordingAndProcess = async () => {
    if (!mediaRecorderRef.current || !isRecordingRef.current) return;

    isRecordingRef.current = false;
    
    return new Promise<void>((resolve) => {
      mediaRecorderRef.current!.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        audioChunksRef.current = [];

        // Stop all tracks
        mediaRecorderRef.current?.stream.getTracks().forEach(track => track.stop());

        // Only process if we have enough audio
        if (audioBlob.size > 1000) {
          await processAudioWithAI(audioBlob);
        }
        resolve();
      };

      mediaRecorderRef.current!.stop();
    });
  };

  const processAudioWithAI = async (audioBlob: Blob) => {
    setIsProcessing(true);

    try {
      // Convert blob to base64
      const arrayBuffer = await audioBlob.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const audioBase64 = btoa(binary);

      console.log('Processing audio with AI...');

      const { data, error } = await supabase.functions.invoke('livekit-agent', {
        body: {
          action: 'process',
          roomName,
          audioData: audioBase64,
          conversationHistory
        }
      });

      if (error) {
        throw new Error(error.message);
      }

      if (!data.transcript || data.transcript.trim().length === 0) {
        console.log('No speech detected');
        setIsProcessing(false);
        return;
      }

      console.log('Transcript:', data.transcript);
      console.log('AI Response:', data.response);

      setLastTranscript(data.transcript);
      setLastResponse(data.response);

      // Update conversation history
      setConversationHistory(prev => [
        ...prev,
        { role: 'user', content: data.transcript },
        { role: 'assistant', content: data.response }
      ]);

      // Play AI response audio
      if (data.audio) {
        await playAIResponse(data.audio);
      }
    } catch (error) {
      console.error('Error processing audio:', error);
      toast.error('Failed to process voice');
    } finally {
      setIsProcessing(false);
    }
  };

  const playAIResponse = async (audioBase64: string) => {
    setIsAISpeaking(true);

    try {
      // Decode base64 to array buffer
      const binaryString = atob(audioBase64);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      // Create audio blob and play
      const audioBlob = new Blob([bytes], { type: 'audio/opus' });
      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);

      audio.onended = () => {
        setIsAISpeaking(false);
        URL.revokeObjectURL(audioUrl);
      };

      audio.onerror = () => {
        setIsAISpeaking(false);
        URL.revokeObjectURL(audioUrl);
      };

      await audio.play();
    } catch (error) {
      console.error('Error playing AI response:', error);
      setIsAISpeaking(false);
    }
  };

  const toggleMute = useCallback(async () => {
    if (!localParticipant) return;
    
    try {
      await localParticipant.setMicrophoneEnabled(isMuted);
      setIsMuted(!isMuted);
    } catch (error) {
      console.error('Error toggling microphone:', error);
      toast.error('Failed to toggle microphone');
    }
  }, [localParticipant, isMuted]);

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Status */}
      <div className="text-center">
        <div className="flex items-center justify-center gap-2 mb-2">
          <Bot className={cn(
            "h-5 w-5 transition-colors",
            isAISpeaking ? "text-primary animate-pulse" : "text-muted-foreground"
          )} />
          <p className="text-sm text-muted-foreground">
            {isProcessing 
              ? 'Processing...' 
              : isAISpeaking 
                ? 'AI is speaking...'
                : isMuted 
                  ? 'Microphone muted' 
                  : isSpeaking 
                    ? 'Listening...' 
                    : 'Ready to listen'}
          </p>
        </div>
        <VoiceVisualizer isActive={!isMuted && !isProcessing} isSpeaking={isSpeaking || isAISpeaking} />
      </div>

      {/* Last exchange */}
      {(lastTranscript || lastResponse) && (
        <div className="w-full max-h-32 overflow-y-auto space-y-2 text-sm px-2">
          {lastTranscript && (
            <div className="bg-muted/50 rounded-lg p-2">
              <span className="font-medium text-muted-foreground">You: </span>
              <span>{lastTranscript}</span>
            </div>
          )}
          {lastResponse && (
            <div className="bg-primary/10 rounded-lg p-2">
              <span className="font-medium text-primary">AI: </span>
              <span>{lastResponse}</span>
            </div>
          )}
        </div>
      )}

      {/* Processing indicator */}
      {isProcessing && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Thinking...</span>
        </div>
      )}

      {/* Audio indicator */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Volume2 className="h-4 w-4" />
        <span>Voice chat active</span>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-4">
        <Button
          variant={isMuted ? "destructive" : "secondary"}
          size="lg"
          className="rounded-full h-14 w-14"
          onClick={toggleMute}
          disabled={isProcessing}
        >
          {isMuted ? (
            <MicOff className="h-6 w-6" />
          ) : (
            <Mic className="h-6 w-6" />
          )}
        </Button>

        <Button
          variant="destructive"
          size="lg"
          className="rounded-full h-14 w-14"
          onClick={onDisconnect}
        >
          <PhoneOff className="h-6 w-6" />
        </Button>
      </div>
    </div>
  );
};

export const VoiceConversation: React.FC<VoiceConversationProps> = ({
  open,
  onOpenChange,
}) => {
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [serverUrl, setServerUrl] = useState<string | null>(null);
  const [roomName, setRoomName] = useState<string>('');

  const startVoiceChat = useCallback(async () => {
    setIsConnecting(true);

    try {
      // Request microphone permission first
      await navigator.mediaDevices.getUserMedia({ audio: true });

      // Generate a unique room name
      const newRoomName = `voice-chat-${Date.now()}`;
      const participantName = `user-${Math.random().toString(36).substring(7)}`;

      console.log('Requesting LiveKit token...');

      const { data, error } = await supabase.functions.invoke('livekit-token', {
        body: { roomName: newRoomName, participantName },
      });

      if (error) {
        console.error('Edge function error:', error);
        throw new Error(error.message || 'Failed to get voice chat token');
      }

      if (!data?.token || !data?.url) {
        throw new Error('Invalid response from server');
      }

      console.log('Token received, connecting to LiveKit...');

      setToken(data.token);
      setServerUrl(data.url);
      setRoomName(newRoomName);
      setIsConnected(true);

      toast.success('Voice chat connected! Start speaking to interact with AI.');
    } catch (error) {
      console.error('Failed to start voice chat:', error);
      
      if (error instanceof Error && error.name === 'NotAllowedError') {
        toast.error('Microphone access is required for voice chat');
      } else {
        toast.error(error instanceof Error ? error.message : 'Failed to start voice chat');
      }
    } finally {
      setIsConnecting(false);
    }
  }, []);

  const handleDisconnect = useCallback(() => {
    setIsConnected(false);
    setToken(null);
    setServerUrl(null);
    setRoomName('');
    toast.info('Voice chat ended');
  }, []);

  const handleClose = useCallback(() => {
    if (isConnected) {
      handleDisconnect();
    }
    onOpenChange(false);
  }, [isConnected, handleDisconnect, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Phone className="h-5 w-5 text-primary" />
            AI Voice Conversation
          </DialogTitle>
        </DialogHeader>

        <div className="py-6">
          {!isConnected ? (
            <div className="flex flex-col items-center gap-6">
              <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center">
                <Bot className="h-12 w-12 text-primary" />
              </div>

              <div className="text-center">
                <p className="text-muted-foreground mb-2">
                  Start a real-time voice conversation with AI
                </p>
                <p className="text-sm text-muted-foreground/70">
                  Speak naturally and the AI will respond
                </p>
              </div>

              <Button
                size="lg"
                className="gap-2"
                onClick={startVoiceChat}
                disabled={isConnecting}
              >
                {isConnecting ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Connecting...
                  </>
                ) : (
                  <>
                    <Phone className="h-5 w-5" />
                    Start Voice Chat
                  </>
                )}
              </Button>
            </div>
          ) : token && serverUrl ? (
            <LiveKitRoom
              token={token}
              serverUrl={serverUrl}
              connect={true}
              audio={true}
              video={false}
              onDisconnected={handleDisconnect}
              onError={(error) => {
                console.error('LiveKit error:', error);
                toast.error('Voice chat connection error');
                handleDisconnect();
              }}
            >
              <RoomAudioRenderer />
              <RoomControls onDisconnect={handleDisconnect} roomName={roomName} />
            </LiveKitRoom>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
};
