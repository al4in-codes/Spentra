import { handleLocalApi } from './localBackend';

const TOKEN_KEY = 'spentra_session_token';

export function getStoredToken(): string {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || '';
}

export function setStoredToken(token: string, remember: boolean): void {
  clearStoredToken();
  if (remember) localStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken(): void {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function isStaticMode(): boolean {
  if ((import.meta as any).env?.VITE_STATIC_MODE === 'true') return true;
  if (typeof window !== 'undefined') {
    const h = window.location.hostname;
    if (h.endsWith('.github.io') || window.location.protocol === 'file:') return true;
  }
  return false;
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();

  if (isStaticMode()) {
    try {
      return (await handleLocalApi(path, options, token)) as T;
    } catch (err: any) {
      throw new ApiError(err?.message || 'Local storage error', err?.status || 500);
    }
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text || 'Unexpected server response' };
  }

  if (!res.ok) {
    throw new ApiError(data?.error || `Request failed (${res.status})`, res.status);
  }
  return data as T;
}
