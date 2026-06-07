export interface Message {
  id: string;
  content: string;
  senderId: string;
  senderName?: string;
  timestamp?: Date | string;
  createdAt?: Date | string;
  isSystem?: boolean;
}

export interface MessageListProps {
  messages: Message[];
  currentUserId?: string;
  onMessageClick?: (messageId: string) => void;
  isLoading?: boolean;
  hasMore?: boolean;
  onLoadMore?: () => void;
}
