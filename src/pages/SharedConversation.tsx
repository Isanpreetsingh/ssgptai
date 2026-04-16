import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { ChatMessage } from '@/components/chat/ChatMessage';
import { Button } from '@/components/ui/button';
import { MessageSquare, ArrowLeft, Eye, Calendar, Loader2 } from 'lucide-react';
import { Message } from '@/types/chat';

interface PublicSharedConversation {
  id: string;
  share_id: string;
  title: string;
  messages: Message[];
  created_at: string;
  expires_at: string | null;
  view_count: number;
  is_active: boolean;
}

interface SharedConversationData {
  id: string;
  share_id: string;
  title: string;
  messages: Message[];
  created_at: string;
  view_count: number;
}

const SharedConversation: React.FC = () => {
  const { shareId } = useParams<{ shareId: string }>();
  const [conversation, setConversation] = useState<SharedConversationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchConversation = async () => {
      if (!shareId) {
        setError('Invalid share link');
        setLoading(false);
        return;
      }

      try {
        // Fetch the shared conversation from the public view (excludes user_id for privacy)
        const { data, error: fetchError } = await supabase
          .from('public_shared_conversations' as any)
          .select('*')
          .eq('share_id', shareId)
          .eq('is_active', true)
          .maybeSingle() as { data: PublicSharedConversation | null; error: any };

        if (fetchError) throw fetchError;

        if (!data) {
          setError('This conversation is no longer available');
          setLoading(false);
          return;
        }

        // Increment view count
        await supabase.rpc('increment_share_view_count', { p_share_id: shareId });

        setConversation({
          id: data.id,
          share_id: data.share_id,
          title: data.title,
          messages: data.messages as unknown as Message[],
          created_at: data.created_at,
          view_count: data.view_count,
        });
      } catch (err) {
        console.error('Error fetching shared conversation:', err);
        setError('Failed to load conversation');
      } finally {
        setLoading(false);
      }
    };

    fetchConversation();
  }, [shareId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading conversation...</p>
        </div>
      </div>
    );
  }

  if (error || !conversation) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4 max-w-md px-4">
          <MessageSquare className="h-16 w-16 mx-auto text-muted-foreground" />
          <h1 className="text-2xl font-bold">Conversation Not Found</h1>
          <p className="text-muted-foreground">
            {error || 'This shared conversation may have been removed or the link is invalid.'}
          </p>
          <Link to="/chat">
            <Button className="mt-4">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Go to App
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const formattedDate = new Date(conversation.created_at).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border sticky top-0 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <MessageSquare className="h-6 w-6 text-primary" />
              <div>
                <h1 className="font-semibold text-lg truncate max-w-[300px] sm:max-w-none">
                  {conversation.title}
                </h1>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {formattedDate}
                  </span>
                  <span className="flex items-center gap-1">
                    <Eye className="h-3.5 w-3.5" />
                    {conversation.view_count} views
                  </span>
                </div>
              </div>
            </div>
            <Link to="/chat">
              <Button variant="outline" size="sm">
                Start Your Own
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Messages */}
      <main className="max-w-4xl mx-auto px-4 py-6">
        <div className="space-y-4">
          {conversation.messages.map((message) => (
            <ChatMessage key={message.id} message={message} />
          ))}
        </div>
      </main>

      {/* Footer CTA */}
      <footer className="border-t border-border mt-8 py-8 bg-muted/30">
        <div className="max-w-4xl mx-auto px-4 text-center space-y-4">
          <h2 className="text-xl font-semibold">Want to create your own conversations?</h2>
          <p className="text-muted-foreground">
            Start chatting with our AI assistant and share your conversations with others.
          </p>
          <Link to="/chat">
            <Button size="lg">
              <MessageSquare className="h-4 w-4 mr-2" />
              Start Chatting
            </Button>
          </Link>
        </div>
      </footer>
    </div>
  );
};

export default SharedConversation;
