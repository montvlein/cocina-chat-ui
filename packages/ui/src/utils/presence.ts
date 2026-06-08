export type UserPresenceStatus = 'available' | 'offline' | 'dnd'

export const PRESENCE_LABELS: Record<UserPresenceStatus, string> = {
  available: 'Disponible',
  offline: 'Desconectado',
  dnd: 'No molestar',
}

export const PRESENCE_COLORS: Record<UserPresenceStatus, string> = {
  available: 'var(--green)',
  offline: 'var(--muted)',
  dnd: 'var(--red)',
}
