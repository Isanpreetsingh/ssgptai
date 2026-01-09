import React, { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Send, Loader2, Mic, MicOff, FileText, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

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
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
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

  const startRecording = async () => {
    try {
      // Check if getUserMedia is supported
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        toast({
          title: "Microphone not supported",
          description: "Your browser doesn't support microphone access",
          variant: "destructive"
        });
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          sampleRate: 44100,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus'
      });
      mediaRecorderRef.current = mediaRecorder;
      
      const audioChunks: Blob[] = [];
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunks.push(event.data);
        }
      };
      
      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
        await transcribeAudio(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };
      
      mediaRecorder.start(1000); // Collect data every second
      setIsRecording(true);
      
      toast({
        title: "Recording started",
        description: "Speak into your microphone. Click again to stop.",
      });
    } catch (error) {
      console.error('Error starting recording:', error);
      let message = "Could not access microphone";
      
      if (error instanceof Error) {
        if (error.name === 'NotAllowedError') {
          message = "Microphone access denied. Please allow microphone permissions in your browser settings and try again.";
        } else if (error.name === 'NotFoundError') {
          message = "No microphone found. Please connect a microphone and try again.";
        } else if (error.name === 'NotSupportedError') {
          message = "Audio recording is not supported in your browser.";
        }
      }
      
      toast({
        title: "Recording failed",
        description: message,
        variant: "destructive"
      });
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const transcribeAudio = async (audioBlob: Blob) => {
    try {
      setIsTranscribing(true);
      
      // Convert blob to base64
      const reader = new FileReader();
      reader.readAsDataURL(audioBlob);
      
      reader.onloadend = async () => {
        try {
          const base64Audio = (reader.result as string).split(',')[1];
          
          const { data, error } = await supabase.functions.invoke('transcribe-audio', {
            body: { audio: base64Audio }
          });
          
          if (error) {
            // Check for rate limit error
            if (error.message?.includes('429') || error.message?.includes('busy')) {
              toast({
                title: "Service busy",
                description: "Please wait a moment and try again",
                variant: "destructive"
              });
              setIsTranscribing(false);
              return;
            }
            throw error;
          }
          
          // Check for error in response data
          if (data?.error) {
            toast({
              title: "Transcription unavailable",
              description: data.error,
              variant: "destructive"
            });
            setIsTranscribing(false);
            return;
          }
          
          if (data?.text) {
            const newText = data.text.trim();
            setMessage(prev => {
              const combined = prev ? prev + ' ' + newText : newText;
              return combined;
            });
            
            // Auto-resize textarea after a brief delay
            setTimeout(() => {
              if (textareaRef.current) {
                textareaRef.current.style.height = 'auto';
                textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
                textareaRef.current.focus();
              }
            }, 100);
            
            toast({
              title: "Voice recorded",
              description: "Speech converted to text successfully",
            });
          } else {
            toast({
              title: "No speech detected",
              description: "Please try speaking again",
              variant: "destructive"
            });
          }
        } catch (err) {
          console.error('Transcription error:', err);
          toast({
            title: "Transcription failed",
            description: "Could not convert speech to text",
            variant: "destructive"
          });
        } finally {
          setIsTranscribing(false);
        }
      };
    } catch (error) {
      console.error('Error transcribing audio:', error);
      toast({
        title: "Transcription failed",
        description: "Could not convert speech to text",
        variant: "destructive"
      });
    } finally {
      setIsTranscribing(false);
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
        
        <Button
          type="button"
          variant="outline"
          size="send-icon"
          disabled={isLoading || disabled || isTranscribing}
          onClick={isRecording ? stopRecording : startRecording}
          className={cn(
            "self-end mb-1 min-h-[44px] sm:min-h-[48px] min-w-[44px] sm:min-w-[48px]",
            isRecording && "bg-red-500 hover:bg-red-600 text-white border-red-500"
          )}
          title="Voice-to-text"
        >
          {isTranscribing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : isRecording ? (
            <MicOff className="h-4 w-4" />
          ) : (
            <Mic className="h-4 w-4" />
          )}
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

    </div>;
};