import React, { useEffect, useRef, useMemo } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { ChatMessage } from './ChatMessage';
import { ChatInput } from './ChatInput';
import { Message } from '@/types/chat';
import { Bot, Sparkles, MessageCircle, Image, ArrowRight, Zap, Brain, Code2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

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
  const allPrompts = ["Explain quantum computing in simple terms", "Write a Python function to sort an array", "Create a responsive CSS layout", "What are React hooks and how do they work?", "Generate a sample REST API endpoint", "Explain the difference between SQL and NoSQL", "How does machine learning work?", "Create a simple Node.js server", "What is the difference between let, const, and var?", "Explain async/await in JavaScript", "How to optimize database queries?", "What are design patterns in programming?"];
  const suggestedPrompts = useMemo(() => {
    const shuffled = [...allPrompts].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 4);
  }, []);

  const features = [
    { icon: Brain, label: 'Smart AI', desc: 'Advanced reasoning' },
    { icon: Code2, label: 'Code Gen', desc: 'Any language' },
    { icon: Image, label: 'Images', desc: 'Text to image' },
    { icon: Zap, label: 'Fast', desc: 'Instant responses' },
  ];

  if (messages.length === 0) {
    return <div className="flex flex-col h-full">
        {/* Welcome Screen */}
        <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8 overflow-y-auto bg-gradient-chat relative">
          {/* Animated background orbs */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <motion.div
              className="absolute w-72 h-72 rounded-full bg-primary/5 blur-3xl"
              animate={{ x: [0, 40, -20, 0], y: [0, -30, 20, 0], scale: [1, 1.1, 0.95, 1] }}
              transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
              style={{ top: '10%', left: '15%' }}
            />
            <motion.div
              className="absolute w-96 h-96 rounded-full bg-accent/40 blur-3xl"
              animate={{ x: [0, -50, 30, 0], y: [0, 40, -20, 0], scale: [1, 0.9, 1.15, 1] }}
              transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
              style={{ bottom: '5%', right: '10%' }}
            />
            <motion.div
              className="absolute w-48 h-48 rounded-full bg-primary/3 blur-2xl"
              animate={{ x: [0, 20, -30, 0], y: [0, -40, 10, 0] }}
              transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
              style={{ top: '50%', right: '30%' }}
            />
          </div>

          <div className="text-center max-w-2xl relative z-10">
            {/* Animated AI Avatar */}
            <motion.div
              className="relative mb-8 inline-block"
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 200, damping: 15, delay: 0.1 }}
            >
              <motion.div
                className="w-24 h-24 bg-gradient-primary rounded-3xl flex items-center justify-center shadow-glow"
                animate={{ rotate: [0, 2, -2, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              >
                <img
                  src="/lovable-uploads/c4ee2b98-0269-4542-95ca-f0feb5336bb8.png"
                  alt="SSGPT"
                  className="w-16 h-16 rounded-2xl"
                />
              </motion.div>
              <motion.div
                className="absolute -top-2 -right-2 w-8 h-8 bg-primary rounded-full flex items-center justify-center shadow-lg"
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                <Sparkles className="h-4 w-4 text-primary-foreground" />
              </motion.div>
              {/* Orbiting dot */}
              <motion.div
                className="absolute w-3 h-3 bg-primary-glow rounded-full shadow-glow"
                animate={{ rotate: 360 }}
                transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
                style={{ top: '50%', left: '50%', transformOrigin: '-30px -30px' }}
              />
            </motion.div>

            {/* Welcome Text */}
            <motion.h1
              className="text-4xl sm:text-5xl font-extrabold text-foreground mb-3 tracking-tight"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.6 }}
            >
              Hey, I'm{' '}
              <span className="bg-gradient-primary bg-clip-text text-transparent">SSGPT</span>
            </motion.h1>
            <motion.p
              className="text-base sm:text-lg text-muted-foreground mb-8 leading-relaxed max-w-lg mx-auto"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.45, duration: 0.6 }}
            >
              Your intelligent AI assistant for coding, creativity, and problem solving.
            </motion.p>

            {/* CTA Button */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.6, type: 'spring', stiffness: 300 }}
              className="mb-10"
            >
              <Button
                variant="ai"
                size="lg"
                onClick={() => {
                  const textarea = document.querySelector('textarea');
                  textarea?.focus();
                }}
                className="rounded-full px-8 py-6 text-base font-semibold gap-3 shadow-glow"
              >
                <MessageCircle className="h-5 w-5" />
                Chat with SSGPT
                <ArrowRight className="h-4 w-4" />
              </Button>
            </motion.div>

            {/* Feature pills */}
            <motion.div
              className="flex flex-wrap justify-center gap-3 mb-8"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.75 }}
            >
              {features.map((f, i) => (
                <motion.div
                  key={f.label}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.8 + i * 0.1 }}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-background/60 dark:bg-card/40 backdrop-blur-xl border border-border/30 shadow-chat"
                >
                  <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
                    <f.icon className="h-4 w-4 text-primary" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-semibold text-foreground leading-none">{f.label}</p>
                    <p className="text-[10px] text-muted-foreground">{f.desc}</p>
                  </div>
                </motion.div>
              ))}
            </motion.div>

            {/* Suggested Prompts */}
            <motion.div
              className="grid grid-cols-1 sm:grid-cols-2 gap-2 px-2 sm:px-0"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.1 }}
            >
              {suggestedPrompts.map((prompt, index) => (
                <motion.div
                  key={index}
                  whileHover={{ scale: 1.02, y: -2 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Button
                    variant="ghost"
                    className="w-full text-left justify-start h-auto p-3 text-wrap rounded-xl bg-background/40 dark:bg-card/30 backdrop-blur-md border border-border/20 hover:bg-background/70 hover:border-primary/20 hover:shadow-chat transition-all duration-300"
                    onClick={() => onSendMessage(prompt)}
                  >
                    <MessageCircle className="h-3.5 w-3.5 mr-2.5 flex-shrink-0 text-primary/60" />
                    <span className="text-xs sm:text-sm text-muted-foreground">{prompt}</span>
                  </Button>
                </motion.div>
              ))}
            </motion.div>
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