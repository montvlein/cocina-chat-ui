export class ApiError extends Error {
  code: string
  requestId?: string
  status: number

  constructor(code: string, message: string, requestId?: string, status = 500) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.requestId = requestId
    this.status = status
  }
}

export function parseApiError(status: number, body: unknown): ApiError {
  if (body && typeof body === 'object' && 'error' in body) {
    const err = (body as { error: { code?: string; message?: string; request_id?: string } }).error
    return new ApiError(
      err.code || 'UNKNOWN_ERROR',
      err.message || `API Error ${status}`,
      err.request_id,
      status,
    )
  }
  return new ApiError('UNKNOWN_ERROR', `API Error ${status}`, undefined, status)
}
