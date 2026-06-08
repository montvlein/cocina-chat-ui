export interface Message {
  id: string;
  content: string;
  senderId: string;
  senderName?: string;
  timestamp?: Date | string;
  createdAt?: Date | string;
  isSystem?: boolean;
  status?: 'pending' | 'sent' | 'delivered' | 'error';
  isRead?: boolean;
}

export interface MessageListProps {
  messages: Message[];
  currentUserId?: string;
  onMessageClick?: (messageId: string) => void;
  isLoading?: boolean;
  hasMore?: boolean;
  onLoadMore?: () => void;
  // Context menu props for private chat
  onUserRightClick?: (userId: string, username: string, event: MouseEvent) => void;
}
