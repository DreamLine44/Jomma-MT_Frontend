import { describe, expect, it, vi } from 'vitest';
import {
  connectRealtime,
  createRealtimeActivityHandler,
  normalizeRealtimeActivity
} from './realtimeOptional';

describe('realtime optional adapter', () => {
  it('returns no adapter when realtime is disabled', async () => {
    expect(await connectRealtime('token')).toBeNull();
  });

  it('ignores malformed and unrelated events', () => {
    expect(normalizeRealtimeActivity(null)).toBeNull();
    expect(normalizeRealtimeActivity({ event: 'bad', keys: ['users'] })).toBeNull();
    expect(normalizeRealtimeActivity({ event: 'bad', keys: ['transfers', 'users'] })).toEqual({
      event: 'bad',
      keys: ['transfers'],
      resourceType: undefined,
      resourceId: undefined,
      occurredAt: undefined
    });
  });

  it('refreshes only allowed keys and deduplicates repeated events', () => {
    const refresh = vi.fn();
    const handler = createRealtimeActivityHandler(refresh);
    handler({ event: 'transfer-created', keys: ['transfers', 'users'], resourceId: 'transfer-1' });
    handler({ event: 'transfer-created', keys: ['transfers'], resourceId: 'transfer-1' });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledWith(['transfers']);
  });

  it('allows realtime updates for financial records and balances', () => {
    expect(normalizeRealtimeActivity({
      event: 'funding-confirmed',
      keys: ['fundings', 'pendingFundingCount', 'wallets', 'summary', 'ledger', 'audit']
    }).keys).toEqual(['fundings', 'pendingFundingCount', 'wallets', 'summary', 'ledger', 'audit']);
  });

  it('does not suppress rapid chat activity events', () => {
    const refresh = vi.fn();
    const handler = createRealtimeActivityHandler(refresh);
    handler({ event: 'chat-message', keys: ['chats', 'notifications'], resourceId: 'conversation-1' });
    handler({ event: 'chat-message', keys: ['chats', 'notifications'], resourceId: 'conversation-1' });
    expect(refresh).toHaveBeenCalledTimes(2);
  });
});
