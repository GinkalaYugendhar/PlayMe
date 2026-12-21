// HTTP client for the PlayMe API: JSON helpers, silent access-token refresh, uploads with progress.
//
// Token handling
//  - The short-lived access token lives in memory only (never in storage).
//  - The rotating refresh token is kept in localStorage ("keep me signed in") or sessionStorage (this tab only).
//  - A 401 triggers exactly one refresh (concurrent requests share it) and then one retry.

import type { AuthResponse, Problem, Query } from '../types/api';

const ORIGIN: string = import.meta.env.VITE_API_BASE_URL || '';
export const API = `${ORIGIN}/api/v1`;
const REFRESH_KEY = 'playme.refresh';

let accessToken: string | null = null;
let accessExpiresAt = 0;
let refreshing: Promise<AuthResponse | null> | null = null;

export class ApiError extends Error {
  status: number;
  code: string;
  errors: Record<string, string>;

  constructor(status: number, problem?: Problem | null) {
    super(problem?.detail || 'Something went wrong. Please try again.');
    this.name = 'ApiError';
    this.status = status;
    this.code = problem?.code || '';
    this.errors = problem?.errors || {};
  }
}

// ---- token storage -----------------------------------------------------------------------------

function holder(): Storage | null {
  try {
    if (localStorage.getItem(REFRESH_KEY)) return localStorage;
    if (sessionStorage.getItem(REFRESH_KEY)) return sessionStorage;
  } catch { /* storage unavailable */ }
  return null;
}

export const tokens = {
  get access() {
    return accessToken;
  },
  get refresh() {
    const store = holder();
    return store ? store.getItem(REFRESH_KEY) : null;
  },
  save(data: Pick<AuthResponse, 'accessToken' | 'refreshToken' | 'expiresIn'>, remember?: boolean) {
    accessToken = data.accessToken;
    accessExpiresAt = Date.now() + (data.expiresIn || 0) * 1000;
    try {
      const current = holder();
      const persist = remember === undefined ? current !== sessionStorage : remember;
      const target = persist ? localStorage : sessionStorage;
      const other = persist ? sessionStorage : localStorage;
      other.removeItem(REFRESH_KEY);
      target.setItem(REFRESH_KEY, data.refreshToken);
    } catch { /* storage unavailable: the session lasts until the page closes */ }
  },
  clear() {
    accessToken = null;
    accessExpiresAt = 0;
    try {
      localStorage.removeItem(REFRESH_KEY);
      sessionStorage.removeItem(REFRESH_KEY);
    } catch { /* ignore */ }
  },
};

/** Forgets the session and tells the UI (AuthContext listens for this). */
export function endSession() {
  tokens.clear();
  window.dispatchEvent(new Event('playme:logout'));
}

/**
 * Exchanges the refresh token for a new pair. Resolves the auth response ({ user, ... }) or null.
 * Single-flight: concurrent callers share one request.
 */
export function refreshSession(): Promise<AuthResponse | null> {
  if (refreshing) return refreshing;
  const refreshToken = tokens.refresh;
  if (!refreshToken) return Promise.resolve(null);
  refreshing = (async () => {
    try {
      const res = await fetch(`${API}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        if (res.status >= 400 && res.status < 500) endSession(); // rejected: the session is really over
        return null;
      }
      const data = (await res.json()) as AuthResponse;
      tokens.save(data);
      return data;
    } catch {
      return null; // network trouble: keep the refresh token and try again later
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

// ---- requests ------------------------------------------------------------------------------------

function queryString(query?: Query): string {
  if (!query) return '';
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  });
  const s = params.toString();
  return s ? `?${s}` : '';
}

export interface RequestOptions {
  body?: unknown;
  query?: Query;
  auth?: boolean;
  signal?: AbortSignal;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

async function send(method: Method, path: string, { body, query, auth = true, signal }: RequestOptions = {}) {
  if (auth && tokens.refresh && accessExpiresAt && Date.now() > accessExpiresAt - 10_000) {
    await refreshSession(); // renew a token that is about to expire
  }
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const init: RequestInit = { method, headers, signal };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  return fetch(`${API}${path}${queryString(query)}`, init);
}

async function parse<T>(res: Response): Promise<T> {
  if (res.status === 204) return null as T;
  const isJson = (res.headers.get('content-type') || '').includes('json');
  let data: unknown = null;
  if (isJson) {
    try {
      data = await res.json();
    } catch { /* empty or invalid body */ }
  }
  if (!res.ok) throw new ApiError(res.status, data as Problem | null);
  return data as T;
}

async function request<T>(method: Method, path: string, options: RequestOptions = {}): Promise<T> {
  let res: Response;
  try {
    res = await send(method, path, options);
    if (res.status === 401 && options.auth !== false && tokens.refresh) {
      if (await refreshSession()) res = await send(method, path, options);
    }
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') throw e;
    throw new ApiError(0, { detail: 'You seem to be offline. Check your connection and try again.', code: 'network' });
  }
  return parse<T>(res);
}

export const api = {
  get: <T>(path: string, options?: RequestOptions) => request<T>('GET', path, options),
  post: <T = void>(path: string, body?: unknown, options?: RequestOptions) => request<T>('POST', path, { ...options, body }),
  put: <T = void>(path: string, body?: unknown, options?: RequestOptions) => request<T>('PUT', path, { ...options, body }),
  patch: <T = void>(path: string, body?: unknown, options?: RequestOptions) => request<T>('PATCH', path, { ...options, body }),
  del: <T = void>(path: string, options?: RequestOptions) => request<T>('DELETE', path, options),
};

/** Multipart upload with progress (fetch cannot report upload progress, XHR can). */
export interface UploadOptions {
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

export async function upload<T = void>(
  method: 'POST' | 'PUT',
  path: string,
  formData: FormData,
  { onProgress, signal }: UploadOptions = {},
): Promise<T> {
  if (tokens.refresh && accessExpiresAt && Date.now() > accessExpiresAt - 10_000) await refreshSession();
  const attempt = (canRetry: boolean): Promise<T> => new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, `${API}${path}`);
    xhr.setRequestHeader('Accept', 'application/json');
    if (accessToken) xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total);
    };
    xhr.onload = async () => {
      if (xhr.status === 401 && canRetry && tokens.refresh && (await refreshSession())) {
        attempt(false).then(resolve, reject);
        return;
      }
      let data: unknown = null;
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch { /* non-JSON body */ }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data as T);
      else reject(new ApiError(xhr.status, data as Problem | null));
    };
    xhr.onerror = () => reject(new ApiError(0, { detail: 'Upload failed. Check your connection and try again.', code: 'network' }));
    xhr.onabort = () => reject(new DOMException('Aborted', 'AbortError'));
    if (signal) signal.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(formData);
  });
  return attempt(true);
}

/** Multipart body with a JSON "data" part (the format the admin endpoints expect) plus optional files. */
export function multipartBody(data: unknown, files: Record<string, File | null | undefined> = {}): FormData {
  const form = new FormData();
  form.append('data', new Blob([JSON.stringify(data)], { type: 'application/json' }));
  Object.entries(files).forEach(([name, file]) => {
    if (file) form.append(name, file);
  });
  return form;
}

/** The backend returns root-relative media URLs; prefix the API origin when it differs from the page's. */
export const mediaUrl = (path?: string | null): string | null => (path ? `${ORIGIN}${path}` : null);

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!error) return fallback;
  if (error instanceof ApiError) {
    const first = Object.values(error.errors)[0];
    if (first) return first;
    if (error.status === 413) return 'That file is too large.';
    if (error.status === 429) return 'Too many attempts. Please wait a minute.';
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

export const fieldErrors = (error: unknown): Record<string, string> => (error instanceof ApiError ? error.errors : {});
