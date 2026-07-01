import { createSignal, onMount, Show, createMemo } from 'solid-js'
import {
  ApiClient,
  WSManager,
  messageStore,
  typingManager,
  normalizeApiBaseUrl,
  resolveWsUrl,
  type ApiChannel,
  type OrgMembership,
  type Workspace,
} from '@cocina/core'
import { Chat, SplashLoading, type OrganizationOption, type UserPresenceStatus } from '@cocina/ui'

interface AppState {
  isAuthenticated: boolean
  user: any | null
  token: string | null
  loading: boolean
}

interface Channel {
  id: string
  name: string
  description?: string
  isDirectMessage?: boolean
  participantId?: string
}

// Discovery/central URL: auth + GET /orgs (opción 4.3 fase MVP+1)
const DISCOVERY_URL = normalizeApiBaseUrl(
  import.meta.env.VITE_DISCOVERY_URL ||
  import.meta.env.VITE_API_URL ||
  'http://localhost:8090',
)
const WS_OVERRIDE = import.meta.env.VITE_WS_URL

const STORAGE_KEYS = {
  activeOrgId: 'cocina_active_org_id',
  activeWorkspaceId: 'cocina_active_workspace_id',
  activeChannelId: 'cocina_active_channel_id',
}

function parsePresence(status?: string): UserPresenceStatus {
  if (status === 'offline' || status === 'dnd') return status
  return 'available'
}

function mapApiChannel(ch: ApiChannel): Channel {
  const isDM = ch.type === 'dm'
  return {
    id: ch.id,
    name: isDM ? (ch.participantName || ch.name || 'Usuario') : ch.name,
    description: ch.description,
    isDirectMessage: isDM,
    participantId: ch.participantId,
  }
}

function mapOrgMembership(m: OrgMembership): OrganizationOption {
  return {
    id: m.org.id,
    name: m.org.name,
    serverUrl: m.org.serverUrl,
  }
}

function App() {
  const apiClient = new ApiClient({ baseUrl: DISCOVERY_URL })
  messageStore.setApiClient(apiClient)

  const [state, setState] = createSignal<AppState>({
    isAuthenticated: false,
    user: null,
    token: null,
    loading: false,
  })

  let wsManager: WSManager | null = null
  let wsBaseUrl = resolveWsUrl(DISCOVERY_URL, WS_OVERRIDE)

  const [messagesRevision, setMessagesRevision] = createSignal(0)
  const [historyRevision, setHistoryRevision] = createSignal(0)

  const [organizations, setOrganizations] = createSignal<OrganizationOption[]>([])
  const [activeOrgId, setActiveOrgId] = createSignal<string | undefined>()
  const [activeWorkspaceId, setActiveWorkspaceId] = createSignal<string | undefined>()
  const [channels, setChannels] = createSignal<Channel[]>([])
  const [selectedChannelId, setSelectedChannelId] = createSignal<string>('')
  const [userStatus, setUserStatus] = createSignal<UserPresenceStatus>('available')
  const [memberPresence, setMemberPresence] = createSignal<Record<string, UserPresenceStatus>>({})
  const [sessionLoading, setSessionLoading] = createSignal(false)
  const [typingUsers, setTypingUsers] = createSignal<Record<string, Set<string>>>({})
  const [inviteToken, setInviteToken] = createSignal<string | null>(null)
  const [inviteOrgName, setInviteOrgName] = createSignal<string | null>(null)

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

  const refreshMessages = () => setMessagesRevision(v => v + 1)
  const refreshHistory = () => setHistoryRevision(v => v + 1)

  const currentChannel = createMemo(() => {
    messagesRevision()
    const selected = selectedChannelId()
    return channels().find(c => c.id === selected) || channels()[0] || {
      id: '',
      name: 'Cargando…',
    }
  })

  const channelMessages = createMemo(() => {
    messagesRevision()
    const id = selectedChannelId()
    return id ? messageStore.getMessages(id) : []
  })

  const historyState = createMemo(() => {
    historyRevision()
    const id = selectedChannelId()
    if (!id) return { hasMore: false, isLoading: false }
    return {
      hasMore: messageStore.getHasMore(id),
      isLoading: messageStore.isLoadingHistory(id),
    }
  })

  const upsertChannel = (channel: Channel) => {
    setChannels(prev => {
      if (prev.some(c => c.id === channel.id)) return prev
      return [...prev, channel]
    })
  }

  const pickDefaultChannel = (list: Channel[], preferredId?: string): Channel | undefined => {
    if (preferredId) {
      const preferred = list.find(c => c.id === preferredId)
      if (preferred) return preferred
    }
    const stored = localStorage.getItem(STORAGE_KEYS.activeChannelId)
    if (stored) {
      const fromStorage = list.find(c => c.id === stored)
      if (fromStorage) return fromStorage
    }
    return list.find(c => !c.isDirectMessage) || list[0]
  }

  const loadWorkspaceChannels = async (workspaceId: string, preferredChannelId?: string) => {
    const apiChannels = await apiClient.getChannels(workspaceId)
    const mapped = apiChannels.map(mapApiChannel)
    setChannels(mapped)
    if (wsManager && mapped.length > 0) {
      wsManager.subscribe(mapped.map(c => c.id))
    }

    const defaultChannel = pickDefaultChannel(mapped, preferredChannelId)
    if (defaultChannel) {
      setSelectedChannelId(defaultChannel.id)
      localStorage.setItem(STORAGE_KEYS.activeChannelId, defaultChannel.id)
      await messageStore.loadHistory(defaultChannel.id)
    } else {
      setSelectedChannelId('')
    }
    refreshMessages()
    refreshHistory()
  }

  const loadOrgSession = async (orgId: string, options?: { reconnect?: boolean; preferredChannelId?: string }) => {
    const orgs = organizations()
    const org = orgs.find(o => o.id === orgId) || orgs[0]
    if (!org) return

    setSessionLoading(true)
    try {
      const httpBase = normalizeApiBaseUrl(org.serverUrl || DISCOVERY_URL)
      apiClient.setBaseUrl(httpBase)
      wsBaseUrl = resolveWsUrl(httpBase, WS_OVERRIDE)

      setActiveOrgId(org.id)
      localStorage.setItem(STORAGE_KEYS.activeOrgId, org.id)

      messageStore.clear()
      refreshMessages()
      refreshHistory()

      const workspaces = await apiClient.getWorkspaces(org.id)
      const storedWsId = localStorage.getItem(STORAGE_KEYS.activeWorkspaceId)
      const workspace =
        workspaces.find((w: Workspace) => w.id === storedWsId) ||
        workspaces.find((w: Workspace) => w.isDefault) ||
        workspaces[0]

      if (!workspace) {
        setChannels([])
        setSelectedChannelId('')
        return
      }

      setActiveWorkspaceId(workspace.id)
      localStorage.setItem(STORAGE_KEYS.activeWorkspaceId, workspace.id)

      await loadWorkspaceChannels(workspace.id, options?.preferredChannelId)

      if (options?.reconnect && state().token) {
        wsManager?.disconnect()
        connectWebSocket(state().token!)
      }
    } catch (err) {
      console.error('[Session] Failed to load org session:', err)
    } finally {
      setSessionLoading(false)
    }
  }

  const loadOrganizations = async (preferredOrgId?: string) => {
    apiClient.setBaseUrl(DISCOVERY_URL)
    const memberships = await apiClient.getOrgs()
    const orgOptions = memberships.map(mapOrgMembership)
    setOrganizations(orgOptions)

    const storedOrgId = localStorage.getItem(STORAGE_KEYS.activeOrgId)
    const orgId =
      preferredOrgId ||
      (storedOrgId && orgOptions.some((o: OrganizationOption) => o.id === storedOrgId) ? storedOrgId : undefined) ||
      orgOptions[0]?.id

    if (orgId) {
      await loadOrgSession(orgId, { reconnect: false })
    }
  }

  const handleOrgSelect = async (orgId: string) => {
    if (orgId === activeOrgId()) return
    await loadOrgSession(orgId, { reconnect: true })
  }

  const refreshChannelsFromApi = async () => {
    const workspaceId = activeWorkspaceId()
    if (!workspaceId) return
    try {
      const apiChannels = await apiClient.getChannels(workspaceId)
      const mapped = apiChannels.map(mapApiChannel)
      setChannels(prev => {
        const byId = new Map(prev.map(c => [c.id, c]))
        for (const ch of mapped) {
          byId.set(ch.id, ch)
        }
        return Array.from(byId.values())
      })
    } catch (err) {
      console.error('[Channels] Failed to refresh:', err)
    }
  }

  const startPrivateChat = async (otherUserId: string, otherUsername: string) => {
    const workspaceId = activeWorkspaceId()
    if (!workspaceId) return

    const existing = channels().find(c => c.isDirectMessage && c.participantId === otherUserId)
    if (existing) {
      await handleChannelSelect(existing.id)
      return
    }

    try {
      const dmChannel = await apiClient.createDm(workspaceId, [otherUserId])
      const mapped = mapApiChannel({
        ...dmChannel,
        participantName: dmChannel.participantName || otherUsername,
      })
      upsertChannel(mapped)
      setSelectedChannelId(mapped.id)
      localStorage.setItem(STORAGE_KEYS.activeChannelId, mapped.id)
      await messageStore.loadHistory(mapped.id)
    } catch (err) {
      console.error('[DM] Failed to create DM:', err)
    } finally {
      refreshMessages()
      refreshHistory()
    }
  }

  const loadInitialMessages = async () => {
    const channelId = selectedChannelId()
    if (!channelId) return
    try {
      await messageStore.loadHistory(channelId)
    } catch (err) {
      console.error('[Messages] Failed to load history:', err)
    } finally {
      refreshMessages()
      refreshHistory()
    }
  }

  const loadMoreMessages = async () => {
    const channelId = selectedChannelId()
    if (!channelId) return
    try {
      await messageStore.loadMoreHistory(channelId)
    } catch (err) {
      console.error('[Messages] Failed to load more messages:', err)
    } finally {
      refreshMessages()
      refreshHistory()
    }
  }

  const handleMessageNew = async (payload: any) => {
    const channelId = payload.channel_id || payload.channelId || ''
    const raw = payload.message || payload
    if (!channelId) return

    const known = channels().find(c => c.id === channelId)
    if (!known) {
      await refreshChannelsFromApi()
    }

    const currentUser = state().user
    const senderId = raw.sender_id || raw.senderId || ''
    const senderName = raw.sender_name || raw.senderName || ''

    if (currentUser?.id && senderId && senderId !== currentUser.id) {
      const refreshed = channels().find(c => c.id === channelId)
      if (refreshed?.isDirectMessage && refreshed.participantId) {
        upsertChannel(refreshed)
      } else {
        upsertChannel({
          id: channelId,
          name: senderName || 'Usuario',
          isDirectMessage: true,
          participantId: senderId,
        })
      }
    }

    messageStore.onMessageNew({
      id: raw.id || crypto.randomUUID(),
      senderId,
      senderName,
      receiverId: raw.receiver_id || raw.receiverId,
      channelId,
      content: raw.content || '',
      contentType: raw.content_type || raw.contentType || 'text',
      isRead: raw.is_read === true || raw.isRead === true,
      createdAt: raw.created_at ? new Date(raw.created_at) : new Date(),
      status: 'delivered',
    })
    refreshMessages()

    if (channelId === selectedChannelId() && senderId !== currentUser?.id) {
      const lastId = raw.id
      if (lastId) {
        wsManager?.markChannelRead(channelId, lastId)
      }
    }
  }

  const markActiveChannelRead = () => {
    const channelId = selectedChannelId()
    const userId = state().user?.id
    if (!channelId || !userId) return
    const lastId = messageStore.getLastMessageId(channelId)
    if (lastId) {
      wsManager?.markChannelRead(channelId, lastId)
    }
  }

  const connectWebSocket = (token: string) => {
    if (!token) return

    try {
      wsManager?.disconnect()
      wsManager = new WSManager()
      wsManager.setSessionScope(activeOrgId() || 'default')
      typingManager.setWSManager(wsManager)

      wsManager.connect({
        serverUrl: wsBaseUrl,
        token,
      })

      wsManager.on('hello', (payload: any) => {
        console.log('[WS] Hello received, session:', payload.session_id)
        const helloChannels = payload.channels || []
        if (Array.isArray(helloChannels) && helloChannels.length > 0) {
          const mapped = helloChannels.map((ch: ApiChannel) => mapApiChannel(ch))
          setChannels(prev => {
            const byId = new Map(prev.map(c => [c.id, c]))
            for (const ch of mapped) byId.set(ch.id, ch)
            return Array.from(byId.values())
          })
          wsManager?.subscribe(helloChannels.map((ch: ApiChannel) => ch.id))
        }
        const onlineIds: string[] = payload.presence?.online_user_ids || []
        if (onlineIds.length > 0) {
          setMemberPresence(prev => {
            const next = { ...prev }
            for (const id of onlineIds) {
              if (!next[id] || next[id] === 'offline') next[id] = 'available'
            }
            return next
          })
        }
      })

      wsManager.on('message.new', handleMessageNew)
      wsManager.on('message', handleMessageNew)

      wsManager.on('receipt.delivered', (payload: any) => {
        messageStore.onReceiptDelivered(
          payload.message_id || payload.messageId,
          payload.channel_id || payload.channelId,
        )
        refreshMessages()
      })

      wsManager.on('receipt.read', (payload: any) => {
        messageStore.onReceiptRead(
          payload.channel_id || payload.channelId,
          payload.reader_id || payload.readerId,
          payload.last_read_message_id || payload.lastReadMessageId,
          state().user?.id,
        )
        refreshMessages()
      })

      wsManager.on('typing.start', (payload: any) => {
        const channelId = payload.channel_id || payload.channelId
        const userId = payload.user_id || payload.userId
        if (!channelId || !userId || userId === state().user?.id) return
        setTypingUsers(prev => {
          const next = { ...prev }
          const set = new Set(next[channelId] || [])
          set.add(userId)
          next[channelId] = set
          return next
        })
      })

      wsManager.on('typing.stop', (payload: any) => {
        const channelId = payload.channel_id || payload.channelId
        const userId = payload.user_id || payload.userId
        if (!channelId || !userId) return
        setTypingUsers(prev => {
          const next = { ...prev }
          const set = new Set(next[channelId] || [])
          set.delete(userId)
          next[channelId] = set
          return next
        })
      })

      wsManager.on('presence', (payload: any) => {
        const userId = payload.user_id || payload.userId
        const status = payload.status
        if (userId && status) {
          setMemberPresence(prev => ({ ...prev, [userId]: parsePresence(status) }))
        }
      })

      wsManager.on('presence.online', (payload: any) => {
        const userId = payload.user_id || payload.userId
        if (userId) {
          setMemberPresence(prev => ({ ...prev, [userId]: 'available' }))
        }
      })

      wsManager.on('presence.offline', (payload: any) => {
        const userId = payload.user_id || payload.userId
        if (userId) {
          setMemberPresence(prev => ({ ...prev, [userId]: 'offline' }))
        }
      })
    } catch (err) {
      console.error('[WS] Failed to connect:', err)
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

  const bootstrapAuthenticatedSession = async (token: string, user: any) => {
    applyUserProfile(user)
    setState({
      isAuthenticated: true,
      user,
      token,
      loading: false,
    })

    await loadOrganizations()
    connectWebSocket(token)

    const channelId = selectedChannelId()
    if (!channelId) {
      await loadInitialMessages()
    }
  }

  onMount(async () => {
    const params = new URLSearchParams(window.location.search)
    const urlToken = params.get('token')
    if (urlToken) {
      localStorage.setItem('cocina_token', urlToken)
      window.history.replaceState({}, '', window.location.pathname)
    }

    const invite = params.get('invite')
    if (invite) {
      setInviteToken(invite)
      window.history.replaceState({}, '', window.location.pathname)
      try {
        const res = await fetch(`${DISCOVERY_URL}/api/v1/invitations/${encodeURIComponent(invite)}`)
        const body = await res.json()
        if (body.data?.valid) {
          setInviteOrgName(body.data.org_name)
        }
      } catch (err) {
        console.error('[Invite] Preview failed:', err)
      }
    }

    const token = localStorage.getItem('cocina_token')
    if (!token) return

    setState(prev => ({ ...prev, loading: true }))

    try {
      apiClient.setToken(token)

      const userPromise = apiClient.getMe()
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Request timed out')), 5000),
      )

      const user = await Promise.race([userPromise, timeoutPromise])
      await bootstrapAuthenticatedSession(token, user)
    } catch (err) {
      console.error('[Auth] Auth check failed:', err)
      localStorage.removeItem('cocina_token')
    } finally {
      setState(prev => ({ ...prev, loading: false }))
    }
  })

  const handleLogin = async (email: string, password: string) => {
    try {
      const auth = await apiClient.login(email, password)
      apiClient.setToken(auth.accessToken)
      localStorage.setItem('cocina_token', auth.accessToken)
      await bootstrapAuthenticatedSession(auth.accessToken, auth.user)
    } catch (err) {
      console.error('[Auth] Login failed:', err)
      alert('Login failed. Please check your credentials and server connection.')
    }
  }

  const handleRegister = async (email: string, username: string, password: string) => {
    try {
      const auth = await apiClient.register(email, username, password, inviteToken() || undefined)
      apiClient.setToken(auth.accessToken)
      localStorage.setItem('cocina_token', auth.accessToken)
      setInviteToken(null)
      setInviteOrgName(null)
      await bootstrapAuthenticatedSession(auth.accessToken, auth.user)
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
      localStorage.removeItem(STORAGE_KEYS.activeOrgId)
      localStorage.removeItem(STORAGE_KEYS.activeWorkspaceId)
      localStorage.removeItem(STORAGE_KEYS.activeChannelId)
      messageStore.clear()

      setState({
        isAuthenticated: false,
        user: null,
        token: null,
        loading: false,
      })
      setOrganizations([])
      setChannels([])
      setSelectedChannelId('')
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
    window.setTimeout(refreshMessages, 600)
  }

  const handleChannelSelect = async (channelId: string) => {
    typingManager.stop(selectedChannelId())
    setSelectedChannelId(channelId)
    localStorage.setItem(STORAGE_KEYS.activeChannelId, channelId)
    wsManager?.subscribe([channelId])
    try {
      await messageStore.loadHistory(channelId)
    } catch (err) {
      console.error('[Messages] Failed to load channel history:', err)
    } finally {
      refreshMessages()
      refreshHistory()
      markActiveChannelRead()
    }
  }

  const isChannelTyping = createMemo(() => {
    const channelId = selectedChannelId()
    if (!channelId) return false
    const users = typingUsers()[channelId]
    return (users?.size || 0) > 0
  })

  return (
    <Show when={!state().loading} fallback={<SplashLoading />}>
      <Show
        when={state().isAuthenticated}
        fallback={
          <div class="auth-container">
            <h1>Cocina Chat</h1>
            <Show when={inviteOrgName()}>
              <p style="color:var(--muted);font-size:14px">Invitación a: {inviteOrgName()}</p>
            </Show>
            <p style="color:var(--muted);font-size:14px">Discovery: {DISCOVERY_URL}</p>
            <AuthForm
              onLogin={handleLogin}
              onRegister={handleRegister}
              startInRegister={!!inviteToken()}
            />
          </div>
        }
      >
        <Show when={!sessionLoading()} fallback={<SplashLoading />}>
          <div class="chat-layout">
            <Chat
              channel={currentChannel()}
              channels={channels()}
              organizations={organizations()}
              activeOrgId={activeOrgId()}
              onSelectOrg={handleOrgSelect}
              messages={channelMessages()}
              currentUser={state().user}
              currentUserId={state().user?.id}
              userStatus={userStatus()}
              memberPresence={memberPresence()}
              onStatusChange={handleStatusChange}
              onSendMessage={(content) => {
                const id = selectedChannelId()
                if (id) {
                  typingManager.stop(id)
                  sendChatMessage(id, content)
                }
              }}
              onInputChange={() => {
                const id = selectedChannelId()
                if (id) typingManager.onKeyStroke(id)
              }}
              isTyping={isChannelTyping()}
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
    </Show>
  )
}

function AuthForm(props: {
  onLogin: (email: string, password: string) => void
  onRegister: (email: string, username: string, password: string) => void
  startInRegister?: boolean
}) {
  const [isRegister, setIsRegister] = createSignal(props.startInRegister ?? false)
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
