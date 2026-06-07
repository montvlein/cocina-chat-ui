import { Component, Show } from 'solid-js';
import ChannelList from '../ChannelList';
import MessageList from '../MessageList';
import MessageInput from '../MessageInput';
import type { ChatProps } from './types';

const Chat: Component<ChatProps> = (props) => {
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
        
        <div class="chat-messages">
          <MessageList 
            messages={props.messages}
            currentUserId={props.currentUserId}
            isLoading={props.isLoadingMessages}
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
