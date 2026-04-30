import React, { useEffect, useState as useLocalState, useRef } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Message } from '@/types/chat';
import { Button } from '@/components/ui/button';
import { Copy, Check, ThumbsUp, ThumbsDown, Volume2, Edit, RefreshCw, Download, ImageIcon, Maximize2, Bookmark, BookmarkCheck, Eye, Code2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useArtifact } from '@/contexts/ArtifactContext';

interface ChatMessageProps {
  message: Message;
  onResendWithStyle?: (style: string) => void;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  message,
  onResendWithStyle
}) => {
  const [copied, setCopied] = React.useState(false);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [imageLoaded, setImageLoaded] = React.useState(false);
  const [avatarUrl, setAvatarUrl] = useLocalState<string | null>(null);
  const [userInitials, setUserInitials] = useLocalState('You');
  const [savedToVault, setSavedToVault] = React.useState(false);
  const [savingVault, setSavingVault] = React.useState(false);

  const { toast } = useToast();
  const { user } = useAuth();
  const { openArtifact } = useArtifact();

  // Fetch user profile avatar
  useEffect(() => {
    if (message.role === 'user' && user) {
      supabase
        .from('profiles')
        .select('avatar_url, full_name')
        .eq('user_id', user.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data?.avatar_url) setAvatarUrl(data.avatar_url);
          if (data?.full_name) {
            const parts = data.full_name.trim().split(' ');
            setUserInitials(parts.map((p: string) => p[0]).join('').toUpperCase().slice(0, 2));
          }
        });
    }
  }, [message.role, user]);

  const copyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const saveToVault = async () => {
    if (!user) {
      toast({ title: 'Sign in required', description: 'Sign in to save to your Memory Vault.' });
      return;
    }
    if (savingVault || savedToVault) return;
    setSavingVault(true);
    try {
      const title = message.content.split('\n')[0].replace(/[#*`_>]/g, '').trim().slice(0, 80) || 'Saved reply';
      const { error } = await supabase.from('vault_entries').insert({
        user_id: user.id,
        kind: 'saved_message',
        title,
        content: message.content,
        is_active: true,
        tags: [],
      });
      if (error) throw error;
      setSavedToVault(true);
      toast({ title: 'Saved to Vault', description: 'View it anytime under Memory Vault → Saved Replies.' });
    } catch (e: any) {
      toast({ title: 'Failed to save', description: e?.message || 'Try again', variant: 'destructive' });
    } finally {
      setSavingVault(false);
    }
  };

  const downloadImage = async (imageUrl: string) => {
    try {
      const link = document.createElement('a');
      link.href = imageUrl;
      link.download = `ssgpt-image-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast({ title: "Image downloaded", description: "The image has been saved to your downloads." });
    } catch (error) {
      toast({ title: "Download failed", description: "Could not download the image.", variant: "destructive" });
    }
  };

  const speakMessage = async () => {
    if (isPlaying) {
      window.speechSynthesis.cancel();
      setIsPlaying(false);
      return;
    }
    try {
      setIsPlaying(true);
      const cleanText = message.content.replace(/[#*`_~\[\]]/g, '').replace(/\n/g, ' ');
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.onend = () => setIsPlaying(false);
      utterance.onerror = () => {
        setIsPlaying(false);
        toast({ title: "Speech Error", description: "Could not read the message aloud", variant: "destructive" });
      };
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      setIsPlaying(false);
      toast({ title: "Speech Error", description: "Text-to-speech is not supported in your browser", variant: "destructive" });
    }
  };

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const isUser = message.role === 'user';
  const isLongResponse = !isUser && message.content.length > 500;

  const CodeBlock = ({ className, children, ...props }: any) => {
    const match = /language-(\w+)/.exec(className || '');
    const language = match ? match[1] : '';
    const isInline = !language;
    if (!isInline && language) {
      const code = String(children).replace(/\n$/, '');
      const langLabel = language.charAt(0).toUpperCase() + language.slice(1);
      const titleGuess = `${langLabel} Canvas`;
      const lineCount = code.split('\n').length;
      // INTERCEPT: Render an Aeterna amber-accented "View Canvas" button in place of the code block.
      return (
        <div className="my-3 not-prose">
          <button
            type="button"
            onClick={() => openArtifact({ title: titleGuess, language, content: code })}
            className={cn(
              "group/canvas w-full flex items-center justify-between gap-3",
              "rounded-xl px-4 py-3 text-left",
              "bg-[#070612] border border-[hsl(45,100%,50%/0.25)]",
              "hover:border-[hsl(45,100%,50%/0.6)] hover:bg-[#0a0918]",
              "shadow-[0_0_0_1px_rgba(255,191,0,0.08),0_8px_24px_-12px_rgba(255,191,0,0.25)]",
              "hover:shadow-[0_0_0_1px_rgba(255,191,0,0.25),0_12px_36px_-10px_rgba(255,191,0,0.45)]",
              "transition-all duration-300 backdrop-blur-md"
            )}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex-shrink-0 w-9 h-9 rounded-lg bg-gradient-to-br from-[#FFBF00] to-[#b88600] flex items-center justify-center shadow-[0_0_12px_rgba(255,191,0,0.5)]">
                <Code2 className="w-4 h-4 text-black" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Eye className="w-3.5 h-3.5 text-[#FFBF00]" />
                  <span className="truncate">View {langLabel} Canvas</span>
                </div>
                <div className="text-[11px] text-white/50 font-mono mt-0.5 uppercase tracking-wider">
                  {language} · {lineCount} {lineCount === 1 ? 'line' : 'lines'}
                </div>
              </div>
            </div>
            <div className="flex-shrink-0 text-[10px] font-bold uppercase tracking-[0.18em] text-[#FFBF00] opacity-70 group-hover/canvas:opacity-100 transition-opacity">
              Open →
            </div>
          </button>
        </div>
      );
    }
    return <code className="bg-muted px-1.5 py-0.5 rounded text-sm" {...props}>{children}</code>;
  };

  const containerVariants = {
    hidden: { opacity: 0, y: 12, scale: 0.97 },
    visible: { 
      opacity: 1, y: 0, scale: 1,
      transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }
    }
  };

  return (
    <motion.div
      variants={!isUser ? containerVariants : undefined}
      initial={!isUser ? "hidden" : undefined}
      animate={!isUser ? "visible" : undefined}
      className={cn(
        "flex w-full gap-2 sm:gap-3 p-3 sm:p-4 group hover:bg-muted/30 transition-colors duration-200",
        isUser ? "flex-row-reverse" : "flex-row"
      )}>
      {/* Avatar */}
      {isUser ? (
        <Avatar className="w-7 h-7 sm:w-8 sm:h-8 flex-shrink-0">
          {avatarUrl ? (
            <AvatarImage src={avatarUrl} alt="You" />
          ) : null}
          <AvatarFallback className="bg-chat-bubble-user text-chat-bubble-user-foreground text-xs font-medium">
            {userInitials}
          </AvatarFallback>
        </Avatar>
      ) : (
        <Avatar className={cn("w-7 h-7 sm:w-8 sm:h-8 flex-shrink-0 animate-scale-in hover-scale shadow-glow")}>
          <AvatarImage src="/ssgpt-uploads/c4ee2b98-0269-4542-95ca-f0feb5336bb8.png" alt="SSGPT" />
          <AvatarFallback className="bg-chat-bubble-assistant text-chat-bubble-assistant-foreground border border-border text-xs font-medium">
            AI
          </AvatarFallback>
        </Avatar>
      )}

      {/* Message Content */}
      <div className={cn("flex-1 max-w-3xl min-w-0", isUser ? "flex flex-col items-end" : "")}>
        <div className={cn(
          "rounded-2xl px-3 sm:px-4 py-2 sm:py-3 shadow-chat transition-all duration-500",
          isUser ? "bg-chat-bubble-user text-chat-bubble-user-foreground ml-8 sm:ml-12" : "bg-chat-bubble-assistant text-chat-bubble-assistant-foreground mr-8 sm:mr-12 animate-scale-in",
          !isUser && "hover:shadow-glow hover:scale-[1.02]"
        )}>
          {/* Image Message */}
          {message.type === 'image' && message.imageUrl && (
            <div className="space-y-3">
              <div className="relative group/image">
                {!imageLoaded && (
                  <div className="w-full h-64 bg-muted rounded-lg animate-pulse flex items-center justify-center">
                    <ImageIcon className="h-8 w-8 text-muted-foreground" />
                  </div>
                )}
                <img
                  src={message.imageUrl}
                  alt="Generated image"
                  className={cn("max-w-full rounded-lg transition-opacity duration-300", imageLoaded ? "opacity-100" : "opacity-0 h-0")}
                  onLoad={() => setImageLoaded(true)}
                />
                {imageLoaded && (
                  <div className="absolute top-2 right-2 opacity-0 group-hover/image:opacity-100 transition-opacity flex gap-1">
                    <Button variant="secondary" size="sm" className="h-8 w-8 p-0" onClick={() => downloadImage(message.imageUrl!)}>
                      <Download className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
              {message.content && <p className="text-sm text-muted-foreground">{message.content}</p>}
            </div>
          )}

          {/* Text Message */}
          {message.type !== 'image' && (
            <div className="prose prose-sm max-w-none dark:prose-invert">
              <ReactMarkdown components={{ code: CodeBlock }}>
                {message.content}
              </ReactMarkdown>
            </div>
          )}
        </div>

        {/* Timestamp + quick actions */}
        <div className={cn("flex items-center gap-1.5 mt-1 px-2", isUser ? "justify-end" : "justify-start")}>
          <span className="text-xs text-muted-foreground">{formatTime(message.timestamp)}</span>
          {!isUser && message.type !== 'image' && message.content && (
            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0"
                onClick={() => copyToClipboard(message.content)}
                title="Copy"
              >
                {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0"
                onClick={saveToVault}
                disabled={savingVault || savedToVault}
                title={savedToVault ? 'Saved to Vault' : 'Save to Memory Vault'}
              >
                {savedToVault ? (
                  <BookmarkCheck className="h-3 w-3 text-primary" />
                ) : (
                  <Bookmark className="h-3 w-3" />
                )}
              </Button>
            </div>
          )}
        </div>

        {/* Style options for long AI responses */}
        {isLongResponse && onResendWithStyle && (
          <div className="mt-3 mr-8 sm:mr-12">
            <div className="bg-muted/50 rounded-lg p-2 sm:p-3 border border-border/50">
              <p className="text-xs sm:text-sm text-muted-foreground mb-2 sm:mb-3">
                Let me know if you'd like this in a more formal, funny, or infographic-style version!
              </p>
              <div className="flex items-center gap-1 sm:gap-2 flex-wrap">
                <Button variant="ghost" size="sm" className="h-7 sm:h-8 px-1 sm:px-2" onClick={() => copyToClipboard(message.content)}>
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                </Button>
                <Button variant="ghost" size="sm" className="h-7 sm:h-8 px-1 sm:px-2"><ThumbsUp className="h-3 w-3" /></Button>
                <Button variant="ghost" size="sm" className="h-7 sm:h-8 px-1 sm:px-2"><ThumbsDown className="h-3 w-3" /></Button>
                <Button variant="ghost" size="sm" className="h-7 sm:h-8 px-1 sm:px-2" onClick={speakMessage}>
                  <Volume2 className={cn("h-3 w-3", isPlaying && "text-primary")} />
                </Button>
                <Button variant="ghost" size="sm" className="h-7 sm:h-8 px-1 sm:px-2"><Edit className="h-3 w-3" /></Button>
                <Button variant="ghost" size="sm" className="h-7 sm:h-8 px-1 sm:px-2" onClick={() => onResendWithStyle?.('formal')}>
                  <RefreshCw className="h-3 w-3" />
                </Button>
                <div className="flex gap-1 ml-1 sm:ml-2">
                  <Button variant="outline" size="sm" className="h-6 sm:h-7 px-1 sm:px-2 text-xs" onClick={() => onResendWithStyle?.('formal')}>Formal</Button>
                  <Button variant="outline" size="sm" className="h-6 sm:h-7 px-1 sm:px-2 text-xs" onClick={() => onResendWithStyle?.('funny')}>Funny</Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};
