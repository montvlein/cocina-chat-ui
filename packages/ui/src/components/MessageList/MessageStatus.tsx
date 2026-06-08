import { Component, Match, Switch, createMemo } from 'solid-js'
import { IconCheckDouble, IconCheckSingle, IconEye } from '../Icons'
import type { Message } from './types'

interface MessageStatusProps {
  message: Message
}

type DeliveryState = 'pending' | 'sent' | 'delivered' | 'read' | 'error'

const MessageStatus: Component<MessageStatusProps> = (props) => {
  const state = createMemo((): DeliveryState => {
    if (props.message.status === 'error') return 'error'
    if (props.message.status === 'pending') return 'pending'
    if (props.message.status === 'read' || props.message.isRead === true) return 'read'
    if (props.message.status === 'sent') return 'sent'
    if (props.message.status === 'delivered') return 'delivered'
    return 'delivered'
  })

  const title = createMemo(() => {
    switch (state()) {
      case 'read': return 'Visto'
      case 'delivered': return 'Entregado'
      case 'sent': return 'Enviado al servidor'
      case 'pending': return 'Enviando…'
      case 'error': return 'Error al enviar'
      default: return ''
    }
  })

  return (
    <span class="msg-status" title={title()}>
      <Switch>
        <Match when={state() === 'read'}>
          <IconEye />
        </Match>
        <Match when={state() === 'delivered'}>
          <IconCheckDouble />
        </Match>
        <Match when={state() === 'sent'}>
          <IconCheckSingle />
        </Match>
        <Match when={state() === 'pending'}>
          <span class="msg-status-pending" />
        </Match>
        <Match when={state() === 'error'}>
          <span class="msg-status-error">!</span>
        </Match>
      </Switch>
    </span>
  )
}

export default MessageStatus
