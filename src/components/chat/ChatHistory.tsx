import React from 'react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Plus, 
  MessageSquare, 
  Trash2, 
  MoreHorizontal,
  Search,
  Settings,
  Edit3,
  Download,
  FileText,
  FileCode,
  HardDrive,
  Share2
} from 'lucide-react';
import { CustomizationDialog } from './CustomizationDialog';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { 
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  useSidebar
} from '@/components/ui/sidebar';
import { Conversation } from '@/types/chat';
import { cn } from '@/lib/utils';
import { exportConversation, exportAllConversations } from '@/lib/exportConversation';
import { toast } from 'sonner';
import { Progress } from '@/components/ui/progress';

const getStorageSize = () => {
  let total = 0;
  for (const key in localStorage) {
    if (localStorage.hasOwnProperty(key)) {
      total += localStorage.getItem(key)?.length || 0;
    }
  }
  return total;
};

const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const STORAGE_LIMIT = 5 * 1024 * 1024; // 5MB typical localStorage limit

interface ChatHistoryProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  onClearAll: () => void;
  onRenameConversation: (id: string, title: string) => void;
  onShareConversation: (conversation: Conversation) => void;
}

export const ChatHistory: React.FC<ChatHistoryProps> = ({
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onClearAll,
  onRenameConversation,
  onShareConversation
}) => {
  const { open: sidebarOpen } = useSidebar();
  const [searchQuery, setSearchQuery] = React.useState('');
  const [customizationOpen, setCustomizationOpen] = React.useState(false);
  const [renameDialogOpen, setRenameDialogOpen] = React.useState(false);
  const [renamingConversation, setRenamingConversation] = React.useState<Conversation | null>(null);
  const [newTitle, setNewTitle] = React.useState('');
  const [storageSize, setStorageSize] = React.useState(getStorageSize());

  React.useEffect(() => {
    setStorageSize(getStorageSize());
  }, [conversations]);

  const storagePercent = Math.min((storageSize / STORAGE_LIMIT) * 100, 100);
  const isStorageHigh = storagePercent > 70;
  const isStorageCritical = storagePercent > 90;

  const handleClearStorage = () => {
    localStorage.removeItem('chat-history');
    onClearAll();
    setStorageSize(getStorageSize());
    toast.success('Storage cleared successfully');
  };

  const handleRename = (conversation: Conversation) => {
    setRenamingConversation(conversation);
    setNewTitle(conversation.title);
    setRenameDialogOpen(true);
  };

  const handleRenameSubmit = () => {
    if (renamingConversation && newTitle.trim()) {
      onRenameConversation(renamingConversation.id, newTitle.trim());
      setRenameDialogOpen(false);
      setRenamingConversation(null);
      setNewTitle('');
    }
  };

  const handleExport = async (conversation: Conversation, format: 'txt' | 'md' | 'pdf') => {
    try {
      await exportConversation(conversation, format);
      toast.success(`Conversation exported as ${format.toUpperCase()}`);
    } catch (error) {
      toast.error('Failed to export conversation');
    }
  };

  const handleExportAll = async (format: 'txt' | 'md') => {
    try {
      await exportAllConversations(conversations, format);
      toast.success(`All conversations exported as ${format.toUpperCase()}`);
    } catch (error) {
      toast.error('Failed to export conversations');
    }
  };

  const filteredConversations = conversations.filter(conv =>
    conv.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    conv.lastMessage?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatDate = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    
    return date.toLocaleDateString();
  };

  return (
    <Sidebar className="border-r border-sidebar-border">
      <SidebarContent>
        <SidebarGroup>
          {/* Header */}
          <div className="p-4 border-b border-sidebar-border">
            <div className="flex items-center justify-between mb-3">
              {sidebarOpen && (
                <>
                  <h2 className="font-semibold text-sidebar-foreground">Conversations</h2>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger>
                          <Download className="h-4 w-4 mr-2" />
                          Export All
                        </DropdownMenuSubTrigger>
                        <DropdownMenuSubContent>
                          <DropdownMenuItem onClick={() => handleExportAll('txt')}>
                            <FileText className="h-4 w-4 mr-2" />
                            As Text (.txt)
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleExportAll('md')}>
                            <FileCode className="h-4 w-4 mr-2" />
                            As Markdown (.md)
                          </DropdownMenuItem>
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={onClearAll} className="text-destructive">
                        <Trash2 className="h-4 w-4 mr-2" />
                        Clear all conversations
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              )}
            </div>
            
            <Button 
              onClick={onNewConversation}
              variant="ai"
              className={cn("mb-3", sidebarOpen ? "w-full" : "w-12 h-12 p-0")}
              title={!sidebarOpen ? "New Chat" : undefined}
            >
              <Plus className="h-4 w-4" />
              {sidebarOpen && <span className="ml-2">New Chat</span>}
            </Button>
            
            {/* Search */}
            {sidebarOpen && (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search conversations..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9"
                />
              </div>
            )}
          </div>

          {/* Conversations List */}
          <SidebarGroupContent>
            <ScrollArea className="flex-1">
              <div className="p-2">
                {filteredConversations.length === 0 ? (
                  <div className="text-center py-8">
                    <MessageSquare className={cn(
                      "text-muted-foreground mx-auto mb-3",
                      sidebarOpen ? "h-12 w-12" : "h-6 w-6"
                    )} />
                    {sidebarOpen && (
                      <>
                        <p className="text-sm text-muted-foreground">
                          {searchQuery ? 'No conversations found' : 'No conversations yet'}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {searchQuery ? 'Try a different search term' : 'Start a new chat to begin'}
                        </p>
                      </>
                    )}
                  </div>
                ) : (
                  <SidebarMenu className="space-y-1">
                    {filteredConversations.map((conversation) => (
                      <SidebarMenuItem key={conversation.id}>
                        <div
                          className={cn(
                            "group relative rounded-lg cursor-pointer transition-all duration-200",
                            "hover:bg-sidebar-accent border border-transparent",
                            activeConversationId === conversation.id
                              ? "bg-sidebar-accent border-sidebar-primary/20 shadow-sm"
                              : "hover:border-sidebar-border",
                            sidebarOpen ? "p-3" : "p-2"
                          )}
                          onClick={() => onSelectConversation(conversation.id)}
                          title={!sidebarOpen ? conversation.title : undefined}
                        >
                          <div className="flex items-start justify-between">
                            <div className={cn("flex-1 min-w-0", !sidebarOpen && "flex items-center justify-center")}>
                              {sidebarOpen ? (
                                <>
                                  <h3 className={cn(
                                    "font-medium text-sm truncate",
                                    activeConversationId === conversation.id
                                      ? "text-sidebar-primary"
                                      : "text-sidebar-foreground"
                                  )}>
                                    {conversation.title}
                                  </h3>
                                  {conversation.lastMessage && (
                                    <p className="text-xs text-muted-foreground mt-1 truncate">
                                      {conversation.lastMessage}
                                    </p>
                                  )}
                                  <p className="text-xs text-muted-foreground mt-2">
                                    {formatDate(conversation.timestamp)}
                                  </p>
                                </>
                              ) : (
                                <MessageSquare className={cn(
                                  "h-4 w-4",
                                  activeConversationId === conversation.id
                                    ? "text-sidebar-primary"
                                    : "text-sidebar-foreground"
                                )} />
                              )}
                            </div>
                            
                            {sidebarOpen && (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <MoreHorizontal className="h-3 w-3" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem 
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRename(conversation);
                                    }}
                                  >
                                    <Edit3 className="h-4 w-4 mr-2" />
                                    Rename
                                  </DropdownMenuItem>
                                  <DropdownMenuItem 
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onShareConversation(conversation);
                                    }}
                                  >
                                    <Share2 className="h-4 w-4 mr-2" />
                                    {conversation.isShared ? 'Manage Share' : 'Share'}
                                  </DropdownMenuItem>
                                  <DropdownMenuSub>
                                    <DropdownMenuSubTrigger onClick={(e) => e.stopPropagation()}>
                                      <Download className="h-4 w-4 mr-2" />
                                      Export
                                    </DropdownMenuSubTrigger>
                                    <DropdownMenuSubContent>
                                      <DropdownMenuItem onClick={(e) => {
                                        e.stopPropagation();
                                        handleExport(conversation, 'txt');
                                      }}>
                                        <FileText className="h-4 w-4 mr-2" />
                                        As Text (.txt)
                                      </DropdownMenuItem>
                                      <DropdownMenuItem onClick={(e) => {
                                        e.stopPropagation();
                                        handleExport(conversation, 'md');
                                      }}>
                                        <FileCode className="h-4 w-4 mr-2" />
                                        As Markdown (.md)
                                      </DropdownMenuItem>
                                      <DropdownMenuItem onClick={(e) => {
                                        e.stopPropagation();
                                        handleExport(conversation, 'pdf');
                                      }}>
                                        <FileText className="h-4 w-4 mr-2" />
                                        As PDF (Print)
                                      </DropdownMenuItem>
                                    </DropdownMenuSubContent>
                                  </DropdownMenuSub>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem 
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onDeleteConversation(conversation.id);
                                    }}
                                    className="text-destructive"
                                  >
                                    <Trash2 className="h-4 w-4 mr-2" />
                                    Delete
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </div>
                        </div>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                )}
              </div>
            </ScrollArea>
          </SidebarGroupContent>

          {/* Footer - Storage & Settings */}
          <div className="p-4 border-t border-sidebar-border mt-auto space-y-3">
            {sidebarOpen && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <HardDrive className="h-3 w-3" />
                    <span>Storage</span>
                  </div>
                  <span className={cn(
                    "font-medium",
                    isStorageCritical ? "text-destructive" : isStorageHigh ? "text-yellow-500" : "text-muted-foreground"
                  )}>
                    {formatBytes(storageSize)} / {formatBytes(STORAGE_LIMIT)}
                  </span>
                </div>
                <Progress 
                  value={storagePercent} 
                  className={cn(
                    "h-1.5",
                    isStorageCritical ? "[&>div]:bg-destructive" : isStorageHigh ? "[&>div]:bg-yellow-500" : ""
                  )}
                />
                {isStorageHigh && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="w-full text-xs h-7"
                    onClick={handleClearStorage}
                  >
                    <Trash2 className="h-3 w-3 mr-1.5" />
                    Clear All Data
                  </Button>
                )}
              </div>
            )}
            <Button 
              variant="ai-ghost" 
              size={sidebarOpen ? "sm" : "icon"}
              className={sidebarOpen ? "w-full" : "w-12 h-12"}
              onClick={() => {
                console.log('Settings button clicked, opening customization dialog');
                setCustomizationOpen(true);
              }}
              title={!sidebarOpen ? "Settings" : undefined}
            >
              <Settings className="h-4 w-4" />
              {sidebarOpen && <span className="ml-2">Settings</span>}
            </Button>
          </div>
        </SidebarGroup>
      </SidebarContent>

      <CustomizationDialog 
        open={customizationOpen}
        onOpenChange={setCustomizationOpen}
      />

      <Dialog open={renameDialogOpen} onOpenChange={setRenameDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Rename Conversation</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <Input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Enter new title..."
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleRenameSubmit();
                }
              }}
            />
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setRenameDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleRenameSubmit} disabled={!newTitle.trim()}>
                Rename
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Sidebar>
  );
};