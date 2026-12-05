export const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000').replace(/\/$/, '');
export const TOKEN_PREFIX = process.env.NEXT_PUBLIC_TOKEN_PREFIX ?? 'moqataa_';
const STORAGE_KEY = 'moqataa.token';

export class ApiError extends Error {
  constructor(message: string, public status: number, public retryAfter?: number) {
    super(message);
  }
}

let unauthorizedHandler: (() => void) | null = null;
export function onUnauthorized(fn: (() => void) | null) {
  unauthorizedHandler = fn;
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(STORAGE_KEY, token);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage can be blocked */
  }
}

type Query = Record<string, string | number | undefined | null>;
interface Options {
  method?: string;
  body?: unknown;
  form?: FormData;
  query?: Query;
  auth?: boolean;
}
export interface Envelope<T> {
  message: string;
  data: T;
  meta?: { total: number; page: number; pages: number };
}

/** The API answers `{ message, data, meta? }`; errors carry `message` as a string or an array. */
export async function api<T>(path: string, opts: Options = {}): Promise<Envelope<T>> {
  const { method = 'GET', body, form, query, auth = true } = opts;
  const url = new URL(API_URL + path);
  for (const [k, v] of Object.entries(query || {})) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  }
  const headers: Record<string, string> = {};
  const token = getToken();
  if (auth && token) headers.accesstoken = TOKEN_PREFIX + token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(url.toString(), { method, headers, body: form ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection.', 0);
  }

  const json = await res.json().catch(() => ({}));
  if (res.ok) return json as Envelope<T>;

  const raw = json?.message ?? json?.error;
  const message = Array.isArray(raw) ? raw.join(', ') : raw || `Request failed (${res.status})`;
  const header = Number(res.headers.get('retry-after'));
  const retryAfter = Number(json?.retryAfter) || (header > 0 ? header : undefined);

  if (res.status === 401 && auth && token) unauthorizedHandler?.();
  throw new ApiError(message, res.status, retryAfter);
}

export function errorText(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 429 && e.retryAfter) {
      return `Too many attempts. Try again in ${Math.max(1, Math.ceil(e.retryAfter / 60))} minute(s).`;
    }
    return e.message;
  }
  return 'Something went wrong.';
}
