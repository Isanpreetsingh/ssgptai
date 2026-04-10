import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Swords, Copy, Plus, Loader2, Crown } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useSubscription } from '@/hooks/useSubscription';
import { useToast } from '@/hooks/use-toast';

interface WarRoomLauncherProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const WarRoomLauncher: React.FC<WarRoomLauncherProps> = ({ open, onOpenChange }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { plan } = useSubscription();
  const { toast } = useToast();
  const [creating, setCreating] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [roomName, setRoomName] = useState('War Room');

  const isAeterna = plan === 'aeterna';

  const generateCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  };

  const handleCreate = async () => {
    if (!isAeterna) {
      toast({ title: '💎 Aeterna Only', description: 'War Room requires Aeterna Elite. Upgrade to command the room.', variant: 'destructive' });
      return;
    }
    if (!user) return;
    setCreating(true);

    try {
      const code = generateCode();
      const { data, error } = await supabase.from('war_rooms').insert({
        room_code: code,
        name: roomName.trim() || 'War Room',
        owner_id: user.id,
      }).select().single();

      if (error) throw error;
      onOpenChange(false);
      navigate(`/war-room/${code}`);
    } catch (err) {
      toast({ title: 'Failed to create room', description: err instanceof Error ? err.message : 'Try again', variant: 'destructive' });
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = () => {
    const code = joinCode.trim().toUpperCase();
    if (code.length < 4) {
      toast({ title: 'Invalid code', description: 'Enter a valid War Room code', variant: 'destructive' });
      return;
    }
    onOpenChange(false);
    navigate(`/war-room/${code}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-background/95 backdrop-blur-2xl border-red-500/20">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-red-500 to-orange-600 flex items-center justify-center">
              <Swords className="w-4 h-4 text-white" />
            </div>
            The War Room
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Invite your team into a shared AI-powered strategy session. SSGPT acts as the ruthless third co-founder.
          </p>

          {/* Create Room */}
          <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-4 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-500" />
              Create a War Room
              {!isAeterna && <span className="text-[10px] text-muted-foreground">(Aeterna only)</span>}
            </h3>
            <input
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="Room name..."
              className="w-full bg-background border border-border/30 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500/30"
            />
            <Button
              onClick={handleCreate}
              disabled={creating || !isAeterna}
              className="w-full rounded-full bg-gradient-to-r from-red-500 to-orange-600 text-white font-semibold"
            >
              {creating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
              Launch War Room
            </Button>
          </div>

          {/* Join Room */}
          <div className="rounded-2xl border border-border/30 bg-card/40 p-4 space-y-3">
            <h3 className="text-sm font-bold">Join a War Room</h3>
            <div className="flex gap-2">
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Enter room code..."
                maxLength={10}
                className="flex-1 bg-background border border-border/30 rounded-xl px-3 py-2 text-sm uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              <Button onClick={handleJoin} disabled={!joinCode.trim()} className="rounded-full">
                Join
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
