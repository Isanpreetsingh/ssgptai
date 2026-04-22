import React, { createContext, useContext, useReducer, useEffect, ReactNode, useState, useCallback, useRef } from 'react';
import { ChatState, Conversation, Message } from '@/types/chat';
import { chatReducer, initialChatState } from '@/reducers/chatReducer';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { customizationSchema } from '@/lib/validation';
import { generateShareId } from '@/lib/sharing';
import { useAuth } from '@/contexts/AuthContext';
import { PersonalityMode } from '@/contexts/PersonalityModeContext';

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
  isLoadingHistory: boolean;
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
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const { toast } = useToast();
  const { user } = useAuth();
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const hasLoadedRef = useRef<string | null>(null);
  const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  const parseFunctionError = async (error: any, fallback: string) => {
    let message = fallback;
    const response = error?.context;

    if (response instanceof Response) {
      try {
        const payload = await response.clone().json();
        message = payload?.response || payload?.error || payload?.message || message;
      } catch {
        try {
          const text = await response.clone().text();
          if (text) message = text;
        } catch {
          // Ignore body parse failures
        }
      }
    }

    if (message === fallback && typeof error?.message === 'string' && error.message) {
      message = error.message;
    }

    return {
      message,
      status: response instanceof Response ? response.status : 0,
    };
  };

  const invokeChatResponse = async (payload: Record<string, unknown>) => {
    const fallbackMessage = 'The chat service is temporarily unavailable. Please try again in a moment.';
    let lastMessage = fallbackMessage;

    for (let attempt = 0; attempt < 2; attempt++) {
      const { data, error } = await supabase.functions.invoke('chat-with-gemini', {
        body: payload,
      });

      if (!error && data?.ok !== false && typeof data?.response === 'string' && data.response.trim()) {
        return data;
      }

      const parsed = error
        ? await parseFunctionError(error, fallbackMessage)
        : { message: fallbackMessage, status: 503 };

      lastMessage = parsed.message;
      const retryable = [408, 425, 429, 500, 502, 503, 504].includes(parsed.status) || /temporar|unavailable|busy|capacity|timeout/i.test(parsed.message);

      if (retryable && attempt < 1) {
        await wait(800 * (attempt + 1));
        continue;
      }

      throw new Error(parsed.message);
    }

    throw new Error(lastMessage);
  };

  // Load chat history from database when user logs in
  useEffect(() => {
    const loadConversationsFromDB = async () => {
      if (!user) {
        dispatch({ type: 'CLEAR_ALL_CONVERSATIONS' });
        hasLoadedRef.current = null;
        setIsLoadingHistory(false);
        return;
      }

      // Prevent duplicate loads for the same user
      if (hasLoadedRef.current === user.id) return;
      hasLoadedRef.current = user.id;

      setIsLoadingHistory(true);
      try {
        const { data, error } = await supabase
          .from('user_conversations')
          .select('conversation_id,title,created_at,last_message,share_id,is_shared,share_expires_at,document_context,updated_at,messages')
          .eq('user_id', user.id)
          .order('updated_at', { ascending: false })
          .limit(50);

        if (error) {
          console.error('Failed to load conversations:', error);
          setIsLoadingHistory(false);
          return;
        }

        if (data && data.length > 0) {
          const conversations: Conversation[] = data.map(conv => ({
            id: conv.conversation_id,
            title: conv.title,
            timestamp: conv.created_at,
            messages: (conv.messages as unknown as Message[]) || [],
            lastMessage: conv.last_message || undefined,
            shareId: conv.share_id || undefined,
            isShared: conv.is_shared || false,
            shareExpiresAt: conv.share_expires_at || undefined,
            documentContext: conv.document_context ? (conv.document_context as { fileName: string; content: string; uploadedAt: string }) : undefined,
          }));

          dispatch({
            type: 'LOAD_STATE',
            payload: {
              conversations,
              activeConversationId: null,
              currentMessages: [],
              isLoading: false,
              error: null,
            }
          });
        }
      } catch (error) {
        console.error('Error loading conversations:', error);
      } finally {
        setIsLoadingHistory(false);
      }
    };

    loadConversationsFromDB();
  }, [user]);

  // Debounced save to database
  const saveConversationToDB = useCallback(async (conversation: Conversation) => {
    if (!user) return;

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const upsertData: any = {
        user_id: user.id,
        conversation_id: conversation.id,
        title: conversation.title,
        messages: conversation.messages,
        last_message: conversation.lastMessage || null,
        document_context: conversation.documentContext || null,
        share_id: conversation.shareId || null,
        is_shared: conversation.isShared || false,
        share_expires_at: conversation.shareExpiresAt || null,
      };

      const { error } = await supabase
        .from('user_conversations')
        .upsert(upsertData, {
          onConflict: 'user_id,conversation_id'
        });

      if (error) {
        console.error('Failed to save conversation:', error);
      }
    } catch (error) {
      console.error('Error saving conversation:', error);
    }
  }, [user]);

  // Generate AI-powered conversation title
  const generateAndSetTitle = useCallback(async (firstMessage: string, conversationId: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('generate-title', {
        body: { message: firstMessage }
      });

      const title = (!error && data?.title) 
        ? data.title 
        : firstMessage.length > 30 ? firstMessage.substring(0, 30) + '...' : firstMessage;

      dispatch({ type: 'UPDATE_CONVERSATION_TITLE', payload: { id: conversationId, title } });
    } catch {
      const title = firstMessage.length > 30 ? firstMessage.substring(0, 30) + '...' : firstMessage;
      dispatch({ type: 'UPDATE_CONVERSATION_TITLE', payload: { id: conversationId, title } });
    }
  }, []);

  // Save conversations to database with debouncing
  useEffect(() => {
    if (!user || state.conversations.length === 0) return;

    // Clear any pending save
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // Debounce save to avoid too many writes
    saveTimeoutRef.current = setTimeout(() => {
      const activeConv = state.conversations.find(c => c.id === state.activeConversationId);
      if (activeConv && activeConv.messages.length > 0) {
        saveConversationToDB(activeConv);
      }
    }, 1000);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [state.conversations, state.activeConversationId, user, saveConversationToDB]);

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

        // Check image generation limit
        if (user) {
          const { data: limitData, error: limitError } = await supabase.rpc('check_image_limit', { p_user_id: user.id });
          if (limitError) {
            console.error('Image limit check error:', limitError);
          } else if (limitData && !(limitData as any).allowed) {
            const resetAt = (limitData as any).reset_at;
            throw new Error(`IMAGE_LIMIT_REACHED::${resetAt || ''}`);
          }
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

        // Award 10 points for image generation
        if (user) {
          supabase.rpc('add_rank_points', { p_user_id: user.id, p_points: 10 }).then(() => {});
        }

        if (state.currentMessages.length === 1) {
          generateAndSetTitle(content, state.activeConversationId!);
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
        generateAndSetTitle(content, state.activeConversationId!);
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

      // Check if this is the first message in a new session (no prior messages in this conversation)
      const isFirstMessageInSession = state.currentMessages.length === 0 && state.conversations.length > 0;
      
      // Get personality mode and model from localStorage
      const personalityMode = (localStorage.getItem('ssgpt-personality-mode') || 'normal') as PersonalityMode;
      const modelId = localStorage.getItem('ssgpt-model') || 'pulse';

      const data = await invokeChatResponse({
        message: content,
        conversationHistory,
        customization,
        personalityMode,
        modelId,
        documentContext: documentContext ? {
          fileName: documentContext.fileName,
          content: documentContext.content
        } : null,
        isReturningUser: isFirstMessageInSession && state.conversations.length > 1
      });

      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: data.response || 'Sorry, I could not generate a response.',
        timestamp: new Date().toISOString(),
        type: 'text'
      };

      dispatch({ type: 'ADD_MESSAGE', payload: assistantMessage });
      
      // Award 5 points for chat message
      if (user) {
        supabase.rpc('add_rank_points', { p_user_id: user.id, p_points: 5 }).then(() => {});
      }

      // Update conversation title if it's the first message
      if (state.currentMessages.length === 1) {
        generateAndSetTitle(content, state.activeConversationId!);
      }
    } catch (error) {
      console.error('Failed to send message:', error);
      const message = error instanceof Error ? error.message : 'Failed to send message. Please try again.';
      
      // Re-throw image limit errors so UI can show the modal
      if (message.startsWith('IMAGE_LIMIT_REACHED::')) {
        dispatch({ type: 'SET_LOADING', payload: false });
        throw error;
      }
      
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

  const deleteConversation = async (conversationId: string) => {
    // Delete from database
    if (user) {
      try {
        await supabase
          .from('user_conversations')
          .delete()
          .eq('user_id', user.id)
          .eq('conversation_id', conversationId);
      } catch (error) {
        console.error('Failed to delete conversation from DB:', error);
      }
    }

    dispatch({ type: 'DELETE_CONVERSATION', payload: conversationId });
    toast({
      title: "Conversation deleted",
      description: "The conversation has been removed.",
    });
  };

  const clearAllConversations = async () => {
    // Delete all from database
    if (user) {
      try {
        await supabase
          .from('user_conversations')
          .delete()
          .eq('user_id', user.id);
      } catch (error) {
        console.error('Failed to clear conversations from DB:', error);
      }
    }

    dispatch({ type: 'CLEAR_ALL_CONVERSATIONS' });
    toast({
      title: "All conversations cleared",
      description: "Your chat history has been reset.",
    });
  };

  const renameConversation = (conversationId: string, title: string) => {
    dispatch({ type: 'UPDATE_CONVERSATION_TITLE', payload: { id: conversationId, title } });
    
    // Update in database
    if (user) {
      const conv = state.conversations.find(c => c.id === conversationId);
      if (conv) {
        saveConversationToDB({ ...conv, title });
      }
    }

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
      
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) throw new Error('Not authenticated');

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
          user_id: authUser.id,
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
        isLoadingHistory,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};
