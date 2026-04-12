import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Copy, Send, Users, Loader2, LogOut, Swords } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { cn } from '@/lib/utils';

interface WarRoomMessage {
  id: string;
  room_id: string;
  user_id: string | null;
  content: string;
  display_name: string;
  is_ai: boolean;
  created_at: string;
}

interface Participant {
  id: string;
  user_id: string;
  display_name: string;
}

const WarRoom: React.FC = () => {
  const { roomCode } = useParams<{ roomCode: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [roomId, setRoomId] = useState<string | null>(null);
  const [roomName, setRoomName] = useState('War Room');
  const [messages, setMessages] = useState<WarRoomMessage[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastSendRef = useRef<number>(0);

  // Join room on mount
  useEffect(() => {
    if (!roomCode || !user) return;
    let cancelled = false;

    const joinRoom = async () => {
      const { data: room } = await supabase
        .from('war_rooms')
        .select('id, name, is_active')
        .eq('room_code', roomCode)
        .eq('is_active', true)
        .maybeSingle();

      if (!room || cancelled) {
        if (!cancelled) {
          toast({ title: 'Room not found', description: 'This War Room link is invalid or expired.', variant: 'destructive' });
          navigate('/');
        }
        return;
      }

      setRoomId(room.id);
      setRoomName(room.name);

      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('user_id', user.id)
        .maybeSingle();

      const displayName = profile?.full_name || 'Anonymous';

      await supabase.from('war_room_participants').upsert({
        room_id: room.id,
        user_id: user.id,
        display_name: displayName,
      }, { onConflict: 'room_id,user_id' });

      const { data: msgs } = await supabase
        .from('war_room_messages')
        .select('*')
        .eq('room_id', room.id)
        .order('created_at', { ascending: true })
        .limit(100);

      if (!cancelled) setMessages((msgs as WarRoomMessage[]) || []);

      const { data: parts } = await supabase
        .from('war_room_participants')
        .select('*')
        .eq('room_id', room.id);

      if (!cancelled) setParticipants((parts as Participant[]) || []);
      if (!cancelled) setLoading(false);
    };

    joinRoom();
    return () => { cancelled = true; };
  }, [roomCode, user]);

  // Memoized realtime message handler
  const handleNewMessage = useCallback((payload: any) => {
    const newMsg = payload.new as WarRoomMessage;
    setMessages(prev => {
      if (prev.some(m => m.id === newMsg.id)) return prev;
      return [...prev, newMsg];
    });
    if (newMsg.is_ai) setAiThinking(false);
  }, []);

  // Memoized realtime participant handler
  const handleParticipantChange = useCallback(async () => {
    if (!roomId) return;
    const { data } = await supabase.from('war_room_participants').select('*').eq('room_id', roomId);
    setParticipants((data as Participant[]) || []);
  }, [roomId]);

  // Realtime subscriptions with proper cleanup
  useEffect(() => {
    if (!roomId) return;

    const msgChannel = supabase
      .channel(`war-room-msgs-${roomId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'war_room_messages',
        filter: `room_id=eq.${roomId}`
      }, handleNewMessage)
      .subscribe();

    const partChannel = supabase
      .channel(`war-room-parts-${roomId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'war_room_participants',
        filter: `room_id=eq.${roomId}`
      }, handleParticipantChange)
      .subscribe();

    return () => {
      supabase.removeChannel(msgChannel);
      supabase.removeChannel(partChannel);
    };
  }, [roomId, handleNewMessage, handleParticipantChange]);

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, aiThinking]);

  const handleSend = useCallback(async () => {
    if (!input.trim() || !roomId || !user || sending) return;

    const now = Date.now();
    if (now - lastSendRef.current < 3000) {
      toast({ title: 'Slow down', description: 'Wait a moment before sending again.', variant: 'destructive' });
      return;
    }
    lastSendRef.current = now;

    const content = input.trim();
    setInput('');
    setSending(true);
    setAiThinking(true); // Optimistic: show AI thinking immediately

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('user_id', user.id)
        .maybeSingle();

      await supabase.from('war_room_messages').insert({
        room_id: roomId,
        user_id: user.id,
        content,
        display_name: profile?.full_name || 'Anonymous',
        is_ai: false,
      });

      const recentMsgs = [...messages.slice(-8), { content, display_name: profile?.full_name || 'Anonymous', is_ai: false }];
      
      const { error } = await supabase.functions.invoke('war-room-ai', {
        body: { roomId, recentMessages: recentMsgs },
      });

      if (error) {
        console.error('AI invoke error:', error);
        setAiThinking(false);
      }
      // AI thinking will be dismissed when the realtime INSERT event arrives
    } catch (err) {
      console.error('Send error:', err);
      setAiThinking(false);
    } finally {
      setSending(false);
    }
  }, [input, roomId, user, sending, messages, toast]);

  const handleLeave = useCallback(async () => {
    if (roomId && user) {
      await supabase.from('war_room_participants').delete().eq('room_id', roomId).eq('user_id', user.id);
    }
    navigate('/');
  }, [roomId, user, navigate]);

  const copyLink = useCallback(() => {
    const cleanUrl = `${window.location.origin}/war-room-invite/${roomCode}`;
    navigator.clipboard.writeText(cleanUrl);
    toast({ title: 'Link copied!', description: 'Share this VIP invite with your team.' });
  }, [roomCode, toast]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-red-500/20 bg-background/80 backdrop-blur-xl p-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/')} className="rounded-full">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-red-500 to-orange-600 flex items-center justify-center">
            <Swords className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-foreground">{roomName}</h1>
            <div className="flex items-center gap-1">
              <Users className="w-3 h-3 text-muted-foreground" />
              <span className="text-[10px] text-muted-foreground">{participants.length} warriors</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={copyLink} className="rounded-full text-xs gap-1">
            <Copy className="w-3 h-3" /> Invite
          </Button>
          <Button variant="ghost" size="sm" onClick={handleLeave} className="rounded-full text-xs gap-1 text-red-500">
            <LogOut className="w-3 h-3" /> Leave
          </Button>
          <ThemeToggle />
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg) => (
          <motion.div
            key={msg.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn(
              'max-w-[80%] rounded-2xl p-3',
              msg.is_ai
                ? 'bg-gradient-to-r from-red-500/10 to-orange-500/10 border border-red-500/20'
                : msg.user_id === user?.id
                ? 'ml-auto bg-primary/10 border border-primary/20'
                : 'bg-card/60 border border-border/30'
            )}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className={cn('text-xs font-bold', msg.is_ai ? 'text-red-500' : 'text-primary')}>
                {msg.display_name}
              </span>
              <span className="text-[9px] text-muted-foreground">
                {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            <p className="text-sm text-foreground">{msg.content}</p>
          </motion.div>
        ))}

        {aiThinking && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="max-w-[80%] rounded-2xl p-3 bg-gradient-to-r from-red-500/5 to-orange-500/5 border border-red-500/20"
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold text-red-500">SSGPT</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-red-400/80 animate-pulse">Aeterna Core is analyzing...</span>
              <div className="flex gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </motion.div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-border/40 p-3">
        <div className="max-w-3xl mx-auto flex items-center gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
            placeholder="Drop your idea... SSGPT is watching."
            className="flex-1 bg-card/40 border border-border/30 rounded-full px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-500/30"
          />
          <Button
            onClick={handleSend}
            disabled={!input.trim() || sending}
            className="rounded-full w-10 h-10 bg-gradient-to-r from-red-500 to-orange-600 text-white"
            size="icon"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default WarRoom;
