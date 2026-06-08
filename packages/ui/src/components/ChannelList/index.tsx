import { Component, For, Show, createMemo, createSignal, onMount, onCleanup } from 'solid-js'
import { Portal } from 'solid-js/web'
import { IconChevronDown, IconSearch, IconSettings } from '../Icons'
import { getInitials } from '../../utils/avatars'
import { PRESENCE_COLORS, PRESENCE_LABELS, type UserPresenceStatus } from '../../utils/presence'
import type { ChannelListProps, Channel } from './types'

const PRESENCE_OPTIONS: UserPresenceStatus[] = ['available', 'offline', 'dnd']

const ChannelNavItem: Component<{
  channel: Channel
  active: boolean
  onSelect?: (id: string) => void
}> = (props) => (
  <div
    class={`nav-item ${props.active ? 'active' : ''}`}
    onClick={() => props.onSelect?.(props.channel.id)}
  >
    <span class="nav-hash">#</span>
    <span class="nav-item-name">{props.channel.name.toLowerCase()}</span>
    <Show when={props.channel.unreadCount && props.channel.unreadCount > 0}>
      <div class="nav-badge">{props.channel.unreadCount}</div>
    </Show>
  </div>
)

const DmNavItem: Component<{
  channel: Channel
  active: boolean
  memberPresence?: Record<string, UserPresenceStatus>
  onSelect?: (id: string) => void
}> = (props) => {
  const status = (): UserPresenceStatus => {
    const participantId = props.channel.participantId
    if (!participantId) return 'available'
    return props.memberPresence?.[participantId] || 'available'
  }

  return (
    <div
      class={`dm-item ${props.active ? 'active' : ''}`}
      onClick={() => props.onSelect?.(props.channel.id)}
    >
      <div class="dm-avatar">
        {getInitials(props.channel.name)}
        <div class="dm-status" style={{ background: PRESENCE_COLORS[status()] }} />
      </div>
      <span class="dm-name">{props.channel.name}</span>
      <Show when={props.channel.unreadCount && props.channel.unreadCount > 0}>
        <div class="nav-badge">{props.channel.unreadCount}</div>
      </Show>
    </div>
  )
}

const ChannelList: Component<ChannelListProps> = (props) => {
  const [query, setQuery] = createSignal('')
  const [menuOpen, setMenuOpen] = createSignal(false)
  const [orgMenuOpen, setOrgMenuOpen] = createSignal(false)
  const [menuPos, setMenuPos] = createSignal({ top: 0, left: 0 })

  onMount(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (!target.closest('.user-menu') && !target.closest('.user-menu-popup')) {
        setMenuOpen(false)
      }
      if (!target.closest('.org-selector')) {
        setOrgMenuOpen(false)
      }
    }
    document.addEventListener('click', handleClick)
    onCleanup(() => document.removeEventListener('click', handleClick))
  })

  const filtered = createMemo(() => {
    const q = query().trim().toLowerCase()
    if (!q) return props.channels
    return props.channels.filter(c => c.name.toLowerCase().includes(q))
  })

  const regularChannels = createMemo(() => filtered().filter(c => !c.isDirectMessage))
  const dmChannels = createMemo(() => filtered().filter(c => c.isDirectMessage))

  const userLabel = () => props.currentUser?.username || props.currentUser?.displayName || 'Usuario'
  const userStatus = () => props.userStatus || 'available'

  const activeOrg = createMemo(() => {
    const orgs = props.organizations || []
    return orgs.find(o => o.id === props.activeOrgId) || orgs[0]
  })

  const orgInitials = () => {
    const name = activeOrg()?.name || 'Cocina'
    return name.slice(0, 2).toUpperCase()
  }

  const toggleMenu = (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    setMenuPos({ top: rect.top - 8, left: rect.left })
    setMenuOpen(open => !open)
  }

  const handleStatusChange = (status: UserPresenceStatus) => {
    props.onStatusChange?.(status)
    setMenuOpen(false)
  }

  const handleLogout = () => {
    setMenuOpen(false)
    props.onLogout?.()
  }

  return (
    <aside class="sidebar">
      <div class="sidebar-header">
        <div
          class={`org-selector ${orgMenuOpen() ? 'open' : ''}`}
          onClick={(e) => {
            e.stopPropagation()
            if ((props.organizations?.length || 0) > 1) {
              setOrgMenuOpen(open => !open)
            }
          }}
        >
          <div class="org-avatar">{orgInitials()}</div>
          <span class="org-name">{activeOrg()?.name || 'Cocina'}</span>
          <Show when={(props.organizations?.length || 0) > 1}>
            <IconChevronDown class="chevron" size="sm" />
          </Show>
          <Show when={orgMenuOpen() && (props.organizations?.length || 0) > 1}>
            <div class="org-menu" onClick={(e) => e.stopPropagation()}>
              <For each={props.organizations || []}>
                {(org) => (
                  <button
                    type="button"
                    class={`org-menu-item ${props.activeOrgId === org.id ? 'active' : ''}`}
                    onClick={() => {
                      props.onSelectOrg?.(org.id)
                      setOrgMenuOpen(false)
                    }}
                  >
                    {org.name}
                  </button>
                )}
              </For>
            </div>
          </Show>
        </div>
      </div>

      <div class="search-wrap">
        <div class="search-inner">
          <IconSearch size="sm" />
          <input
            type="text"
            placeholder="Buscar…"
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </div>
      </div>

      <nav class="nav-scroll">
        <div class="nav-section">
          <div class="nav-section-header">
            <span class="nav-section-label">Canales</span>
          </div>
          <For each={regularChannels()}>
            {(channel) => (
              <ChannelNavItem
                channel={channel}
                active={props.selectedChannelId === channel.id}
                onSelect={props.onSelectChannel}
              />
            )}
          </For>
        </div>

        <Show when={dmChannels().length > 0}>
          <div class="nav-section" style={{ 'margin-top': '8px' }}>
            <div class="nav-section-header">
              <span class="nav-section-label">Mensajes directos</span>
            </div>
            <For each={dmChannels()}>
              {(channel) => (
                <DmNavItem
                  channel={channel}
                  active={props.selectedChannelId === channel.id}
                  memberPresence={props.memberPresence}
                  onSelect={props.onSelectChannel}
                />
              )}
            </For>
          </div>
        </Show>
      </nav>

      <div class="sidebar-footer">
        <div class="me-avatar">
          {getInitials(userLabel())}
          <div class="me-status" style={{ background: PRESENCE_COLORS[userStatus()] }} />
        </div>
        <div class="me-info">
          <div class="me-name">{userLabel()}</div>
          <div class="me-role">{PRESENCE_LABELS[userStatus()]}</div>
        </div>
        <div class="me-icons">
          <div class="user-menu">
            <button
              type="button"
              title="Menú de usuario"
              class={`user-menu-trigger ${menuOpen() ? 'active' : ''}`}
              onClick={toggleMenu}
            >
              <IconSettings size="sm" />
            </button>
            <Portal>
              <Show when={menuOpen()}>
                <div
                  class="user-menu-popup"
                  data-context-menu="true"
                  style={{
                    top: `${menuPos().top}px`,
                    left: `${menuPos().left}px`,
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button type="button" class="user-menu-item danger" onClick={handleLogout}>
                    Desconectar
                  </button>
                  <div class="user-menu-divider" />
                  <div class="user-menu-section">Cambiar estado</div>
                  <For each={PRESENCE_OPTIONS}>
                    {(status) => (
                      <button
                        type="button"
                        class={`user-menu-item ${userStatus() === status ? 'active' : ''}`}
                        onClick={() => handleStatusChange(status)}
                      >
                        <span class="user-menu-dot" style={{ background: PRESENCE_COLORS[status] }} />
                        {PRESENCE_LABELS[status]}
                      </button>
                    )}
                  </For>
                </div>
              </Show>
            </Portal>
          </div>
        </div>
      </div>
    </aside>
  )
}

export default ChannelList
