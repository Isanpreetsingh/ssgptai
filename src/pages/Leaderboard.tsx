import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { RankBadge } from '@/components/chat/RankBadge';
import { getRank } from '@/lib/ranks';
import { ArrowLeft, Trophy, Loader2, Medal } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { ThemeToggle } from '@/components/theme/ThemeToggle';

interface LeaderboardEntry {
  display_name: string;
  rank_points: number;
  avatar_url: string | null;
  show_on_leaderboard: boolean;
}

const TROPHY_COLORS = ['text-amber-500', 'text-gray-400', 'text-amber-700'];
const TROPHY_SHADOWS = [
  'shadow-[0_0_20px_rgba(245,158,11,0.4)]',
  'shadow-[0_0_12px_rgba(156,163,175,0.3)]',
  'shadow-[0_0_12px_rgba(180,83,9,0.3)]',
];

const Leaderboard: React.FC = () => {
  const navigate = useNavigate();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase.rpc('get_leaderboard', { p_limit: 50 });
      if (data) setEntries(data as unknown as LeaderboardEntry[]);
      setLoading(false);
    };
    fetch();
  }, []);

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <motion.div
          className="absolute w-[500px] h-[500px] rounded-full bg-amber-500/5 blur-[120px]"
          animate={{ x: [0, 30, 0], y: [0, -20, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
          style={{ top: '-10%', right: '-5%' }}
        />
      </div>

      <header className="border-b border-border/40 bg-background/60 backdrop-blur-2xl sticky top-0 z-50">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="rounded-xl h-9 w-9">
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              <h1 className="text-base font-bold bg-gradient-to-r from-amber-500 to-yellow-600 bg-clip-text text-transparent">
                Leaderboard
              </h1>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 relative z-10">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : entries.length === 0 ? (
          <div className="text-center py-20 space-y-3">
            <Trophy className="w-12 h-12 text-muted-foreground/30 mx-auto" />
            <p className="text-muted-foreground">No creators on the leaderboard yet. Start creating!</p>
          </div>
        ) : (
          <ScrollArea className="h-[calc(100vh-120px)]">
            <div className="space-y-2">
              {entries.map((entry, i) => {
                const rank = getRank(entry.rank_points);
                const isTop3 = i < 3;
                return (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 rounded-2xl transition-all",
                      "border bg-card/60 backdrop-blur-xl",
                      isTop3
                        ? "border-amber-500/20 bg-amber-500/5"
                        : "border-border/30"
                    )}
                  >
                    {/* Position */}
                    <div className={cn(
                      "w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 font-bold text-sm",
                      isTop3
                        ? cn("bg-gradient-to-br from-amber-500/20 to-yellow-600/20", TROPHY_SHADOWS[i])
                        : "bg-muted/50"
                    )}>
                      {isTop3 ? (
                        <Medal className={cn("w-5 h-5", TROPHY_COLORS[i])} />
                      ) : (
                        <span className="text-muted-foreground">#{i + 1}</span>
                      )}
                    </div>

                    {/* Avatar */}
                    <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0 overflow-hidden">
                      {entry.avatar_url ? (
                        <img src={entry.avatar_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        (entry.display_name || 'A')[0].toUpperCase()
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate">{entry.display_name || 'Anonymous Creator'}</p>
                      <RankBadge points={entry.rank_points} className="mt-0.5" />
                    </div>

                    {/* Points */}
                    <div className="text-right flex-shrink-0">
                      <p className={cn(
                        "text-sm font-bold",
                        rank.isGodLevel ? "text-amber-500" : "text-foreground"
                      )}>
                        {entry.rank_points.toLocaleString()}
                      </p>
                      <p className="text-[10px] text-muted-foreground">pts</p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </ScrollArea>
        )}
      </main>
    </div>
  );
};

export default Leaderboard;
