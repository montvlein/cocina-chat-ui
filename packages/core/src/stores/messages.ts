// Message Store for Cocina - integrates with backend API
import type { Message } from '../types'
import ApiClient from '../api/client'

interface MessageStoreState {
  messages: Record<string, Message[]>
  pending: Record<string, Message>
}

interface ChannelMeta {
  hasMore: boolean
  isLoading: boolean
}

function sortMessagesAsc(messages: Message[]): Message[] {
  return [...messages].sort((a, b) => {
    const aTime = new Date(a.createdAt).getTime()
    const bTime = new Date(b.createdAt).getTime()
    return aTime - bTime
  })
}

function normalizeHistoryMessage(message: Message): Message {
  return {
    ...message,
    isRead: message.isRead === true,
    status: message.status ?? 'delivered',
  }
}

function mergeMessages(existing: Message[], incoming: Message[]): Message[] {
  const byId = new Map<string, Message>()
  for (const msg of [...existing, ...incoming]) {
    byId.set(msg.id, msg)
  }
  return sortMessagesAsc(Array.from(byId.values()))
}

class MessageStore {
  private state: MessageStoreState = {
    messages: {},
    pending: {},
  }

  private channelMeta: Record<string, ChannelMeta> = {}
  private apiClient?: ApiClient

  setApiClient(client: ApiClient): void {
    this.apiClient = client
  }

  getState(): MessageStoreState {
    return this.state
  }

  getHasMore(channelId: string): boolean {
    return this.channelMeta[channelId]?.hasMore ?? false
  }

  isLoadingHistory(channelId: string): boolean {
    return this.channelMeta[channelId]?.isLoading ?? false
  }

  async sendMessage(
    channelID: string,
    content: string,
    contentType = 'text',
    senderId?: string,
    senderName?: string,
    receiverId?: string,
  ): Promise<Message | null> {
    const localID = crypto.randomUUID()

    const optimisticMsg: Message = {
      id: localID,
      channelId: channelID,
      content,
      contentType: contentType as 'text' | 'image' | 'file',
      status: 'pending',
      createdAt: new Date(),
      isRead: false,
      senderId: senderId || '',
      senderName: senderName || '',
    }

    this.state.messages = {
      ...this.state.messages,
      [channelID]: [...(this.state.messages[channelID] || []), optimisticMsg],
    }
    this.state.pending = { ...this.state.pending, [localID]: optimisticMsg }

    try {
      if (!this.apiClient) {
        throw new Error('API client not initialized')
      }

      const saved = await this.apiClient.sendMessage(channelID, content, contentType, receiverId)
      const enriched = {
        ...saved,
        senderName: saved.senderName || senderName || '',
        status: 'sent' as const,
        isRead: false,
      }

      this.state.messages = {
        ...this.state.messages,
        [channelID]: this.state.messages[channelID]
          .map(m => m.id === localID ? enriched : m),
      }
      delete this.state.pending[localID]

      return enriched
    } catch (error) {
      this.state.messages = {
        ...this.state.messages,
        [channelID]: this.state.messages[channelID]
          .map(m => m.id === localID ? { ...optimisticMsg, status: 'error' } : m),
      }

      console.error('Failed to send message:', error)
      return null
    }
  }

  async loadHistory(channelId: string, limit = 50): Promise<Message[]> {
    if (!this.apiClient) {
      throw new Error('API client not initialized')
    }

    this.channelMeta[channelId] = {
      hasMore: this.channelMeta[channelId]?.hasMore ?? false,
      isLoading: true,
    }

    try {
      const response = await this.apiClient.getMessageHistory(channelId, limit)
      const history = response.messages.map(normalizeHistoryMessage)
      const pending = Object.values(this.state.pending).filter(m => m.channelId === channelId)
      this.state.messages[channelId] = mergeMessages(history, [
        ...(this.state.messages[channelId] || []),
        ...pending,
      ])

      this.channelMeta[channelId] = {
        hasMore: response.hasMore,
        isLoading: false,
      }

      return this.state.messages[channelId]
    } catch (error) {
      this.channelMeta[channelId] = {
        hasMore: this.channelMeta[channelId]?.hasMore ?? false,
        isLoading: false,
      }
      throw error
    }
  }

  async loadMoreHistory(channelId: string, limit = 50): Promise<Message[]> {
    if (!this.apiClient) {
      throw new Error('API client not initialized')
    }

    const meta = this.channelMeta[channelId]
    if (!meta?.hasMore || meta.isLoading) {
      return this.state.messages[channelId] || []
    }

    const current = this.state.messages[channelId] || []
    const oldestId = current[0]?.id
    if (!oldestId) {
      return current
    }

    this.channelMeta[channelId] = { ...meta, isLoading: true }

    try {
      const response = await this.apiClient.getMessageHistory(channelId, limit, oldestId)
      const history = response.messages.map(normalizeHistoryMessage)
      this.state.messages[channelId] = mergeMessages(current, history)

      this.channelMeta[channelId] = {
        hasMore: response.hasMore,
        isLoading: false,
      }

      return this.state.messages[channelId]
    } catch (error) {
      this.channelMeta[channelId] = {
        hasMore: meta.hasMore,
        isLoading: false,
      }
      throw error
    }
  }

  onMessageNew(msg: Message): void {
    const channelId = msg.channelId || ''
    const existing = this.state.messages[channelId] || []
    if (existing.some(m => m.id === msg.id)) return

    this.state.messages = {
      ...this.state.messages,
      [channelId]: [...existing, msg],
    }
  }

  onReceiptDelivered(messageId: string, channelId?: string): void {
    for (const [chId, messages] of Object.entries(this.state.messages)) {
      if (channelId && chId !== channelId) continue
      const idx = messages.findIndex(m => m.id === messageId)
      if (idx === -1) continue
      const updated = [...messages]
      if (updated[idx].status === 'sent' || updated[idx].status === 'pending') {
        updated[idx] = { ...updated[idx], status: 'delivered' }
        this.state.messages[chId] = updated
      }
      return
    }
  }

  onReceiptRead(channelId: string, readerId: string, lastReadMessageId: string, currentUserId?: string): void {
    const messages = this.state.messages[channelId]
    if (!messages || !currentUserId || readerId === currentUserId) return

    const lastIdx = messages.findIndex(m => m.id === lastReadMessageId)
    if (lastIdx === -1) return

    this.state.messages[channelId] = messages.map((m, idx) => {
      if (m.senderId !== currentUserId) return m
      if (idx <= lastIdx) {
        return { ...m, isRead: true, status: 'read' as const }
      }
      return m
    })
  }

  getLastMessageId(channelId: string): string | undefined {
    const messages = this.state.messages[channelId]
    if (!messages?.length) return undefined
    return messages[messages.length - 1]?.id
  }

  getMessages(channelId: string): Message[] {
    return this.state.messages[channelId] || []
  }

  hasPending(): boolean {
    return Object.keys(this.state.pending).length > 0
  }

  clear(): void {
    this.state = {
      messages: {},
      pending: {},
    }
    this.channelMeta = {}
  }
}

export const messageStore = new MessageStore()
export default messageStore
