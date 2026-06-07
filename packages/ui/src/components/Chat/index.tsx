import { Component, Show, createEffect } from 'solid-js';
import ChannelList from '../ChannelList';
import MessageList from '../MessageList';
import MessageInput from '../MessageInput';
import type { ChatProps } from './types';

const Chat: Component<ChatProps> = (props) => {
  let messagesEl: HTMLDivElement | undefined;
  let loadingMore = false;
  let previousMessageCount = 0;

  createEffect(() => {
    const count = props.messages.length;
    if (!messagesEl || count === 0) return;

    if (previousMessageCount === 0) {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    } else if (count > previousMessageCount) {
      const nearBottom = messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight < 100;
      if (nearBottom) {
        messagesEl.scrollTop = messagesEl.scrollHeight;
      }
    }

    previousMessageCount = count;
  });

  const handleScroll = () => {
    if (!messagesEl || !props.onLoadMoreMessages || !props.hasMoreMessages || props.isLoadingMessages) {
      return;
    }

    if (messagesEl.scrollTop <= 48 && !loadingMore) {
      loadingMore = true;
      const previousHeight = messagesEl.scrollHeight;
      Promise.resolve(props.onLoadMoreMessages?.())
        .finally(() => {
          requestAnimationFrame(() => {
            if (messagesEl) {
              messagesEl.scrollTop = messagesEl.scrollHeight - previousHeight;
            }
            loadingMore = false;
          });
        });
    }
  };

  return (
    <div class="chat-container">
      <div class="sidebar">
        <ChannelList
          channels={props.channels}
          selectedChannelId={props.channel.id}
          onSelectChannel={props.onSelectChannel}
          title="Canales"
        />
      </div>

      <div class="chat-main">
        <div class="chat-header">
          <h1>{props.channel.isDirectMessage ? '👤' : '#'} {props.channel.name}</h1>
          <Show when={props.channel.description}>
            <p class="channel-description">{props.channel.description}</p>
          </Show>
        </div>

        <div class="chat-messages" ref={messagesEl} onScroll={handleScroll}>
          <MessageList
            messages={props.messages}
            currentUserId={props.currentUserId}
            isLoading={props.isLoadingMessages}
            hasMore={props.hasMoreMessages}
            onLoadMore={props.onLoadMoreMessages}
          />
        </div>

        <div class="chat-input-area">
          <MessageInput
            placeholder={`Mensaje en ${props.channel.name}`}
            onSend={props.onSendMessage}
            isTyping={false}
          />
        </div>
      </div>
    </div>
  );
};

export default Chat;
