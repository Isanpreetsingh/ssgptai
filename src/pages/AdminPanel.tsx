import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import {
  ArrowLeft,
  Users,
  MessageSquare,
  Activity,
  BarChart3,
  RefreshCw,
  Loader2,
  Eye,
  Shield,
  TrendingUp,
  CreditCard,
  CheckCircle2,
  XCircle,
  Crown,
  ExternalLink,
  AlertTriangle,
  Video,
} from 'lucide-react';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

interface UserStats {
  total_users: number;
  total_conversations: number;
  total_messages: number;
  active_today: number;
  recent_signups: { full_name: string; email: string; created_at: string }[] | null;
  conversations_by_day: { date: string; count: number }[] | null;
}

interface ConversationEntry {
  id: string;
  conversation_id: string;
  title: string;
  last_message: string | null;
  messages: any[];
  created_at: string;
  updated_at: string;
  user_name: string;
  user_email: string;
  message_count: number;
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

const AdminPanel: React.FC = () => {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { toast } = useToast();
  const [stats, setStats] = useState<UserStats | null>(null);
  const [conversations, setConversations] = useState<ConversationEntry[]>([]);
  const [payments, setPayments] = useState<PaymentSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedConversation, setSelectedConversation] = useState<ConversationEntry | null>(null);
  const [activeTab, setActiveTab] = useState<'conversations' | 'users' | 'analytics' | 'payments' | 'topups' | 'fraud'>('conversations');
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [fraudUsers, setFraudUsers] = useState<any[]>([]);
  const [unfraudingId, setUnfraudingId] = useState<string | null>(null);
  const [approvingTopUpId, setApprovingTopUpId] = useState<string | null>(null);
  const [convSearch, setConvSearch] = useState('');
  const [selectedConvUser, setSelectedConvUser] = useState<{ name: string; email: string; convs: ConversationEntry[] } | null>(null);

  // Group conversations by user
  const convUserMap = React.useMemo(() => {
    const map = new Map<string, { name: string; email: string; convs: ConversationEntry[] }>();
    conversations.forEach(c => {
      const key = c.user_email || c.user_name;
      if (!map.has(key)) map.set(key, { name: c.user_name, email: c.user_email, convs: [] });
      map.get(key)!.convs.push(c);
    });
    return Array.from(map.values());
  }, [conversations]);

  const filteredConvUsers = React.useMemo(() => {
    if (!convSearch.trim()) return convUserMap;
    const q = convSearch.toLowerCase();
    return convUserMap.filter(u => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
  }, [convUserMap, convSearch]);

  const fetchData = useCallback(async () => {
    setRefreshing(true);
    try {
      const [statsResult, convsResult, paymentsResult] = await Promise.all([
        supabase.rpc('admin_get_user_stats'),
        supabase.rpc('admin_get_conversations_with_users'),
        supabase.from('payment_submissions').select('*').order('created_at', { ascending: false }),
      ]);

      if (statsResult.data) setStats(statsResult.data as unknown as UserStats);
      if (convsResult.error) {
        console.error('Conv fetch error:', convsResult.error);
      }
      const convsData = convsResult.data;
      setConversations(Array.isArray(convsData) ? (convsData as unknown as ConversationEntry[]) : []);
      
      if (paymentsResult.data) {
        const userIds = [...new Set(paymentsResult.data.map(p => p.user_id))];
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, full_name, email')
          .in('user_id', userIds);
        
        const profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);
        const enriched = paymentsResult.data.map(p => ({
          ...p,
          user_name: profileMap.get(p.user_id)?.full_name || 'Unknown',
          user_email: profileMap.get(p.user_id)?.email || '',
        }));
        setPayments(enriched);
      }
      // Fetch fraud users
      const fraudResult = await supabase.rpc('admin_get_fraud_users');
      if (fraudResult.data) setFraudUsers((fraudResult.data as any) || []);
    } catch (err) {
      console.error('Admin fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);
  useEffect(() => {
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const handleApprovePayment = async (submissionId: string) => {
    setApprovingId(submissionId);
    try {
      const { data, error } = await supabase.rpc('admin_approve_payment', { p_submission_id: submissionId });
      if (error) throw error;
      const result = data as any;
      if (result?.error) throw new Error(result.error);
      const planLabel = result.plan === 'aeterna' ? 'Aeterna' : 'Pro';
      toast({ title: `👑 ${planLabel} Activated!`, description: `User ${result.user_name} has been upgraded to ${planLabel} successfully.` });
      fetchData();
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
        p_is_fraud: isFraud 
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      toast({ 
        title: isFraud ? '🚫 Fraud Flagged!' : '❌ Payment Rejected', 
        description: isFraud ? 'User has been flagged and sent to the Hall of Shame.' : 'Payment has been rejected.' 
      });
      fetchData();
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
      fetchData();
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
      fetchData();
    } catch (err) {
      console.error('Top-up approve error:', err);
      toast({ title: 'Failed to approve top-up', description: 'Please try again.', variant: 'destructive' });
    } finally {
      setApprovingTopUpId(null);
    }
  };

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

  const statCards = [
    { icon: Users, label: 'Total Users', value: stats?.total_users ?? 0, color: 'text-blue-500' },
    { icon: MessageSquare, label: 'Conversations', value: stats?.total_conversations ?? 0, color: 'text-primary' },
    { icon: BarChart3, label: 'Messages', value: stats?.total_messages ?? 0, color: 'text-emerald-500' },
    { icon: Activity, label: 'Active Today', value: stats?.active_today ?? 0, color: 'text-amber-500', accent: true },
  ];

  const pendingProPayments = payments.filter(p => p.status === 'pending' && (p.amount === 599 || p.amount === 1199 || p.amount === 400));
  const pendingTopUps = payments.filter(p => p.status === 'pending' && (p.amount === 149 || p.amount === 299));
  

  const fraudCount = fraudUsers.length;
  const tabs = [
    { id: 'conversations' as const, label: 'Chats', icon: MessageSquare },
    { id: 'users' as const, label: 'Users', icon: Users },
    { id: 'payments' as const, label: `Pro${pendingProPayments.length ? ` (${pendingProPayments.length})` : ''}`, icon: CreditCard },
    { id: 'topups' as const, label: `Top-Ups${pendingTopUps.length ? ` (${pendingTopUps.length})` : ''}`, icon: Video },
    { id: 'fraud' as const, label: `Fraud${fraudCount ? ` (${fraudCount})` : ''}`, icon: AlertTriangle },
    { id: 'analytics' as const, label: 'Analytics', icon: TrendingUp },
  ];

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
          style={{ background: 'radial-gradient(circle, hsl(270 80% 62%) 0%, transparent 70%)', bottom: '-10%', left: '-10%' }}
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
            <Button variant="ghost" size="sm" onClick={fetchData} disabled={refreshing} className="rounded-xl h-8 text-xs gap-1.5">
              <RefreshCw className={cn("w-3.5 h-3.5", refreshing && "animate-spin")} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={signOut} className="rounded-xl h-8 text-xs">Sign Out</Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5 relative z-10">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {statCards.map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className={cn(
                "rounded-2xl border border-border/20 bg-card/40 dark:bg-card/30 backdrop-blur-xl p-4 hover:border-primary/20 hover:shadow-[0_0_30px_hsl(var(--primary)/0.08)] transition-all duration-300",
                stat.accent && "border-primary/20 bg-primary/5"
              )}
            >
              <div className="flex items-center gap-3">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", stat.accent ? "bg-primary/10" : "bg-muted/50")}>
                  <stat.icon className={cn("w-5 h-5", stat.color)} />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stat.value.toLocaleString()}</p>
                  <p className="text-[11px] text-muted-foreground">{stat.label}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 rounded-xl bg-muted/50 w-fit overflow-x-auto">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium transition-all whitespace-nowrap",
                activeTab === tab.id ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <tab.icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Conversations - User-centric view with search */}
        {activeTab === 'conversations' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            {/* Search */}
            <div className="rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl p-3">
              <input
                type="text"
                placeholder="Search by user name or email..."
                value={convSearch}
                onChange={(e) => setConvSearch(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-background border border-border/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* User sidebar */}
              <div className="rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-border/30">
                  <h3 className="text-sm font-semibold">Users</h3>
                  <p className="text-[11px] text-muted-foreground">{filteredConvUsers.length} users</p>
                </div>
                <ScrollArea className="h-[500px]">
                  <div className="p-2 space-y-1">
                    {filteredConvUsers.map((u) => (
                      <button
                        key={u.name + u.email}
                        onClick={() => setSelectedConvUser(u)}
                        className={cn(
                          "w-full text-left px-3 py-2.5 rounded-xl transition-all text-sm",
                          selectedConvUser?.email === u.email
                            ? "bg-primary/10 border border-primary/20"
                            : "hover:bg-muted/50 border border-transparent"
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">
                            {(u.name || 'U')[0].toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-[13px] truncate">{u.name}</p>
                            <p className="text-[11px] text-muted-foreground truncate">{u.email}</p>
                          </div>
                        </div>
                        <Badge variant="secondary" className="text-[10px] h-5 rounded-md px-1.5 mt-1">{u.convs.length} chats</Badge>
                      </button>
                    ))}
                    {filteredConvUsers.length === 0 && (
                      <p className="text-xs text-muted-foreground text-center py-12">No users found</p>
                    )}
                  </div>
                </ScrollArea>
              </div>

              {/* Chat thread view */}
              <div className="lg:col-span-2 rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl overflow-hidden">
                {selectedConvUser && !selectedConversation && (
                  <>
                    <div className="px-4 py-3 border-b border-border/30">
                      <h3 className="text-sm font-semibold">{selectedConvUser.name}'s Conversations</h3>
                      <p className="text-[11px] text-muted-foreground">{selectedConvUser.email}</p>
                    </div>
                    <ScrollArea className="h-[500px]">
                      <div className="p-2 space-y-1">
                        {selectedConvUser.convs.map((conv) => (
                          <button key={conv.id} onClick={() => setSelectedConversation(conv)}
                            className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-muted/50 border border-transparent transition-all text-sm">
                            <p className="font-medium text-[13px] truncate">{conv.title}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge variant="secondary" className="text-[10px] h-5 rounded-md px-1.5">{conv.message_count} msgs</Badge>
                              <span className="text-[10px] text-muted-foreground">{format(new Date(conv.updated_at), 'MMM d, HH:mm')}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </ScrollArea>
                  </>
                )}
                {selectedConversation && (
                  <>
                    <div className="px-4 py-3 border-b border-border/30 flex items-center gap-2">
                      <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg" onClick={() => setSelectedConversation(null)}>
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </Button>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold truncate">{selectedConversation.title}</h3>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {selectedConversation.user_name} · {selectedConversation.message_count} messages
                        </p>
                      </div>
                    </div>
                    <ScrollArea className="h-[500px]">
                      <div className="p-4 space-y-3">
                        {selectedConversation?.messages?.map((msg: any, i: number) => (
                          <div key={i} className={cn(
                            "max-w-[85%] px-4 py-3 rounded-2xl text-sm",
                            msg.role === 'user'
                              ? 'bg-primary/10 border border-primary/15 ml-auto rounded-br-md'
                              : 'bg-muted/50 mr-auto rounded-bl-md'
                          )}>
                            <p className="text-[10px] font-semibold text-muted-foreground mb-1.5 flex items-center gap-1.5">
                              {msg.role === 'user' ? '👤 User' : '🤖 SSGPT'}
                              {msg.timestamp && <span className="opacity-60 font-normal">{format(new Date(msg.timestamp), 'HH:mm')}</span>}
                            </p>
                            <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">
                              {msg.content?.substring(0, 800)}{msg.content?.length > 800 ? '...' : ''}
                            </p>
                            {msg.imageUrl && <img src={msg.imageUrl} alt="Generated" className="mt-2 rounded-lg max-w-[200px] border border-border/30" />}
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </>
                )}
                {!selectedConvUser && !selectedConversation && (
                  <div className="flex items-center justify-center h-[540px]">
                    <div className="text-center">
                      <Eye className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
                      <p className="text-xs text-muted-foreground">Select a user to view their conversations</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* Users */}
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

        {/* Payments */}
        {activeTab === 'payments' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            {/* Pending */}
            <div className="rounded-2xl border border-amber-500/20 bg-card/60 backdrop-blur-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border/30 flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-semibold">Pending Pro Subscriptions</h3>
                <Badge variant="secondary" className="ml-auto text-[10px]">{pendingProPayments.length}</Badge>
              </div>
              <div className="p-3 space-y-2">
                {pendingProPayments.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-8">No pending pro subscriptions</p>
                ) : pendingProPayments.map((p) => (
                  <motion.div
                    key={p.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3 rounded-xl bg-background/50 border border-border/30"
                  >
                    <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center text-sm font-bold text-amber-500 flex-shrink-0">
                      {(p.user_name || 'U')[0].toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold truncate">{p.user_name}</p>
                      <p className="text-[11px] text-muted-foreground">{p.user_email}</p>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <Badge variant="outline" className="text-[10px] h-5 font-mono">UTR: {p.transaction_id}</Badge>
                        <span className="text-[10px] text-muted-foreground">₹{p.amount}</span>
                        <span className="text-[10px] text-muted-foreground">{format(new Date(p.created_at), 'MMM d, HH:mm')}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {p.screenshot_url && (
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" asChild>
                          <a href={p.screenshot_url} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </Button>
                      )}
                      <Button
                        size="sm"
                        onClick={() => handleApprovePayment(p.id)}
                        disabled={approvingId === p.id || rejectingId === p.id}
                        className="rounded-lg h-8 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        {approvingId === p.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRejectPayment(p.id, false)}
                        disabled={approvingId === p.id || rejectingId === p.id}
                        className="rounded-lg h-8 text-xs gap-1 border-destructive/30 text-destructive hover:bg-destructive/10"
                      >
                        {rejectingId === p.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <XCircle className="w-3 h-3" />}
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRejectPayment(p.id, true)}
                        disabled={approvingId === p.id || rejectingId === p.id}
                        className="rounded-lg h-8 text-xs gap-1 border-red-500/30 text-red-500 hover:bg-red-500/10"
                      >
                        <AlertTriangle className="w-3 h-3" />
                        Fraud
                      </Button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* History */}
            <div className="rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border/30">
                <h3 className="text-sm font-semibold">All Payment History</h3>
                <p className="text-[11px] text-muted-foreground">{payments.length} total</p>
              </div>
              <ScrollArea className="max-h-[400px]">
                <div className="p-3 space-y-1">
                  {payments.filter(p => p.status !== 'pending').map((p) => (
                    <div key={p.id} className="flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-8 h-8 rounded-lg flex items-center justify-center",
                          p.status === 'approved' ? 'bg-emerald-500/10' : p.is_fraudulent ? 'bg-red-500/10' : 'bg-destructive/10'
                        )}>
                          {p.status === 'approved' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                          ) : p.is_fraudulent ? (
                            <AlertTriangle className="w-4 h-4 text-red-500" />
                          ) : (
                            <XCircle className="w-4 h-4 text-destructive" />
                          )}
                        </div>
                        <div>
                          <p className="text-[13px] font-medium flex items-center gap-1.5">
                            {p.user_name}
                            {p.is_fraudulent && <Badge variant="destructive" className="text-[9px] h-4 px-1">FRAUD</Badge>}
                          </p>
                          <p className="text-[11px] text-muted-foreground">{p.user_email}</p>
                          <p className="text-[10px] text-muted-foreground font-mono">UTR: {p.transaction_id}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-[12px] font-medium">₹{p.amount}</p>
                        <p className="text-[10px] text-muted-foreground">{format(new Date(p.created_at), 'MMM d')}</p>
                      </div>
                    </div>
                  ))}
                  {payments.filter(p => p.status !== 'pending').length === 0 && (
                    <p className="text-xs text-muted-foreground text-center py-8">No processed payments yet</p>
                  )}
                </div>
              </ScrollArea>
            </div>
          </motion.div>
        )}

        {/* Top-Ups */}
        {activeTab === 'topups' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <div className="rounded-2xl border border-purple-500/20 bg-card/60 backdrop-blur-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border/30 flex items-center gap-2">
                <Video className="w-4 h-4 text-purple-500" />
                <h3 className="text-sm font-semibold">Pending Refill Top-Ups</h3>
                <Badge variant="secondary" className="ml-auto text-[10px]">{pendingTopUps.length}</Badge>
              </div>
              <div className="p-3 space-y-2">
                {pendingTopUps.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-8">No pending top-ups</p>
                ) : pendingTopUps.map((p) => (
                  <motion.div
                    key={p.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3 rounded-xl bg-background/50 border border-border/30"
                  >
                    <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center text-sm font-bold text-purple-500 flex-shrink-0">
                      {(p.user_name || 'U')[0].toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold truncate">{p.user_name}</p>
                      <p className="text-[11px] text-muted-foreground">{p.user_email}</p>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <Badge variant="outline" className="text-[10px] h-5 font-mono">UTR: {p.transaction_id}</Badge>
                        <span className="text-[10px] font-bold text-purple-500">₹{p.amount} Top-Up ({p.amount === 149 ? '2 clips' : '5 clips'})</span>
                        <span className="text-[10px] text-muted-foreground">{format(new Date(p.created_at), 'MMM d, HH:mm')}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {p.screenshot_url && (
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" asChild>
                          <a href={p.screenshot_url} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </Button>
                      )}
                      <Button
                        size="sm"
                        onClick={() => handleApproveTopUp(p.id)}
                        disabled={approvingTopUpId === p.id || rejectingId === p.id}
                        className="rounded-lg h-8 text-xs gap-1 bg-purple-600 hover:bg-purple-700 text-white"
                      >
                        {approvingTopUpId === p.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                        +{p.amount === 149 ? '2' : '5'} Credits
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRejectPayment(p.id, false)}
                        disabled={approvingTopUpId === p.id || rejectingId === p.id}
                        className="rounded-lg h-8 text-xs gap-1 border-destructive/30 text-destructive hover:bg-destructive/10"
                      >
                        <XCircle className="w-3 h-3" />
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRejectPayment(p.id, true)}
                        disabled={approvingTopUpId === p.id || rejectingId === p.id}
                        className="rounded-lg h-8 text-xs gap-1 border-red-500/30 text-red-500 hover:bg-red-500/10"
                      >
                        <AlertTriangle className="w-3 h-3" />
                        Fraud
                      </Button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Top-Up History */}
            <div className="rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-border/30">
                <h3 className="text-sm font-semibold">Top-Up History</h3>
              </div>
              <ScrollArea className="max-h-[300px]">
                <div className="p-3 space-y-1">
                  {payments.filter(p => (p.amount === 149 || p.amount === 299) && p.status !== 'pending').map((p) => (
                    <div key={p.id} className="flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", p.status === 'approved' ? 'bg-emerald-500/10' : 'bg-destructive/10')}>
                          {p.status === 'approved' ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <XCircle className="w-4 h-4 text-destructive" />}
                        </div>
                        <div>
                          <p className="text-[13px] font-medium">{p.user_name}</p>
                          <p className="text-[10px] text-muted-foreground font-mono">UTR: {p.transaction_id}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-[12px] font-medium text-purple-500">₹{p.amount}</p>
                        <p className="text-[10px] text-muted-foreground">{format(new Date(p.created_at), 'MMM d')}</p>
                      </div>
                    </div>
                  ))}
                  {payments.filter(p => (p.amount === 149 || p.amount === 299) && p.status !== 'pending').length === 0 && (
                    <p className="text-xs text-muted-foreground text-center py-8">No processed top-ups</p>
                  )}
                </div>
              </ScrollArea>
            </div>
          </motion.div>
        )}


        {activeTab === 'fraud' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-2xl border border-red-500/20 bg-card/60 backdrop-blur-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border/30 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500" />
              <h3 className="text-sm font-semibold">Fraud-Flagged Users</h3>
              <Badge variant="destructive" className="ml-auto text-[10px]">{fraudCount}</Badge>
            </div>
            <div className="p-3 space-y-2">
              {fraudUsers.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-8">No fraud-flagged users 🎉</p>
              ) : fraudUsers.map((u: any) => (
                <motion.div
                  key={u.user_id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl bg-red-500/5 border border-red-500/20"
                >
                  <div className="w-10 h-10 rounded-lg bg-red-500/10 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5 text-red-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold truncate">{u.full_name || 'Unknown'}</p>
                    <p className="text-[11px] text-muted-foreground">{u.email}</p>
                    <p className="text-[10px] text-muted-foreground font-mono">Last UTR: {u.transaction_id}</p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => handleUnfraudUser(u.user_id)}
                    disabled={unfraudingId === u.user_id}
                    className="rounded-lg h-8 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    {unfraudingId === u.user_id ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                    Restore
                  </Button>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Analytics */}
        {activeTab === 'analytics' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border/30">
              <h3 className="text-sm font-semibold">Conversations by Day</h3>
              <p className="text-[11px] text-muted-foreground">Last 30 days</p>
            </div>
            <div className="p-4 space-y-2">
              {stats?.conversations_by_day?.map((day, i) => {
                const maxCount = Math.max(...(stats.conversations_by_day?.map(d => d.count) || [1]));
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
                <p className="text-xs text-muted-foreground text-center py-12">No data yet</p>
              )}
            </div>
          </motion.div>
        )}
      </main>
    </div>
  );
};

export default AdminPanel;
