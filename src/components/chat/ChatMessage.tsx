import React from 'react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Message } from '@/types/chat';
import { Button } from '@/components/ui/button';
import { Copy, Check, ThumbsUp, ThumbsDown, Volume2, Edit, RefreshCw, Download, ImageIcon, Video } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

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
  const [videoLoaded, setVideoLoaded] = React.useState(false);
  const { toast } = useToast();

  const copyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadImage = async (imageUrl: string) => {
    try {
      const link = document.createElement('a');
      link.href = imageUrl;
      link.download = `ssgpt-image-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast({
        title: "Image downloaded",
        description: "The image has been saved to your downloads.",
      });
    } catch (error) {
      toast({
        title: "Download failed",
        description: "Could not download the image.",
        variant: "destructive"
      });
    }
  };

  const speakMessage = async () => {
    if (isPlaying) {
      // Stop current audio
      window.speechSynthesis.cancel();
      setIsPlaying(false);
      return;
    }

    try {
      setIsPlaying(true);
      
      // Clean the message content from markdown
      const cleanText = message.content.replace(/[#*`_~\[\]]/g, '').replace(/\n/g, ' ');
      
      // Use Web Speech API as fallback
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.onend = () => setIsPlaying(false);
      utterance.onerror = () => {
        setIsPlaying(false);
        toast({
          title: "Speech Error",
          description: "Could not read the message aloud",
          variant: "destructive"
        });
      };
      
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      setIsPlaying(false);
      toast({
        title: "Speech Error",
        description: "Text-to-speech is not supported in your browser",
        variant: "destructive"
      });
    }
  };
  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
  };
  const isUser = message.role === 'user';
  const isLongResponse = !isUser && message.content.length > 500;
  return <div className={cn("flex w-full gap-2 sm:gap-3 p-3 sm:p-4 group hover:bg-muted/30 transition-colors duration-200", 
    isUser ? "flex-row-reverse" : "flex-row",
    !isUser && "animate-fade-in"
  )}>
      {/* Avatar */}
      <div className={cn("flex-shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs font-medium transition-transform duration-300", 
        isUser ? "bg-chat-bubble-user text-chat-bubble-user-foreground" : "bg-chat-bubble-assistant text-chat-bubble-assistant-foreground border border-border",
        !isUser && "animate-scale-in hover-scale shadow-glow"
      )}>
        {isUser ? "You" : "AI"}
      </div>

      {/* Message Content */}
      <div className={cn("flex-1 max-w-3xl min-w-0", isUser ? "flex flex-col items-end" : "")}>
        <div className={cn("rounded-2xl px-3 sm:px-4 py-2 sm:py-3 shadow-chat transition-all duration-500", 
          isUser ? "bg-chat-bubble-user text-chat-bubble-user-foreground ml-8 sm:ml-12" : "bg-chat-bubble-assistant text-chat-bubble-assistant-foreground mr-8 sm:mr-12 animate-scale-in",
          !isUser && "hover:shadow-glow hover:scale-[1.02]"
        )}>
          {/* Video Message */}
          {message.type === 'video' && message.videoUrl && (
            <div className="space-y-3">
              <div className="relative group/video">
                {!videoLoaded && (
                  <div className="w-full h-64 bg-muted rounded-lg animate-pulse flex items-center justify-center">
                    <Video className="h-8 w-8 text-muted-foreground" />
                  </div>
                )}
                <video
                  src={message.videoUrl}
                  controls
                  autoPlay
                  muted
                  loop
                  className={cn(
                    "max-w-full rounded-lg transition-opacity duration-300",
                    videoLoaded ? "opacity-100" : "opacity-0 h-0"
                  )}
                  onLoadedData={() => setVideoLoaded(true)}
                />
                {videoLoaded && (
                  <div className="absolute top-2 right-2 opacity-0 group-hover/video:opacity-100 transition-opacity flex gap-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="h-8 w-8 p-0"
                      onClick={() => {
                        const link = document.createElement('a');
                        link.href = message.videoUrl!;
                        link.download = `ssgpt-video-${Date.now()}.mp4`;
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                      }}
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
              {message.content && (
                <p className="text-sm text-muted-foreground">{message.content}</p>
              )}
            </div>
          )}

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
                  className={cn(
                    "max-w-full rounded-lg transition-opacity duration-300",
                    imageLoaded ? "opacity-100" : "opacity-0 h-0"
                  )}
                  onLoad={() => setImageLoaded(true)}
                />
                {imageLoaded && (
                  <div className="absolute top-2 right-2 opacity-0 group-hover/image:opacity-100 transition-opacity flex gap-1">
                    <Button 
                      variant="secondary" 
                      size="sm" 
                      className="h-8 w-8 p-0"
                      onClick={() => downloadImage(message.imageUrl!)}
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
              {message.content && (
                <p className="text-sm text-muted-foreground">{message.content}</p>
              )}
            </div>
          )}
          
          {/* Text Message */}
          {message.type !== 'image' && message.type !== 'video' && isUser && (
            <div className="prose prose-sm max-w-none dark:prose-invert">
              <ReactMarkdown components={{
                code: ({
                  node,
                  className,
                  children,
                  ...props
                }) => {
                  const match = /language-(\w+)/.exec(className || '');
                  const language = match ? match[1] : '';
                  const isInline = !language;
                  if (!isInline && language) {
                    return <div className="relative group">
                            <Button variant="ghost" size="sm" className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => copyToClipboard(String(children).replace(/\n$/, ''))}>
                              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            </Button>
                            <SyntaxHighlighter style={oneDark as any} language={language} PreTag="div" className="rounded-lg !bg-muted !mt-2">
                              {String(children).replace(/\n$/, '')}
                            </SyntaxHighlighter>
                          </div>;
                  }
                  return <code className="bg-muted px-1.5 py-0.5 rounded text-sm" {...props}>
                          {children}
                        </code>;
                }
              }}>
                {message.content}
              </ReactMarkdown>
            </div>
          )}
          
          {message.type !== 'image' && message.type !== 'video' && !isUser && (
            <div className="prose prose-sm max-w-none dark:prose-invert">
              <ReactMarkdown components={{
                code: ({
                  node,
                  className,
                  children,
                  ...props
                }) => {
                  const match = /language-(\w+)/.exec(className || '');
                  const language = match ? match[1] : '';
                  const isInline = !language;
                  if (!isInline && language) {
                    return <div className="relative group">
                            <Button variant="ghost" size="sm" className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => copyToClipboard(String(children).replace(/\n$/, ''))}>
                              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            </Button>
                            <SyntaxHighlighter style={oneDark as any} language={language} PreTag="div" className="rounded-lg !bg-muted !mt-2">
                              {String(children).replace(/\n$/, '')}
                            </SyntaxHighlighter>
                          </div>;
                  }
                  return <code className="bg-muted px-1.5 py-0.5 rounded text-sm" {...props}>
                          {children}
                        </code>;
                }
              }}>
                {message.content}
              </ReactMarkdown>
            </div>
          )}
        </div>
        
        {/* Timestamp */}
        <span className={cn("text-xs text-muted-foreground mt-1 px-2", isUser ? "text-right" : "text-left")}>
          {formatTime(message.timestamp)}
        </span>

        {/* Style options for long AI responses */}
        {isLongResponse && onResendWithStyle && <div className="mt-3 mr-8 sm:mr-12">
            <div className="bg-muted/50 rounded-lg p-2 sm:p-3 border border-border/50">
              <p className="text-xs sm:text-sm text-muted-foreground mb-2 sm:mb-3">
                Let me know if you'd like this in a more formal, funny, or infographic-style version!
              </p>
              <div className="flex items-center gap-1 sm:gap-2 flex-wrap">
                <Button variant="ghost" size="sm" className="h-7 sm:h-8 px-1 sm:px-2" onClick={() => copyToClipboard(message.content)}>
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                </Button>
                <Button variant="ghost" size="sm" className="h-7 sm:h-8 px-1 sm:px-2">
                  <ThumbsUp className="h-3 w-3" />
                </Button>
                <Button variant="ghost" size="sm" className="h-7 sm:h-8 px-1 sm:px-2">
                  <ThumbsDown className="h-3 w-3" />
                </Button>
                <Button variant="ghost" size="sm" className="h-7 sm:h-8 px-1 sm:px-2" onClick={speakMessage}>
                  <Volume2 className={cn("h-3 w-3", isPlaying && "text-primary")} />
                </Button>
                <Button variant="ghost" size="sm" className="h-7 sm:h-8 px-1 sm:px-2">
                  <Edit className="h-3 w-3" />
                </Button>
                <Button variant="ghost" size="sm" className="h-7 sm:h-8 px-1 sm:px-2" onClick={() => onResendWithStyle?.('formal')}>
                  <RefreshCw className="h-3 w-3" />
                </Button>
                <div className="flex gap-1 ml-1 sm:ml-2">
                  <Button variant="outline" size="sm" className="h-6 sm:h-7 px-1 sm:px-2 text-xs" onClick={() => onResendWithStyle?.('formal')}>
                    Formal
                  </Button>
                  <Button variant="outline" size="sm" className="h-6 sm:h-7 px-1 sm:px-2 text-xs" onClick={() => onResendWithStyle?.('funny')}>
                    Funny
                  </Button>
                  
                </div>
              </div>
            </div>
          </div>}
      </div>
    </div>;
};