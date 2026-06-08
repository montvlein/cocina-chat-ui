const AVATAR_PALETTE = [
  { bg: '#7c6af720', color: '#a78bfa' },
  { bg: '#0ea5e920', color: '#38bdf8' },
  { bg: '#10b98120', color: '#34d399' },
  { bg: '#f59e0b20', color: '#fbbf24' },
  { bg: '#f8717120', color: '#fca5a5' },
]

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export function getAvatarStyle(seed: string): { background: string; color: string } {
  const hash = [...seed].reduce((acc, char) => acc + char.charCodeAt(0), 0)
  const palette = AVATAR_PALETTE[hash % AVATAR_PALETTE.length]
  return { background: palette.bg, color: palette.color }
}
