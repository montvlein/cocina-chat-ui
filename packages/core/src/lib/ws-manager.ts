// WebSocket Manager for Cocina real-time messaging
import type { WSMessage, WSIdentifyPayload } from '../types'

interface WsManagerConfig {
  serverUrl: string
  token?: string
}

import { lastSeqStorageKey } from './org-session'

class WSManager {
  private ws: WebSocket | null = null
  private retryDelay = 1000
  private pingInterval: ReturnType<typeof setInterval> | null = null
  private listeners: Map<string, Set<(payload: any) => void>> = new Map()
  private _serverUrl = 'http://localhost:8090'
  private _token?: string
  private _lastSeq = 0
  private _sessionScope = 'default'

  setSessionScope(orgId: string): void {
    this._sessionScope = orgId || 'default'
    const stored = localStorage.getItem(lastSeqStorageKey(this._sessionScope))
    this._lastSeq = stored ? parseInt(stored, 10) || 0 : 0
  }

  get sessionScope(): string {
    return this._sessionScope
  }

  connect(config?: WsManagerConfig): void {
    if (config) {
      this._serverUrl = config.serverUrl || this._serverUrl
      this._token = config.token || this._token
    }

    const base = this._serverUrl.replace(/\/$/, '')
    const wsUrl = base.startsWith('ws')
      ? `${base}/ws`
      : `${base.replace(/^http/, 'ws')}/ws`

    this.ws = new WebSocket(wsUrl)

    this.ws.onopen = () => {
      console.log('[WS] Connected to server')
      this.retryDelay = 1000

      const payload: WSIdentifyPayload = {
        token: this._token || '',
        last_seq: this._lastSeq,
      }

      this.ws!.send(JSON.stringify({
        op: 'identify',
        payload,
      }))
      this.startPing()
    }

    this.ws.onmessage = (e) => {
      try {
        const raw = JSON.parse(e.data)
        const op = raw.op || raw.type || ''
        const event: WSMessage = {
          op,
          payload: raw.payload || {},
          seq: raw.seq,
        }

        if (event.seq !== undefined) {
          this._lastSeq = event.seq
          localStorage.setItem(lastSeqStorageKey(this._sessionScope), String(event.seq))
        }

        const handlers = this.listeners.get(op)
        if (handlers) {
          handlers.forEach(handler => handler(event.payload))
        }
      } catch (err) {
        console.error('[WS] Error parsing message:', err)
      }
    }

    this.ws.onclose = () => {
      console.log('[WS] Disconnected, reconnecting...')
      this.stopPing()
      setTimeout(() => {
        this.retryDelay = Math.min(this.retryDelay * 2, 30000)
        this.connect()
      }, this.retryDelay)
    }

    this.ws.onerror = (error) => {
      console.error('[WS] Error:', error)
    }
  }

  disconnect(): void {
    if (this.ws) {
      this.stopPing()
      this.ws.close()
      this.ws = null
    }
  }

  send(op: string, payload: Record<string, unknown>): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ op, payload }))
    } else {
      console.warn('[WS] Cannot send: connection not open')
    }
  }

  subscribe(channelIds: string[]): void {
    this.send('subscribe', { channel_ids: channelIds })
  }

  markChannelRead(channelId: string, lastReadMessageId: string): void {
    this.send('receipt.read', {
      channel_id: channelId,
      last_read_message_id: lastReadMessageId,
    })
  }

  on(op: string, handler: (payload: any) => void): () => void {
    if (!this.listeners.has(op)) {
      this.listeners.set(op, new Set())
    }
    this.listeners.get(op)!.add(handler)

    return () => {
      const handlers = this.listeners.get(op)
      if (handlers) {
        handlers.delete(handler)
      }
    }
  }

  get lastSeq(): number {
    return this._lastSeq
  }

  private startPing(): void {
    this.pingInterval = setInterval(() => {
      this.send('ping', {})
    }, 30_000)
  }

  private stopPing(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval)
      this.pingInterval = null
    }
  }

  get isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN
  }

  get serverUrl(): string {
    return this._serverUrl
  }

  set serverUrl(url: string) {
    this._serverUrl = url
  }

  get token(): string | undefined {
    return this._token
  }

  set token(token: string | undefined) {
    this._token = token
  }
}

export default WSManager
