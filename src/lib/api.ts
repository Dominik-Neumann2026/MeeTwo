export interface ApiAuthTokens {
  accessToken: string | null;
  totpToken: string | null;
}

let inMemoryTokens: ApiAuthTokens = {
  accessToken: null,
  totpToken: null,
};

export function setApiTokens(next: Partial<ApiAuthTokens>): void {
  inMemoryTokens = { ...inMemoryTokens, ...next };
}

export function getApiTokens(): ApiAuthTokens {
  return inMemoryTokens;
}

export function clearApiTokens(): void {
  inMemoryTokens = { accessToken: null, totpToken: null };
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryTokens.accessToken) {
    headers.set('Authorization', `Bearer ${inMemoryTokens.accessToken}`);
  }
  if (inMemoryTokens.totpToken) {
    headers.set('X-2FA-Token', inMemoryTokens.totpToken);
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : { error: await response.text() };

  if (!response.ok) {
    const err = new Error(data?.error || `Anfrage fehlgeschlagen (${response.status})`) as Error & {
      status?: number;
      code?: string;
    };
    err.status = response.status;
    err.code = data?.code;
    throw err;
  }

  return data as T;
}
