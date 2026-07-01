// HTTP/REST API Client for Cocina backend
import { parseApiError } from './errors'
import type {
  User,
  AuthResponse,
  Message,
  MessageHistoryResponse,
  OrgMembership,
  Workspace,
  ApiChannel,
} from '../types'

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

  setBaseUrl(url: string): void {
    this.baseUrl = url.replace(/\/$/, '')
  }

  getBaseUrl(): string {
    return this.baseUrl
  }

  private unwrapEnvelope<T>(data: any): { result: T; meta?: { nextCursor?: string; hasMore?: boolean } } {
    if (data && typeof data === 'object' && 'data' in data) {
      return {
        result: transformKeys(data.data) as T,
        meta: data.meta ? transformKeys(data.meta) : undefined,
      }
    }
    return { result: transformKeys(data) as T }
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
      const text = await response.text()
      let body: unknown = null
      try {
        body = JSON.parse(text)
      } catch {
        body = { error: { code: 'UNKNOWN_ERROR', message: text } }
      }
      throw parseApiError(response.status, body)
    }

    const data = await response.json()
    return transformKeys(data) as Promise<T>
  }

  // Authentication endpoints
  async register(email: string, username: string, password: string, inviteToken?: string): Promise<AuthResponse> {
    const body: Record<string, string> = { email, username, password }
    if (inviteToken) body.invite_token = inviteToken
    return this.request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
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

  // Organization / workspace / channel endpoints
  async getOrgs(): Promise<OrgMembership[]> {
    const data = await this.request('/api/v1/orgs')
    const { result } = this.unwrapEnvelope<OrgMembership[]>(data)
    return result || []
  }

  async getWorkspaces(orgId: string): Promise<Workspace[]> {
    const data = await this.request(`/api/v1/orgs/${orgId}/workspaces`)
    const { result } = this.unwrapEnvelope<Workspace[]>(data)
    return result || []
  }

  async getChannels(workspaceId: string): Promise<ApiChannel[]> {
    const data = await this.request(`/api/v1/workspaces/${workspaceId}/channels`)
    const { result } = this.unwrapEnvelope<ApiChannel[]>(data)
    return result || []
  }

  async createDm(workspaceId: string, userIds: string[]): Promise<ApiChannel> {
    const data = await this.request(`/api/v1/workspaces/${workspaceId}/dms`, {
      method: 'POST',
      body: JSON.stringify({ user_ids: userIds }),
    })
    const { result } = this.unwrapEnvelope<ApiChannel>(data)
    return result
  }

  // Message endpoints (channel-scoped API)
  async sendMessage(
    channelId: string,
    content: string,
    contentType = 'text',
    _receiverId?: string,
  ): Promise<Message> {
    if (!channelId?.trim()) {
      throw new Error('channelId is required to send a message')
    }

    const data = await this.request(`/api/v1/channels/${channelId}/messages`, {
      method: 'POST',
      body: JSON.stringify({
        content,
        content_type: contentType,
      }),
    })
    const { result } = this.unwrapEnvelope<Message>(data)
    return result
  }

  async getMessageHistory(channelId: string, limit = 50, cursor?: string): Promise<MessageHistoryResponse> {
    const params = new URLSearchParams()
    if (limit) params.set('limit', String(limit))
    if (cursor) params.set('before', cursor)

    const data = await this.request(`/api/v1/channels/${channelId}/messages?${params.toString()}`)
    const { result, meta } = this.unwrapEnvelope<Message[]>(data)
    return {
      messages: result || [],
      hasMore: meta?.hasMore ?? false,
      cursor: meta?.nextCursor,
    }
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
