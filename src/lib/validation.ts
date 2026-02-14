import { z } from 'zod';

// Authentication validation schemas
export const authSchema = z.object({
  email: z.string()
    .trim()
    .email({ message: "Please enter a valid email address" })
    .max(255, { message: "Email must be less than 255 characters" }),
  password: z.string()
    .min(8, { message: "Password must be at least 8 characters" })
    .max(100, { message: "Password must be less than 100 characters" }),
  fullName: z.string()
    .trim()
    .min(2, { message: "Name must be at least 2 characters" })
    .max(100, { message: "Name must be less than 100 characters" })
    .optional()
});

// Chat validation schemas
export const chatMessageSchema = z.object({
  message: z.string()
    .trim()
    .min(1, { message: "Message cannot be empty" })
    .max(4000, { message: "Message must be less than 4000 characters" }),
  conversationHistory: z.array(
    z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string().max(10000)
    })
  ).max(50, { message: "Conversation history too long" })
});

export const transcriptionSchema = z.object({
  audio: z.string()
    .min(1, { message: "Audio data is required" })
});

export const searchQuerySchema = z.object({
  query: z.string()
    .trim()
    .min(1, { message: "Query cannot be empty" })
    .max(500, { message: "Query must be less than 500 characters" }),
  k: z.number()
    .int()
    .min(1)
    .max(10)
    .optional()
});

// localStorage validation schemas
export const messageSchema = z.object({
  id: z.string(),
  role: z.enum(['user', 'assistant']),
  content: z.string().max(10000),
  timestamp: z.string(),
  type: z.enum(['text', 'code', 'error', 'image', 'video']).optional(),
  imageUrl: z.string().optional(),
  videoUrl: z.string().optional()
});

export const conversationSchema = z.object({
  id: z.string(),
  title: z.string().max(200),
  timestamp: z.string(),
  messages: z.array(messageSchema).max(100),
  lastMessage: z.string().optional()
});

export const chatStateSchema = z.object({
  conversations: z.array(conversationSchema).max(50),
  activeConversationId: z.string().nullable(),
  currentMessages: z.array(messageSchema).max(100),
  isLoading: z.boolean(),
  error: z.string().nullable()
});

export const customizationSchema = z.object({
  nickname: z.string().max(50),
  profession: z.string().max(100),
  traits: z.array(z.string().max(50)).max(10),
  enableForNewChats: z.boolean()
});
