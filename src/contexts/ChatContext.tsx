import React, { createContext, useContext, useReducer, useEffect, ReactNode } from 'react';
import { ChatState, Conversation, Message } from '@/types/chat';
import { chatReducer, initialChatState } from '@/reducers/chatReducer';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { chatStateSchema, customizationSchema } from '@/lib/validation';

interface ChatContextType {
  state: ChatState;
  startNewConversation: () => void;
  selectConversation: (conversationId: string) => void;
  sendMessage: (content: string) => Promise<void>;
  deleteConversation: (conversationId: string) => void;
  clearAllConversations: () => void;
  renameConversation: (conversationId: string, title: string) => void;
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

  // Save to localStorage whenever state changes
  useEffect(() => {
    if (state.conversations.length > 0) {
      localStorage.setItem('chat-history', JSON.stringify(state));
    }
  }, [state]);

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
      // Check for realtime web search command
      const trimmed = content.trim();
      if (trimmed.toLowerCase().startsWith('/web ')) {
        const query = trimmed.replace(/^\/web\s+/i, '');
        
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
      
      // Create a placeholder message for streaming
      const assistantMessageId = crypto.randomUUID();
      const assistantMessage: Message = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        timestamp: new Date().toISOString(),
        type: 'text'
      };
      dispatch({ type: 'ADD_MESSAGE', payload: assistantMessage });

      // Use streaming endpoint
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;
      
      const response = await fetch(`${supabaseUrl}/functions/v1/chat-stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${supabaseKey}`,
        },
        body: JSON.stringify({
          message: content,
          conversationHistory,
          customization
        }),
      });

      if (!response.ok) {
        throw new Error('AI service is temporarily unavailable');
      }

      if (!response.body) {
        throw new Error('No response body');
      }

      // Read the stream
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let accumulatedContent = '';
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        
        // Process complete lines
        let newlineIndex: number;
        while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
          let line = buffer.slice(0, newlineIndex);
          buffer = buffer.slice(newlineIndex + 1);

          if (line.endsWith('\r')) line = line.slice(0, -1);
          if (line.startsWith(':') || line.trim() === '') continue;
          if (!line.startsWith('data: ')) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === '[DONE]') break;

          try {
            const parsed = JSON.parse(jsonStr);
            const deltaContent = parsed.choices?.[0]?.delta?.content;
            if (deltaContent) {
              accumulatedContent += deltaContent;
              dispatch({ 
                type: 'UPDATE_MESSAGE', 
                payload: { id: assistantMessageId, content: accumulatedContent } 
              });
            }
          } catch {
            // Skip invalid JSON chunks
          }
        }
      }

      // Ensure final content is set
      if (accumulatedContent) {
        dispatch({ 
          type: 'UPDATE_MESSAGE', 
          payload: { id: assistantMessageId, content: accumulatedContent } 
        });
      } else {
        dispatch({ 
          type: 'UPDATE_MESSAGE', 
          payload: { id: assistantMessageId, content: 'Sorry, I could not generate a response.' } 
        });
      }
      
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
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};