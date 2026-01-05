import { ChatState, Conversation, Message } from '@/types/chat';

export const initialChatState: ChatState = {
  conversations: [],
  activeConversationId: null,
  currentMessages: [],
  isLoading: false,
  error: null,
};

type ChatAction =
  | { type: 'LOAD_STATE'; payload: ChatState }
  | { type: 'START_NEW_CONVERSATION'; payload: Conversation }
  | { type: 'SELECT_CONVERSATION'; payload: string }
  | { type: 'ADD_MESSAGE'; payload: Message }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'DELETE_CONVERSATION'; payload: string }
  | { type: 'CLEAR_ALL_CONVERSATIONS' }
  | { type: 'UPDATE_CONVERSATION_TITLE'; payload: { id: string; title: string } }
  | { type: 'UPDATE_CONVERSATION_SHARE'; payload: { id: string; shareId?: string; isShared: boolean; expiresAt?: string | null } }
  | { type: 'SET_DOCUMENT_CONTEXT'; payload: { id: string; documentContext: { fileName: string; content: string; uploadedAt: string } } }
  | { type: 'CLEAR_DOCUMENT_CONTEXT'; payload: string };

export const chatReducer = (state: ChatState, action: ChatAction): ChatState => {
  switch (action.type) {
    case 'LOAD_STATE':
      return {
        ...action.payload,
        isLoading: false,
        error: null,
      };

    case 'START_NEW_CONVERSATION':
      return {
        ...state,
        conversations: [action.payload, ...state.conversations],
        activeConversationId: action.payload.id,
        currentMessages: [],
        error: null,
      };

    case 'SELECT_CONVERSATION':
      const selectedConversation = state.conversations.find(
        conv => conv.id === action.payload
      );
      return {
        ...state,
        activeConversationId: action.payload,
        currentMessages: selectedConversation?.messages || [],
        error: null,
      };

    case 'ADD_MESSAGE':
      const updatedConversations = state.conversations.map(conv => {
        if (conv.id === state.activeConversationId) {
          const updatedMessages = [...conv.messages, action.payload];
          return {
            ...conv,
            messages: updatedMessages,
            lastMessage: action.payload.content.substring(0, 50) + 
              (action.payload.content.length > 50 ? '...' : ''),
            timestamp: action.payload.timestamp,
          };
        }
        return conv;
      });

      return {
        ...state,
        conversations: updatedConversations,
        currentMessages: [...state.currentMessages, action.payload],
      };

    case 'SET_LOADING':
      return {
        ...state,
        isLoading: action.payload,
      };

    case 'SET_ERROR':
      return {
        ...state,
        error: action.payload,
        isLoading: false,
      };

    case 'DELETE_CONVERSATION':
      const filteredConversations = state.conversations.filter(
        conv => conv.id !== action.payload
      );
      const isActiveDeleted = state.activeConversationId === action.payload;
      
      return {
        ...state,
        conversations: filteredConversations,
        activeConversationId: isActiveDeleted ? null : state.activeConversationId,
        currentMessages: isActiveDeleted ? [] : state.currentMessages,
      };

    case 'CLEAR_ALL_CONVERSATIONS':
      return {
        ...initialChatState,
      };

    case 'UPDATE_CONVERSATION_TITLE':
      return {
        ...state,
        conversations: state.conversations.map(conv =>
          conv.id === action.payload.id
            ? { ...conv, title: action.payload.title }
            : conv
        ),
      };

    case 'UPDATE_CONVERSATION_SHARE':
      return {
        ...state,
        conversations: state.conversations.map(conv =>
          conv.id === action.payload.id
            ? { ...conv, shareId: action.payload.shareId, isShared: action.payload.isShared, shareExpiresAt: action.payload.expiresAt }
            : conv
        ),
      };

    case 'SET_DOCUMENT_CONTEXT':
      return {
        ...state,
        conversations: state.conversations.map(conv =>
          conv.id === action.payload.id
            ? { ...conv, documentContext: action.payload.documentContext }
            : conv
        ),
      };

    case 'CLEAR_DOCUMENT_CONTEXT':
      return {
        ...state,
        conversations: state.conversations.map(conv =>
          conv.id === action.payload
            ? { ...conv, documentContext: undefined }
            : conv
        ),
      };

    default:
      return state;
  }
};