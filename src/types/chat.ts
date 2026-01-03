export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  type?: 'text' | 'code' | 'error' | 'image';
  imageUrl?: string;
}

export interface Conversation {
  id: string;
  title: string;
  timestamp: string;
  messages: Message[];
  lastMessage?: string;
  shareId?: string;
  isShared?: boolean;
  shareViewCount?: number;
}

export interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  currentMessages: Message[];
  isLoading: boolean;
  error: string | null;
}

export interface GeminiConfig {
  apiKey: string;
  model?: string;
  maxTokens?: number;
  temperature?: number;
}