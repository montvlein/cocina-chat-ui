import type { Channel } from '../ChannelList/types';
import type { Message } from '../MessageList/types';

export interface ChatProps {
  channel: Channel;
  channels: Channel[];
  messages: Message[];
  currentUserId?: string;
  onSendMessage?: (content: string) => void;
  onSelectChannel?: (channelId: string) => void;
  isLoadingMessages?: boolean;
  hasMoreMessages?: boolean;
  onLoadMoreMessages?: () => void;
}
