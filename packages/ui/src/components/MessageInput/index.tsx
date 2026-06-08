import { Component, Show, createSignal } from 'solid-js'
import { IconSend } from '../Icons'
import type { MessageInputProps } from './types'

const MessageInput: Component<MessageInputProps> = (props) => {
  const [localValue, setLocalValue] = createSignal('')
  let textareaRef: HTMLTextAreaElement | undefined

  const autoResize = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`
  }

  const send = () => {
    const messageToSend = localValue().trim() || props.value?.trim()
    if (!messageToSend) return
    props.onSend?.(messageToSend)
    setLocalValue('')
    if (textareaRef) {
      textareaRef.value = ''
      textareaRef.style.height = 'auto'
    }
  }

  const handleInput = (e: Event) => {
    const target = e.target as HTMLTextAreaElement
    setLocalValue(target.value)
    autoResize(target)
    props.onInputChange?.(target.value)
  }

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  return (
    <div class="input-area">
      <Show when={props.isTyping}>
        <div class="typing-indicator">
          <div class="typing-dots"><span /><span /><span /></div>
          <span>Alguien está escribiendo…</span>
        </div>
      </Show>

      <div class="input-box">
        <div class="input-toolbar">
          <div class="it-btn" title="Negrita"><strong>B</strong></div>
          <div class="it-btn" title="Cursiva"><em>I</em></div>
          <div class="it-btn" title="Código">&lt;/&gt;</div>
          <div class="it-sep" />
          <div class="it-btn" title="Adjuntar">📎</div>
          <div class="it-btn" title="Emoji">😊</div>
          <div class="it-btn" title="Mención">@</div>
        </div>
        <div class="input-field">
          <textarea
            ref={textareaRef}
            rows={1}
            placeholder={props.placeholder || 'Escribe un mensaje...'}
            value={localValue() || props.value || ''}
            onInput={handleInput}
            onKeyDown={handleKeyDown}
            disabled={props.disabled}
          />
          <button
            type="button"
            class="send-btn"
            onClick={send}
            disabled={props.disabled || !(localValue().trim() || props.value?.trim())}
            aria-label="Enviar mensaje"
          >
            <IconSend size="sm" />
          </button>
        </div>
      </div>
    </div>
  )
}

export default MessageInput
