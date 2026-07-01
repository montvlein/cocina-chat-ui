/**
 * Opción 4.3 (híbrida) — fase MVP+1: conexión lazy por org activa.
 * Auth y descubrimiento de orgs en discoveryUrl; datos y WS en org.serverUrl.
 */

export function normalizeApiBaseUrl(serverUrl: string): string {
  const raw = serverUrl.replace(/\/$/, '')
  return raw.replace(/\/api\/v1$/, '')
}

export function resolveWsUrl(httpBaseUrl: string, wsOverride?: string): string {
  if (wsOverride) return wsOverride.replace(/\/$/, '')
  const base = normalizeApiBaseUrl(httpBaseUrl)
  return base.replace(/^http/, 'ws')
}

export function lastSeqStorageKey(orgId: string): string {
  return `cocina_ws_last_seq_${orgId}`
}

export interface OrgConnectionTarget {
  orgId: string
  serverUrl: string
}
