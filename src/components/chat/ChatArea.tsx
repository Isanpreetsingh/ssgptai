import React, { useEffect, useRef } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ChatMessage } from './ChatMessage';
import { ChatInput } from './ChatInput';
import { WelcomeScreen } from './WelcomeScreen';
import { Message } from '@/types/chat';
import { cn } from '@/lib/utils';

interface ChatAreaProps {
  messages: Message[];
  isLoading: boolean;
  onSendMessage: (message: string) => void;
  onNewConversation: () => void;
  onUploadDocument?: (file: File) => Promise<void>;
  hasDocumentContext?: boolean;
  documentName?: string;
  onClearDocument?: () => void;
}
export const ChatArea: React.FC<ChatAreaProps> = ({
  messages,
  isLoading,
  onSendMessage,
  onNewConversation,
  onUploadDocument,
  hasDocumentContext = false,
  documentName,
  onClearDocument
}) => {
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [shouldAutoFocus, setShouldAutoFocus] = React.useState(false);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: 'smooth'
    });
  }, [messages]);

  // Trigger auto-focus after AI responses
  useEffect(() => {
    if (messages.length > 0 && !isLoading) {
      const lastMessage = messages[messages.length - 1];
      if (lastMessage.role === 'assistant') {
        setShouldAutoFocus(prev => !prev);
      }
    }
  }, [messages, isLoading]);
  const handleResendWithStyle = (style: string) => {
    if (messages.length > 0) {
      const lastUserMessage = [...messages].reverse().find(msg => msg.role === 'user');
      if (lastUserMessage) {
        const styledPrompt = `Please rewrite your previous response in a ${style} style: ${lastUserMessage.content}`;
        onSendMessage(styledPrompt);
      }
    }
  };

  if (messages.length === 0) {
    return <div className="flex flex-col h-full">
        <WelcomeScreen onSendMessage={onSendMessage} />
        <ChatInput 
          onSendMessage={onSendMessage} 
          onUploadDocument={onUploadDocument}
          isLoading={isLoading} 
          autoFocus={shouldAutoFocus}
          hasDocumentContext={hasDocumentContext}
          documentName={documentName}
          onClearDocument={onClearDocument}
        />
      </div>;
  }
  return <div className="flex flex-col h-full">
      {/* Messages Area */}
      <ScrollArea ref={scrollAreaRef} className="flex-1">
        <div className="max-w-4xl mx-auto">
          {messages.map(message => <ChatMessage key={message.id} message={message} onResendWithStyle={handleResendWithStyle} />)}
          
          {/* Loading indicator */}
          {isLoading && <div className="flex w-full gap-3 p-4 animate-fade-in">
              <img src="/lovable-uploads/c4ee2b98-0269-4542-95ca-f0feb5336bb8.png" alt="SSGPT" className="flex-shrink-0 w-8 h-8 rounded-full animate-pulse shadow-glow" />
              <div className="flex-1 max-w-3xl mr-12">
                <div className="rounded-2xl px-4 py-3 bg-chat-bubble-assistant shadow-chat animate-scale-in">
                  <div className="flex items-center space-x-2">
                    <div className="flex space-x-1">
                      <div className="w-2 h-2 bg-primary rounded-full animate-bounce shadow-glow" style={{
                    animationDelay: '0ms'
                  }}></div>
                      <div className="w-2 h-2 bg-primary rounded-full animate-bounce shadow-glow" style={{
                    animationDelay: '150ms'
                  }}></div>
                      <div className="w-2 h-2 bg-primary rounded-full animate-bounce shadow-glow" style={{
                    animationDelay: '300ms'
                  }}></div>
                    </div>
                    <span className="text-sm text-muted-foreground animate-pulse">AI is thinking...</span>
                  </div>
                </div>
              </div>
            </div>}
          
          <div ref={bottomRef} />
        </div>
      </ScrollArea>

      {/* Input Area */}
      <ChatInput 
        onSendMessage={onSendMessage} 
        onUploadDocument={onUploadDocument}
        isLoading={isLoading} 
        autoFocus={shouldAutoFocus}
        hasDocumentContext={hasDocumentContext}
        documentName={documentName}
        onClearDocument={onClearDocument}
      />
    </div>;
};