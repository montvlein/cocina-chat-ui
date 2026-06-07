import { createSignal, onMount, Show, createMemo } from 'solid-js'
import { ApiClient, WSManager, messageStore } from '@cocina/core'
import { Chat } from '@cocina/ui'

interface AppState {
  isAuthenticated: boolean
  user: any | null
  token: string | null
  loading: boolean
}

// Server configuration - adjust based on your setup
const SERVER_CONFIG = {
  httpUrl: import.meta.env.VITE_API_URL || 'http://localhost:8090',
  wsUrl: import.meta.env.VITE_WS_URL || 'ws://localhost:8090',
}

const DEFAULT_CHANNEL = { id: 'general', name: 'General' }

function App() {
  const apiClient = new ApiClient({ baseUrl: SERVER_CONFIG.httpUrl })
  messageStore.setApiClient(apiClient)

  const [state, setState] = createSignal<AppState>({
    isAuthenticated: false,
    user: null,
    token: null,
    loading: false,
  })

  let wsManager: WSManager | null = null
  const [messagesRevision, setMessagesRevision] = createSignal(0)
  const [historyRevision, setHistoryRevision] = createSignal(0)

  const refreshMessages = () => setMessagesRevision(v => v + 1)
  const refreshHistory = () => setHistoryRevision(v => v + 1)

  const channelMessages = createMemo(() => {
    messagesRevision()
    return messageStore.getMessages(DEFAULT_CHANNEL.id)
  })

  const historyState = createMemo(() => {
    historyRevision()
    return {
      hasMore: messageStore.getHasMore(DEFAULT_CHANNEL.id),
      isLoading: messageStore.isLoadingHistory(DEFAULT_CHANNEL.id),
    }
  })

  const loadInitialMessages = async () => {
    try {
      await messageStore.loadHistory(DEFAULT_CHANNEL.id)
    } catch (err) {
      console.error('[Messages] Failed to load history:', err)
    } finally {
      refreshMessages()
      refreshHistory()
    }
  }

  const loadMoreMessages = async () => {
    try {
      await messageStore.loadMoreHistory(DEFAULT_CHANNEL.id)
    } catch (err) {
      console.error('[Messages] Failed to load more messages:', err)
    } finally {
      refreshMessages()
      refreshHistory()
    }
  }

  // Helper to connect WebSocket after successful authentication
  const connectWebSocket = (token: string) => {
    if (!token) return

    try {
      console.log('[WS] Connecting with token...')
      wsManager = new WSManager()

      wsManager.connect({
        serverUrl: SERVER_CONFIG.wsUrl,
        token,
      })

      // Listen for the 'connected' event from WSManager (sent after identify)
      wsManager.on('connected', () => {
        console.log('[WS] Connected and identified successfully')
      })

      wsManager.on('message', (payload: any) => {
        messageStore.onMessageNew({
          id: payload.id || crypto.randomUUID(),
          senderId: payload.sender_id || payload.senderId || '',
          senderName: payload.sender_name || payload.senderName || '',
          receiverId: payload.receiver_id || payload.receiverId,
          channelId: payload.channel_id || payload.channelId || 'general',
          content: payload.content || '',
          contentType: 'text',
          isRead: false,
          createdAt: new Date(),
        })
        refreshMessages()
      })

      // Add error handler for WebSocket
      wsManager.on('error', (err: any) => {
        console.error('[WS] Connection error:', err)
      })
    } catch (err) {
      console.error('[WS] Failed to connect:', err)
    }
  }

  onMount(async () => {
    const token = localStorage.getItem('cocina_token')
    if (!token) return

    setState(prev => ({ ...prev, loading: true }))

    try {
      console.log('[Auth] Found existing token, verifying...')
      apiClient.setToken(token)

      const userPromise = apiClient.getMe()
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Request timed out')), 5000)
      )

      const user = await Promise.race([userPromise, timeoutPromise])

      console.log('[Auth] Token verified successfully')
      setState({
        isAuthenticated: true,
        user,
        token,
        loading: false,
      })

      connectWebSocket(token)
      await loadInitialMessages()
    } catch (err) {
      console.error('[Auth] Auth check failed:', err)
      localStorage.removeItem('cocina_token')
    } finally {
      setState(prev => ({ ...prev, loading: false }))
    }
  })

  const handleLogin = async (email: string, password: string) => {
    try {
      console.log('[Auth] Attempting login...')
      const auth = await apiClient.login(email, password)

      console.log('[Auth] Login successful, saving token...')
      console.log('[Auth] Token received:', auth.accessToken?.substring(0, 20) + '...')
      apiClient.setToken(auth.accessToken)
      localStorage.setItem('cocina_token', auth.accessToken)

      setState({
        isAuthenticated: true,
        user: auth.user,
        token: auth.accessToken,
        loading: false,
      })

      // Connect WebSocket after successful login
      connectWebSocket(auth.accessToken)
      await loadInitialMessages()
    } catch (err) {
      console.error('[Auth] Login failed:', err)
      alert('Login failed. Please check your credentials and server connection.')
    }
  }

  const handleRegister = async (email: string, username: string, password: string) => {
    try {
      console.log('[Auth] Attempting registration...')
      const auth = await apiClient.register(email, username, password)

      console.log('[Auth] Registration successful, saving token...')
      console.log('[Auth] Token received:', auth.accessToken?.substring(0, 20) + '...')
      apiClient.setToken(auth.accessToken)
      localStorage.setItem('cocina_token', auth.accessToken)

      setState({
        isAuthenticated: true,
        user: auth.user,
        token: auth.accessToken,
        loading: false,
      })

      // Connect WebSocket after successful registration
      connectWebSocket(auth.accessToken)
      await loadInitialMessages()
    } catch (err) {
      console.error('[Auth] Registration failed:', err)
      alert('Registration failed. Please check your details.')
    }
  }

  const handleLogout = async () => {
    if (!wsManager) return

    try {
      await apiClient.logout()
    } finally {
      wsManager.disconnect()
      localStorage.removeItem('cocina_token')

      setState({
        isAuthenticated: false,
        user: null,
        token: null,
        loading: false,
      })
    }
  }

  const sendChatMessage = async (channelId: string, content: string) => {
    const user = state().user
    const sendPromise = messageStore.sendMessage(
      channelId,
      content,
      'text',
      user?.id,
      user?.username || user?.displayName,
    )
    refreshMessages()
    await sendPromise
    refreshMessages()
  }

  return (
    <Show when={!state().loading} fallback={<div style="text-align:center;padding:50px">Loading...</div>}>
      <Show
        when={state().isAuthenticated}
        fallback={
          <div class="auth-container" style="max-width:400px;margin:auto;padding:40px">
            <h1>Cocina Chat</h1>
            <p style="color:#666;font-size:14px">Server: {SERVER_CONFIG.httpUrl}</p>
            <AuthForm
              onLogin={handleLogin}
              onRegister={handleRegister}
            />
          </div>
        }
      >
        <div class="chat-layout">
          <Chat
            channel={DEFAULT_CHANNEL}
            channels={[DEFAULT_CHANNEL]}
            messages={channelMessages()}
            currentUserId={state().user?.id}
            onSendMessage={(content) => sendChatMessage(DEFAULT_CHANNEL.id, content)}
            isLoadingMessages={historyState().isLoading}
            hasMoreMessages={historyState().hasMore}
            onLoadMoreMessages={loadMoreMessages}
          />
        </div>
      </Show>
    </Show>
  )
}

// Simple auth form component
function AuthForm(props: {
  onLogin: (email: string, password: string) => void
  onRegister: (email: string, username: string, password: string) => void
}) {
  const [isRegister, setIsRegister] = createSignal(false)
  const [email, setEmail] = createSignal('')
  const [password, setPassword] = createSignal('')
  const [username, setUsername] = createSignal('')

  const handleSubmit = (e: Event) => {
    e.preventDefault()
    if (isRegister()) {
      props.onRegister(email(), username(), password())
    } else {
      props.onLogin(email(), password())
    }
  }

  return (
    <form onSubmit={handleSubmit} style="display:flex;flex-direction:column;gap:15px;margin-top:20px">
      {isRegister() && (
        <input
          type="text"
          placeholder="Username"
          value={username()}
          onInput={(e) => setUsername(e.target.value)}
        />
      )}
      <input
        type="email"
        placeholder="Email"
        value={email()}
        onInput={(e) => setEmail(e.target.value)}
      />
      <input
        type="password"
        placeholder="Password"
        value={password()}
        onInput={(e) => setPassword(e.target.value)}
      />
      <button type="submit">
        {isRegister() ? 'Register' : 'Login'}
      </button>
      <button
        type="button"
        onClick={() => setIsRegister(!isRegister())}
      >
        {isRegister() ? 'Already have account? Login' : "Don't have account? Register"}
      </button>
    </form>
  )
}

export default App
