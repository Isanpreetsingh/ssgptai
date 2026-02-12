import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
  Trash2,
  Eye,
} from 'lucide-react';
import { format } from 'date-fns';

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

const AdminPanel: React.FC = () => {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const [stats, setStats] = useState<UserStats | null>(null);
  const [conversations, setConversations] = useState<ConversationEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedConversation, setSelectedConversation] = useState<ConversationEntry | null>(null);

  const fetchData = useCallback(async () => {
    setRefreshing(true);
    try {
      const [statsResult, convsResult] = await Promise.all([
        supabase.rpc('admin_get_user_stats'),
        supabase.rpc('admin_get_conversations_with_users'),
      ]);

      if (statsResult.data) setStats(statsResult.data as unknown as UserStats);
      if (convsResult.data) setConversations((convsResult.data as unknown as ConversationEntry[]) || []);
    } catch (err) {
      console.error('Admin fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Auto-refresh every 30s for live monitoring
  useEffect(() => {
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [fetchData]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
          <p className="text-muted-foreground">Loading admin panel...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-background/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate('/')}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
                SSGPT Admin Panel
              </h1>
              <p className="text-xs text-muted-foreground">System Overview & Management</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchData} disabled={refreshing}>
              <RefreshCw className={`w-4 h-4 mr-1 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={signOut}>
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={Users} label="Total Users" value={stats?.total_users ?? 0} />
          <StatCard icon={MessageSquare} label="Total Conversations" value={stats?.total_conversations ?? 0} />
          <StatCard icon={BarChart3} label="Total Messages" value={stats?.total_messages ?? 0} />
          <StatCard icon={Activity} label="Active Today" value={stats?.active_today ?? 0} accent />
        </div>

        {/* Tabs */}
        <Tabs defaultValue="conversations" className="space-y-4">
          <TabsList className="grid w-full grid-cols-3 max-w-md">
            <TabsTrigger value="conversations">Chat Monitor</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          {/* Live Chat Monitor */}
          <TabsContent value="conversations" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Conversation List */}
              <Card className="lg:col-span-1">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">All Conversations</CardTitle>
                  <CardDescription>{conversations.length} total</CardDescription>
                </CardHeader>
                <ScrollArea className="h-[500px]">
                  <CardContent className="space-y-2 pt-0">
                    {conversations.map((conv) => (
                      <button
                        key={conv.id}
                        onClick={() => setSelectedConversation(conv)}
                        className={`w-full text-left p-3 rounded-lg border transition-colors ${
                          selectedConversation?.id === conv.id
                            ? 'border-primary bg-accent'
                            : 'border-border hover:bg-muted'
                        }`}
                      >
                        <p className="text-sm font-medium truncate">{conv.title}</p>
                        <p className="text-xs text-muted-foreground truncate">{conv.user_name || conv.user_email}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="secondary" className="text-xs">
                            {conv.message_count} msgs
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(conv.updated_at), 'MMM d, HH:mm')}
                          </span>
                        </div>
                      </button>
                    ))}
                    {conversations.length === 0 && (
                      <p className="text-sm text-muted-foreground text-center py-8">No conversations yet</p>
                    )}
                  </CardContent>
                </ScrollArea>
              </Card>

              {/* Conversation Detail */}
              <Card className="lg:col-span-2">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">
                    {selectedConversation ? selectedConversation.title : 'Select a conversation'}
                  </CardTitle>
                  {selectedConversation && (
                    <CardDescription>
                      {selectedConversation.user_name} ({selectedConversation.user_email}) · {selectedConversation.message_count} messages
                    </CardDescription>
                  )}
                </CardHeader>
                <ScrollArea className="h-[500px]">
                  <CardContent className="space-y-3 pt-0">
                    {selectedConversation?.messages?.map((msg: any, i: number) => (
                      <div
                        key={i}
                        className={`p-3 rounded-lg text-sm ${
                          msg.role === 'user'
                            ? 'bg-primary/10 ml-8'
                            : 'bg-muted mr-8'
                        }`}
                      >
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          {msg.role === 'user' ? '👤 User' : '🤖 Assistant'}
                          {msg.timestamp && (
                            <span className="ml-2">{format(new Date(msg.timestamp), 'HH:mm:ss')}</span>
                          )}
                        </p>
                        <p className="whitespace-pre-wrap break-words">{msg.content?.substring(0, 500)}{msg.content?.length > 500 ? '...' : ''}</p>
                      </div>
                    ))}
                    {!selectedConversation && (
                      <p className="text-sm text-muted-foreground text-center py-16">
                        Select a conversation from the left to view messages
                      </p>
                    )}
                  </CardContent>
                </ScrollArea>
              </Card>
            </div>
          </TabsContent>

          {/* Users */}
          <TabsContent value="users">
            <Card>
              <CardHeader>
                <CardTitle>Recent Signups</CardTitle>
                <CardDescription>Last 10 users who joined</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {stats?.recent_signups?.map((user, i) => (
                    <div key={i} className="flex items-center justify-between p-3 rounded-lg border border-border">
                      <div>
                        <p className="text-sm font-medium">{user.full_name || 'Unknown'}</p>
                        <p className="text-xs text-muted-foreground">{user.email}</p>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(user.created_at), 'MMM d, yyyy')}
                      </span>
                    </div>
                  )) || (
                    <p className="text-sm text-muted-foreground text-center py-8">No users yet</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Analytics */}
          <TabsContent value="analytics">
            <Card>
              <CardHeader>
                <CardTitle>Conversations by Day</CardTitle>
                <CardDescription>Last 30 days activity</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {stats?.conversations_by_day?.map((day, i) => {
                    const maxCount = Math.max(...(stats.conversations_by_day?.map(d => d.count) || [1]));
                    return (
                      <div key={i} className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground w-24 flex-shrink-0">
                          {format(new Date(day.date), 'MMM d')}
                        </span>
                        <div className="flex-1 bg-muted rounded-full h-6 overflow-hidden">
                          <div
                            className="h-full bg-primary/80 rounded-full flex items-center justify-end pr-2"
                            style={{ width: `${Math.max((day.count / maxCount) * 100, 10)}%` }}
                          >
                            <span className="text-xs font-medium text-primary-foreground">{day.count}</span>
                          </div>
                        </div>
                      </div>
                    );
                  }) || (
                    <p className="text-sm text-muted-foreground text-center py-8">No data yet</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

const StatCard: React.FC<{
  icon: React.ElementType;
  label: string;
  value: number;
  accent?: boolean;
}> = ({ icon: Icon, label, value, accent }) => (
  <Card className={accent ? 'border-primary/30 bg-primary/5' : ''}>
    <CardContent className="p-4 flex items-center gap-3">
      <div className={`p-2 rounded-lg ${accent ? 'bg-primary/10' : 'bg-muted'}`}>
        <Icon className={`w-5 h-5 ${accent ? 'text-primary' : 'text-muted-foreground'}`} />
      </div>
      <div>
        <p className="text-2xl font-bold">{value.toLocaleString()}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
    </CardContent>
  </Card>
);

export default AdminPanel;
