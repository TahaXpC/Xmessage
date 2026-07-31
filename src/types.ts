export interface UserProfile {
  email: string;
  name: string;
  picture?: string;
  isAuthenticated: boolean;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  senderEmail: string;
  senderName: string;
  recipientEmail: string;
  subject: string;
  body: string;
  snippet: string;
  timestamp: number;
  isMe: boolean;
  isAi?: boolean;
  unread?: boolean;
  audioDataUrl?: string;
  transcribedText?: string;
}

export interface ChatContact {
  email: string;
  name: string;
  picture?: string;
  lastMessage: string;
  lastTimestamp: number;
  unreadCount: number;
  isAi?: boolean;
  threadId?: string;
}

export interface SmartReplyResponse {
  suggestions: string[];
}

export interface AudioTranscribeResponse {
  text: string;
  language?: string;
}

export interface PolishDraftResponse {
  polishedText: string;
}
