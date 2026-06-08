import type { UserPresenceStatus } from '../../utils/presence'

export interface Channel {
  id: string
  name: string
  description?: string
  unreadCount?: number
  isDirectMessage?: boolean
  participantId?: string
}

export interface CurrentUser {
  id?: string
  username?: string
  displayName?: string
}

export interface OrganizationOption {
  id: string
  name: string
  serverUrl?: string
}

export interface ChannelListProps {
  channels: Channel[]
  organizations?: OrganizationOption[]
  activeOrgId?: string
  onSelectOrg?: (orgId: string) => void
  selectedChannelId?: string
  onSelectChannel?: (channelId: string) => void
  currentUser?: CurrentUser
  userStatus?: UserPresenceStatus
  memberPresence?: Record<string, UserPresenceStatus>
  onStatusChange?: (status: UserPresenceStatus) => void
  onLogout?: () => void
}

export type { UserPresenceStatus }
