import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface VideoCreditsData {
  dailyVideoCount: number;
  dailyVideoLimit: number;
  extraCredits: number;
  resetAt: string | null;
  plan: string;
  loading: boolean;
  refetch: () => Promise<void>;
}

export const useVideoCredits = (): VideoCreditsData => {
  const { user } = useAuth();
  const [dailyVideoCount, setDailyVideoCount] = useState(0);
  const [dailyVideoLimit, setDailyVideoLimit] = useState(0);
  const [extraCredits, setExtraCredits] = useState(0);
  const [resetAt, setResetAt] = useState<string | null>(null);
  const [plan, setPlan] = useState('free');
  const [loading, setLoading] = useState(true);

  const fetchCredits = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    try {
      const { data, error } = await supabase
        .from('user_subscriptions')
        .select('plan, daily_video_count, daily_video_reset_at, video_credits')
        .eq('user_id', user.id)
        .maybeSingle();

      if (!error && data) {
        setPlan(data.plan);
        setDailyVideoCount(data.daily_video_count);
        setDailyVideoLimit(data.plan === 'aeterna' ? 10 : data.plan === 'pro' ? 2 : 0);
        setExtraCredits(data.video_credits);
        setResetAt(data.daily_video_reset_at);
      }
    } catch (err) {
      console.error('Failed to fetch video credits:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { fetchCredits(); }, [fetchCredits]);

  return { dailyVideoCount, dailyVideoLimit, extraCredits, resetAt, plan, loading, refetch: fetchCredits };
};
