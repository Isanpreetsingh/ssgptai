import React, { useEffect, useRef, useMemo } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { ChatMessage } from './ChatMessage';
import { ChatInput } from './ChatInput';
import { Message } from '@/types/chat';
import { Bot, Sparkles, MessageCircle, Image, Video } from 'lucide-react';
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
        setShouldAutoFocus(prev => !prev); // Toggle to trigger focus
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
  const allPrompts = ["Explain quantum computing in simple terms", "Write a Python function to sort an array", "Create a responsive CSS layout", "What are React hooks and how do they work?", "Generate a sample REST API endpoint", "Explain the difference between SQL and NoSQL", "How does machine learning work?", "Create a simple Node.js server", "What is the difference between let, const, and var?", "Explain async/await in JavaScript", "How to optimize database queries?", "What are design patterns in programming?"];
  const suggestedPrompts = useMemo(() => {
    const shuffled = [...allPrompts].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 6);
  }, []);
  if (messages.length === 0) {
    return <div className="flex flex-col h-full">
        {/* Welcome Screen */}
        <div className="flex-1 flex flex-col items-center justify-center p-8 bg-gradient-chat">
          <div className="text-center max-w-2xl">
            {/* AI Avatar */}
            <div className="relative mb-6">
              <div className="w-20 h-20 bg-gradient-primary rounded-full flex items-center justify-center shadow-glow">
                <Bot className="h-10 w-10 text-primary-foreground" />
              </div>
              <div className="absolute -top-1 -right-1 w-6 h-6 bg-primary-glow rounded-full flex items-center justify-center">
                <Sparkles className="h-3 w-3 text-primary-foreground" />
              </div>
            </div>

            {/* Welcome Message */}
            <h1 className="text-3xl font-bold text-foreground mb-3">Welcome to Your SSGPT</h1>
            <p className="text-lg text-muted-foreground mb-8 leading-relaxed">I'm here to help you with coding, questions, image generation, explanations, and creative tasks. Ask me anything or try one of the suggestions below.</p>

            {/* Suggested Prompts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 mb-6 sm:mb-8 px-4 sm:px-0">
              {suggestedPrompts.map((prompt, index) => <Button key={index} variant="ai-outline" className="text-left justify-start h-auto p-3 sm:p-4 text-wrap" onClick={() => onSendMessage(prompt)}>
                  <MessageCircle className="h-4 w-4 mr-2 sm:mr-3 flex-shrink-0" />
                  <span className="text-xs sm:text-sm">{prompt}</span>
                </Button>)}
            </div>

            {/* Features */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 sm:gap-6 text-sm text-muted-foreground px-4 sm:px-0">
              <div className="flex flex-col items-center text-center">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-2 sm:mb-3">
                  <Bot className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                </div>
                <h3 className="font-medium text-foreground mb-1 text-sm sm:text-base">Smart Responses</h3>
                <p className="text-xs sm:text-sm">Get detailed answers powered by advanced AI</p>
              </div>
              <div className="flex flex-col items-center text-center">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-2 sm:mb-3">
                  <MessageCircle className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                </div>
                <h3 className="font-medium text-foreground mb-1 text-sm sm:text-base">Code Generation</h3>
                <p className="text-xs sm:text-sm">Generate, explain, and debug code in any language</p>
              </div>
              <div className="flex flex-col items-center text-center">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-2 sm:mb-3">
                  <Sparkles className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                </div>
                <h3 className="font-medium text-foreground mb-1 text-sm sm:text-base">Creative Tasks</h3>
                <p className="text-xs sm:text-sm">Writing, brainstorming, and creative problem solving</p>
              </div>
              <div className="flex flex-col items-center text-center">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-2 sm:mb-3">
                  <Image className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                </div>
                <h3 className="font-medium text-foreground mb-1 text-sm sm:text-base">Image Generation</h3>
                <p className="text-xs sm:text-sm">Create stunning images from text descriptions</p>
              </div>
              <div className="flex flex-col items-center text-center">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-2 sm:mb-3">
                  <Video className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                </div>
                <h3 className="font-medium text-foreground mb-1 text-sm sm:text-base">Video Generation</h3>
                <p className="text-xs sm:text-sm">Generate short videos from text prompts</p>
              </div>
            </div>
          </div>
        </div>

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
  }
  return <div className="flex flex-col h-full">
      {/* Messages Area */}
      <ScrollArea ref={scrollAreaRef} className="flex-1">
        <div className="max-w-4xl mx-auto">
          {messages.map(message => <ChatMessage key={message.id} message={message} onResendWithStyle={handleResendWithStyle} />)}
          
          {/* Loading indicator */}
          {isLoading && <div className="flex w-full gap-3 p-4 animate-fade-in">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-chat-bubble-assistant border border-border flex items-center justify-center text-xs font-medium animate-pulse shadow-glow">
                AI
              </div>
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