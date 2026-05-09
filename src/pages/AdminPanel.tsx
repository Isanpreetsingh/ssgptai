import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  ArrowLeft,
  Users,
  MessageSquare,
  Activity,
  BarChart3,
  RefreshCw,
  Loader2,
  Shield,
  TrendingUp,
  CreditCard,
  CheckCircle2,
  XCircle,
  Crown,
  ExternalLink,
  AlertTriangle,
  Video,
  HeartPulse,
  Search,
  Calendar,
  Bot,
  User,
  MessagesSquare,
  Wifi,
  WifiOff,
  Eye,
} from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import type { Message } from '@/types/chat';

interface UserStats {
  total_users: number;
  total_conversations: number;
  total_messages: number;
  active_today: number;
  recent_signups: { full_name: string; email: string; created_at: string }[] | null;
  conversations_by_day: { date: string; count: number }[] | null;
}

interface PaymentSubmission {
  id: string;
  user_id: string;
  screenshot_url: string | null;
  transaction_id: string;
  amount: number;
  status: string;
  is_fraudulent: boolean;
  created_at: string;
  user_name?: string;
  user_email?: string;
}

interface AdminConversation {
  id: string;
  conversation_id: string;
  title: string;
  last_message: string | null;
  messages: Message[];
  created_at: string;
  updated_at: string;
  user_name: string | null;
  user_email: string | null;
  message_count: number;
}

interface HealthStatus {
  ok: boolean;
  label: string;
  detail: string;
  checkedAt: string | null;
}

const initialHealthStatus: HealthStatus = {
  ok: false,
  label: 'Checking chat core…',
  detail: 'Pinging chat-with-gemini from the admin panel.',
  checkedAt: null,
};

const isMessageArray = (value: unknown): value is Message[] => Array.isArray(value);

const AdminPanel: React.FC = () => {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { toast } = useToast();
  const [stats, setStats] = useState<UserStats | null>(null);
  const [payments, setPayments] = useState<PaymentSubmission[]>([]);
  const [conversations, setConversations] = useState<AdminConversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'users' | 'analytics' | 'payments' | 'topups' | 'fraud' | 'chats'>('users');
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [fraudUsers, setFraudUsers] = useState<any[]>([]);
  const [unfraudingId, setUnfraudingId] = useState<string | null>(null);
  const [approvingTopUpId, setApprovingTopUpId] = useState<string | null>(null);
  const [chatHealth, setChatHealth] = useState<HealthStatus>(initialHealthStatus);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [conversationSearch, setConversationSearch] = useState('');
  const [selectedConversation, setSelectedConversation] = useState<AdminConversation | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const checkChatHealth = useCallback(async () => {
    setCheckingHealth(true);

    try {
      const { data, error } = await supabase.functions.invoke('chat-with-gemini', {
        body: {
          message: 'Reply with exactly: SSGPT admin health check OK',
          conversationHistory: [],
          personalityMode: 'normal',
          modelId: 'pulse',
          isReturningUser: false,
          customization: null,
          documentContext: null,
        },
      });

      if (error) {
        throw new Error(error.message || 'Chat health probe failed');
      }

      const responseText = typeof data?.response === 'string' ? data.response : '';
      const looksHealthy = data?.ok !== false && Boolean(responseText.trim());

      setChatHealth({
        ok: looksHealthy,
        label: looksHealthy ? 'Chat core online' : 'Chat core degraded',
        detail: looksHealthy
          ? `chat-with-gemini returned a live response${data?.modelUsed ? ` via ${data.modelUsed}` : ''}.`
          : responseText || data?.error || 'The function returned an empty or degraded response.',
        checkedAt: new Date().toISOString(),
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown health-check failure';
      setChatHealth({
        ok: false,
        label: 'Chat core offline',
        detail,
        checkedAt: new Date().toISOString(),
      });
    } finally {
      setCheckingHealth(false);
    }
  }, []);

  const fetchData = useCallback(async () => {
    setRefreshing(true);

    try {
      const [statsResult, paymentsResult, fraudResult, conversationsResult] = await Promise.allSettled([
        supabase.rpc('admin_get_user_stats'),
        supabase.from('payment_submissions').select('*').order('created_at', { ascending: false }),
        supabase.rpc('admin_get_fraud_users'),
        supabase.rpc('admin_list_conversations', { p_limit: 25 } as any),
      ]);

      const failures: string[] = [];
      const unwrap = <T,>(r: PromiseSettledResult<{ data: T; error: any }>, label: string): { data: T | null; error: any } => {
        if (r.status === 'rejected') {
          failures.push(`${label}: ${r.reason?.message || 'failed'}`);
          return { data: null, error: r.reason };
        }
        if (r.value.error) {
          failures.push(`${label}: ${r.value.error.message || 'failed'}`);
          return { data: null, error: r.value.error };
        }
        return { data: r.value.data, error: null };
      };

      const statsRes = unwrap(statsResult as any, 'Stats');
      const paymentsRes = unwrap(paymentsResult as any, 'Payments');
      const fraudRes = unwrap(fraudResult as any, 'Fraud');
      const conversationsRes = unwrap(conversationsResult as any, 'Conversations');

      if (statsRes.data) {
        setStats(statsRes.data as unknown as UserStats);
      }

      if (paymentsRes.data) {
        const paymentsData = paymentsRes.data as any[];
        const userIds = [...new Set(paymentsData.map((payment) => payment.user_id as string))];
        const { data: profiles, error: profilesError } = userIds.length
          ? await supabase.from('profiles').select('user_id, full_name, email').in('user_id', userIds)
          : { data: [], error: null };

        if (!profilesError) {
          const profileMap = new Map((profiles || []).map((profile) => [profile.user_id, profile]));
          const enrichedPayments = paymentsData.map((payment) => ({
            ...payment,
            user_name: profileMap.get(payment.user_id)?.full_name || 'Unknown',
            user_email: profileMap.get(payment.user_id)?.email || '',
          }));
          setPayments(enrichedPayments);
        } else {
          setPayments(paymentsData as any);
        }
      }

      setFraudUsers(((fraudRes.data as any[]) || []));

      const conversationRows = Array.isArray(conversationsRes.data) ? (conversationsRes.data as any[]) : [];
      const normalizedConversations: AdminConversation[] = conversationRows.map((conversation: any) => ({
        id: String(conversation.id),
        conversation_id: String(conversation.conversation_id),
        title: conversation.title || 'Untitled conversation',
        last_message: conversation.last_message || null,
        messages: isMessageArray(conversation.messages) ? conversation.messages : [],
        created_at: conversation.created_at,
        updated_at: conversation.updated_at,
        user_name: conversation.user_name || 'Unknown',
        user_email: conversation.user_email || '',
        message_count: Number(conversation.message_count || (Array.isArray(conversation.messages) ? conversation.messages.length : 0)),
      }));

      setConversations(normalizedConversations);
      setSelectedConversation((current) => {
        if (!normalizedConversations.length) return null;
        if (!current) return normalizedConversations[0];
        return normalizedConversations.find((conversation) => conversation.id === current.id) || normalizedConversations[0];
      });

      if (failures.length) {
        console.warn('Admin partial load failures:', failures);
        toast({
          title: 'Some admin data unavailable',
          description: failures.join(' • '),
          variant: 'destructive',
        });
      }
    } catch (error) {
      console.error('Admin fetch error:', error);
      toast({
        title: 'Admin data failed to load',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    }
  }, [toast]);

  useEffect(() => {
    void fetchData();
    void checkChatHealth();
  }, [fetchData, checkChatHealth]);

  useEffect(() => {
    const interval = setInterval(() => {
      void fetchData();
      void checkChatHealth();
    }, 30000);

    return () => clearInterval(interval);
  }, [fetchData, checkChatHealth]);

  const handleApprovePayment = async (submissionId: string) => {
    setApprovingId(submissionId);
    try {
      const { data, error } = await supabase.rpc('admin_approve_payment', { p_submission_id: submissionId });
      if (error) throw error;
      const result = data as any;
      if (result?.error) throw new Error(result.error);
      const planLabel = result.plan === 'aeterna' ? 'Aeterna' : 'Pro';
      toast({ title: `👑 ${planLabel} Activated!`, description: `User ${result.user_name} has been upgraded to ${planLabel} successfully.` });
      void fetchData();
    } catch (err) {
      console.error('Approve error:', err);
      toast({ title: 'Failed to approve', description: 'Please try again.', variant: 'destructive' });
    } finally {
      setApprovingId(null);
    }
  };

  const handleRejectPayment = async (submissionId: string, isFraud: boolean) => {
    setRejectingId(submissionId);
    try {
      const { data, error } = await supabase.rpc('admin_reject_payment', {
        p_submission_id: submissionId,
        p_is_fraud: isFraud,
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      toast({
        title: isFraud ? '🚫 Fraud Flagged!' : '❌ Payment Rejected',
        description: isFraud ? 'User has been flagged and sent to the Hall of Shame.' : 'Payment has been rejected.',
      });
      void fetchData();
    } catch (err) {
      console.error('Reject error:', err);
      toast({ title: 'Failed to reject', description: 'Please try again.', variant: 'destructive' });
    } finally {
      setRejectingId(null);
    }
  };

  const handleUnfraudUser = async (userId: string) => {
    setUnfraudingId(userId);
    try {
      const { data, error } = await supabase.rpc('admin_unfraud_user', { p_user_id: userId });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      toast({ title: '✅ User Restored', description: 'Fraud flag removed. User can access the app again.' });
      void fetchData();
    } catch (err) {
      console.error('Unfraud error:', err);
      toast({ title: 'Failed to restore user', description: 'Please try again.', variant: 'destructive' });
    } finally {
      setUnfraudingId(null);
    }
  };

  const handleApproveTopUp = async (submissionId: string) => {
    setApprovingTopUpId(submissionId);
    try {
      const { data, error } = await supabase.rpc('admin_approve_topup', { p_submission_id: submissionId });
      if (error) throw error;
      const result = data as any;
      if (result?.error) throw new Error(result.error);
      toast({ title: '🎬 Top-Up Approved!', description: `User ${result.user_name} has been granted +${result.credits_added} video credits successfully.` });
      void fetchData();
    } catch (err) {
      console.error('Top-up approve error:', err);
      toast({ title: 'Failed to approve top-up', description: 'Please try again.', variant: 'destructive' });
    } finally {
      setApprovingTopUpId(null);
    }
  };

  const refreshAll = async () => {
    await Promise.all([fetchData(), checkChatHealth()]);
  };

  const pendingProPayments = payments.filter((payment) => payment.status === 'pending' && (payment.amount === 599 || payment.amount === 1199 || payment.amount === 400));
  const pendingTopUps = payments.filter((payment) => payment.status === 'pending' && (payment.amount === 149 || payment.amount === 299));
  const fraudCount = fraudUsers.length;

  const statCards = [
    { icon: Users, label: 'Total Users', value: stats?.total_users ?? 0, iconClassName: 'text-foreground' },
    { icon: MessageSquare, label: 'Conversations', value: stats?.total_conversations ?? 0, iconClassName: 'text-primary' },
    { icon: BarChart3, label: 'Messages', value: stats?.total_messages ?? 0, iconClassName: 'text-foreground' },
    { icon: Activity, label: 'Active Today', value: stats?.active_today ?? 0, iconClassName: 'text-primary', accent: true },
  ];

  const tabs = [
    { id: 'users' as const, label: 'Users', icon: Users },
    { id: 'chats' as const, label: `Chats${conversations.length ? ` (${conversations.length})` : ''}`, icon: MessagesSquare },
    { id: 'payments' as const, label: `Pro${pendingProPayments.length ? ` (${pendingProPayments.length})` : ''}`, icon: CreditCard },
    { id: 'topups' as const, label: `Top-Ups${pendingTopUps.length ? ` (${pendingTopUps.length})` : ''}`, icon: Video },
    { id: 'fraud' as const, label: `Fraud${fraudCount ? ` (${fraudCount})` : ''}`, icon: AlertTriangle },
    { id: 'analytics' as const, label: 'Analytics', icon: TrendingUp },
  ];

  const filteredConversations = useMemo(() => {
    const query = conversationSearch.trim().toLowerCase();

    if (!query) {
      return conversations;
    }

    return conversations.filter((conversation) => {
      const haystack = [
        conversation.title,
        conversation.user_name,
        conversation.user_email,
        conversation.last_message,
        ...conversation.messages.map((message) => message.content),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [conversationSearch, conversations]);

  useEffect(() => {
    if (!filteredConversations.length) {
      setSelectedConversation(null);
      return;
    }

    setSelectedConversation((current) => {
      if (!current) return filteredConversations[0];
      return filteredConversations.find((conversation) => conversation.id === current.id) || filteredConversations[0];
    });
  }, [filteredConversations]);

  // Lazy-load full messages for the selected conversation
  useEffect(() => {
    if (!selectedConversation || selectedConversation.messages.length > 0) return;
    let cancelled = false;
    setLoadingDetail(true);
    (async () => {
      try {
        const { data, error } = await supabase.rpc('admin_get_conversation_detail', { p_id: selectedConversation.id } as any);
        if (error) throw error;
        if (cancelled || !data) return;
        const detail = data as any;
        const messages = isMessageArray(detail.messages) ? detail.messages : [];
        setSelectedConversation((current) => current && current.id === selectedConversation.id ? { ...current, messages } : current);
        setConversations((prev) => prev.map((c) => c.id === selectedConversation.id ? { ...c, messages } : c));
      } catch (err) {
        console.error('Failed to load conversation detail', err);
        toast({ title: 'Could not load conversation', description: err instanceof Error ? err.message : 'Try again.', variant: 'destructive' });
      } finally {
        if (!cancelled) setLoadingDetail(false);
      }
    })();
    return () => { cancelled = true; };
  }, [selectedConversation, toast]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
            <Loader2 className="w-7 h-7 animate-spin text-primary" />
          </div>
          <p className="text-sm text-muted-foreground">Loading admin panel...</p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <motion.div
          className="absolute w-[600px] h-[600px] rounded-full blur-[150px] opacity-[0.07] dark:opacity-[0.12]"
          style={{ background: 'radial-gradient(circle, hsl(var(--primary)) 0%, transparent 70%)', top: '-15%', right: '-10%' }}
          animate={{ x: [0, 50, 0], y: [0, -30, 0] }}
          transition={{ duration: 25, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute w-[500px] h-[500px] rounded-full blur-[120px] opacity-[0.05] dark:opacity-[0.08]"
          style={{ background: 'radial-gradient(circle, hsl(var(--primary-glow)) 0%, transparent 70%)', bottom: '-10%', left: '-10%' }}
        />
        <div className="absolute inset-0 opacity-[0.02] dark:opacity-[0.04]" style={{ backgroundImage: 'linear-gradient(hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)', backgroundSize: '60px 60px' }} />
      </div>

      <header className="border-b border-border/40 bg-background/60 backdrop-blur-2xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate('/chat')} className="rounded-xl h-9 w-9">
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
                <Shield className="w-4.5 h-4.5 text-primary" />
              </div>
              <div>
                <h1 className="text-base font-bold bg-gradient-primary bg-clip-text text-transparent">Admin Panel</h1>
                <p className="text-[10px] text-muted-foreground">Powered by Sanpreet Singh</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button variant="ghost" size="sm" onClick={refreshAll} disabled={refreshing || checkingHealth} className="rounded-xl h-8 text-xs gap-1.5">
              <RefreshCw className={cn('w-3.5 h-3.5', (refreshing || checkingHealth) && 'animate-spin')} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={signOut} className="rounded-xl h-8 text-xs">Sign Out</Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5 relative z-10">
        <Alert className={cn(
          'border backdrop-blur-xl bg-card/70',
          chatHealth.ok ? 'border-primary/30' : 'border-destructive/30'
        )}>
          {chatHealth.ok ? <Wifi className="h-4 w-4 text-primary" /> : <WifiOff className="h-4 w-4 text-destructive" />}
          <AlertTitle className="flex items-center gap-2 text-sm">
            <HeartPulse className={cn('h-4 w-4', chatHealth.ok ? 'text-primary' : 'text-destructive')} />
            {chatHealth.label}
            <Badge variant={chatHealth.ok ? 'secondary' : 'destructive'} className="text-[10px]">
              {chatHealth.ok ? 'Healthy' : 'Down'}
            </Badge>
          </AlertTitle>
          <AlertDescription className="flex flex-col gap-1.5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <span>{chatHealth.detail}</span>
            <span>
              {chatHealth.checkedAt
                ? `Last checked ${formatDistanceToNow(new Date(chatHealth.checkedAt), { addSuffix: true })}`
                : 'Waiting for first result'}
            </span>
          </AlertDescription>
        </Alert>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {statCards.map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className={cn(
                'rounded-2xl border border-border/20 bg-card/40 dark:bg-card/30 backdrop-blur-xl p-4 hover:border-primary/20 hover:shadow-[0_0_30px_hsl(var(--primary)/0.08)] transition-all duration-300',
                stat.accent && 'border-primary/20 bg-primary/5'
              )}
            >
              <div className="flex items-center gap-3">
                <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', stat.accent ? 'bg-primary/10' : 'bg-muted/50')}>
                  <stat.icon className={cn('w-5 h-5', stat.iconClassName)} />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stat.value.toLocaleString()}</p>
                  <p className="text-[11px] text-muted-foreground">{stat.label}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="flex gap-1 p-1 rounded-xl bg-muted/50 w-fit overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium transition-all whitespace-nowrap',
                activeTab === tab.id ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <tab.icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'users' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border/30">
              <h3 className="text-sm font-semibold">Recent Signups</h3>
              <p className="text-[11px] text-muted-foreground">Last 10 users</p>
            </div>
            <div className="p-3 space-y-1">
              {stats?.recent_signups?.map((user, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-muted/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                      {(user.full_name || 'U')[0].toUpperCase()}
                    </div>
                    <div>
                      <p className="text-[13px] font-medium">{user.full_name || 'Unknown'}</p>
                      <p className="text-[11px] text-muted-foreground">{user.email}</p>
                    </div>
                  </div>
                  <span className="text-[10px] text-muted-foreground">{format(new Date(user.created_at), 'MMM d, yyyy')}</span>
                </motion.div>
              )) || (
                <p className="text-xs text-muted-foreground text-center py-12">No users yet</p>
              )}
            </div>
          </motion.div>
        )}

        {activeTab === 'chats' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
            <div className="rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border/30 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold">User Conversations</h3>
                  <p className="text-[11px] text-muted-foreground">Search every saved conversation and open the full thread.</p>
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={conversationSearch}
                    onChange={(event) => setConversationSearch(event.target.value)}
                    placeholder="Search by title, email, or message…"
                    className="pl-9"
                  />
                </div>
              </div>
              <ScrollArea className="h-[560px]">
                <div className="p-2 space-y-2">
                  {filteredConversations.length === 0 ? (
                    <div className="px-4 py-10 text-center">
                      <MessagesSquare className="mx-auto h-8 w-8 text-muted-foreground" />
                      <p className="mt-3 text-sm font-medium">No conversations found</p>
                      <p className="text-xs text-muted-foreground">Try a different search or refresh the panel.</p>
                    </div>
                  ) : filteredConversations.map((conversation) => {
                    const isSelected = selectedConversation?.id === conversation.id;
                    return (
                      <button
                        key={conversation.id}
                        onClick={() => setSelectedConversation(conversation)}
                        className={cn(
                          'w-full rounded-xl border px-3 py-3 text-left transition-all',
                          isSelected
                            ? 'border-primary/30 bg-primary/5 shadow-[0_0_24px_hsl(var(--primary)/0.12)]'
                            : 'border-border/30 bg-background/40 hover:border-primary/20 hover:bg-muted/30'
                        )}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{conversation.title}</p>
                            <p className="truncate text-[11px] text-muted-foreground">{conversation.user_name || 'Unknown'} • {conversation.user_email || 'No email'}</p>
                          </div>
                          <Badge variant="outline" className="text-[10px]">{conversation.message_count}</Badge>
                        </div>
                        <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{conversation.last_message || 'No preview available.'}</p>
                        <div className="mt-3 flex items-center justify-between text-[10px] text-muted-foreground">
                          <span>{formatDistanceToNow(new Date(conversation.updated_at), { addSuffix: true })}</span>
                          <span>{format(new Date(conversation.updated_at), 'MMM d, HH:mm')}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </ScrollArea>
            </div>

            <div className="rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl overflow-hidden min-h-[560px] flex flex-col">
              {!selectedConversation ? (
                <div className="flex flex-1 items-center justify-center p-6">
                  <div className="text-center max-w-sm">
                    <Eye className="mx-auto h-8 w-8 text-muted-foreground" />
                    <p className="mt-3 text-sm font-medium">Pick a conversation</p>
                    <p className="text-xs text-muted-foreground">Select a row on the left to inspect the full conversation.</p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="border-b border-border/30 px-4 py-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-2 min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-[10px]">{selectedConversation.message_count} messages</Badge>
                        <Badge variant="outline" className="text-[10px]">{selectedConversation.conversation_id.slice(0, 8)}</Badge>
                      </div>
                      <div>
                        <h3 className="truncate text-base font-semibold">{selectedConversation.title}</h3>
                        <p className="truncate text-xs text-muted-foreground">{selectedConversation.user_name || 'Unknown'} • {selectedConversation.user_email || 'No email'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      <span>{format(new Date(selectedConversation.updated_at), 'MMM d, yyyy • HH:mm')}</span>
                    </div>
                  </div>

                  <ScrollArea className="flex-1 h-[420px]">
                    <div className="p-4 space-y-3">
                      {loadingDetail ? (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading messages…</div>
                      ) : selectedConversation.messages.length === 0 ? (
                        <div className="rounded-xl border border-border/30 bg-background/40 p-4 text-sm text-muted-foreground">
                          This conversation has no saved messages.
                        </div>
                      ) : selectedConversation.messages.map((message) => (
                        <div
                          key={message.id}
                          className={cn(
                            'rounded-2xl border p-4 max-w-[90%] shadow-sm',
                            message.role === 'assistant'
                              ? 'mr-auto border-border/40 bg-background/70'
                              : 'ml-auto border-primary/20 bg-primary/10'
                          )}
                        >
                          <div className="mb-2 flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                            {message.role === 'assistant' ? <Bot className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
                            <span>{message.role === 'assistant' ? 'Assistant' : 'User'}</span>
                            <span>•</span>
                            <span>{format(new Date(message.timestamp), 'MMM d, HH:mm')}</span>
                          </div>
                          <p className="whitespace-pre-wrap break-words text-sm leading-6">{message.content}</p>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>

                  <div className="border-t border-border/30 p-4 bg-background/30">
                    <p className="mb-2 text-xs font-medium">Last message preview</p>
                    <Textarea value={selectedConversation.last_message || ''} readOnly className="min-h-[96px] resize-none" />
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}

        {activeTab === 'payments' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <div className="rounded-2xl border border-primary/20 bg-card/60 backdrop-blur-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border/30 flex items-center gap-2">
                <Crown className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-semibold">Pending Pro Subscriptions</h3>
                <Badge variant="secondary" className="ml-auto text-[10px]">{pendingProPayments.length}</Badge>
              </div>
              <div className="p-3 space-y-2">
                {pendingProPayments.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-8">No pending pro subscriptions</p>
                ) : pendingProPayments.map((payment) => (
                  <motion.div
                    key={payment.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3 rounded-xl bg-background/50 border border-border/30"
                  >
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-sm font-bold text-primary flex-shrink-0">
                      {(payment.user_name || 'U')[0].toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold truncate">{payment.user_name}</p>
                      <p className="text-[11px] text-muted-foreground">{payment.user_email}</p>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <Badge variant="outline" className="text-[10px] h-5 font-mono">UTR: {payment.transaction_id}</Badge>
                        <span className="text-[10px] text-muted-foreground">₹{payment.amount}</span>
                        <span className="text-[10px] text-muted-foreground">{format(new Date(payment.created_at), 'MMM d, HH:mm')}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {payment.screenshot_url && (
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" asChild>
                          <a href={payment.screenshot_url} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </Button>
                      )}
                      <Button
                        size="sm"
                        onClick={() => handleApprovePayment(payment.id)}
                        disabled={approvingId === payment.id || rejectingId === payment.id}
                        className="rounded-lg h-8 text-xs gap-1"
                      >
                        {approvingId === payment.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRejectPayment(payment.id, false)}
                        disabled={approvingId === payment.id || rejectingId === payment.id}
                        className="rounded-lg h-8 text-xs gap-1 border-destructive/30 text-destructive hover:bg-destructive/10"
                      >
                        {rejectingId === payment.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <XCircle className="w-3 h-3" />}
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRejectPayment(payment.id, true)}
                        disabled={approvingId === payment.id || rejectingId === payment.id}
                        className="rounded-lg h-8 text-xs gap-1 border-destructive/30 text-destructive hover:bg-destructive/10"
                      >
                        <AlertTriangle className="w-3 h-3" />
                        Fraud
                      </Button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border/30">
                <h3 className="text-sm font-semibold">All Payment History</h3>
                <p className="text-[11px] text-muted-foreground">{payments.length} total</p>
              </div>
              <ScrollArea className="max-h-[400px]">
                <div className="p-3 space-y-1">
                  {payments.filter((payment) => payment.status !== 'pending').map((payment) => (
                    <div key={payment.id} className="flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          'w-8 h-8 rounded-lg flex items-center justify-center',
                          payment.status === 'approved' ? 'bg-primary/10' : payment.is_fraudulent ? 'bg-destructive/10' : 'bg-muted'
                        )}>
                          {payment.status === 'approved' ? (
                            <CheckCircle2 className="w-4 h-4 text-primary" />
                          ) : payment.is_fraudulent ? (
                            <AlertTriangle className="w-4 h-4 text-destructive" />
                          ) : (
                            <XCircle className="w-4 h-4 text-muted-foreground" />
                          )}
                        </div>
                        <div>
                          <p className="text-[13px] font-medium flex items-center gap-1.5">
                            {payment.user_name}
                            {payment.is_fraudulent && <Badge variant="destructive" className="text-[9px] h-4 px-1">FRAUD</Badge>}
                          </p>
                          <p className="text-[11px] text-muted-foreground">{payment.user_email}</p>
                          <p className="text-[10px] text-muted-foreground font-mono">UTR: {payment.transaction_id}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-[12px] font-medium">₹{payment.amount}</p>
                        <p className="text-[10px] text-muted-foreground">{format(new Date(payment.created_at), 'MMM d')}</p>
                      </div>
                    </div>
                  ))}
                  {payments.filter((payment) => payment.status !== 'pending').length === 0 && (
                    <p className="text-xs text-muted-foreground text-center py-8">No processed payments yet</p>
                  )}
                </div>
              </ScrollArea>
            </div>
          </motion.div>
        )}

        {activeTab === 'topups' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <div className="rounded-2xl border border-primary/20 bg-card/60 backdrop-blur-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border/30 flex items-center gap-2">
                <Video className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-semibold">Pending Refill Top-Ups</h3>
                <Badge variant="secondary" className="ml-auto text-[10px]">{pendingTopUps.length}</Badge>
              </div>
              <div className="p-3 space-y-2">
                {pendingTopUps.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-8">No pending top-ups</p>
                ) : pendingTopUps.map((payment) => (
                  <motion.div
                    key={payment.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3 rounded-xl bg-background/50 border border-border/30"
                  >
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-sm font-bold text-primary flex-shrink-0">
                      {(payment.user_name || 'U')[0].toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold truncate">{payment.user_name}</p>
                      <p className="text-[11px] text-muted-foreground">{payment.user_email}</p>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <Badge variant="outline" className="text-[10px] h-5 font-mono">UTR: {payment.transaction_id}</Badge>
                        <span className="text-[10px] font-bold text-primary">₹{payment.amount} Top-Up ({payment.amount === 149 ? '2 clips' : '5 clips'})</span>
                        <span className="text-[10px] text-muted-foreground">{format(new Date(payment.created_at), 'MMM d, HH:mm')}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {payment.screenshot_url && (
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" asChild>
                          <a href={payment.screenshot_url} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </Button>
                      )}
                      <Button
                        size="sm"
                        onClick={() => handleApproveTopUp(payment.id)}
                        disabled={approvingTopUpId === payment.id || rejectingId === payment.id}
                        className="rounded-lg h-8 text-xs gap-1"
                      >
                        {approvingTopUpId === payment.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                        +{payment.amount === 149 ? '2' : '5'} Credits
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRejectPayment(payment.id, false)}
                        disabled={approvingTopUpId === payment.id || rejectingId === payment.id}
                        className="rounded-lg h-8 text-xs gap-1 border-destructive/30 text-destructive hover:bg-destructive/10"
                      >
                        <XCircle className="w-3 h-3" />
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRejectPayment(payment.id, true)}
                        disabled={approvingTopUpId === payment.id || rejectingId === payment.id}
                        className="rounded-lg h-8 text-xs gap-1 border-destructive/30 text-destructive hover:bg-destructive/10"
                      >
                        <AlertTriangle className="w-3 h-3" />
                        Fraud
                      </Button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border/30">
                <h3 className="text-sm font-semibold">Top-Up History</h3>
              </div>
              <ScrollArea className="max-h-[300px]">
                <div className="p-3 space-y-1">
                  {payments.filter((payment) => (payment.amount === 149 || payment.amount === 299) && payment.status !== 'pending').map((payment) => (
                    <div key={payment.id} className="flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', payment.status === 'approved' ? 'bg-primary/10' : 'bg-destructive/10')}>
                          {payment.status === 'approved' ? <CheckCircle2 className="w-4 h-4 text-primary" /> : <XCircle className="w-4 h-4 text-destructive" />}
                        </div>
                        <div>
                          <p className="text-[13px] font-medium">{payment.user_name}</p>
                          <p className="text-[10px] text-muted-foreground font-mono">UTR: {payment.transaction_id}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-[12px] font-medium text-primary">₹{payment.amount}</p>
                        <p className="text-[10px] text-muted-foreground">{format(new Date(payment.created_at), 'MMM d')}</p>
                      </div>
                    </div>
                  ))}
                  {payments.filter((payment) => (payment.amount === 149 || payment.amount === 299) && payment.status !== 'pending').length === 0 && (
                    <p className="text-xs text-muted-foreground text-center py-8">No processed top-ups</p>
                  )}
                </div>
              </ScrollArea>
            </div>
          </motion.div>
        )}

        {activeTab === 'fraud' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-2xl border border-destructive/20 bg-card/60 backdrop-blur-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border/30 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-destructive" />
              <h3 className="text-sm font-semibold">Fraud-Flagged Users</h3>
              <Badge variant="destructive" className="ml-auto text-[10px]">{fraudCount}</Badge>
            </div>
            <div className="p-3 space-y-2">
              {fraudUsers.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-8">No fraud-flagged users 🎉</p>
              ) : fraudUsers.map((user: any) => (
                <motion.div
                  key={user.user_id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl bg-destructive/5 border border-destructive/20"
                >
                  <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5 text-destructive" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold truncate">{user.full_name || 'Unknown'}</p>
                    <p className="text-[11px] text-muted-foreground">{user.email}</p>
                    <p className="text-[10px] text-muted-foreground font-mono">Last UTR: {user.transaction_id}</p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => handleUnfraudUser(user.user_id)}
                    disabled={unfraudingId === user.user_id}
                    className="rounded-lg h-8 text-xs gap-1"
                  >
                    {unfraudingId === user.user_id ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                    Restore
                  </Button>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

        {activeTab === 'analytics' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border/30">
              <h3 className="text-sm font-semibold">Conversations by Day</h3>
              <p className="text-[11px] text-muted-foreground">Last 30 days</p>
            </div>
            <div className="p-4 space-y-2">
              {stats?.conversations_by_day?.map((day, i) => {
                const maxCount = Math.max(...(stats.conversations_by_day?.map((entry) => entry.count) || [1]));
                return (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, scaleX: 0 }}
                    animate={{ opacity: 1, scaleX: 1 }}
                    transition={{ delay: i * 0.03, duration: 0.4 }}
                    style={{ transformOrigin: 'left' }}
                    className="flex items-center gap-3"
                  >
                    <span className="text-[11px] text-muted-foreground w-16 flex-shrink-0 font-medium">
                      {format(new Date(day.date), 'MMM d')}
                    </span>
                    <div className="flex-1 bg-muted/30 rounded-lg h-7 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-primary/60 to-primary/30 rounded-lg flex items-center justify-end pr-2.5 transition-all"
                        style={{ width: `${Math.max((day.count / maxCount) * 100, 8)}%` }}
                      >
                        <span className="text-[10px] font-bold text-primary-foreground">{day.count}</span>
                      </div>
                    </div>
                  </motion.div>
                );
              }) || (
                <div className="space-y-2">
                  <Skeleton className="h-7 w-full" />
                  <Skeleton className="h-7 w-4/5" />
                  <Skeleton className="h-7 w-3/5" />
                </div>
              )}
            </div>
          </motion.div>
        )}
      </main>
    </div>
  );
};

export default AdminPanel;
