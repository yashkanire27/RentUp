const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly details: unknown[] = []
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    });
  } catch {
    throw new ApiError(
      'NETWORK_ERROR',
      'Cannot reach the API server right now. Start apps/api on port 4000 to use live endpoints.',
      0
    );
  }

  let payload: {
    success?: boolean;
    data?: T;
    error?: { code?: string; message?: string; details?: unknown[] };
  } = {};

  try {
    payload = await response.json();
  } catch {
    // non-JSON response
  }

  if (!response.ok || payload.success === false) {
    throw new ApiError(
      payload.error?.code || `HTTP_${response.status}`,
      payload.error?.message || 'Request failed.',
      response.status,
      payload.error?.details || []
    );
  }

  return payload.data as T;
}
