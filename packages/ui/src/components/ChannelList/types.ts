export interface Channel {
  id: string;
  name: string;
  description?: string;
  unreadCount?: number;
  isDirectMessage?: boolean;
}

export interface ChannelListProps {
  channels: Channel[];
  selectedChannelId?: string;
  onSelectChannel?: (channelId: string) => void;
  title?: string;
}
