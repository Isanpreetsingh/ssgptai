import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface ReferralStats {
  code: string;
  referral_count: number;
  pro_days_earned: number;
}

export const useReferral = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    const fetch = async () => {
      const { data } = await supabase.rpc('get_referral_stats', { p_user_id: user.id });
      if (data) setStats(data as unknown as ReferralStats);
      setLoading(false);
    };
    fetch();
  }, [user]);

  const getReferralLink = () => {
    if (!stats) return '';
    return `${window.location.origin}/auth?ref=${stats.code}`;
  };

  return { stats, loading, getReferralLink };
};
