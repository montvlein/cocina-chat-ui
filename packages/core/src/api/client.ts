// HTTP/REST API Client for Cocina backend
import type { User, AuthResponse, Message, MessageHistoryResponse } from '../types'

interface ApiClientConfig {
  baseUrl: string
  token?: string
}

/**
 * Convert snake_case keys to camelCase recursively
 * This allows the client to work with Go server responses that use snake_case
 */
function snakeToCamel(str: string): string {
  return str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())
}

/**
 * Transform object keys from snake_case to camelCase recursively
 */
function transformKeys(obj: any): any {
  if (obj === null || obj === undefined) return obj
  
  // Handle arrays - transform each element
  if (Array.isArray(obj)) {
    return obj.map(item => transformKeys(item))
  }
  
  // Handle objects - transform keys and nested values
  if (typeof obj === 'object') {
    const transformed: any = {}
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        const camelKey = snakeToCamel(key)
        if (key === 'is_read' || camelKey === 'isRead') {
          transformed.isRead = obj[key] === true || obj[key] === 1
          continue
        }
        transformed[camelKey] = transformKeys(obj[key])
      }
    }
    return transformed
  }
  
  // Return primitives as-is
  return obj
}

class ApiClient {
  private baseUrl: string
  private token: string | undefined

  constructor(config: ApiClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '') // Remove trailing slash
    this.token = config.token
  }

  setToken(token: string): void {
    this.token = token
  }

  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`
    }
    return headers
  }

  private async request<T>(url: string, options?: RequestInit): Promise<T> {
    const headers = this.getHeaders()
    
    // Merge with any provided headers
    if (options?.headers) {
      Object.assign(headers, options.headers as Record<string, string>)
    }

    const response = await fetch(`${this.baseUrl}${url}`, {
      ...options,
      headers,
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`API Error ${response.status}: ${errorText}`)
    }

    // Parse JSON and transform snake_case keys to camelCase
    const data = await response.json()
    return transformKeys(data) as Promise<T>
  }

  // Authentication endpoints
  async register(email: string, username: string, password: string): Promise<AuthResponse> {
    return this.request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, username, password }),
    })
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    return this.request('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
  }

  async refreshToken(refreshToken: string): Promise<AuthResponse> {
    return this.request('/api/v1/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ token: refreshToken }),
    })
  }

  async logout(): Promise<void> {
    await this.request('/api/v1/auth/logout', {
      method: 'POST',
    })
  }

  // User endpoints
  async getMe(): Promise<User> {
    return this.request('/api/v1/users/me')
  }

  async updatePresence(status: string): Promise<User> {
    return this.request('/api/v1/users/me/presence', {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    })
  }

  // Message endpoints
  async sendMessage(
    channelId: string,
    content: string,
    contentType = 'text',
    receiverId?: string,
  ): Promise<Message> {
    if (!channelId?.trim()) {
      throw new Error('channelId is required to send a message')
    }

    const body: Record<string, string> = {
      channel_id: channelId,
      content,
      content_type: contentType,
    }
    if (receiverId) {
      body.receiver_id = receiverId
    }

    return this.request('/api/v1/messages/send', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  async getMessageHistory(channelId?: string, limit = 50, cursor?: string): Promise<MessageHistoryResponse> {
    const params = new URLSearchParams()
    if (channelId) params.set('channel_id', channelId)
    if (limit) params.set('limit', String(limit))
    if (cursor) params.set('before', cursor)

    return this.request(`/api/v1/messages/history?${params.toString()}`)
  }

  async getConversations(): Promise<Array<{
    channelId: string
    otherUserId: string
    username: string
    lastMessageAt: string
  }>> {
    const response = await this.request<{ conversations: Array<{
      channelId: string
      otherUserId: string
      username: string
      lastMessageAt: string
    }> }>('/api/v1/conversations')
    return response.conversations || []
  }

  // Health check
  async healthCheck(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/health`)
      return response.ok
    } catch {
      return false
    }
  }
}

export default ApiClient
