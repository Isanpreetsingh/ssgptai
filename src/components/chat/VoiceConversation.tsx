import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Mic, MicOff, PhoneOff, Loader2, Send, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { motion } from 'framer-motion';
import { useSubscription } from '@/hooks/useSubscription';
import { useNavigate } from 'react-router-dom';

interface VoiceConversationProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
}

// Amber Sound Vortex — fluid pulsing sphere
const AmberVortex: React.FC<{ state: 'idle' | 'listening' | 'thinking' | 'speaking'; amplitude: number }> = ({ state, amplitude }) => {
  const scale = state === 'speaking' ? 1 + amplitude * 0.4 : state === 'listening' ? 0.85 + amplitude * 0.15 : 1;
  const glowIntensity = state === 'speaking' ? 0.6 + amplitude * 0.4 : state === 'thinking' ? 0.3 : 0.15;

  return (
    <div className="relative w-40 h-40 flex items-center justify-center">
      {/* Outer glow rings */}
      <motion.div
        className="absolute inset-0 rounded-full"
        style={{
          background: `radial-gradient(circle, hsl(38 92% 50% / ${glowIntensity * 0.3}) 0%, transparent 70%)`,
        }}
        animate={{ scale: [1, 1.3, 1], opacity: [0.3, 0.6, 0.3] }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
      />
      
      {/* Main sphere */}
      <motion.div
        className="relative w-24 h-24 rounded-full overflow-hidden"
        animate={{ scale }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        style={{
          background: 'radial-gradient(circle at 35% 35%, hsl(45 93% 60%), hsl(38 92% 45%), hsl(25 80% 35%))',
          boxShadow: `0 0 ${30 + amplitude * 40}px hsl(38 92% 50% / ${glowIntensity}), inset 0 -4px 12px hsl(25 80% 30% / 0.5), inset 0 4px 8px hsl(45 93% 70% / 0.3)`,
        }}
      >
        {/* Inner glass refraction */}
        <div className="absolute inset-0 rounded-full" style={{
          background: 'radial-gradient(ellipse at 30% 25%, hsl(0 0% 100% / 0.25) 0%, transparent 50%)',
        }} />

        {/* Wireframe overlay for thinking state */}
        {state === 'thinking' && (
          <motion.div
            className="absolute inset-0 rounded-full opacity-30"
            style={{
              backgroundImage: `
                linear-gradient(0deg, transparent 48%, hsl(38 92% 60% / 0.4) 49%, hsl(38 92% 60% / 0.4) 51%, transparent 52%),
                linear-gradient(90deg, transparent 48%, hsl(38 92% 60% / 0.4) 49%, hsl(38 92% 60% / 0.4) 51%, transparent 52%)
              `,
              backgroundSize: '12px 12px',
            }}
            animate={{ rotate: [0, 360] }}
            transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
          />
        )}
      </motion.div>

      {/* Floating particles for speaking */}
      {state === 'speaking' && (
        <>
          {[...Array(6)].map((_, i) => (
            <motion.div
              key={i}
              className="absolute w-1.5 h-1.5 rounded-full bg-amber-400/60"
              animate={{
                x: [0, Math.cos(i * 60 * Math.PI / 180) * (30 + amplitude * 20)],
                y: [0, Math.sin(i * 60 * Math.PI / 180) * (30 + amplitude * 20)],
                opacity: [0.8, 0],
                scale: [1, 0],
              }}
              transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.2 }}
            />
          ))}
        </>
      )}
    </div>
  );
};

// Voice chat controls
const VoiceChatControls: React.FC<{ onDisconnect: () => void }> = ({ onDisconnect }) => {
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [conversationHistory, setConversationHistory] = useState<ConversationMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [amplitude, setAmplitude] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isAISpeaking, setIsAISpeaking] = useState(false);
  const recognitionRef = useRef<any>(null);
  const [isListening, setIsListening] = useState(false);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number>(0);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Mic amplitude tracking
  useEffect(() => {
    let stream: MediaStream | null = null;
    const startAnalyser = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const ctx = new AudioContext();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        analyserRef.current = analyser;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(dataArray);
          const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length / 255;
          setAmplitude(avg);
          animFrameRef.current = requestAnimationFrame(tick);
        };
        tick();
      } catch (e) { /* ignore */ }
    };
    startAnalyser();
    return () => {
      cancelAnimationFrame(animFrameRef.current);
      stream?.getTracks().forEach(t => t.stop());
    };
  }, []);

  useEffect(() => {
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
        if (event.results[event.results.length - 1].isFinal && transcript.trim()) {
          sendMessage(transcript.trim());
        }
      };

      recognition.onerror = (event: any) => {
        if (event.error !== 'no-speech' && event.error !== 'aborted') {
          toast.error('Speech recognition error: ' + event.error);
        }
      };

      recognition.onend = () => {
        if (isListening && !isMuted) {
          try { recognition.start(); } catch (e) { /* ignore */ }
        }
      };

      recognitionRef.current = recognition;
      try { recognition.start(); setIsListening(true); } catch (e) { /* ignore */ }
    }

    return () => {
      recognitionRef.current?.stop();
      if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    };
  }, []);

  useEffect(() => {
    if (!recognitionRef.current) return;
    if (!isMuted && !isProcessing) {
      try { recognitionRef.current.start(); setIsListening(true); } catch (e) { /* already started */ }
    } else {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  }, [isMuted, isProcessing]);

  const sendMessage = async (message: string) => {
    if (!message.trim() || isProcessing) return;
    setIsProcessing(true);
    setInputMessage('');
    if (recognitionRef.current) { recognitionRef.current.stop(); setIsListening(false); }

    const preAudio = new Audio();
    preAudio.play().catch(() => {});
    preAudio.pause();

    const userMessage: ConversationMessage = { role: 'user', content: message };
    setMessages(prev => [...prev, userMessage]);

    try {
      const { data, error } = await supabase.functions.invoke('chat-with-gemini', {
        body: { message, conversationHistory, personalityMode: 'normal' }
      });
      if (error) throw new Error(error.message);
      if (data.response) {
        const aiMessage: ConversationMessage = { role: 'assistant', content: data.response };
        setMessages(prev => [...prev, aiMessage]);
        setConversationHistory(prev => [...prev, userMessage, aiMessage]);
        await speakText(data.response, preAudio);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to get AI response');
    } finally {
      setIsProcessing(false);
    }
  };

  const speakText = async (text: string, preUnlockedAudio?: HTMLAudioElement) => {
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    setIsAISpeaking(true);
    setIsSpeaking(true);

    const cleanup = () => {
      setIsAISpeaking(false);
      setIsSpeaking(false);
      audioRef.current = null;
      if (!isMuted && recognitionRef.current) {
        try { recognitionRef.current.start(); setIsListening(true); } catch (e) {}
      }
    };

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/elevenlabs-tts`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({ text }),
        }
      );
      if (!response.ok) throw new Error(`TTS request failed: ${response.status}`);
      const audioBlob = await response.blob();
      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = preUnlockedAudio || new Audio();
      audio.src = audioUrl;
      audio.onended = () => { URL.revokeObjectURL(audioUrl); cleanup(); };
      audio.onerror = () => { URL.revokeObjectURL(audioUrl); cleanup(); };
      audioRef.current = audio;
      await audio.play();
    } catch (error) {
      cleanup();
      if ('speechSynthesis' in window) {
        setIsAISpeaking(true);
        setIsSpeaking(true);
        const utterance = new SpeechSynthesisUtterance(text);
        const voices = window.speechSynthesis.getVoices();
        const voice = voices.find(v => v.lang.startsWith('en')) || voices[0];
        if (voice) utterance.voice = voice;
        utterance.rate = 0.95;
        utterance.pitch = 1.1;
        utterance.onend = () => cleanup();
        utterance.onerror = () => cleanup();
        window.speechSynthesis.speak(utterance);
      }
    }
  };

  const toggleMute = useCallback(() => {
    setIsMuted(prev => {
      const newMuted = !prev;
      if (newMuted && recognitionRef.current) {
        recognitionRef.current.stop();
        setIsListening(false);
      }
      return newMuted;
    });
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputMessage.trim()) sendMessage(inputMessage.trim());
  };

  const vortexState = isProcessing ? 'thinking' : isAISpeaking ? 'speaking' : isListening ? 'listening' : 'idle';
  const statusText = isProcessing ? 'Consulting the Aeterna Core...' : isAISpeaking ? 'SSGPT is speaking...' : isMuted ? 'Microphone muted' : isListening ? 'Listening...' : 'Ready';

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Vortex + Status */}
      <div className="flex flex-col items-center gap-3">
        <AmberVortex state={vortexState} amplitude={amplitude} />
        <p className="text-sm text-muted-foreground font-medium">{statusText}</p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto max-h-36 space-y-2 px-1">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={cn(
              "rounded-xl p-2.5 text-sm backdrop-blur-md",
              msg.role === 'user'
                ? "bg-muted/30 ml-6 border border-border/20"
                : "bg-primary/5 mr-6 border border-primary/10"
            )}
          >
            <span className={cn("font-semibold text-xs", msg.role === 'user' ? "text-muted-foreground" : "text-primary")}>
              {msg.role === 'user' ? 'You' : 'SSGPT'}
            </span>
            <p className="mt-0.5 text-foreground/90">{msg.content}</p>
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
          className="flex-1 rounded-xl bg-muted/20 border-border/30"
        />
        <Button type="submit" size="icon" disabled={isProcessing || !inputMessage.trim()} className="rounded-xl">
          <Send className="h-4 w-4" />
        </Button>
      </form>

      {/* Controls */}
      <div className="flex items-center justify-center gap-4">
        <Button
          variant={isMuted ? "destructive" : "secondary"}
          size="lg"
          className="rounded-full h-14 w-14"
          onClick={toggleMute}
          disabled={isProcessing}
        >
          {isMuted ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
        </Button>
        <Button variant="destructive" size="lg" className="rounded-full h-14 w-14" onClick={onDisconnect}>
          <PhoneOff className="h-6 w-6" />
        </Button>
      </div>
    </div>
  );
};

export const VoiceConversation: React.FC<VoiceConversationProps> = ({ open, onOpenChange }) => {
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const { isProUser } = useSubscription();
  const navigate = useNavigate();

  const startVoiceChat = useCallback(async () => {
    if (!isProUser) {
      toast('🔒 Voice requires a Pro brain.', {
        description: 'Upgrade to Pro or Aeterna to speak with SSGPT.',
        action: { label: 'Upgrade', onClick: () => navigate('/upgrade') },
      });
      return;
    }

    setIsConnecting(true);
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
      setIsConnected(true);
      toast.success('Voice connected. Speak or type to interact.');
    } catch (error) {
      if (error instanceof Error && error.name === 'NotAllowedError') {
        toast.error('Microphone access is required for voice chat');
      } else {
        toast.error('Failed to start voice chat');
      }
    } finally {
      setIsConnecting(false);
    }
  }, [isProUser, navigate]);

  const handleDisconnect = useCallback(() => {
    setIsConnected(false);
    toast.info('Voice chat ended');
  }, []);

  const handleClose = useCallback(() => {
    if (isConnected) handleDisconnect();
    onOpenChange(false);
  }, [isConnected, handleDisconnect, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md max-h-[85vh] bg-background/80 backdrop-blur-2xl border-border/30">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            SSGPT Voice
          </DialogTitle>
        </DialogHeader>

        <div className="py-2">
          {!isConnected ? (
            <div className="flex flex-col items-center gap-6">
              <AmberVortex state="idle" amplitude={0} />
              <div className="text-center">
                <p className="text-muted-foreground mb-1">Real-time voice conversation</p>
                <p className="text-xs text-muted-foreground/60">
                  {isProUser ? 'Speak naturally or type your message' : 'Voice requires Pro or Aeterna plan'}
                </p>
              </div>
              <Button
                size="lg"
                className="gap-2 rounded-xl"
                onClick={startVoiceChat}
                disabled={isConnecting}
              >
                {isConnecting ? (
                  <><Loader2 className="h-5 w-5 animate-spin" />Connecting...</>
                ) : !isProUser ? (
                  <><Lock className="h-5 w-5" />Upgrade to Unlock</>
                ) : (
                  <><Mic className="h-5 w-5" />Start Voice Chat</>
                )}
              </Button>
            </div>
          ) : (
            <VoiceChatControls onDisconnect={handleDisconnect} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
