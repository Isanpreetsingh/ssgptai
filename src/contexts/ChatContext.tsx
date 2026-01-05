import React, { createContext, useContext, useReducer, useEffect, ReactNode, useState } from 'react';
import { ChatState, Conversation, Message } from '@/types/chat';
import { chatReducer, initialChatState } from '@/reducers/chatReducer';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { chatStateSchema, customizationSchema } from '@/lib/validation';
import { generateShareId } from '@/lib/sharing';

interface ChatContextType {
  state: ChatState;
  startNewConversation: () => void;
  selectConversation: (conversationId: string) => void;
  sendMessage: (content: string) => Promise<void>;
  deleteConversation: (conversationId: string) => void;
  clearAllConversations: () => void;
  renameConversation: (conversationId: string, title: string) => void;
  shareConversation: (conversationId: string, expiration?: string) => Promise<{ shareId: string; viewCount: number; expiresAt: string | null } | null>;
  unshareConversation: (conversationId: string) => Promise<void>;
  uploadDocument: (file: File) => Promise<void>;
  clearDocumentContext: () => void;
  isSharing: boolean;
  currentDocumentContext?: { fileName: string; content: string; uploadedAt: string };
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export const useChatContext = () => {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChatContext must be used within a ChatProvider');
  }
  return context;
};

interface ChatProviderProps {
  children: ReactNode;
}

export const ChatProvider: React.FC<ChatProviderProps> = ({ children }) => {
  const [state, dispatch] = useReducer(chatReducer, initialChatState);
  const [isSharing, setIsSharing] = useState(false);
  const { toast } = useToast();

  // Load chat history from localStorage on mount with validation
  useEffect(() => {
    const savedState = localStorage.getItem('chat-history');
    if (savedState) {
      try {
        const parsedState = JSON.parse(savedState);
        const validatedState = chatStateSchema.parse(parsedState) as ChatState;
        dispatch({ type: 'LOAD_STATE', payload: validatedState });
      } catch (error) {
        console.error('Invalid chat history, resetting:', error);
        localStorage.removeItem('chat-history');
      }
    }
  }, []);

  // Save to localStorage whenever state changes (with quota handling)
  useEffect(() => {
    if (state.conversations.length > 0) {
      try {
        // Create a sanitized state that doesn't store large base64 images
        const sanitizedState = {
          ...state,
          conversations: state.conversations.map(conv => ({
            ...conv,
            messages: conv.messages.map(msg => {
              // Skip storing base64 image data - only keep external URLs
              if (msg.imageUrl && msg.imageUrl.startsWith('data:')) {
                return { ...msg, imageUrl: undefined, content: msg.content || 'Image (expired - regenerate to view)' };
              }
              return msg;
            })
          }))
        };
        localStorage.setItem('chat-history', JSON.stringify(sanitizedState));
      } catch (error) {
        if (error instanceof Error && error.name === 'QuotaExceededError') {
          console.warn('localStorage quota exceeded, pruning old conversations');
          // Remove oldest conversations to free space
          const prunedConversations = state.conversations.slice(0, Math.max(10, Math.floor(state.conversations.length / 2)));
          try {
            localStorage.setItem('chat-history', JSON.stringify({
              ...state,
              conversations: prunedConversations
            }));
            toast({
              title: "Storage limit reached",
              description: "Some older conversations were removed to free up space.",
              variant: "destructive",
            });
          } catch {
            // If still failing, clear all
            localStorage.removeItem('chat-history');
          }
        }
      }
    }
  }, [state, toast]);

  const startNewConversation = () => {
    const newConversation: Conversation = {
      id: crypto.randomUUID(),
      title: 'New Chat',
      timestamp: new Date().toISOString(),
      messages: []
    };
    dispatch({ type: 'START_NEW_CONVERSATION', payload: newConversation });
  };

  const selectConversation = (conversationId: string) => {
    dispatch({ type: 'SELECT_CONVERSATION', payload: conversationId });
  };

  const sendMessage = async (content: string) => {
    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
      type: 'text'
    };

    dispatch({ type: 'ADD_MESSAGE', payload: userMessage });
    dispatch({ type: 'SET_LOADING', payload: true });

    try {
      const trimmed = content.trim();
      const lowerTrimmed = trimmed.toLowerCase();
      
      // Check for image generation - natural language patterns
      const imagePatterns = [
        /^generate\s+(an?\s+)?image\s+(of\s+)?/i,
        /^create\s+(an?\s+)?image\s+(of\s+)?/i,
        /^make\s+(an?\s+)?image\s+(of\s+)?/i,
        /^draw\s+(an?\s+)?/i,
        /^generate\s+picture\s+(of\s+)?/i,
        /^create\s+picture\s+(of\s+)?/i,
        /^make\s+picture\s+(of\s+)?/i,
        /^\/image\s+/i,
      ];
      
      const isImageRequest = imagePatterns.some(pattern => pattern.test(trimmed));
      
      if (isImageRequest) {
        // Extract the prompt by removing the command prefix
        let prompt = trimmed;
        for (const pattern of imagePatterns) {
          prompt = prompt.replace(pattern, '');
        }
        prompt = prompt.trim();
        
        if (!prompt) {
          throw new Error('Please describe what image you want to generate');
        }
        
        if (prompt.length > 2000) {
          throw new Error('Image prompt too long (max 2000 characters)');
        }
        
        const { data, error } = await supabase.functions.invoke('generate-image', {
          body: { prompt }
        });
        
        if (error) {
          throw new Error('Image generation service is temporarily unavailable');
        }

        if (data.error) {
          throw new Error(data.error);
        }

        const assistantMessage: Message = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: data.description || `Here's the generated image for: "${prompt}"`,
          timestamp: new Date().toISOString(),
          type: 'image',
          imageUrl: data.imageUrl
        };
        dispatch({ type: 'ADD_MESSAGE', payload: assistantMessage });

        // Update conversation title if it's the first message
        if (state.currentMessages.length === 1) {
          const title = `Image: ${prompt.length > 25 ? prompt.substring(0, 25) + '...' : prompt}`;
          dispatch({ type: 'UPDATE_CONVERSATION_TITLE', payload: { id: state.activeConversationId!, title } });
        }
        return;
      }
      
      // Check for web search - natural language patterns
      const webPatterns = [
        /^search\s+(the\s+)?(web\s+)?(for\s+)?/i,
        /^search\s+online\s+(for\s+)?/i,
        /^look\s+up\s+/i,
        /^find\s+(me\s+)?(info|information)\s+(about\s+|on\s+)?/i,
        /^what('s|\s+is)\s+the\s+latest\s+(news\s+)?(about\s+|on\s+)?/i,
        /^\/web\s+/i,
      ];
      
      const isWebSearch = webPatterns.some(pattern => pattern.test(trimmed));
      
      if (isWebSearch) {
        let query = trimmed;
        for (const pattern of webPatterns) {
          query = query.replace(pattern, '');
        }
        query = query.trim();
        
        if (!query) {
          throw new Error('Please provide a search query');
        }
        
        // Validate query length
        if (query.length > 500) {
          throw new Error('Search query too long (max 500 characters)');
        }
        
        const { data, error } = await supabase.functions.invoke('web-search', {
          body: { query }
        });
        
        if (error) {
          throw new Error('Web search service is temporarily unavailable');
        }

        const assistantMessage: Message = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: data.response || 'No results found.',
          timestamp: new Date().toISOString(),
          type: 'text'
        };
        dispatch({ type: 'ADD_MESSAGE', payload: assistantMessage });

        // Update conversation title if it's the first message
        if (state.currentMessages.length === 1) {
          const title = `Web: ${query.length > 30 ? query.substring(0, 30) + '...' : query}`;
          dispatch({ type: 'UPDATE_CONVERSATION_TITLE', payload: { id: state.activeConversationId!, title } });
        }
        return;
      }

      // Validate message length
      if (content.trim().length > 4000) {
        throw new Error('Message too long (max 4000 characters)');
      }

      // Get conversation history for context (limit to last 10 messages)
      const conversationHistory = state.currentMessages.slice(-10);
      
      // Get customization settings from localStorage with validation
      const customizationSettings = localStorage.getItem('ssgpt-customization');
      let customization = null;
      if (customizationSettings) {
        try {
          const parsed = JSON.parse(customizationSettings);
          customization = customizationSchema.parse(parsed);
        } catch (error) {
          console.error('Invalid customization settings, ignoring:', error);
        }
      }

      // Get document context if available
      const currentConv = state.conversations.find(c => c.id === state.activeConversationId);
      const documentContext = currentConv?.documentContext;
      
      const { data, error } = await supabase.functions.invoke('chat-with-gemini', {
        body: {
          message: content,
          conversationHistory,
          customization,
          documentContext: documentContext ? {
            fileName: documentContext.fileName,
            content: documentContext.content
          } : null
        }
      });

      if (error) {
        throw new Error('AI service is temporarily unavailable');
      }

      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: data.response || 'Sorry, I could not generate a response.',
        timestamp: new Date().toISOString(),
        type: 'text'
      };

      dispatch({ type: 'ADD_MESSAGE', payload: assistantMessage });
      
      // Update conversation title if it's the first message
      if (state.currentMessages.length === 1) {
        const title = content.length > 30 ? content.substring(0, 30) + '...' : content;
        dispatch({ type: 'UPDATE_CONVERSATION_TITLE', payload: { id: state.activeConversationId!, title } });
      }
    } catch (error) {
      console.error('Failed to send message:', error);
      const message = error instanceof Error ? error.message : 'Failed to send message. Please try again.';
      dispatch({ type: 'SET_ERROR', payload: message });
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });

      // Add a graceful assistant fallback so the chat continues
      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: `I'm having trouble processing your request. Please try again in a moment.`,
        timestamp: new Date().toISOString(),
        type: 'error'
      };
      dispatch({ type: 'ADD_MESSAGE', payload: assistantMessage });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  };

  const deleteConversation = (conversationId: string) => {
    dispatch({ type: 'DELETE_CONVERSATION', payload: conversationId });
    toast({
      title: "Conversation deleted",
      description: "The conversation has been removed.",
    });
  };

  const clearAllConversations = () => {
    dispatch({ type: 'CLEAR_ALL_CONVERSATIONS' });
    localStorage.removeItem('chat-history');
    toast({
      title: "All conversations cleared",
      description: "Your chat history has been reset.",
    });
  };

  const renameConversation = (conversationId: string, title: string) => {
    dispatch({ type: 'UPDATE_CONVERSATION_TITLE', payload: { id: conversationId, title } });
    toast({
      title: "Conversation renamed",
      description: "The conversation title has been updated.",
    });
  };

  const shareConversation = async (conversationId: string, expiration?: string): Promise<{ shareId: string; viewCount: number; expiresAt: string | null } | null> => {
    const conversation = state.conversations.find(c => c.id === conversationId);
    if (!conversation) return null;

    // Check if already shared
    if (conversation.shareId) {
      // Fetch updated view count
      const { data } = await supabase
        .from('shared_conversations')
        .select('view_count, share_id, expires_at')
        .eq('share_id', conversation.shareId)
        .maybeSingle();
      
      if (data) {
        return { shareId: data.share_id, viewCount: data.view_count || 0, expiresAt: data.expires_at };
      }
    }

    setIsSharing(true);
    try {
      const shareId = generateShareId();
      
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Calculate expiration date
      let expiresAt: string | null = null;
      if (expiration && expiration !== 'never') {
        const now = new Date();
        switch (expiration) {
          case '1h':
            expiresAt = new Date(now.getTime() + 60 * 60 * 1000).toISOString();
            break;
          case '24h':
            expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
            break;
          case '7d':
            expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
            break;
          case '30d':
            expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
            break;
        }
      }

      const { error } = await supabase
        .from('shared_conversations')
        .insert([{
          share_id: shareId,
          user_id: user.id,
          title: conversation.title,
          messages: JSON.parse(JSON.stringify(conversation.messages)),
          expires_at: expiresAt,
        }]);

      if (error) throw error;

      // Update local state
      dispatch({ 
        type: 'UPDATE_CONVERSATION_SHARE', 
        payload: { id: conversationId, shareId, isShared: true, expiresAt } 
      });

      return { shareId, viewCount: 0, expiresAt };
    } catch (error) {
      console.error('Failed to share conversation:', error);
      throw error;
    } finally {
      setIsSharing(false);
    }
  };

  const unshareConversation = async (conversationId: string): Promise<void> => {
    const conversation = state.conversations.find(c => c.id === conversationId);
    if (!conversation?.shareId) return;

    try {
      const { error } = await supabase
        .from('shared_conversations')
        .delete()
        .eq('share_id', conversation.shareId);

      if (error) throw error;

      // Update local state
      dispatch({ 
        type: 'UPDATE_CONVERSATION_SHARE', 
        payload: { id: conversationId, shareId: undefined, isShared: false } 
      });
    } catch (error) {
      console.error('Failed to unshare conversation:', error);
      throw error;
    }
  };

  const uploadDocument = async (file: File): Promise<void> => {
    if (!state.activeConversationId) {
      throw new Error('No active conversation');
    }

    // Read file as base64
    const reader = new FileReader();
    
    return new Promise((resolve, reject) => {
      reader.onload = async () => {
        try {
          const base64Content = (reader.result as string).split(',')[1];
          
          const { data, error } = await supabase.functions.invoke('parse-document', {
            body: {
              fileContent: base64Content,
              fileName: file.name,
              fileType: file.type
            }
          });

          if (error) throw error;
          if (data.error) throw new Error(data.error);

          // Store document context
          dispatch({
            type: 'SET_DOCUMENT_CONTEXT',
            payload: {
              id: state.activeConversationId!,
              documentContext: {
                fileName: file.name,
                content: data.text,
                uploadedAt: new Date().toISOString()
              }
            }
          });

          // Update conversation title
          dispatch({
            type: 'UPDATE_CONVERSATION_TITLE',
            payload: {
              id: state.activeConversationId!,
              title: `📄 ${file.name.length > 25 ? file.name.substring(0, 25) + '...' : file.name}`
            }
          });

          // Add system message about document upload
          const docMessage: Message = {
            id: crypto.randomUUID(),
            role: 'assistant',
            content: `I've loaded **${file.name}** (${data.charCount.toLocaleString()} characters). Feel free to ask me anything about this document!`,
            timestamp: new Date().toISOString(),
            type: 'document',
            documentName: file.name
          };
          dispatch({ type: 'ADD_MESSAGE', payload: docMessage });

          resolve();
        } catch (err) {
          reject(err);
        }
      };

      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  };

  const clearDocumentContext = () => {
    if (!state.activeConversationId) return;
    dispatch({ type: 'CLEAR_DOCUMENT_CONTEXT', payload: state.activeConversationId });
    toast({
      title: "Document cleared",
      description: "Document context has been removed from this conversation.",
    });
  };

  // Get current document context
  const currentConversation = state.conversations.find(c => c.id === state.activeConversationId);
  const currentDocumentContext = currentConversation?.documentContext;

  return (
    <ChatContext.Provider
      value={{
        state,
        startNewConversation,
        selectConversation,
        sendMessage,
        deleteConversation,
        clearAllConversations,
        renameConversation,
        shareConversation,
        unshareConversation,
        uploadDocument,
        clearDocumentContext,
        isSharing,
        currentDocumentContext,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};