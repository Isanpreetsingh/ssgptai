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
  Share2,
  Sparkles,
  Brain
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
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

const STORAGE_LIMIT = 5 * 1024 * 1024;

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
  const navigate = useNavigate();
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
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return date.toLocaleDateString();
  };

  return (
    <Sidebar className="border-r border-sidebar-border bg-sidebar-background/80 backdrop-blur-xl">
      <SidebarContent>
        <SidebarGroup>
          {/* Header */}
          <div className="p-3 sm:p-4">
            {sidebarOpen && (
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="font-semibold text-sm text-sidebar-foreground">Chats</h2>
                  <p className="text-[10px] text-muted-foreground">Powered by Sanpreet Singh</p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg hover:bg-sidebar-accent">
                      <MoreHorizontal className="h-3.5 w-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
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
                      Clear all
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
            
            <Button 
              onClick={onNewConversation}
              className={cn(
                "bg-primary/10 hover:bg-primary/20 text-primary border-0 font-medium transition-all duration-200",
                sidebarOpen ? "w-full justify-start gap-2 h-10 rounded-xl text-sm" : "w-10 h-10 p-0 rounded-xl"
              )}
              title={!sidebarOpen ? "New Chat" : undefined}
            >
              <Plus className="h-4 w-4 flex-shrink-0" />
              {sidebarOpen && "New Chat"}
            </Button>

            <Button
              onClick={() => navigate('/vault')}
              variant="ghost"
              className={cn(
                "mt-2 hover:bg-sidebar-accent text-sidebar-foreground font-medium transition-all duration-200",
                sidebarOpen ? "w-full justify-start gap-2 h-9 rounded-xl text-sm" : "w-10 h-10 p-0 rounded-xl"
              )}
              title={!sidebarOpen ? "Memory Vault" : undefined}
            >
              <Brain className="h-4 w-4 flex-shrink-0" />
              {sidebarOpen && "Memory Vault"}
            </Button>
            
            {/* Search */}
            {sidebarOpen && (
              <div className="relative mt-3">
                <Search className="absolute left-2.5 top-1/2 transform -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 h-8 text-xs rounded-lg bg-sidebar-accent/50 border-sidebar-border/50 focus:bg-sidebar-accent"
                />
              </div>
            )}
          </div>

          {/* Conversations List */}
          <SidebarGroupContent>
            <ScrollArea className="flex-1">
              <div className="px-2 pb-2">
                {filteredConversations.length === 0 ? (
                  <div className="text-center py-10">
                    <div className="w-10 h-10 rounded-xl bg-muted/50 flex items-center justify-center mx-auto mb-3">
                      <MessageSquare className="h-5 w-5 text-muted-foreground/60" />
                    </div>
                    {sidebarOpen && (
                      <p className="text-xs text-muted-foreground">
                        {searchQuery ? 'No results' : 'No chats yet'}
                      </p>
                    )}
                  </div>
                ) : (
                  <SidebarMenu className="space-y-0.5">
                    {filteredConversations.map((conversation) => (
                      <SidebarMenuItem key={conversation.id}>
                        <div
                          className={cn(
                            "group relative rounded-xl cursor-pointer transition-all duration-200",
                            activeConversationId === conversation.id
                              ? "bg-sidebar-accent shadow-sm"
                              : "hover:bg-sidebar-accent/50",
                            sidebarOpen ? "px-3 py-2.5" : "p-2 flex items-center justify-center"
                          )}
                          onClick={() => onSelectConversation(conversation.id)}
                          title={!sidebarOpen ? conversation.title : undefined}
                        >
                          <div className="flex items-start justify-between gap-1">
                            <div className={cn("flex-1 min-w-0", !sidebarOpen && "flex items-center justify-center")}>
                              {sidebarOpen ? (
                                <>
                                  <div className="flex items-center gap-2">
                                    <h3 className={cn(
                                      "font-medium text-[13px] truncate leading-tight",
                                      activeConversationId === conversation.id
                                        ? "text-sidebar-primary"
                                        : "text-sidebar-foreground"
                                    )}>
                                      {conversation.title}
                                    </h3>
                                  </div>
                                  {conversation.lastMessage && (
                                    <p className="text-[11px] text-muted-foreground mt-0.5 truncate leading-tight">
                                      {conversation.lastMessage}
                                    </p>
                                  )}
                                  <p className="text-[10px] text-muted-foreground/60 mt-1">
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
                                    className="h-6 w-6 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <MoreHorizontal className="h-3 w-3" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-44">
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
                                        Text (.txt)
                                      </DropdownMenuItem>
                                      <DropdownMenuItem onClick={(e) => {
                                        e.stopPropagation();
                                        handleExport(conversation, 'md');
                                      }}>
                                        <FileCode className="h-4 w-4 mr-2" />
                                        Markdown (.md)
                                      </DropdownMenuItem>
                                      <DropdownMenuItem onClick={(e) => {
                                        e.stopPropagation();
                                        handleExport(conversation, 'pdf');
                                      }}>
                                        <FileText className="h-4 w-4 mr-2" />
                                        PDF (Print)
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

          {/* Footer */}
          <div className="p-3 border-t border-sidebar-border/50 mt-auto space-y-2">
            {sidebarOpen && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <div className="flex items-center gap-1 text-muted-foreground/70">
                    <HardDrive className="h-2.5 w-2.5" />
                    <span>Storage</span>
                  </div>
                  <span className={cn(
                    "font-medium",
                    isStorageCritical ? "text-destructive" : isStorageHigh ? "text-yellow-500" : "text-muted-foreground/70"
                  )}>
                    {formatBytes(storageSize)}
                  </span>
                </div>
                <Progress 
                  value={storagePercent} 
                  className={cn(
                    "h-1",
                    isStorageCritical ? "[&>div]:bg-destructive" : isStorageHigh ? "[&>div]:bg-yellow-500" : "[&>div]:bg-primary/40"
                  )}
                />
                {isStorageHigh && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="w-full text-[10px] h-6 rounded-lg text-destructive hover:text-destructive"
                    onClick={handleClearStorage}
                  >
                    <Trash2 className="h-2.5 w-2.5 mr-1" />
                    Clear Data
                  </Button>
                )}
              </div>
            )}
            <Button 
              variant="ghost" 
              size={sidebarOpen ? "sm" : "icon"}
              className={cn(
                "rounded-lg hover:bg-sidebar-accent",
                sidebarOpen ? "w-full justify-start gap-2 h-8 text-xs" : "w-10 h-10"
              )}
              onClick={() => {
                console.log('Settings button clicked, opening customization dialog');
                setCustomizationOpen(true);
              }}
              title={!sidebarOpen ? "Settings" : undefined}
            >
              <Settings className="h-3.5 w-3.5" />
              {sidebarOpen && "Settings"}
            </Button>

            {/* Founder Signature */}
            {sidebarOpen && (
              <div className="pt-2 border-t border-sidebar-border/30">
                <p className="text-[10px] text-muted-foreground/40 text-center transition-all duration-300 hover:text-primary/60 hover:drop-shadow-[0_0_6px_hsl(var(--primary)/0.3)] cursor-default select-none">
                  Powered by Sanpreet Singh
                </p>
              </div>
            )}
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
