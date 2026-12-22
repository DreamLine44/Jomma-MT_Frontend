import {
  filterRealtimeKeys,
  REALTIME_ALLOWED_KEYS,
  REALTIME_POLL_INTERVAL_MS,
  REALTIME_MAX_BACKOFF_MS
} from './realtimeConfig';

const realtimeModuleLoaders = import.meta.glob('./realtime.js');
let adapterPromise = null;

export async function connectRealtime(token) {
  if (import.meta.env.VITE_REALTIME_ENABLED !== 'true') return null;
  try {
    const loadAdapter = realtimeModuleLoaders['./realtime.js'];
    if (!loadAdapter) return null;
    adapterPromise ||= loadAdapter();
    const adapter = await adapterPromise;
    return adapter.connectRealtime(token);
  } catch {
    return null;
  }
}

export async function disconnectRealtime() {
  try {
    const adapter = await adapterPromise;
    adapter?.disconnectRealtime();
  } catch {
    // Realtime is optional.
  }
}

export function normalizeRealtimeActivity(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) ||
    typeof payload.event !== 'string' || !payload.event.trim()) {
    return null;
  }
  const keys = filterRealtimeKeys(payload.keys);
  if (!keys.length) return null;
  return {
    event: payload.event.trim(),
    keys,
    resourceType: typeof payload.resourceType === 'string' ? payload.resourceType : undefined,
    resourceId: typeof payload.resourceId === 'string' ? payload.resourceId : undefined,
    occurredAt: typeof payload.occurredAt === 'string' ? payload.occurredAt : undefined
  };
}

export function createRealtimeActivityHandler(onKeys) {
  let lastSignature = '';
  let lastAt = 0;
  return payload => {
    const activity = normalizeRealtimeActivity(payload);
    if (!activity) return;
    const signature = `${activity.event}:${activity.resourceType || ''}:${activity.resourceId || ''}:${activity.keys.join(',')}`;
    const now = Date.now();
    if (signature === lastSignature && now - lastAt < 750) return;
    lastSignature = signature;
    lastAt = now;
    onKeys(activity.keys);
  };
}

export function createFallbackPoller({ refresh, documentRef = document, timerRef = window }) {
  let timer = null;
  let stopped = true;
  let connected = false;
  let failures = 0;

  const clearTimer = () => {
    if (timer !== null) {
      timerRef.clearTimeout(timer);
      timer = null;
    }
  };
  const schedule = () => {
    clearTimer();
    if (stopped || connected || documentRef.hidden) return;
    const delay = failures === 0
      ? REALTIME_POLL_INTERVAL_MS
      : Math.min(REALTIME_POLL_INTERVAL_MS * (2 ** failures), REALTIME_MAX_BACKOFF_MS);
    timer = timerRef.setTimeout(poll, delay);
  };
  const poll = async () => {
    timer = null;
    if (stopped || connected || documentRef.hidden) return;
    const ok = await refresh({ keys: REALTIME_ALLOWED_KEYS });
    failures = ok ? 0 : failures + 1;
    schedule();
  };
  const setConnected = value => {
    connected = Boolean(value);
    if (connected) clearTimer();
    else schedule();
  };
  const start = () => {
    stopped = false;
    schedule();
  };
  const stop = () => {
    stopped = true;
    clearTimer();
  };
  const visibilityChanged = () => {
    if (documentRef.hidden) clearTimer();
    else if (!stopped && !connected) poll();
  };
  return { start, stop, setConnected, visibilityChanged };
}
