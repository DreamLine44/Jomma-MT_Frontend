export const REALTIME_ALLOWED_KEYS = Object.freeze([
  'notifications',
  'transfers',
  'transferStats',
  'payments',
  'receipts',
  'fundings',
  'pendingFundingCount',
  'wallets',
  'summary',
  'ledger',
  'audit'
]);

export function filterRealtimeKeys(keys) {
  if (!Array.isArray(keys)) return [];
  return [...new Set(keys.filter(key => REALTIME_ALLOWED_KEYS.includes(key)))];
}
