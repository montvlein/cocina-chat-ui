import type WSManager from './ws-manager'

class TypingManager {
  private typingTimeout: ReturnType<typeof setTimeout> | null = null
  private ws: WSManager | null = null

  setWSManager(ws: WSManager): void {
    this.ws = ws
  }

  onKeyStroke(channelID: string): void {
    if (!this.ws || !channelID) return

    if (!this.typingTimeout) {
      this.ws.send('typing.start', { channel_id: channelID })
    }

    if (this.typingTimeout) {
      clearTimeout(this.typingTimeout)
    }

    this.typingTimeout = setTimeout(() => {
      this.ws?.send('typing.stop', { channel_id: channelID })
      this.typingTimeout = null
    }, 3000)
  }

  stop(channelID: string): void {
    if (this.typingTimeout) {
      clearTimeout(this.typingTimeout)
      this.typingTimeout = null
    }
    if (channelID) {
      this.ws?.send('typing.stop', { channel_id: channelID })
    }
  }
}

export const typingManager = new TypingManager()
export default typingManager
