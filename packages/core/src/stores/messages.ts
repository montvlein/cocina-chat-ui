// Message Store for Cocina - integrates with backend API
import type { Message } from '../types'
import ApiClient from '../api/client'

interface MessageStoreState {
  messages: Record<string, Message[]>  // channel_id → mensajes
  pending: Record<string, Message>     // local_id → msg pendiente
}

// Create a singleton store instance
class MessageStore {
  private state: MessageStoreState = {
    messages: {},
    pending: {},
  }

  private apiClient?: ApiClient

  setApiClient(client: ApiClient): void {
    this.apiClient = client
  }

  getState(): MessageStoreState {
    return this.state
  }

  // UI optimista: el mensaje aparece ANTES de que el servidor responda
  async sendMessage(channelID: string, content: string, contentType = 'text', senderId?: string): Promise<Message | null> {
    const localID = crypto.randomUUID()

    // 1. Agregar al store con estado "pending"
    const optimisticMsg: Message = {
      id: localID,
      channelId: channelID,
      content,
      contentType: contentType as 'text' | 'image' | 'file',
      status: 'pending',
      createdAt: new Date(),
      isRead: false,
      senderId: senderId || '',
    }

    // Update state
    this.state.messages = {
      ...this.state.messages,
      [channelID]: [...(this.state.messages[channelID] || []), optimisticMsg],
    }
    this.state.pending = { ...this.state.pending, [localID]: optimisticMsg }

    try {
      if (!this.apiClient) {
        throw new Error('API client not initialized')
      }

      // 2. Enviar al servidor
      const saved = await this.apiClient.sendMessage(channelID, content, contentType)

      // 3. Reemplazar el optimistic con el real (tiene global_id, timestamp real)
      this.state.messages = {
        ...this.state.messages,
        [channelID]: this.state.messages[channelID]
          .map(m => m.id === localID ? saved : m),
      }
      delete this.state.pending[localID]

      return saved
    } catch (error) {
      // 4. Si falla: marcar como error, permitir reintentar
      this.state.messages = {
        ...this.state.messages,
        [channelID]: this.state.messages[channelID]
          .map(m => m.id === localID ? { ...optimisticMsg, status: 'error' } : m),
      }

      console.error('Failed to send message:', error)
      return null
    }
  }

  // Load message history from backend
  async loadHistory(channelId?: string, limit = 50): Promise<Message[]> {
    if (!this.apiClient) {
      throw new Error('API client not initialized')
    }

    const response = await this.apiClient.getMessageHistory(channelId, limit)

    // Update store with loaded messages
    if (channelId && response.messages.length > 0) {
      this.state.messages[channelId] = [...response.messages]
    }

    return response.messages
  }

  // Handler de evento WS: mensaje recibido de otro usuario
  onMessageNew(msg: Message): void {
    this.state.messages = {
      ...this.state.messages,
      [msg.channelId || '']: [...(this.state.messages[msg.channelId || ''] || []), msg],
    }

    // Notificar al servidor que fue entregado
    // This would be handled by the WSManager
  }

  // Get messages for a specific channel
  getMessages(channelId: string): Message[] {
    return this.state.messages[channelId] || []
  }

  // Check if there are pending messages
  hasPending(): boolean {
    return Object.keys(this.state.pending).length > 0
  }

  // Clear all state
  clear(): void {
    this.state = {
      messages: {},
      pending: {},
    }
  }
}

// Export singleton instance
export const messageStore = new MessageStore()
export default messageStore
