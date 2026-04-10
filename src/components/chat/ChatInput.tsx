import React, { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Send, Loader2, FileText, X, Plus, Mic, Camera } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { VoiceConversation } from './VoiceConversation';
import { PersonalityModeSelector } from './PersonalityModeSelector';
import { VibePresets } from './VibePresets';
import { ModelSelector } from './ModelSelector';
import { RealityCheckModal } from './RealityCheckModal';

interface ChatInputProps {
  onSendMessage: (message: string) => void;
  onUploadDocument?: (file: File) => Promise<void>;
  isLoading: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  hasDocumentContext?: boolean;
  documentName?: string;
  onClearDocument?: () => void;
}

export const ChatInput: React.FC<ChatInputProps> = ({
  onSendMessage,
  onUploadDocument,
  isLoading,
  disabled = false,
  autoFocus = false,
  hasDocumentContext = false,
  documentName,
  onClearDocument
}) => {
  const [message, setMessage] = useState('');
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [showVoiceConversation, setShowVoiceConversation] = useState(false);
  const [showRealityCheck, setShowRealityCheck] = useState(false);
  const [selectedVibe, setSelectedVibe] = useState<string | null>(null);
  const [vibePrompt, setVibePrompt] = useState('');
  const [selectedModel, setSelectedModel] = useState<'pulse' | 'thinking' | 'pro'>(
    () => (localStorage.getItem('ssgpt-model') as 'pulse' | 'thinking' | 'pro') || 'pulse'
  );
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  React.useEffect(() => {
    if (autoFocus && textareaRef.current && !isLoading) {
      textareaRef.current.focus();
    }
  }, [autoFocus, isLoading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim() && !isLoading && !disabled) {
      const finalMessage = vibePrompt ? `${message.trim()} ${vibePrompt}` : message.trim();
      onSendMessage(finalMessage);
      setMessage('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setMessage(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onUploadDocument) return;

    if (file.size > 10 * 1024 * 1024) {
      toast({ title: "File too large", description: "Maximum file size is 10MB", variant: "destructive" });
      return;
    }

    const allowedTypes = ['text/plain', 'application/pdf', 'application/json', 'text/csv', 'text/markdown', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    const allowedExtensions = ['.txt', '.pdf', '.json', '.csv', '.md', '.docx'];
    const isValidType = allowedTypes.includes(file.type) || allowedExtensions.some(ext => file.name.toLowerCase().endsWith(ext));
    
    if (!isValidType) {
      toast({ title: "Unsupported file type", description: "Supported formats: TXT, PDF, JSON, CSV, MD, DOCX", variant: "destructive" });
      return;
    }

    setIsUploadingDoc(true);
    try {
      await onUploadDocument(file);
      toast({ title: "Document uploaded", description: `${file.name} is ready. Ask me anything about it!` });
    } catch (error) {
      console.error('Document upload error:', error);
      toast({ title: "Upload failed", description: error instanceof Error ? error.message : "Could not process document", variant: "destructive" });
    } finally {
      setIsUploadingDoc(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="bg-transparent p-3 sm:p-4 pb-4 sm:pb-6">
      {/* Document context indicator */}
      {hasDocumentContext && documentName && (
        <div className="max-w-3xl mx-auto mb-2">
          <div className="flex items-center gap-2 px-3 py-2 bg-primary/10 rounded-full text-sm backdrop-blur-md">
            <FileText className="h-4 w-4 text-primary" />
            <span className="text-muted-foreground">Chatting about:</span>
            <span className="font-medium text-foreground truncate">{documentName}</span>
            <Button variant="ghost" size="icon" className="h-5 w-5 ml-auto hover:bg-destructive/20 rounded-full" onClick={onClearDocument}>
              <X className="h-3 w-3" />
            </Button>
          </div>
        </div>
      )}

      <div className="max-w-3xl mx-auto mb-2 flex items-center gap-2">
        <PersonalityModeSelector />
        <ModelSelector
          selectedModel={selectedModel}
          onSelectModel={(id) => {
            setSelectedModel(id);
            localStorage.setItem('ssgpt-model', id);
          }}
        />
        <div className="flex-1 overflow-hidden">
          <VibePresets
            selectedVibe={selectedVibe}
            onSelectVibe={(id, prompt) => {
              setSelectedVibe(id);
              setVibePrompt(prompt);
            }}
          />
        </div>
      </div>

      {/* Hidden file input */}
      <input ref={fileInputRef} type="file" accept=".txt,.pdf,.json,.csv,.md,.docx" onChange={handleFileUpload} className="hidden" />

      {/* Liquid Glass Input Bar */}
      <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">
        <div className={cn(
          "relative flex items-end gap-1 sm:gap-2 rounded-[2rem] px-2 py-2",
          "bg-background/60 dark:bg-card/40",
          "backdrop-blur-2xl backdrop-saturate-150",
          "border border-border/30 dark:border-border/20",
          "shadow-[0_8px_32px_hsl(var(--primary)/0.06),0_2px_8px_hsl(var(--foreground)/0.04),inset_0_1px_0_hsl(0_0%_100%/0.5)]",
          "dark:shadow-[0_8px_32px_hsl(var(--primary)/0.12),0_2px_8px_hsl(0_0%_0%/0.3),inset_0_1px_0_hsl(0_0%_100%/0.06)]",
          "transition-all duration-300",
          "focus-within:shadow-[0_8px_40px_hsl(var(--primary)/0.12),0_2px_12px_hsl(var(--foreground)/0.06),inset_0_1px_0_hsl(0_0%_100%/0.6)]",
          "focus-within:border-primary/20"
        )}>
          {/* Plus / Upload Button */}
          <button
            type="button"
            disabled={isLoading || disabled || isUploadingDoc}
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              "flex-shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center",
              "bg-secondary/60 dark:bg-secondary/30 hover:bg-secondary dark:hover:bg-secondary/50",
              "text-muted-foreground hover:text-foreground",
              "transition-all duration-200",
              "backdrop-blur-sm"
            )}
            title="Upload document"
          >
            {isUploadingDoc ? <Loader2 className="h-4 w-4 sm:h-5 sm:w-5 animate-spin" /> : <Plus className="h-4 w-4 sm:h-5 sm:w-5" />}
          </button>

          {/* Text Input */}
          <textarea
            ref={textareaRef}
            value={message}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            placeholder={hasDocumentContext ? `Ask about ${documentName}...` : "Ask SSGPT"}
            disabled={isLoading || disabled}
            rows={1}
            className={cn(
              "flex-1 bg-transparent border-0 outline-none resize-none",
              "text-base text-foreground placeholder:text-muted-foreground/60",
              "py-2 px-1 sm:px-2",
              "min-h-[36px] max-h-[200px]",
              "focus:ring-0 focus:outline-none"
            )}
          />

          {/* Character count */}
          {message.length > 1000 && (
            <span className="absolute -top-6 right-4 text-xs text-muted-foreground">{message.length}/2000</span>
          )}

          {/* Reality Check Button */}
          <button
            type="button"
            disabled={isLoading || disabled}
            onClick={() => setShowRealityCheck(true)}
            className={cn(
              "flex-shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center",
              "text-red-500/70 hover:text-red-500 hover:bg-red-500/10",
              "transition-all duration-200"
            )}
            title="Reality Check"
          >
            <Camera className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>

          {/* Voice / Mic Button */}
          <button
            type="button"
            disabled={isLoading || disabled}
            onClick={() => setShowVoiceConversation(true)}
            className={cn(
              "flex-shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center",
              "text-muted-foreground/70 hover:text-foreground",
              "transition-all duration-200"
            )}
            title="Voice conversation"
          >
            <Mic className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>

          {/* Send Button */}
          <button
            type="submit"
            disabled={!message.trim() || isLoading || disabled}
            className={cn(
              "flex-shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center",
              "transition-all duration-300",
              message.trim() && !isLoading
                ? "bg-foreground text-background shadow-lg hover:scale-110 active:scale-95"
                : "bg-muted text-muted-foreground/40 cursor-not-allowed"
            )}
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </div>
      </form>

      {/* Hint text */}
      <p className="text-[11px] text-muted-foreground/50 text-center mt-2.5 max-w-3xl mx-auto">
        {hasDocumentContext ? "Ask questions about your uploaded document" : "SSGPT can make mistakes. Please verify important information."}
      </p>

      <VoiceConversation open={showVoiceConversation} onOpenChange={setShowVoiceConversation} />
      <RealityCheckModal open={showRealityCheck} onOpenChange={setShowRealityCheck} />
    </div>
  );
};
