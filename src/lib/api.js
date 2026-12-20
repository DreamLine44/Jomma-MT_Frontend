import { getLanguage } from './i18n.jsx';

const configuredOrigin = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '');
const API_TIMEOUT_MS = 20000;
const API_BASE = import.meta.env.DEV
  ? '/api/v1'
  : `${configuredOrigin || window.location.origin}/api/v1`;
let accessToken = sessionStorage.getItem('jm_access') || '';
let refreshing = null;
const inFlightGets = new Map();

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'NETWORK_ERROR', requestId = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

export function isSecureApiTransport(apiBase = API_BASE, locationInfo = window.location) {
  let target;
  try {
    target = new URL(apiBase, locationInfo.origin);
  } catch {
    return false;
  }
  const isSecureOrLoopback = (protocol, value) => {
    const hostname = value.toLowerCase();
    return protocol === 'https:' || hostname === 'localhost' || hostname.endsWith('.localhost') ||
      hostname === '127.0.0.1' || hostname === '::1' || hostname === '[::1]';
  };
  return isSecureOrLoopback(locationInfo.protocol, locationInfo.hostname) &&
    isSecureOrLoopback(target.protocol, target.hostname);
}

function assertSecureApiTransport() {
  if (!isSecureApiTransport()) {
    throw new ApiError(
      'For your security, API requests require HTTPS. Use localhost for same-computer development, or open this site using trusted HTTPS.',
      { code: 'INSECURE_TRANSPORT' }
    );
  }
}

async function fetchWithTimeout(url, options) {
  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new ApiError('The API request timed out. Refresh to confirm the latest data or transaction status before trying again.', { code: 'API_TIMEOUT' });
    }
    throw error;
  } finally {
    globalThis.clearTimeout(timeout);
  }
}

export function createIdempotencyKey() {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

export function saveSession(data) {
  accessToken = data.accessToken || '';
  sessionStorage.setItem('jm_access', accessToken);
  if (data.refreshToken) sessionStorage.setItem('jm_refresh', data.refreshToken);
  if (data.user?.id) sessionStorage.setItem('jm_user_id', data.user.id);
  if (data.user) sessionStorage.setItem('jm_user', JSON.stringify(data.user));
}
export function clearSession() {
  accessToken = '';
  ['jm_access','jm_refresh','jm_user_id','jm_user'].forEach(k => sessionStorage.removeItem(k));
}
export function cachedUser() {
  try { return JSON.parse(sessionStorage.getItem('jm_user') || 'null'); } catch { return null; }
}
async function rotateToken() {
  assertSecureApiTransport();
  const refreshToken = sessionStorage.getItem('jm_refresh');
  const userId = sessionStorage.getItem('jm_user_id');
  if (!refreshToken || !userId) throw new ApiError('Your session has expired. Please sign in again.', { status: 401, code: 'INVALID_REFRESH_TOKEN' });
  let res;
  try {
    res = await fetchWithTimeout(`${API_BASE}/auth/refresh`, { method:'POST', headers:{'Content-Type':'application/json','Accept-Language':getLanguage()}, body:JSON.stringify({ userId, refreshToken }) });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('Cannot reach the Jomma-MT API. Check that the backend is running and reachable.', { code: 'API_UNREACHABLE' });
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) throw new ApiError(json.error?.message || 'Your session has expired. Please sign in again.', { status: res.status, code: json.error?.code || 'INVALID_REFRESH_TOKEN', requestId: json.error?.requestId || res.headers.get('x-request-id') });
  accessToken = json.data.accessToken;
  sessionStorage.setItem('jm_access', accessToken);
  sessionStorage.setItem('jm_refresh', json.data.refreshToken);
}
export async function api(path, options = {}, retry = true) {
  assertSecureApiTransport();
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  headers.set('Accept-Language', getLanguage());
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  let res;
  try {
    res = await fetchWithTimeout(`${API_BASE}${path}`, { ...options, headers });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('Cannot reach the Jomma-MT API. Check that the backend is running and reachable.', { code: 'API_UNREACHABLE' });
  }
  if (res.status === 401 && retry && !['/auth/login','/auth/register','/auth/refresh','/auth/logout'].includes(path)) {
    try { refreshing ||= rotateToken(); await refreshing; refreshing = null; return api(path, options, false); }
    catch (e) {
      refreshing = null;
      if (e.status === 400 || e.status === 401 || ['INVALID_REFRESH_TOKEN','INVALID_TOKEN'].includes(e.code)) {
        clearSession();
        window.dispatchEvent(new Event('jm:session-expired'));
      }
      throw e;
    }
  }
  const type = res.headers.get('content-type') || '';
  if (type.includes('application/pdf')) return { blob: await res.blob(), filename: res.headers.get('content-disposition')?.match(/filename="?([^";]+)"?/)?.[1] || 'receipt.pdf' };
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    const message = json.error?.message || json.message ||
      (res.status >= 500 && !type.includes('application/json')
        ? `The API returned a non-JSON server error (HTTP ${res.status}). Check that the backend is running and the API proxy target is correct.`
        : `Request failed (${res.status})`);
    throw new ApiError(message, {
      status: res.status,
      code: json.error?.code || (res.status >= 500 && !type.includes('application/json') ? 'NON_JSON_SERVER_ERROR' : 'REQUEST_FAILED'),
      requestId: json.error?.requestId || res.headers.get('x-request-id')
    });
  }
  return json;
}
export const get = (path) => {
  const key = `${accessToken}:${path}`;
  if (inFlightGets.has(key)) return inFlightGets.get(key);
  const request = api(path).finally(() => {
    if (inFlightGets.get(key) === request) inFlightGets.delete(key);
  });
  inFlightGets.set(key, request);
  return request;
};
export const post = (path, body = {}, key = false) => api(path, { method:'POST', headers:key ? {'Idempotency-Key': typeof key === 'string' ? key : createIdempotencyKey()} : {}, body:JSON.stringify(body) });
export const patch = (path, body = {}) => api(path, { method:'PATCH', body:JSON.stringify(body) });
export async function download(path) {
  const result = await api(path);
  const url = URL.createObjectURL(result.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = result.filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const apiOrigin = API_BASE;
