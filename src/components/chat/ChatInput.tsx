import React, { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Send, Loader2, FileText, X, Phone } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { VoiceConversation } from './VoiceConversation';
import { PersonalityModeSelector } from './PersonalityModeSelector';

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
  
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Auto-focus text area when autoFocus prop changes (after AI responses)
  React.useEffect(() => {
    if (autoFocus && textareaRef.current && !isLoading) {
      textareaRef.current.focus();
    }
  }, [autoFocus, isLoading]);
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim() && !isLoading && !disabled) {
      onSendMessage(message.trim());
      setMessage('');
      // Reset textarea height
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

    // Auto-resize textarea
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  };


  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onUploadDocument) return;

    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Maximum file size is 10MB",
        variant: "destructive"
      });
      return;
    }

    // Validate file type
    const allowedTypes = [
      'text/plain',
      'application/pdf',
      'application/json',
      'text/csv',
      'text/markdown',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];
    const allowedExtensions = ['.txt', '.pdf', '.json', '.csv', '.md', '.docx'];
    
    const isValidType = allowedTypes.includes(file.type) || 
      allowedExtensions.some(ext => file.name.toLowerCase().endsWith(ext));
    
    if (!isValidType) {
      toast({
        title: "Unsupported file type",
        description: "Supported formats: TXT, PDF, JSON, CSV, MD, DOCX",
        variant: "destructive"
      });
      return;
    }

    setIsUploadingDoc(true);
    try {
      await onUploadDocument(file);
      toast({
        title: "Document uploaded",
        description: `${file.name} is ready. Ask me anything about it!`,
      });
    } catch (error) {
      console.error('Document upload error:', error);
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Could not process document",
        variant: "destructive"
      });
    } finally {
      setIsUploadingDoc(false);
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return <div className="border-t border-border bg-background/80 backdrop-blur-sm p-3 sm:p-4">
      {/* Document context indicator */}
      {hasDocumentContext && documentName && (
        <div className="max-w-4xl mx-auto mb-2">
          <div className="flex items-center gap-2 px-3 py-2 bg-primary/10 rounded-lg text-sm">
            <FileText className="h-4 w-4 text-primary" />
            <span className="text-muted-foreground">Chatting about:</span>
            <span className="font-medium text-foreground truncate">{documentName}</span>
            <Button
              variant="ghost"
              size="icon"
              className="h-5 w-5 ml-auto hover:bg-destructive/20"
              onClick={onClearDocument}
            >
              <X className="h-3 w-3" />
            </Button>
          </div>
        </div>
      )}
      
      <div className="max-w-4xl mx-auto mb-2 flex items-center">
        <PersonalityModeSelector />
      </div>
      <form onSubmit={handleSubmit} className="flex gap-2 sm:gap-3 max-w-4xl mx-auto">
        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.pdf,.json,.csv,.md,.docx"
          onChange={handleFileUpload}
          className="hidden"
        />
        
        <div className="flex-1 relative">
          <Textarea 
            ref={textareaRef} 
            value={message} 
            onChange={handleTextChange} 
            onKeyDown={handleKeyDown} 
            placeholder={hasDocumentContext 
              ? `Ask a question about ${documentName}...` 
              : "Type your message... (Press Enter to send, Shift+Enter for new line)"
            }
            disabled={isLoading || disabled} 
            className={cn(
              "min-h-[44px] sm:min-h-[48px] max-h-[200px] resize-none pr-12 text-base sm:text-sm",
              "border-border/40 focus:border-primary/40",
              "transition-all duration-200"
            )} 
            rows={1} 
          />
          
          {/* Character count - shown when approaching limit */}
          {message.length > 1000 && <span className="absolute bottom-2 left-3 text-xs text-muted-foreground">
              {message.length}/2000
            </span>}
        </div>
        
        {/* Document upload button */}
        <Button
          type="button"
          variant="outline"
          size="send-icon"
          disabled={isLoading || disabled || isUploadingDoc}
          onClick={() => fileInputRef.current?.click()}
          className="self-end mb-1 min-h-[44px] sm:min-h-[48px] min-w-[44px] sm:min-w-[48px]"
          title="Upload document (PDF, TXT, DOCX, etc.)"
        >
          {isUploadingDoc ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FileText className="h-4 w-4" />
          )}
        </Button>
        
        {/* Voice conversation button */}
        <Button
          type="button"
          variant="outline"
          size="send-icon"
          disabled={isLoading || disabled}
          onClick={() => setShowVoiceConversation(true)}
          className="self-end mb-1 min-h-[44px] sm:min-h-[48px] min-w-[44px] sm:min-w-[48px]"
          title="Voice conversation"
        >
          <Phone className="h-4 w-4" />
        </Button>

        
        <Button 
          type="submit" 
          variant="send" 
          size="send-icon" 
          disabled={!message.trim() || isLoading || disabled} 
          className="self-end mb-1 min-h-[44px] sm:min-h-[48px] min-w-[44px] sm:min-w-[48px]"
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </form>
      
      {/* Hint text */}
      <p className="text-xs text-muted-foreground text-center mt-2 max-w-4xl mx-auto px-2">
        {hasDocumentContext 
          ? "Ask questions about your uploaded document" 
          : "SSGPT can make mistakes. Please verify important information."
        }
      </p>

      {/* Voice conversation dialog */}
      <VoiceConversation 
        open={showVoiceConversation} 
        onOpenChange={setShowVoiceConversation} 
      />
    </div>;
};