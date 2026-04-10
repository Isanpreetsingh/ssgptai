import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Zap } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

interface HustleStrategy {
  title: string;
  description: string;
  emoji: string;
}

interface DailyHustleBannerProps {
  className?: string;
}

export const DailyHustleBanner: React.FC<DailyHustleBannerProps> = ({ className }) => {
  const { user } = useAuth();
  const [strategies, setStrategies] = useState<HustleStrategy[]>([]);
  const [hustleId, setHustleId] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchHustle = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    try {
      const { data, error } = await supabase.functions.invoke('auto-hustle', {
        body: { userId: user.id },
      });

      if (!error && data?.hustle) {
        const h = data.hustle;
        if (!h.is_read && Array.isArray(h.strategies) && h.strategies.length > 0) {
          setStrategies(h.strategies);
          setHustleId(h.id);
          setVisible(true);
        }
      }
    } catch (err) {
      console.error('Hustle fetch failed:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchHustle();
  }, [fetchHustle]);

  const dismiss = async () => {
    setVisible(false);
    if (hustleId) {
      await supabase.from('daily_hustles').update({ is_read: true }).eq('id', hustleId);
    }
  };

  if (!visible || strategies.length === 0) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -20, scale: 0.95 }}
        className={cn(
          'rounded-2xl border border-amber-500/20 bg-gradient-to-r from-amber-500/5 via-orange-500/5 to-amber-500/5 backdrop-blur-xl p-4 relative overflow-hidden',
          className
        )}
      >
        <motion.div
          className="absolute inset-0 bg-gradient-to-r from-amber-500/5 to-orange-500/5"
          animate={{ opacity: [0.3, 0.6, 0.3] }}
          transition={{ duration: 3, repeat: Infinity }}
        />

        <div className="relative">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center">
                <Zap className="w-3.5 h-3.5 text-white" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-foreground">Morning Hustle</h3>
                <p className="text-[9px] text-muted-foreground">Wake up. Half the work is done.</p>
              </div>
            </div>
            <button onClick={dismiss} className="w-6 h-6 rounded-full hover:bg-muted/50 flex items-center justify-center">
              <X className="w-3 h-3 text-muted-foreground" />
            </button>
          </div>

          <div className="space-y-2">
            {strategies.map((s, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.15 }}
                className="flex items-start gap-2.5 p-2.5 rounded-xl bg-card/30 border border-border/20"
              >
                <span className="text-lg flex-shrink-0">{s.emoji}</span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground truncate">{s.title}</p>
                  <p className="text-[10px] text-muted-foreground line-clamp-2">{s.description}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
