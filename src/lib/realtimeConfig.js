export const REALTIME_ALLOWED_KEYS = Object.freeze([
  'notifications',
  'transfers',
  'transferStats',
  'payments',
  'receipts'
]);

export const REALTIME_POLL_INTERVAL_MS = 30000;
export const REALTIME_MAX_BACKOFF_MS = 120000;

export function filterRealtimeKeys(keys) {
  if (!Array.isArray(keys)) return [];
  return [...new Set(keys.filter(key => REALTIME_ALLOWED_KEYS.includes(key)))];
}
