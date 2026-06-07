import { Component, Show } from 'solid-js';
import type { ChannelListProps } from './types';

const ChannelItem: Component<{ channel: ChannelListProps['channels'][0]; selected?: boolean; onSelect?: (id: string) => void }> = (props) => {
  const isSelected = () => props.selected === props.channel.id;
  
  return (
    <div
      class={`channel-item ${isSelected() ? 'selected' : ''}`}
      onClick={() => props.onSelect?.(props.channel.id)}
    >
      <span class="channel-icon">
        {props.channel.isDirectMessage ? '👤' : '#'}
      </span>
      <div class="channel-info">
        <span class="channel-name">{props.channel.name}</span>
        <Show when={props.channel.description}>
          <span class="channel-description">{props.channel.description}</span>
        </Show>
      </div>
      <Show when={props.channel.unreadCount && props.channel.unreadCount > 0}>
        <span class="unread-badge">{props.channel.unreadCount}</span>
      </Show>
    </div>
  );
};

const ChannelList: Component<ChannelListProps> = (props) => {
  return (
    <div class="channel-list">
      <div class="channel-list-header">
        <h2>{props.title || 'Channels'}</h2>
      </div>
      <div class="channel-list-content">
        {props.channels.map((channel) => (
          <ChannelItem
            channel={channel}
            selected={props.selectedChannelId}
            onSelect={props.onSelectChannel}
          />
        ))}
      </div>
    </div>
  );
};

export default ChannelList;
