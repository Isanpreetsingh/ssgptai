export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  type?: 'text' | 'code' | 'error' | 'image' | 'document' | 'video';
  imageUrl?: string;
  videoUrl?: string;
  documentName?: string;
  documentContent?: string;
}

export interface DocumentContext {
  fileName: string;
  content: string;
  uploadedAt: string;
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
  shareExpiresAt?: string | null;
  documentContext?: DocumentContext;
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