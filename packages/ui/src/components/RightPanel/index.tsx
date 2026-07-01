import { Component, For, Show, createMemo } from 'solid-js'
import { IconClose, IconUsers } from '../Icons'
import { getAvatarStyle, getInitials } from '../../utils/avatars'
import { PRESENCE_COLORS, PRESENCE_LABELS, type UserPresenceStatus } from '../../utils/presence'
import type { Message } from '../MessageList/types'

export interface RightPanelProps {
  messages: Message[]
  currentUserId?: string
  channelName?: string
  userStatus?: UserPresenceStatus
  memberPresence?: Record<string, UserPresenceStatus>
  onClose?: () => void
}

interface Member {
  id: string
  name: string
  status: UserPresenceStatus
}

const RightPanel: Component<RightPanelProps> = (props) => {
  const members = createMemo(() => {
    const map = new Map<string, Member>()
    for (const message of props.messages) {
      if (!message.senderId) continue
      const isCurrentUser = message.senderId === props.currentUserId
      const statusFromMap = props.memberPresence?.[message.senderId]
      map.set(message.senderId, {
        id: message.senderId,
        name: message.senderName || message.senderId.slice(0, 8),
        status: isCurrentUser
          ? (props.userStatus || 'available')
          : (statusFromMap || 'available'),
      })
    }

    if (props.currentUserId && !map.has(props.currentUserId)) {
      map.set(props.currentUserId, {
        id: props.currentUserId,
        name: 'Tú',
        status: props.userStatus || 'available',
      })
    }

    return Array.from(map.values())
  })

  const onlineCount = createMemo(() =>
    members().filter(m => m.status === 'available').length || 1,
  )

  return (
    <aside class="right-panel">
      <div class="rp-header">
        <IconUsers size="sm" />
        <span class="rp-header-title">Miembros del canal</span>
        <Show when={props.onClose}>
          <button
            type="button"
            class="topbar-btn rp-close-btn"
            title="Cerrar"
            aria-label="Cerrar panel"
            onClick={() => props.onClose?.()}
          >
            <IconClose size="sm" />
          </button>
        </Show>
      </div>

      <div class="rp-section">
        <div class="rp-section-title">En línea · {onlineCount()}</div>
        <Show
          when={members().length > 0}
          fallback={<p class="rp-empty">Todavía no hay mensajes en este canal.</p>}
        >
          <For each={members()}>
            {(member) => {
              const style = getAvatarStyle(member.id)
              return (
                <div class="member-row">
                  <div class="mr-avatar" style={{ background: style.background, color: style.color }}>
                    {getInitials(member.name)}
                    <div class="mr-st" style={{ background: PRESENCE_COLORS[member.status] }} />
                  </div>
                  <div class="mr-info">
                    <div class="mr-name">
                      {props.currentUserId === member.id ? 'Tú' : member.name}
                    </div>
                    <div class="mr-status-txt">{PRESENCE_LABELS[member.status]}</div>
                  </div>
                </div>
              )
            }}
          </For>
        </Show>
      </div>

      <div class="rp-divider" />

      <div class="rp-section">
        <div class="rp-section-title">Canal</div>
        <p class="rp-empty">
          {props.channelName ? `#${props.channelName.toLowerCase()}` : 'Canal activo'}
        </p>
      </div>
    </aside>
  )
}

export default RightPanel
