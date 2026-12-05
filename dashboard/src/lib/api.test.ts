import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, errorText, onUnauthorized, setToken } from './api';

function respond(status: number, body: unknown, headers: Record<string, string> = {}) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status, headers }));
}

beforeEach(() => {
  localStorage.clear();
  onUnauthorized(null);
  vi.unstubAllGlobals();
});

describe('api client', () => {
  it('sends the prefixed token in the accesstoken header', async () => {
    const fetchMock = respond(200, { message: 'ok', data: [] });
    vi.stubGlobal('fetch', fetchMock);
    setToken('abc');
    await api('/product/getAllProduct', { query: { page: 2, q: '', size: 10 } });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('page=2');
    expect(url).toContain('size=10');
    expect(url).not.toContain('q='); // empty values are dropped
    expect((init.headers as Record<string, string>).accesstoken).toBe('moqataa_abc');
  });

  it('calls the unauthorized handler on 401 when a token was sent', async () => {
    vi.stubGlobal('fetch', respond(401, { message: 'jwt expired' }));
    const handler = vi.fn();
    onUnauthorized(handler);
    setToken('abc');
    await expect(api('/admin/stats')).rejects.toBeInstanceOf(ApiError);
    expect(handler).toHaveBeenCalledOnce();
  });

  it('does not log out on a failed sign in (no token sent)', async () => {
    vi.stubGlobal('fetch', respond(401, { message: 'Invalid email or password' }));
    const handler = vi.fn();
    onUnauthorized(handler);
    await expect(api('/admin/signIn', { method: 'POST', body: {}, auth: false })).rejects.toThrow('Invalid email or password');
    expect(handler).not.toHaveBeenCalled();
  });

  it('turns a 429 into a readable lockout message', async () => {
    vi.stubGlobal('fetch', respond(429, { message: 'locked', retryAfter: 600 }));
    const err = await api('/admin/signIn', { method: 'POST', body: {}, auth: false }).catch((e) => e);
    expect(err.status).toBe(429);
    expect(errorText(err)).toContain('10 minute');
  });

  it('joins validation message arrays', async () => {
    vi.stubGlobal('fetch', respond(400, { message: ['name is too short', 'rate must be at most 5'] }));
    const err = await api('/product/createProduct', { method: 'POST', body: {} }).catch((e) => e);
    expect(err.message).toBe('name is too short, rate must be at most 5');
  });

  it('reports network failures', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('failed'); }));
    await expect(api('/health')).rejects.toMatchObject({ status: 0 });
  });
});
