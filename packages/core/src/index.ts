// Cocina Core Package - Exports
export { default as ApiClient } from './api/client'
export { ApiError } from './api/errors'
export { default as WSManager } from './lib/ws-manager'
export { typingManager } from './lib/typing'
export { normalizeApiBaseUrl, resolveWsUrl, lastSeqStorageKey } from './lib/org-session'
export type { OrgConnectionTarget } from './lib/org-session'
export { buildDmChannelId, legacyDmChannelId, resolveDmChannelId, otherUserInDmChannel, isDmChannel } from './lib/dm'
export { messageStore } from './stores/messages'
export type { Organization, OrgMembership, Workspace, ApiChannel } from './types/org'

// Re-export types
export * from './types'
