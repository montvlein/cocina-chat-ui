import type { Channel, CurrentUser, UserPresenceStatus } from '../ChannelList/types'
import type { Message } from '../MessageList/types'

export interface ChatProps {
  channel: Channel
  channels: Channel[]
  messages: Message[]
  currentUser?: CurrentUser
  currentUserId?: string
  userStatus?: UserPresenceStatus
  memberPresence?: Record<string, UserPresenceStatus>
  onSendMessage?: (content: string) => void
  onSelectChannel?: (channelId: string) => void
  onStatusChange?: (status: UserPresenceStatus) => void
  onLogout?: () => void
  isLoadingMessages?: boolean
  hasMoreMessages?: boolean
  onLoadMoreMessages?: () => void
  onUserRightClick?: (userId: string, username: string, event: MouseEvent) => void
}
