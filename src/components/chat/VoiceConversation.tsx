import React, { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Mic, MicOff, Phone, PhoneOff, Volume2, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import '@livekit/components-styles';
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useRoomContext,
  useTracks,
  useLocalParticipant,
} from '@livekit/components-react';
import { Track, RoomEvent } from 'livekit-client';

interface VoiceConversationProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// Voice visualization component
const VoiceVisualizer: React.FC<{ isActive: boolean; isSpeaking: boolean }> = ({ 
  isActive, 
  isSpeaking 
}) => {
  return (
    <div className="flex items-center justify-center gap-1 h-16">
      {[...Array(5)].map((_, i) => (
        <div
          key={i}
          className={cn(
            "w-2 rounded-full transition-all duration-150",
            isActive 
              ? isSpeaking 
                ? "bg-primary animate-pulse" 
                : "bg-primary/50"
              : "bg-muted"
          )}
          style={{
            height: isActive && isSpeaking 
              ? `${Math.random() * 40 + 20}px` 
              : '8px',
            animationDelay: `${i * 100}ms`
          }}
        />
      ))}
    </div>
  );
};

// Room controls component
const RoomControls: React.FC<{ onDisconnect: () => void }> = ({ onDisconnect }) => {
  const room = useRoomContext();
  const { localParticipant } = useLocalParticipant();
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Track speaking state
  React.useEffect(() => {
    if (!room) return;

    const handleSpeaking = () => setIsSpeaking(true);
    const handleStopSpeaking = () => setIsSpeaking(false);

    room.on(RoomEvent.LocalTrackPublished, handleSpeaking);
    room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
      const isLocalSpeaking = speakers.some(s => s.sid === localParticipant?.sid);
      setIsSpeaking(isLocalSpeaking);
    });

    return () => {
      room.off(RoomEvent.LocalTrackPublished, handleSpeaking);
    };
  }, [room, localParticipant]);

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
    <div className="flex flex-col items-center gap-6">
      {/* Status */}
      <div className="text-center">
        <p className="text-sm text-muted-foreground mb-2">
          {isMuted ? 'Microphone muted' : isSpeaking ? 'Speaking...' : 'Listening...'}
        </p>
        <VoiceVisualizer isActive={!isMuted} isSpeaking={isSpeaking} />
      </div>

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

  const startVoiceChat = useCallback(async () => {
    setIsConnecting(true);

    try {
      // Request microphone permission first
      await navigator.mediaDevices.getUserMedia({ audio: true });

      // Generate a unique room and participant name
      const roomName = `voice-chat-${Date.now()}`;
      const participantName = `user-${Math.random().toString(36).substring(7)}`;

      console.log('Requesting LiveKit token...');

      const { data, error } = await supabase.functions.invoke('livekit-token', {
        body: { roomName, participantName },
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
      setIsConnected(true);

      toast.success('Voice chat connected!');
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
            Voice Conversation
          </DialogTitle>
        </DialogHeader>

        <div className="py-6">
          {!isConnected ? (
            <div className="flex flex-col items-center gap-6">
              <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center">
                <Mic className="h-12 w-12 text-primary" />
              </div>

              <div className="text-center">
                <p className="text-muted-foreground mb-4">
                  Start a real-time voice conversation with AI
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
              <RoomControls onDisconnect={handleDisconnect} />
            </LiveKitRoom>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
};
