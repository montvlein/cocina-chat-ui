import { Component, Show, For, createMemo } from 'solid-js';
import type { MessageListProps, Message } from './types';

const formatTime = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
};

const formatDateSeparator = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  
  if (d.toDateString() === today.toDateString()) return 'Hoy';
  if (d.toDateString() === yesterday.toDateString()) return 'Ayer';
  return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
};

const MessageBubble: Component<{ message: Message; isOwn?: boolean }> = (props) => {
  const isOwn = () => props.isOwn ?? false;
  const senderLabel = () => {
    if (isOwn()) return 'Tú';
    return props.message.senderName || props.message.senderId?.slice(0, 8) || 'Usuario';
  };

  return (
    <div class={`message ${isOwn() ? 'own-message' : ''} ${props.message.isSystem ? 'system-message' : ''}`}>
      <Show when={!props.message.isSystem}>
        <span class="message-sender">{senderLabel()}</span>
      </Show>
      <p class="message-content">{props.message.content}</p>
      <span class="message-time">{formatTime(props.message.timestamp ?? props.message.createdAt ?? new Date())}</span>
    </div>
  );
};

const MessageList: Component<MessageListProps> = (props) => {
  const grouped = createMemo(() => {
    const groups: Record<string, Message[]> = {};

    props.messages.forEach(msg => {
      const dateStr = formatDateSeparator(msg.timestamp ?? msg.createdAt ?? new Date());
      if (!groups[dateStr]) groups[dateStr] = [];
      groups[dateStr].push(msg);
    });

    return Object.entries(groups).map(([date, messages]) => ({ date, messages }));
  });

  return (
    <div class="message-list">
      <Show when={props.isLoading && props.messages.length === 0}>
        <div class="loading-indicator">Cargando mensajes...</div>
      </Show>

      <Show when={props.isLoading && props.messages.length > 0}>
        <div class="loading-indicator">Cargando mensajes anteriores...</div>
      </Show>

      <For each={grouped()}>
        {(group) => (
          <div class="message-group">
            <div class="date-separator">{group.date}</div>
            <For each={group.messages}>
              {(message) => (
                <MessageBubble
                  message={message}
                  isOwn={props.currentUserId === message.senderId}
                />
              )}
            </For>
          </div>
        )}
      </For>
      
      <Show when={props.hasMore && !props.isLoading}>
        <button class="load-more-btn" onClick={props.onLoadMore}>
          Cargar más mensajes
        </button>
      </Show>
    </div>
  );
};

export default MessageList;
