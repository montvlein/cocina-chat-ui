import { Component, For, Show, createEffect, createMemo, createSignal, onCleanup, onMount } from 'solid-js'
import ChannelList from '../ChannelList'
import MessageList from '../MessageList'
import MessageInput from '../MessageInput'
import RightPanel from '../RightPanel'
import { IconChevronLeft, IconMore, IconSearch, IconUsers } from '../Icons'
import { getAvatarStyle, getInitials } from '../../utils/avatars'
import type { ChatProps } from './types'

const MOBILE_BREAKPOINT = 768

function useIsMobile() {
  const [isMobile, setIsMobile] = createSignal(false)

  onMount(() => {
    const mq = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT}px)`)
    const update = () => setIsMobile(mq.matches)
    update()
    mq.addEventListener('change', update)
    onCleanup(() => mq.removeEventListener('change', update))
  })

  return isMobile
}

const Chat: Component<ChatProps> = (props) => {
  let messagesEl: HTMLDivElement | undefined
  let loadingMore = false
  let previousMessageCount = 0
  const [showRightPanel, setShowRightPanel] = createSignal(false)
  const isMobile = useIsMobile()
  const [mobileView, setMobileView] = createSignal<'list' | 'chat'>('list')

  createEffect(() => {
    if (!isMobile()) {
      setMobileView('chat')
    }
  })

  const handleSelectChannel = (channelId: string) => {
    props.onSelectChannel?.(channelId)
    if (isMobile()) {
      setMobileView('chat')
      setShowRightPanel(false)
    }
  }

  const showChannelList = () => !isMobile() || mobileView() === 'list'
  const showConversation = () => !isMobile() || mobileView() === 'chat'

  const containerClass = () => {
    const classes = ['chat-container']
    if (isMobile()) {
      classes.push('is-mobile')
      classes.push(mobileView() === 'list' ? 'mobile-view-list' : 'mobile-view-chat')
    }
    if (showRightPanel()) classes.push('members-open')
    return classes.join(' ')
  }

  const memberPreview = createMemo((): Array<[string, string]> => {
    const seen = new Map<string, string>()
    for (const message of props.messages) {
      if (!message.senderId || seen.has(message.senderId)) continue
      seen.set(message.senderId, message.senderName || message.senderId.slice(0, 2))
    }
    return Array.from(seen.entries()).slice(0, 4)
  })

  createEffect(() => {
    const count = props.messages.length
    if (!messagesEl || count === 0) return

    if (previousMessageCount === 0) {
      messagesEl.scrollTop = messagesEl.scrollHeight
    } else if (count > previousMessageCount) {
      const nearBottom = messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight < 100
      if (nearBottom) {
        messagesEl.scrollTop = messagesEl.scrollHeight
      }
    }

    previousMessageCount = count
  })

  const handleScroll = () => {
    if (!messagesEl || !props.onLoadMoreMessages || !props.hasMoreMessages || props.isLoadingMessages) {
      return
    }

    if (messagesEl.scrollTop <= 48 && !loadingMore) {
      loadingMore = true
      const previousHeight = messagesEl.scrollHeight
      Promise.resolve(props.onLoadMoreMessages?.())
        .finally(() => {
          requestAnimationFrame(() => {
            if (messagesEl) {
              messagesEl.scrollTop = messagesEl.scrollHeight - previousHeight
            }
            loadingMore = false
          })
        })
    }
  }

  const channelTitle = () => props.channel.name.toLowerCase()
  const channelDescription = () =>
    props.channel.description ||
    (props.channel.isDirectMessage ? 'Mensaje directo' : 'Canal de conversación')

  const toggleMembersPanel = () => setShowRightPanel(open => !open)

  return (
    <div class={containerClass()}>
      <Show when={showChannelList()}>
        <ChannelList
          channels={props.channels}
          organizations={props.organizations}
          activeOrgId={props.activeOrgId}
          onSelectOrg={props.onSelectOrg}
          selectedChannelId={props.channel.id}
          onSelectChannel={handleSelectChannel}
          currentUser={props.currentUser}
          userStatus={props.userStatus}
          memberPresence={props.memberPresence}
          onStatusChange={props.onStatusChange}
          onLogout={props.onLogout}
        />
      </Show>

      <Show when={showConversation()}>
      <main class="main">
        <div class="topbar">
          <Show when={isMobile()}>
            <button
              type="button"
              class="topbar-btn topbar-mobile-btn"
              title="Canales"
              aria-label="Volver a canales"
              onClick={() => {
                setMobileView('list')
                setShowRightPanel(false)
              }}
            >
              <IconChevronLeft />
            </button>
          </Show>
          <span
            class="topbar-hash"
            style={props.channel.isDirectMessage ? { 'font-size': '10px', color: 'var(--green)' } : undefined}
          >
            {props.channel.isDirectMessage ? '●' : '#'}
          </span>
          <span class="topbar-title">{channelTitle()}</span>
          <div class="topbar-sep" />
          <span class="topbar-desc">{channelDescription()}</span>
          <div class="topbar-actions">
            <Show when={!props.channel.isDirectMessage}>
              <div class="member-pills">
                <For each={memberPreview()}>
                  {([id, name]) => {
                    const style = getAvatarStyle(id)
                    return (
                      <div class="mp" style={{ background: style.background, color: style.color }}>
                        {getInitials(name)}
                      </div>
                    )
                  }}
                </For>
              </div>
              <span class="mp-count">{memberPreview().length || 1} miembros</span>
              <div class="topbar-sep" style={{ 'margin-left': '8px' }} />
            </Show>
            <div
              class={`topbar-btn ${showRightPanel() ? 'active' : ''}`}
              title="Miembros"
              onClick={toggleMembersPanel}
            >
              <IconUsers />
            </div>
            <div class="hidden" title="Buscar">
              <IconSearch />
            </div>
            <div class="hidden" title="Más opciones">
              <IconMore />
            </div>
          </div>
        </div>

        <div class="messages" ref={messagesEl} onScroll={handleScroll}>
          <MessageList
            messages={props.messages}
            currentUserId={props.currentUserId}
            isLoading={props.isLoadingMessages}
            hasMore={props.hasMoreMessages}
            onLoadMore={props.onLoadMoreMessages}
            onUserRightClick={props.onUserRightClick}
          />
        </div>

        <MessageInput
          placeholder={`Mensaje en ${props.channel.isDirectMessage ? props.channel.name : `#${channelTitle()}`}…`}
          onSend={props.onSendMessage}
          onInputChange={props.onInputChange}
          isTyping={props.isTyping}
        />
      </main>
      </Show>

      <Show when={showRightPanel() && isMobile()}>
        <div
          class="mobile-overlay"
          onClick={() => setShowRightPanel(false)}
          aria-hidden="true"
        />
      </Show>

      <Show when={showRightPanel()}>
        <RightPanel
          messages={props.messages}
          currentUserId={props.currentUserId}
          channelName={props.channel.name}
          userStatus={props.userStatus}
          memberPresence={props.memberPresence}
          onClose={isMobile() ? () => setShowRightPanel(false) : undefined}
        />
      </Show>
    </div>
  )
}

export default Chat
