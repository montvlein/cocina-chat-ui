// Types for Cocina client-backend communication

export interface User {
  id: string
  email: string
  username: string
  displayName?: string
  presenceStatus?: string
  createdAt: Date
  updatedAt: Date
}

export interface AuthResponse {
  user: User
  accessToken: string
  refreshToken: string
  expiresIn: number
}

export interface Message {
  id: string
  senderId: string
  senderName?: string
  receiverId?: string
  channelId?: string
  content: string
  contentType: 'text' | 'image' | 'file'
  isRead: boolean
  createdAt: Date
  status?: 'pending' | 'sent' | 'delivered' | 'read' | 'error'
}

export interface MessageHistoryResponse {
  messages: Message[]
  hasMore: boolean
  cursor?: string
}

export type { Organization, OrgMembership, Workspace, ApiChannel, ApiEnvelope } from './org'

export interface WSMessage {
  op: string
  payload: Record<string, unknown>
  seq?: number
}

export interface WSIdentifyPayload {
  token: string
  last_seq: number
}
