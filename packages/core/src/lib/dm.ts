export function buildDmChannelId(userIdA: string, userIdB: string): string {
  const sorted = [userIdA, userIdB].sort()
  return `dm::${sorted[0]}::${sorted[1]}`
}

export function legacyDmChannelId(userIdA: string, userIdB: string): string {
  const sorted = [userIdA, userIdB].sort()
  return `dm_${sorted[0]}_${sorted[1]}`
}

export function resolveDmChannelId(
  userIdA: string,
  userIdB: string,
  knownChannelIds: string[],
): string {
  const canonical = buildDmChannelId(userIdA, userIdB)
  if (knownChannelIds.includes(canonical)) return canonical

  const legacy = legacyDmChannelId(userIdA, userIdB)
  if (knownChannelIds.includes(legacy)) return legacy

  return canonical
}

export function otherUserInDmChannel(channelId: string, currentUserId: string): string | null {
  if (channelId.startsWith('dm::')) {
    const parts = channelId.slice(4).split('::')
    if (parts.length !== 2) return null
    if (parts[0] === currentUserId) return parts[1]
    if (parts[1] === currentUserId) return parts[0]
    return null
  }

  if (channelId.startsWith('dm_')) {
    const rest = channelId.slice(3)
    if (rest.startsWith(`${currentUserId}_`)) {
      const other = rest.slice(currentUserId.length + 1)
      return other && other !== currentUserId ? other : null
    }
    if (rest.endsWith(`_${currentUserId}`)) {
      const other = rest.slice(0, -(currentUserId.length + 1))
      return other && other !== currentUserId ? other : null
    }
  }

  return null
}

export function isDmChannel(channelId: string): boolean {
  return channelId.startsWith('dm::') || channelId.startsWith('dm_')
}
