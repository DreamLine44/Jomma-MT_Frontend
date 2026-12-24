import { getLanguage } from './i18n.jsx';

const configuredOrigin = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '');
const API_TIMEOUT_MS = 20000;
const API_BASE = import.meta.env.DEV
  ? '/api/v1'
  : `${configuredOrigin || window.location.origin}/api/v1`;
export const API_ORIGIN = import.meta.env.DEV
  ? window.location.origin
  : configuredOrigin || window.location.origin;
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

export function createPayloadIdempotencyKeyResolver() {
  const keysByPayload = new Map();
  return payload => {
    const serialized = JSON.stringify(payload);
    if (!keysByPayload.has(serialized)) keysByPayload.set(serialized, createIdempotencyKey());
    return keysByPayload.get(serialized);
  };
}

export function saveSession(data) {
  accessToken = data.accessToken || '';
  sessionStorage.setItem('jm_access', accessToken);
  if (data.refreshToken) sessionStorage.setItem('jm_refresh', data.refreshToken);
  if (data.user?.id) sessionStorage.setItem('jm_user_id', data.user.id);
  if (data.user) sessionStorage.setItem('jm_user', JSON.stringify(data.user));
}
export function getAccessToken() {
  return accessToken;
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
    throw new ApiError('Cannot reach the JT Transfer API. Check that the backend is running and reachable.', { code: 'API_UNREACHABLE' });
  }
  if (!(res.headers.get('content-type') || '').toLowerCase().includes('application/json')) {
    throw new ApiError('The API returned an unexpected response type while refreshing your session. Check the API base URL and proxy configuration.', {
      status: res.status,
      code: 'UNEXPECTED_RESPONSE_TYPE',
      requestId: res.headers.get('x-request-id')
    });
  }
  let json;
  try {
    json = await res.json();
  } catch {
    throw new ApiError('The API returned invalid JSON while refreshing your session.', {
      status: res.status,
      code: 'INVALID_API_RESPONSE',
      requestId: res.headers.get('x-request-id')
    });
  }
  if (!json || typeof json !== 'object' || Array.isArray(json) || typeof json.success !== 'boolean') {
    throw new ApiError('The API returned an unexpected response while refreshing your session.', {
      status: res.status,
      code: 'INVALID_API_RESPONSE',
      requestId: res.headers.get('x-request-id')
    });
  }
  if (!res.ok || !json.success) throw new ApiError(json.error?.message || 'Your session has expired. Please sign in again.', { status: res.status, code: json.error?.code || 'INVALID_REFRESH_TOKEN', requestId: json.error?.requestId || res.headers.get('x-request-id') });
  if (typeof json.data?.accessToken !== 'string' || typeof json.data?.refreshToken !== 'string') {
    throw new ApiError('The API returned an incomplete session refresh response.', {
      status: res.status,
      code: 'INVALID_API_RESPONSE',
      requestId: res.headers.get('x-request-id')
    });
  }
  accessToken = json.data.accessToken;
  sessionStorage.setItem('jm_access', accessToken);
  sessionStorage.setItem('jm_refresh', json.data.refreshToken);
  window.dispatchEvent(new Event('jm:access-token-refreshed'));
}
export async function refreshAccessToken() {
  const request = refreshing || (refreshing = rotateToken());
  try {
    await request;
    return accessToken;
  } catch (error) {
    if (error.status === 400 || error.status === 401 || ['INVALID_REFRESH_TOKEN','INVALID_TOKEN'].includes(error.code)) {
      clearSession();
      window.dispatchEvent(new Event('jm:session-expired'));
    }
    throw error;
  } finally {
    if (refreshing === request) refreshing = null;
  }
}
const waitForTransientRetry = () => new Promise(resolve => globalThis.setTimeout(resolve, 750));

export async function api(path, options = {}, retry = true, transientRetry = true) {
  assertSecureApiTransport();
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  headers.set('Accept-Language', getLanguage());
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  const method = String(options.method || 'GET').toUpperCase();
  const canRetryTransient = method === 'GET' || headers.has('Idempotency-Key');
  const fetchOptions = method === 'GET' ? { ...options, cache: options.cache || 'no-store' } : options;
  let res;
  try {
    res = await fetchWithTimeout(`${API_BASE}${path}`, { ...fetchOptions, headers });
  } catch (error) {
    if (error instanceof ApiError) {
      if (transientRetry && canRetryTransient && error.code === 'API_UNREACHABLE') {
        await waitForTransientRetry();
        return api(path, options, retry, false);
      }
      throw error;
    }
    const unreachable = new ApiError('Cannot reach the JT Transfer API. Check that the backend is running and reachable.', { code: 'API_UNREACHABLE' });
    if (transientRetry && canRetryTransient) {
      await waitForTransientRetry();
      return api(path, options, retry, false);
    }
    throw unreachable;
  }
  if (res.status === 401 && retry && !['/auth/login','/auth/register','/auth/refresh'].includes(path)) {
    await refreshAccessToken();
    return api(path, options, false, transientRetry);
  }
  const type = (res.headers.get('content-type') || '').toLowerCase();
  if ((type.includes('application/pdf') || type.includes('text/csv')) && res.ok) {
    const defaultFilename = type.includes('text/csv') ? 'transactions.csv' : 'receipt.pdf';
    return { blob: await res.blob(), filename: res.headers.get('content-disposition')?.match(/filename="?([^";]+)"?/)?.[1] || defaultFilename };
  }
  if (res.status === 204) return {};
  if (!type.includes('application/json')) {
    const message = res.status >= 500
      ? `The API returned a non-JSON server error (HTTP ${res.status}). Check that the backend is running and the API proxy target is correct.`
      : `The API returned an unexpected response type (HTTP ${res.status}). Check the API base URL and proxy configuration.`;
    const responseError = new ApiError(message, {
      status: res.status,
      code: res.status >= 500 ? 'NON_JSON_SERVER_ERROR' : 'UNEXPECTED_RESPONSE_TYPE',
      requestId: res.headers.get('x-request-id')
    });
    if (transientRetry && canRetryTransient && responseError.code === 'NON_JSON_SERVER_ERROR') {
      await waitForTransientRetry();
      return api(path, options, retry, false);
    }
    throw responseError;
  }
  let json;
  try {
    json = await res.json();
  } catch {
    const invalidJsonError = new ApiError('The API returned invalid JSON. Check the backend response and API proxy configuration.', {
      status: res.status,
      code: 'INVALID_API_RESPONSE',
      requestId: res.headers.get('x-request-id')
    });
    if (transientRetry && canRetryTransient && res.status >= 500) {
      await waitForTransientRetry();
      return api(path, options, retry, false);
    }
    throw invalidJsonError;
  }
  if (!json || typeof json !== 'object' || Array.isArray(json) || typeof json.success !== 'boolean') {
    throw new ApiError('The API returned an unexpected JSON response. Check that the API base URL points to the JT Transfer backend.', {
      status: res.status,
      code: 'INVALID_API_RESPONSE',
      requestId: res.headers.get('x-request-id')
    });
  }
  if (!res.ok || json.success === false) {
    const invalidFields = Array.isArray(json.error?.fields) ? json.error.fields.filter(field => typeof field === 'string') : [];
    const message = `${json.error?.message || json.message || `Request failed (${res.status})`}${invalidFields.length ? ` Fields: ${invalidFields.join(', ')}.` : ''}`;
    const requestError = new ApiError(message, {
      status: res.status,
      code: json.error?.code || 'REQUEST_FAILED',
      requestId: json.error?.requestId || res.headers.get('x-request-id')
    });
    if (transientRetry && canRetryTransient && ['DATABASE_UNAVAILABLE', 'API_PROXY_UNAVAILABLE'].includes(requestError.code)) {
      await waitForTransientRetry();
      return api(path, options, retry, false);
    }
    throw requestError;
  }
  return json;
}
export const get = (path, { fresh = false } = {}) => {
  const key = `${accessToken}:${path}`;
  if (fresh) {
    inFlightGets.delete(key);
    return api(path, { cache: 'no-store' });
  }
  if (inFlightGets.has(key)) return inFlightGets.get(key);
  const request = api(path).finally(() => {
    if (inFlightGets.get(key) === request) inFlightGets.delete(key);
  });
  inFlightGets.set(key, request);
  return request;
};
export const post = (path, body = {}, key = false) => api(path, { method:'POST', headers:key ? {'Idempotency-Key': typeof key === 'string' ? key : createIdempotencyKey()} : {}, body:JSON.stringify(body) });
export const patch = (path, body = {}) => api(path, { method:'PATCH', body:JSON.stringify(body) });
export const put = (path, body = {}) => api(path, { method:'PUT', body:JSON.stringify(body) });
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
export async function viewPdf(path) {
  const viewer = window.open('', '_blank');
  if (!viewer) throw new ApiError('The browser blocked the receipt window. Allow popups and try again.', {
    code: 'POPUP_BLOCKED'
  });
  try {
    const result = await api(path);
    const url = URL.createObjectURL(result.blob);
    viewer.location.href = url;
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    viewer.close();
    throw error;
  }
}
export const apiOrigin = API_BASE;
