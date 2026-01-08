import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Mic, MicOff, Phone, PhoneOff, Volume2, Loader2, Bot, Send } from 'lucide-react';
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
import { RoomEvent } from 'livekit-client';
import { Input } from '@/components/ui/input';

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
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [conversationHistory, setConversationHistory] = useState<ConversationMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const speechSynthRef = useRef<SpeechSynthesisUtterance | null>(null);
  const [isAISpeaking, setIsAISpeaking] = useState(false);
  const [voicesLoaded, setVoicesLoaded] = useState(false);
  const selectedVoiceRef = useRef<SpeechSynthesisVoice | null>(null);

  // Speech recognition
  const recognitionRef = useRef<any>(null);
  const [isListening, setIsListening] = useState(false);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Initialize speech recognition and preload voices
  useEffect(() => {
    // Preload voices for speech synthesis
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        setVoicesLoaded(true);
        // Pre-select a beautiful female voice
        const femaleVoice = voices.find(voice => 
          voice.name.includes('Samantha') ||
          voice.name.includes('Karen') ||
          voice.name.includes('Victoria') ||
          voice.name.includes('Zira') ||
          voice.name.includes('Hazel') ||
          voice.name.includes('Google UK English Female') ||
          voice.name.includes('Google US English')
        ) || voices.find(voice => 
          voice.lang.startsWith('en') && 
          (voice.name.includes('Female') || voice.name.includes('Fiona') || voice.name.includes('Moira'))
        ) || voices.find(v => v.lang.startsWith('en')) || voices[0];
        
        selectedVoiceRef.current = femaleVoice;
        console.log('Selected voice:', femaleVoice?.name);
      }
    };
    
    // Load voices immediately and on change
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    
    // Chrome workaround - voices may take a moment to load
    setTimeout(loadVoices, 100);
    setTimeout(loadVoices, 500);

    const win = window as any;
    if ('SpeechRecognition' in win || 'webkitSpeechRecognition' in win) {
      const SpeechRecognitionAPI = win.SpeechRecognition || win.webkitSpeechRecognition;
      const recognition = new SpeechRecognitionAPI();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onresult = (event: any) => {
        const transcript = Array.from(event.results)
          .map((result: any) => result[0].transcript)
          .join('');

        // If the result is final, send the message
        if (event.results[event.results.length - 1].isFinal) {
          if (transcript.trim()) {
            sendMessage(transcript.trim());
          }
        }
      };

      recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        if (event.error !== 'no-speech' && event.error !== 'aborted') {
          toast.error('Speech recognition error: ' + event.error);
        }
      };

      recognition.onend = () => {
        // Restart if still listening and not muted
        if (isListening && !isMuted) {
          try {
            recognition.start();
          } catch (e) {
            // Ignore errors from restarting
          }
        }
      };

      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (speechSynthRef.current) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Start/stop listening based on mute state
  useEffect(() => {
    if (!recognitionRef.current) return;

    if (!isMuted && !isProcessing) {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch (e) {
        // Already started
      }
    } else {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  }, [isMuted, isProcessing]);

  // Track speaking state
  useEffect(() => {
    if (!room || !localParticipant) return;

    const handleActiveSpeakers = (speakers: any[]) => {
      const isLocalSpeaking = speakers.some(s => s.sid === localParticipant?.sid);
      setIsSpeaking(isLocalSpeaking);
    };

    room.on(RoomEvent.ActiveSpeakersChanged, handleActiveSpeakers);

    return () => {
      room.off(RoomEvent.ActiveSpeakersChanged, handleActiveSpeakers);
    };
  }, [room, localParticipant]);

  const sendMessage = async (message: string) => {
    if (!message.trim() || isProcessing) return;

    setIsProcessing(true);
    setInputMessage('');

    // Stop listening while processing
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }

    // Add user message
    const userMessage: ConversationMessage = { role: 'user', content: message };
    setMessages(prev => [...prev, userMessage]);

    try {
      const { data, error } = await supabase.functions.invoke('livekit-agent', {
        body: {
          action: 'chat',
          roomName,
          userMessage: message,
          conversationHistory
        }
      });

      if (error) {
        throw new Error(error.message);
      }

      if (data.response) {
        // Add AI response
        const aiMessage: ConversationMessage = { role: 'assistant', content: data.response };
        setMessages(prev => [...prev, aiMessage]);
        setConversationHistory(prev => [...prev, userMessage, aiMessage]);

        // Speak the response
        speakText(data.response);
      }
    } catch (error) {
      console.error('Error sending message:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to get AI response');
    } finally {
      setIsProcessing(false);
    }
  };

  const speakText = (text: string) => {
    if (!('speechSynthesis' in window)) {
      console.warn('Speech synthesis not supported');
      toast.error('Speech synthesis not supported in this browser');
      return;
    }

    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    const speak = () => {
      const utterance = new SpeechSynthesisUtterance(text);
      
      // Use pre-selected voice or find one now
      // IMPORTANT: Prefer LOCAL voices over Google remote voices (which are buggy in Chrome)
      const voices = window.speechSynthesis.getVoices();
      let voice = selectedVoiceRef.current;
      
      if (!voice || voice.name.includes('Google')) {
        // Find a local female voice (avoid Google remote voices)
        voice = voices.find(v => 
          !v.name.includes('Google') && 
          (v.name.includes('Samantha') || v.name.includes('Zira') || v.name.includes('Victoria'))
        ) || voices.find(v => 
          !v.name.includes('Google') && v.lang.startsWith('en')
        ) || voices.find(v => v.lang.startsWith('en')) || voices[0];
      }
      
      if (voice) {
        utterance.voice = voice;
        console.log('Using voice:', voice.name);
      }
      
      utterance.rate = 0.95;
      utterance.pitch = 1.1;
      utterance.volume = 1;

      let hasStarted = false;
      let timeoutId: number | null = null;

      const cleanup = () => {
        if (timeoutId) clearTimeout(timeoutId);
        setIsAISpeaking(false);
        if (!isMuted && recognitionRef.current) {
          try {
            recognitionRef.current.start();
            setIsListening(true);
          } catch (e) {
            // Ignore
          }
        }
      };

      utterance.onstart = () => {
        hasStarted = true;
        console.log('Speech started with voice:', voice?.name);
        setIsAISpeaking(true);
      };

      utterance.onend = () => {
        console.log('Speech ended');
        cleanup();
      };

      utterance.onerror = (event) => {
        console.error('Speech error:', event.error);
        cleanup();
      };

      speechSynthRef.current = utterance;
      window.speechSynthesis.speak(utterance);
      
      // Fallback: If speech doesn't start within 2 seconds, it probably failed silently
      timeoutId = window.setTimeout(() => {
        if (!hasStarted && !window.speechSynthesis.speaking) {
          console.warn('Speech failed to start - Chrome may have blocked it');
          toast.error('Voice playback failed. Try clicking the mic button first.');
          cleanup();
        }
      }, 2000);
      
      // Chrome bug workaround - speech can stop after 15 seconds
      const resumeInterval = setInterval(() => {
        if (!window.speechSynthesis.speaking) {
          clearInterval(resumeInterval);
        } else {
          window.speechSynthesis.pause();
          window.speechSynthesis.resume();
        }
      }, 5000);
      
      utterance.onend = () => {
        clearInterval(resumeInterval);
        console.log('Speech ended');
        cleanup();
      };
    };

    // Ensure voices are loaded before speaking
    const voices = window.speechSynthesis.getVoices();
    if (voices.length === 0) {
      window.speechSynthesis.onvoiceschanged = () => speak();
      setTimeout(speak, 200);
    } else {
      speak();
    }
  };

  const toggleMute = useCallback(async () => {
    if (!localParticipant) return;
    
    try {
      await localParticipant.setMicrophoneEnabled(isMuted);
      setIsMuted(!isMuted);
      
      if (!isMuted) {
        // Muting - stop listening
        if (recognitionRef.current) {
          recognitionRef.current.stop();
          setIsListening(false);
        }
      }
    } catch (error) {
      console.error('Error toggling microphone:', error);
      toast.error('Failed to toggle microphone');
    }
  }, [localParticipant, isMuted]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputMessage.trim()) {
      sendMessage(inputMessage.trim());
    }
  };

  return (
    <div className="flex flex-col h-full gap-4">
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
                  : isListening
                    ? 'Listening...' 
                    : 'Ready to listen'}
          </p>
        </div>
        <VoiceVisualizer isActive={!isMuted && !isProcessing} isSpeaking={isSpeaking || isAISpeaking} />
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto max-h-48 space-y-2 px-1">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={cn(
              "rounded-lg p-2 text-sm",
              msg.role === 'user' 
                ? "bg-muted/50 ml-4" 
                : "bg-primary/10 mr-4"
            )}
          >
            <span className={cn(
              "font-medium",
              msg.role === 'user' ? "text-muted-foreground" : "text-primary"
            )}>
              {msg.role === 'user' ? 'You: ' : 'AI: '}
            </span>
            <span>{msg.content}</span>
          </div>
        ))}
        {isProcessing && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground p-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Thinking...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Text input */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <Input
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          placeholder="Type or speak..."
          disabled={isProcessing}
          className="flex-1"
        />
        <Button type="submit" size="icon" disabled={isProcessing || !inputMessage.trim()}>
          <Send className="h-4 w-4" />
        </Button>
      </form>

      {/* Audio indicator */}
      <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Volume2 className="h-4 w-4" />
        <span>Voice chat active</span>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-4">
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
      // CRITICAL: Unlock Chrome's speech synthesis with a user gesture
      // This must happen on user interaction before any speech will work
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const unlockUtterance = new SpeechSynthesisUtterance('');
        unlockUtterance.volume = 0;
        window.speechSynthesis.speak(unlockUtterance);
      }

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

      toast.success('Voice chat connected! Speak or type to interact with AI.');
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
      <DialogContent className="sm:max-w-md max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Phone className="h-5 w-5 text-primary" />
            AI Voice Conversation
          </DialogTitle>
        </DialogHeader>

        <div className="py-4">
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
                  Speak naturally or type your message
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
