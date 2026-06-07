class PresenceManager {
  private typingTimeout: Timer | null = null

  // Llamado en cada keystroke del input de mensaje
  onKeyStroke(channelID: string) {
    // Solo enviar typing_start si no lo enviamos ya
    if (!this.typingTimeout) {
      ws.send({ op: 'typing.start', payload: { channel_id: channelID } })
    }
    // Reset del timer: 3s de silencio = typing_stop
    clearTimeout(this.typingTimeout)
    this.typingTimeout = setTimeout(() => {
      ws.send({ op: 'typing.stop', payload: { channel_id: channelID } })
      this.typingTimeout = null
    }, 3000)
  }
}

// En el servidor, Redis almacena el estado de typing con TTL
// SETEX typing:{channel_id}:{user_id} 5 "1"
// Si el cliente se cae, Redis expira la key automáticamente
// y el servidor emite typing.stop por su cuenta