import { filterRealtimeKeys } from './realtimeConfig';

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
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.warn(`Realtime adapter could not be loaded: ${detail}`);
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
