import { beforeEach, describe, expect, it, vi } from 'vitest';

// A minimal browser environment for the HTTP client (vitest runs in node).
function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    key: (index) => [...map.keys()][index] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}
vi.stubGlobal('localStorage', memoryStorage());
vi.stubGlobal('sessionStorage', memoryStorage());
vi.stubGlobal('window', { dispatchEvent: () => true });

const { ApiError, api, errorMessage, fieldErrors, multipartBody, tokens } = await import('./http');

const json = (status: number, body: unknown) => new Response(body === null ? null : JSON.stringify(body), {
  status,
  headers: body === null ? {} : { 'Content-Type': 'application/json' },
});

/** Replaces fetch with a scripted sequence of responses and records each call. */
type Scripted = Response | ((url: string, init?: RequestInit) => Response);

interface Call {
  url: string;
  init: RequestInit & { headers: Record<string, string>; body: string };
}

function scriptFetch(...responses: Scripted[]): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', async (url: string, init: Call['init']) => {
    calls.push({ url, init });
    const next = responses.shift();
    if (!next) throw new Error('unexpected extra request');
    return typeof next === 'function' ? next(url, init) : next;
  });
  return calls;
}

/** Runs a request that is expected to fail and returns the thrown ApiError. */
async function failure(run: () => Promise<unknown>): Promise<InstanceType<typeof ApiError>> {
  try {
    await run();
  } catch (e) {
    expect(e).toBeInstanceOf(ApiError);
    return e as InstanceType<typeof ApiError>;
  }
  throw new Error('expected the request to fail');
}

describe('errorMessage / fieldErrors', () => {
  it('prefers the first field error, then the detail text', () => {
    const withFields = new ApiError(400, { detail: 'Some fields are invalid.', code: 'validation_failed', errors: { password: 'Too short' } });
    expect(errorMessage(withFields)).toBe('Too short');
    expect(fieldErrors(withFields)).toEqual({ password: 'Too short' });
    expect(errorMessage(new ApiError(404, { detail: 'Not found.' }))).toBe('Not found.');
  });
  it('has friendly messages for upload size and rate limits', () => {
    expect(errorMessage(new ApiError(413, {}))).toBe('That file is too large.');
    expect(errorMessage(new ApiError(429, {}))).toMatch(/wait a minute/i);
  });
  it('falls back for unknown errors', () => {
    expect(errorMessage(null, 'fallback')).toBe('fallback');
    expect(fieldErrors(undefined)).toEqual({});
  });
});

describe('request flow', () => {
  beforeEach(() => tokens.clear());

  it('sends JSON and the bearer token, and parses problem+json errors', async () => {
    tokens.save({ accessToken: 'A1', refreshToken: 'R1', expiresIn: 3600 }, true);
    const calls = scriptFetch(json(200, { ok: true }), json(409, { status: 409, code: 'already_in_playlist', detail: 'Already there.' }));
    expect(await api.post('/playlists/1/tracks', { trackId: 5 })).toEqual({ ok: true });
    expect(calls[0].url).toBe('/api/v1/playlists/1/tracks');
    expect(calls[0].init.headers.Authorization).toBe('Bearer A1');
    expect(JSON.parse(calls[0].init.body)).toEqual({ trackId: 5 });

    const caught = await failure(() => api.post('/playlists/1/tracks', { trackId: 5 }));
    expect(caught.code).toBe('already_in_playlist');
    expect(caught.status).toBe(409);
  });

  it('refreshes once on 401, stores the rotated tokens and retries', async () => {
    tokens.save({ accessToken: 'old', refreshToken: 'R1', expiresIn: 3600 }, true);
    const calls = scriptFetch(
      json(401, { code: 'unauthorized' }),
      json(200, { accessToken: 'new', refreshToken: 'R2', expiresIn: 3600, user: { id: 1 } }),
      json(200, { id: 1, name: 'Ada' }),
    );
    expect(await api.get('/me')).toEqual({ id: 1, name: 'Ada' });
    expect(calls.map((c) => c.url)).toEqual(['/api/v1/me', '/api/v1/auth/refresh', '/api/v1/me']);
    expect(JSON.parse(calls[1].init.body)).toEqual({ refreshToken: 'R1' });
    expect(calls[2].init.headers.Authorization).toBe('Bearer new');
    expect(tokens.refresh).toBe('R2');
  });

  it('ends the session when the refresh token is rejected', async () => {
    tokens.save({ accessToken: 'old', refreshToken: 'R1', expiresIn: 3600 }, true);
    scriptFetch(json(401, { code: 'unauthorized' }), json(401, { code: 'unauthorized' }));
    const caught = await failure(() => api.get('/me'));
    expect(caught.status).toBe(401);
    expect(tokens.refresh).toBeNull();
    expect(tokens.access).toBeNull();
  });

  it('turns a network failure into a friendly offline error', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('Failed to fetch'); });
    const caught = await failure(() => api.get('/home'));
    expect(caught.code).toBe('network');
  });

  it('skips the Authorization header for public auth calls', async () => {
    tokens.save({ accessToken: 'A1', refreshToken: 'R1', expiresIn: 3600 }, true);
    const calls = scriptFetch(json(200, { accessToken: 'x', refreshToken: 'y', expiresIn: 1, user: {} }));
    await api.post('/auth/login', { identifier: 'a@b.co', password: 'pw' }, { auth: false });
    expect(calls[0].init.headers.Authorization).toBeUndefined();
  });
});

describe('token storage', () => {
  beforeEach(() => tokens.clear());
  it('keeps the refresh token in localStorage when "remember" is on, sessionStorage otherwise', () => {
    tokens.save({ accessToken: 'a', refreshToken: 'r', expiresIn: 60 }, true);
    expect(localStorage.getItem('playme.refresh')).toBe('r');
    tokens.save({ accessToken: 'a', refreshToken: 'r2', expiresIn: 60 }, false);
    expect(localStorage.getItem('playme.refresh')).toBeNull();
    expect(sessionStorage.getItem('playme.refresh')).toBe('r2');
  });
});

describe('multipartBody', () => {
  it('puts the JSON in a "data" part and adds only the files that exist', () => {
    const form = multipartBody({ name: 'Aurora' }, { image: null, cover: new File(['x'], 'cover.png') });
    expect([...form.keys()].sort()).toEqual(['cover', 'data']);
    expect((form.get('data') as Blob).type).toBe('application/json');
  });
});
