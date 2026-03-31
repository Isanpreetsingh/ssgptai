import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export const useFraudCheck = () => {
  const { user } = useAuth();
  const [isFraud, setIsFraud] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const check = async () => {
      if (!user) {
        setIsFraud(false);
        setLoading(false);
        return;
      }

      try {
        const { data } = await supabase.rpc('check_fraud_status', { p_user_id: user.id });
        setIsFraud(!!data);
      } catch {
        setIsFraud(false);
      } finally {
        setLoading(false);
      }
    };

    check();
  }, [user]);

  return { isFraud, loading };
};
