import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface SubscriptionData {
  plan: string;
  messageCount: number;
  messageLimit: number;
  dailyImageCount: number;
  dailyImageLimit: number;
  isProUser: boolean;
  loading: boolean;
  refetch: () => Promise<void>;
}

export const useSubscription = (): SubscriptionData => {
  const { user } = useAuth();
  const [plan, setPlan] = useState('free');
  const [messageCount, setMessageCount] = useState(0);
  const [dailyImageCount, setDailyImageCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchSubscription = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('user_subscriptions')
        .select('plan, message_count, daily_image_count')
        .eq('user_id', user.id)
        .maybeSingle();

      if (!error && data) {
        setPlan(data.plan);
        setMessageCount(data.message_count);
        setDailyImageCount(data.daily_image_count);
      }
    } catch (err) {
      console.error('Failed to fetch subscription:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchSubscription();
  }, [fetchSubscription]);

  const isProUser = plan === 'pro' || plan === 'aeterna';
  const isAeternaUser = plan === 'aeterna';
  const messageLimit = isProUser ? 500 : 50;
  const dailyImageLimit = isProUser ? -1 : 2;

  return {
    plan,
    messageCount,
    messageLimit,
    dailyImageCount,
    dailyImageLimit,
    isProUser,
    loading,
    refetch: fetchSubscription,
  };
};
