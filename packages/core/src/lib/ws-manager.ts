// WebSocket Manager for Cocina real-time messaging
import type { WSMessage, WSIdentifyPayload } from '../types'

interface WsManagerConfig {
  serverUrl: string
  token?: string
}

class WSManager {
  private ws: WebSocket | null = null
  private lastSeq = 0           // último seq recibido, para resume
  private retryDelay = 1000     // backoff inicial 1s
  private pingInterval: ReturnType<typeof setInterval> | null = null
  private listeners: Map<string, Set<(payload: any) => void>> = new Map()

  connect(config?: WsManagerConfig): void {
    if (config) {
      this.serverUrl = config.serverUrl || this.serverUrl
      this.token = config.token || this.token
    }

    const url = `${this.serverUrl.replace('http', 'ws')}/ws`
    
    this.ws = new WebSocket(url)

    this.ws.onopen = () => {
      console.log('[WS] Connected to server')
      this.retryDelay = 1000   // reset backoff al conectar
      
      const payload: WSIdentifyPayload = {
        token: this.token || '',
        last_seq: this.lastSeq,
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
        const event: WSMessage = {
          op: raw.op || raw.type || '',
          payload: raw.payload || {},
          seq: raw.seq,
        }

        if (event.seq !== undefined) {
          this.lastSeq = event.seq
        }

        const handlers = this.listeners.get(event.op)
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
      // backoff exponencial: 1s, 2s, 4s, 8s... máx 30s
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

  on(op: string, handler: (payload: any) => void): () => void {
    if (!this.listeners.has(op)) {
      this.listeners.set(op, new Set())
    }
    this.listeners.get(op)!.add(handler)
    
    // Return unsubscribe function
    return () => {
      const handlers = this.listeners.get(op)
      if (handlers) {
        handlers.delete(handler)
      }
    }
  }

  private startPing(): void {
    this.pingInterval = setInterval(() => {
      this.ws?.send(JSON.stringify({ op: 'ping' }))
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

  set serverUrl(url: string) {
    // Store for reconnection
    this._serverUrl = url
  }

  private _serverUrl = 'http://localhost:8090'
  
  get serverUrl(): string {
    return this._serverUrl
  }

  set token(token: string | undefined) {
    this._token = token
  }

  private _token?: string
  
  get token(): string | undefined {
    return this._token
  }
}

export default WSManager
