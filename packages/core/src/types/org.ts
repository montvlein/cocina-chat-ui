export interface Organization {
  id: string
  name: string
  slug: string
  serverUrl: string
  deploymentMode: string
  createdAt?: Date | string
}

export interface OrgMembership {
  org: Organization
  role: string
  joinedAt?: Date | string
}

export interface Workspace {
  id: string
  orgId: string
  name: string
  slug: string
  description?: string
  isDefault: boolean
  createdAt?: Date | string
}

export interface ApiChannel {
  id: string
  workspaceId: string
  name: string
  type: string
  description?: string
  createdBy?: string
  createdAt?: Date | string
  participantId?: string
  participantName?: string
}

export interface ApiEnvelope<T> {
  data: T
  meta?: {
    nextCursor?: string
    hasMore?: boolean
  }
}
