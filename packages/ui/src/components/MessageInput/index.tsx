import { Component, Show, createSignal } from 'solid-js';
import type { MessageInputProps } from './types';

const MessageInput: Component<MessageInputProps> = (props) => {
  const [localValue, setLocalValue] = createSignal('');
  
  const handleInput = (e: Event) => {
    const target = e.target as HTMLInputElement
    const value = target.value
    setLocalValue(value)
    props.onInputChange?.(value)
  }
  
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const messageToSend = localValue().trim() || props.value?.trim();
      if (messageToSend) {
        props.onSend?.(messageToSend);
        setLocalValue('');
      }
    }
  };
  
  return (
    <div class="message-input-container">
      <Show when={props.isTyping}>
        <span class="typing-indicator">Escribiendo...</span>
      </Show>
      <div class="input-wrapper">
        <input
          type="text"
          class="message-input"
          placeholder={props.placeholder || 'Escribe un mensaje...'}
          value={localValue() || props.value || ''}
          onInput={handleInput}
          onKeyDown={handleKeyDown}
          disabled={props.disabled}
        />
        <button 
          class="send-button"
          onClick={() => {
            const messageToSend = localValue().trim() || props.value?.trim();
            if (messageToSend) {
              props.onSend?.(messageToSend);
              setLocalValue('');
            }
          }}
          disabled={props.disabled || !(localValue().trim() || props.value?.trim())}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path d="M22 2L11 13"></path>
            <path d="M22 2L15 22L11 13L2 9L22 2Z"></path>
          </svg>
        </button>
      </div>
    </div>
  );
};

export default MessageInput;
