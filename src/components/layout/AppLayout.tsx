import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChatProvider } from '@/contexts/ChatContext';
import { CustomizationProvider } from '@/contexts/CustomizationContext';
import { ArtifactProvider, useArtifact } from '@/contexts/ArtifactContext';
import { ChatHistory } from '@/components/chat/ChatHistory';
import { ChatArea } from '@/components/chat/ChatArea';
import { ArtifactPanel } from '@/components/chat/ArtifactPanel';
import { useChatContext } from '@/contexts/ChatContext';
import { Button } from '@/components/ui/button';
import { User, Shield, Crown, Trophy, Video, FolderOpen, Diamond } from 'lucide-react';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { useAuth } from '@/contexts/AuthContext';
import { useUserRole } from '@/hooks/useUserRole';
import { useSubscription } from '@/hooks/useSubscription';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { ShareDialog } from '@/components/chat/ShareDialog';
import { ImageLimitModal } from '@/components/chat/ImageLimitModal';
import { ProBadge } from '@/components/chat/ProBadge';
import { Conversation } from '@/types/chat';
import { cn } from '@/lib/utils';

const ChatInterface: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isAdmin } = useUserRole();
  const { isProUser, plan } = useSubscription();
  const { isOpen: isCanvasOpen } = useArtifact();
  const [imageLimitOpen, setImageLimitOpen] = useState(false);
  const [imageLimitResetAt, setImageLimitResetAt] = useState<string | undefined>();
  const {
    state,
    startNewConversation,
    selectConversation,
    sendMessage,
    deleteConversation,
    clearAllConversations,
    renameConversation,
    shareConversation,
    unshareConversation,
    uploadDocument,
    clearDocumentContext,
    isSharing,
    currentDocumentContext
  } = useChatContext();

  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [sharingConversation, setSharingConversation] = useState<Conversation | null>(null);
  const [shareInfo, setShareInfo] = useState<{ shareId?: string; viewCount: number; expiresAt?: string | null }>({ viewCount: 0 });

  const handleSendMessage = async (content: string) => {
    if (!state.activeConversationId) {
      startNewConversation();
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    try {
      await sendMessage(content);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.startsWith('IMAGE_LIMIT_REACHED::')) {
        const resetAt = msg.split('::')[1];
        setImageLimitResetAt(resetAt || undefined);
        setImageLimitOpen(true);
      }
    }
  };

  const handleShareConversation = async (conversation: Conversation) => {
    setSharingConversation(conversation);
    if (conversation.shareId) {
      // Fetch latest share info
      const result = await shareConversation(conversation.id);
      if (result) {
        setShareInfo({ shareId: result.shareId, viewCount: result.viewCount, expiresAt: result.expiresAt });
      }
    } else {
      setShareInfo({ shareId: undefined, viewCount: 0, expiresAt: null });
    }
    setShareDialogOpen(true);
  };

  const handleShare = async (expiration: string) => {
    if (!sharingConversation) return;
    const result = await shareConversation(sharingConversation.id, expiration);
    if (result) {
      setShareInfo({ shareId: result.shareId, viewCount: result.viewCount, expiresAt: result.expiresAt });
      // Update the conversation reference with new share info
      setSharingConversation(prev => prev ? { ...prev, shareId: result.shareId, isShared: true, shareExpiresAt: result.expiresAt } : null);
    }
  };

  const handleUnshare = async () => {
    if (!sharingConversation) return;
    await unshareConversation(sharingConversation.id);
    setShareInfo({ shareId: undefined, viewCount: 0, expiresAt: null });
  };

  return (
    <div className="flex h-screen bg-background w-full">
      {/* Sidebar */}
      <ChatHistory 
        conversations={state.conversations} 
        activeConversationId={state.activeConversationId} 
        onSelectConversation={selectConversation} 
        onNewConversation={startNewConversation} 
        onDeleteConversation={deleteConversation} 
        onClearAll={clearAllConversations} 
        onRenameConversation={renameConversation}
        onShareConversation={handleShareConversation}
      />

      {/* Main Content — shrinks to 40% on lg+ when the Aeterna Code Canvas is open */}
      <div
        className={cn(
          'flex-1 flex flex-col min-w-0 transition-all duration-500 ease-[cubic-bezier(0.25,0.46,0.45,0.94)]',
          isCanvasOpen ? 'lg:mr-[60vw]' : 'lg:mr-0'
        )}
      >
        {/* Header */}
        <header className="flex items-center justify-between p-3 sm:p-4 border-b border-border bg-background/80 backdrop-blur-sm">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <SidebarTrigger className="flex-shrink-0" />
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <img 
                src="/logo.png" 
                alt="SSGPT Logo" 
                className="h-8 w-auto object-contain animate-[spin_12s_linear_infinite] flex-shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h1 className="text-lg sm:text-xl font-bold bg-gradient-primary bg-clip-text text-transparent truncate">SSGPT</h1>
                  {isProUser && <ProBadge size="md" plan={plan} />}
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground truncate">Powered by Sanpreet Singh</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
            {isAdmin && (
              <Button variant="ghost" size="sm" onClick={() => navigate('/admin-panel')} className="flex-shrink-0 text-primary">
                <Shield className="w-4 h-4" />
                <span className="hidden sm:inline ml-1">Admin</span>
              </Button>
            )}
            {plan === 'pro' && (
              <Button
                size="sm"
                onClick={() => navigate('/upgrade')}
                className="flex-shrink-0 rounded-full h-8 text-xs font-bold gap-1 bg-gradient-to-r from-violet-500 to-fuchsia-600 hover:from-violet-600 hover:to-fuchsia-700 text-white shadow-[0_2px_10px_rgba(139,92,246,0.3)]"
              >
                <Diamond className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Go Aeterna</span>
              </Button>
            )}
            {!isProUser && (
              <Button
                size="sm"
                onClick={() => navigate('/upgrade')}
                className="flex-shrink-0 rounded-full h-8 text-xs font-bold gap-1 bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-600 hover:to-yellow-700 text-white shadow-[0_2px_10px_rgba(245,158,11,0.3)]"
              >
                <Crown className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Upgrade</span>
              </Button>
            )}
            <Button variant="ghost" size="icon" onClick={() => navigate('/video-studio')} className="flex-shrink-0 rounded-full" title="Video Studio">
              <Video className="w-4 h-4 text-purple-500" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => navigate('/gallery')} className="flex-shrink-0 rounded-full" title="My Depot">
              <FolderOpen className="w-4 h-4 text-emerald-500" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => navigate('/leaderboard')} className="flex-shrink-0 rounded-full" title="Leaderboard">
              <Trophy className="w-4 h-4 text-amber-500" />
            </Button>
            <ThemeToggle />
            <Button variant="ghost" size="icon" onClick={() => navigate('/profile')} className="flex-shrink-0 rounded-full">
              <User className="w-5 h-5" />
            </Button>
          </div>
        </header>

        {/* Chat Area */}
        <div className="flex-1 overflow-hidden">
          <ChatArea 
            messages={state.currentMessages} 
            isLoading={state.isLoading} 
            onSendMessage={handleSendMessage} 
            onNewConversation={startNewConversation}
            onUploadDocument={uploadDocument}
            hasDocumentContext={!!currentDocumentContext}
            documentName={currentDocumentContext?.fileName}
            onClearDocument={clearDocumentContext}
            isDeepThinking={(localStorage.getItem('ssgpt-model') || 'pulse') === 'thinking'}
          />
        </div>
      </div>

      {/* Share Dialog */}
      {sharingConversation && (
        <ShareDialog
          open={shareDialogOpen}
          onOpenChange={setShareDialogOpen}
          conversationTitle={sharingConversation.title}
          shareId={shareInfo.shareId}
          viewCount={shareInfo.viewCount}
          expiresAt={shareInfo.expiresAt}
          isSharing={isSharing}
          onShare={handleShare}
          onUnshare={handleUnshare}
        />
      )}

      {/* Image Limit Modal */}
      <ImageLimitModal
        open={imageLimitOpen}
        onClose={() => setImageLimitOpen(false)}
        resetAt={imageLimitResetAt}
      />

      {/* Code Canvas / Artifact Panel */}
      <ArtifactPanel />
    </div>
  );
};

export const AppLayout: React.FC = () => {
  console.log('AppLayout rendering');
  return (
    <CustomizationProvider>
      <ChatProvider>
        <ArtifactProvider>
          <SidebarProvider defaultOpen={false}>
            <ChatInterface />
          </SidebarProvider>
        </ArtifactProvider>
      </ChatProvider>
    </CustomizationProvider>
  );
};