import { Component, Show, For, createMemo, createSignal, onMount, onCleanup } from 'solid-js'
import { IconMore, IconReply } from '../Icons'
import { getAvatarStyle, getInitials } from '../../utils/avatars'
import MessageStatus from './MessageStatus'
import type { MessageListProps, Message } from './types'

const formatTime = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
}

const formatDateSeparator = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  if (d.toDateString() === today.toDateString()) return 'Hoy'
  if (d.toDateString() === yesterday.toDateString()) return 'Ayer'
  return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })
}

interface ContextMenuState {
  visible: boolean
  userId: string
  username: string
  x: number
  y: number
}

type RenderItem =
  | { type: 'date'; date: string }
  | { type: 'message'; message: Message; isOwn: boolean }

function buildRenderItems(messages: Message[], currentUserId?: string): RenderItem[] {
  const items: RenderItem[] = []
  let lastDate = ''

  for (const message of messages) {
    const dateStr = formatDateSeparator(message.timestamp ?? message.createdAt ?? new Date())
    if (dateStr !== lastDate) {
      items.push({ type: 'date', date: dateStr })
      lastDate = dateStr
    }

    items.push({
      type: 'message',
      message,
      isOwn: currentUserId === message.senderId,
    })
  }

  return items
}

const MessageList: Component<MessageListProps> = (props) => {
  const [contextMenu, setContextMenu] = createSignal<ContextMenuState>({
    visible: false,
    userId: '',
    username: '',
    x: 0,
    y: 0,
  })

  onMount(() => {
    const handleClick = () => setContextMenu(prev => ({ ...prev, visible: false }))
    document.addEventListener('click', handleClick)
    onCleanup(() => document.removeEventListener('click', handleClick))
  })

  const items = createMemo(() => buildRenderItems(props.messages, props.currentUserId))

  const senderLabel = (message: Message, isOwn: boolean) => {
    if (isOwn) return 'Tú'
    return message.senderName || message.senderId?.slice(0, 8) || 'Usuario'
  }

  const handleUserRightClick = (userId: string, username: string, event: MouseEvent) => {
    event.preventDefault()
    setContextMenu({
      visible: true,
      userId,
      username,
      x: event.clientX,
      y: event.clientY,
    })
  }

  const handleStartPrivateChat = () => {
    const cm = contextMenu()
    if (cm.visible && props.onUserRightClick) {
      props.onUserRightClick(cm.userId, cm.username, {} as MouseEvent)
    }
    setContextMenu(prev => ({ ...prev, visible: false }))
  }

  return (
    <div class="message-list">
      <Show when={contextMenu().visible}>
        <div
          class="user-context-menu"
          data-context-menu="true"
          style={{ left: `${contextMenu().x}px`, top: `${contextMenu().y}px` }}
          onClick={(e) => e.stopPropagation()}
        >
          <button class="context-menu-item" onClick={handleStartPrivateChat}>
            Iniciar chat privado
          </button>
        </div>
      </Show>

      <Show when={props.isLoading && props.messages.length === 0}>
        <div class="loading-indicator">Cargando mensajes...</div>
      </Show>

      <Show when={props.isLoading && props.messages.length > 0}>
        <div class="loading-indicator">Cargando mensajes anteriores...</div>
      </Show>

      <For each={items()}>
        {(item) => {
          if (item.type === 'date') {
            return <div class="date-divider">{item.date}</div>
          }

          const message = item.message
          const isOwn = item.isOwn
          const name = senderLabel(message, isOwn)
          const avatarStyle = isOwn
            ? { background: 'linear-gradient(135deg, var(--accent) 0%, #a78bfa 100%)', color: '#fff' }
            : getAvatarStyle(message.senderId || name)

          return (
            <div class={`msg-item ${isOwn ? 'own' : 'other'}`}>
              <div class="msg-avatar" style={avatarStyle}>
                {getInitials(name)}
              </div>
              <div class="msg-bubble">
                <div class="msg-meta">
                  <span
                    class="msg-author"
                    data-context-menu="true"
                    onContextMenu={(e) => {
                      if (!isOwn && message.senderId) {
                        handleUserRightClick(message.senderId, message.senderName || name, e)
                      }
                    }}
                  >
                    {name}
                  </span>
                  <span class="msg-time">
                    {formatTime(message.timestamp ?? message.createdAt ?? new Date())}
                  </span>
                  <Show when={isOwn}>
                    <MessageStatus message={message} />
                  </Show>
                </div>
                <div class="msg-text">{message.content}</div>
              </div>
            </div>
          )
        }}
      </For>
    </div>
  )
}

export default MessageList
