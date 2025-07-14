import React from 'react';
import { ChatProvider } from '@/contexts/ChatContext';
import { ChatHistory } from '@/components/chat/ChatHistory';
import { ChatArea } from '@/components/chat/ChatArea';
import { useChatContext } from '@/contexts/ChatContext';
import { Button } from '@/components/ui/button';
import { Menu, X, Github, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';

const ChatInterface: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = React.useState(true);
  const {
    state,
    startNewConversation,
    selectConversation,
    sendMessage,
    deleteConversation,
    clearAllConversations,
  } = useChatContext();

  const handleSendMessage = async (content: string) => {
    // If no active conversation, create a new one
    if (!state.activeConversationId) {
      startNewConversation();
      // Small delay to ensure conversation is created
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    await sendMessage(content);
  };

  return (
    <div className="flex h-screen bg-background">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={cn(
        "fixed lg:relative inset-y-0 left-0 w-80 z-50 transform transition-transform duration-200 ease-in-out lg:transform-none",
        sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}>
        <ChatHistory
          conversations={state.conversations}
          activeConversationId={state.activeConversationId}
          onSelectConversation={selectConversation}
          onNewConversation={startNewConversation}
          onDeleteConversation={deleteConversation}
          onClearAll={clearAllConversations}
        />
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="flex items-center justify-between p-4 border-b border-border bg-background/80 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
            <div>
              <h1 className="text-xl font-bold bg-gradient-primary bg-clip-text text-transparent">
                AI Assistant
              </h1>
              <p className="text-sm text-muted-foreground">
                Powered by Google Gemini
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="ai-ghost" size="sm" asChild>
              <a 
                href="https://github.com" 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex items-center gap-2"
              >
                <Github className="h-4 w-4" />
                <span className="hidden sm:inline">GitHub</span>
              </a>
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
          />
        </div>
      </div>
    </div>
  );
};

export const AppLayout: React.FC = () => {
  return (
    <ChatProvider>
      <ChatInterface />
    </ChatProvider>
  );
};