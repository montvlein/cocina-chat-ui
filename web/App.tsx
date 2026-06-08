import { createSignal, onMount, Show, createMemo } from 'solid-js'
import { ApiClient, WSManager, messageStore, resolveDmChannelId, isDmChannel, otherUserInDmChannel } from '@cocina/core'
import { Chat, SplashLoading, type UserPresenceStatus } from '@cocina/ui'

interface AppState {
  isAuthenticated: boolean
  user: any | null
  token: string | null
  loading: boolean
}

// Channel interface for both regular channels and DMs
interface Channel {
  id: string
  name: string
  isDirectMessage?: boolean
  participantId?: string // For DMs, the other participant's ID
}

// Server configuration - adjust based on your setup
const SERVER_CONFIG = {
  httpUrl: import.meta.env.VITE_API_URL || 'http://localhost:8090',
  wsUrl: import.meta.env.VITE_WS_URL || 'ws://localhost:8090',
}

const DEFAULT_CHANNEL = { id: 'general', name: 'General', description: 'Canal principal de la organización' }

function parsePresence(status?: string): UserPresenceStatus {
  if (status === 'offline' || status === 'dnd') return status
  return 'available'
}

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
  
  // Track active channels including DMs
  const [channels, setChannels] = createSignal<Channel[]>([DEFAULT_CHANNEL])
  const [selectedChannelId, setSelectedChannelId] = createSignal<string>(DEFAULT_CHANNEL.id)
  const [userStatus, setUserStatus] = createSignal<UserPresenceStatus>('available')
  const [memberPresence, setMemberPresence] = createSignal<Record<string, UserPresenceStatus>>({})

  const applyUserProfile = (user: any) => {
    if (user?.presenceStatus) {
      setUserStatus(parsePresence(user.presenceStatus))
    }
    if (user?.id) {
      setMemberPresence(prev => ({
        ...prev,
        [user.id]: parsePresence(user.presenceStatus),
      }))
    }
  }

  const handleStatusChange = async (status: UserPresenceStatus) => {
    const userId = state().user?.id
    setUserStatus(status)
    if (userId) {
      setMemberPresence(prev => ({ ...prev, [userId]: status }))
    }

    try {
      await apiClient.updatePresence(status)
      wsManager?.send('presence', { status })
    } catch (err) {
      console.error('[Presence] Failed to update status:', err)
    }
  }

  const refreshMessages = () => setMessagesRevision(v => v + 1)
  const refreshHistory = () => setHistoryRevision(v => v + 1)

  // Get current channel info
  const currentChannel = createMemo(() => {
    messagesRevision()
    return channels().find(c => c.id === selectedChannelId()) || DEFAULT_CHANNEL
  })

  const channelMessages = createMemo(() => {
    messagesRevision()
    return messageStore.getMessages(selectedChannelId())
  })

  const historyState = createMemo(() => {
    historyRevision()
    return {
      hasMore: messageStore.getHasMore(selectedChannelId()),
      isLoading: messageStore.isLoadingHistory(selectedChannelId()),
    }
  })

  const ensureDmChannel = (channelId: string, participantId: string, displayName: string) => {
    setChannels(prev => {
      if (prev.some(c => c.id === channelId)) return prev
      return [...prev, {
        id: channelId,
        name: displayName || 'Usuario',
        isDirectMessage: true,
        participantId,
      }]
    })
  }

  const loadConversations = async () => {
    const currentUser = state().user
    if (!currentUser?.id) return

    try {
      const conversations = await apiClient.getConversations()
      const dmChannels: Channel[] = conversations.map(conv => ({
        id: conv.channelId,
        name: conv.username || 'Usuario',
        isDirectMessage: true,
        participantId: conv.otherUserId,
      }))

      setChannels(prev => {
        const existingIds = new Set(prev.map(c => c.id))
        const merged = [...prev]
        for (const dm of dmChannels) {
          if (!existingIds.has(dm.id)) {
            merged.push(dm)
            existingIds.add(dm.id)
          }
        }
        return merged
      })
    } catch (err) {
      console.error('[DM] Failed to load conversations:', err)
    }
  }

  // Create a new DM channel with another user
  const startPrivateChat = async (otherUserId: string, otherUsername: string) => {
    const currentUser = state().user
    if (!currentUser?.id) return

    const knownIds = channels().map(c => c.id)
    const dmChannelId = resolveDmChannelId(currentUser.id, otherUserId, knownIds)

    const existingDm = channels().find(c => c.id === dmChannelId)
    if (existingDm) {
      await handleChannelSelect(dmChannelId)
      return
    }

    ensureDmChannel(dmChannelId, otherUserId, otherUsername)
    setSelectedChannelId(dmChannelId)

    try {
      await messageStore.loadHistory(dmChannelId)
    } catch (err) {
      console.error('[DM] Failed to load history:', err)
    } finally {
      refreshMessages()
      refreshHistory()
    }
  }

  const loadInitialMessages = async () => {
    try {
      await messageStore.loadHistory(selectedChannelId())
    } catch (err) {
      console.error('[Messages] Failed to load history:', err)
    } finally {
      refreshMessages()
      refreshHistory()
    }
  }

  const loadMoreMessages = async () => {
    try {
      await messageStore.loadMoreHistory(selectedChannelId())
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
      wsManager.on('message', (payload: any) => {
        const channelId = payload.channel_id || payload.channelId || 'general'
        const currentUser = state().user

        if (currentUser?.id && isDmChannel(channelId)) {
          const senderId = payload.sender_id || payload.senderId || ''
          const senderName = payload.sender_name || payload.senderName || ''
          const participantId =
            otherUserInDmChannel(channelId, currentUser.id) ||
            (senderId !== currentUser.id ? senderId : '')
          const displayName = senderId === currentUser.id
            ? (channels().find(c => c.id === channelId)?.name || 'Usuario')
            : (senderName || 'Usuario')

          if (participantId) {
            ensureDmChannel(channelId, participantId, displayName)
          }
        }

        messageStore.onMessageNew({
          id: payload.id || crypto.randomUUID(),
          senderId: payload.sender_id || payload.senderId || '',
          senderName: payload.sender_name || payload.senderName || '',
          receiverId: payload.receiver_id || payload.receiverId,
          channelId: channelId,
          content: payload.content || '',
          contentType: 'text',
          isRead: false,
          createdAt: new Date(),
        })
        refreshMessages()
      })

      wsManager.on('connected', () => {
        console.log('[WS] Connected and identified successfully')
      })

      wsManager.on('presence', (payload: any) => {
        const userId = payload.user_id || payload.userId
        const status = payload.status
        if (userId && status) {
          setMemberPresence(prev => ({ ...prev, [userId]: parsePresence(status) }))
        }
      })

      wsManager.on('presence_sync', (payload: any) => {
        const users = payload.users || []
        const next: Record<string, UserPresenceStatus> = {}
        for (const entry of users) {
          const userId = entry.user_id || entry.userId
          if (userId) {
            next[userId] = parsePresence(entry.status)
          }
        }
        setMemberPresence(prev => ({ ...prev, ...next }))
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
      applyUserProfile(user)
      setState({
        isAuthenticated: true,
        user,
        token,
        loading: false,
      })

      connectWebSocket(token)
      await loadConversations()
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
      applyUserProfile(auth.user)

      // Connect WebSocket after successful login
      connectWebSocket(auth.accessToken)
      await loadConversations()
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
      applyUserProfile(auth.user)

      // Connect WebSocket after registration
      connectWebSocket(auth.accessToken)
      await loadConversations()
      await loadInitialMessages()
    } catch (err) {
      console.error('[Auth] Registration failed:', err)
      alert('Registration failed. Please check your details.')
    }
  }

  const handleLogout = async () => {
    try {
      await apiClient.updatePresence('offline')
      wsManager?.send('presence', { status: 'offline' })
      await apiClient.logout()
    } catch (err) {
      console.error('[Auth] Logout error:', err)
    } finally {
      wsManager?.disconnect()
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
    const channel = channels().find(c => c.id === channelId)
    const receiverId =
      channel?.participantId ||
      (user?.id ? otherUserInDmChannel(channelId, user.id) : null) ||
      undefined

    const sendPromise = messageStore.sendMessage(
      channelId,
      content,
      'text',
      user?.id,
      user?.username || user?.displayName,
      receiverId,
    )
    refreshMessages()
    await sendPromise
    refreshMessages()
    window.setTimeout(refreshMessages, 600)
  }

  // Handle channel selection from sidebar
  const handleChannelSelect = async (channelId: string) => {
    setSelectedChannelId(channelId)
    try {
      await messageStore.loadHistory(channelId)
    } catch (err) {
      console.error('[Messages] Failed to load channel history:', err)
    } finally {
      refreshMessages()
      refreshHistory()
    }
  }

  return (
    <Show when={!state().loading} fallback={<SplashLoading />}>
      <Show
        when={state().isAuthenticated}
        fallback={
          <div class="auth-container">
            <h1>Cocina Chat</h1>
            <p style="color:var(--muted);font-size:14px">Server: {SERVER_CONFIG.httpUrl}</p>
            <AuthForm
              onLogin={handleLogin}
              onRegister={handleRegister}
            />
          </div>
        }
      >
        <div class="chat-layout">
          <Chat
            channel={currentChannel()}
            channels={channels()}
            messages={channelMessages()}
            currentUser={state().user}
            currentUserId={state().user?.id}
            userStatus={userStatus()}
            memberPresence={memberPresence()}
            onStatusChange={handleStatusChange}
            onSendMessage={(content) => sendChatMessage(selectedChannelId(), content)}
            isLoadingMessages={historyState().isLoading}
            hasMoreMessages={historyState().hasMore}
            onLoadMoreMessages={loadMoreMessages}
            onSelectChannel={handleChannelSelect}
            onUserRightClick={startPrivateChat}
            onLogout={handleLogout}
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
