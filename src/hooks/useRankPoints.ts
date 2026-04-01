import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export const useRankPoints = () => {
  const { user } = useAuth();
  const [points, setPoints] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    const fetch = async () => {
      const { data } = await supabase
        .from('profiles')
        .select('rank_points')
        .eq('user_id', user.id)
        .maybeSingle();
      if (data) setPoints((data as any).rank_points || 0);
      setLoading(false);
    };
    fetch();
  }, [user]);

  const addPoints = async (pts: number) => {
    if (!user) return;
    const { data } = await supabase.rpc('add_rank_points', { p_user_id: user.id, p_points: pts });
    if (data) setPoints((data as any).points || points + pts);
  };

  return { points, loading, addPoints };
};
