import { describe, expect, it, vi } from 'vitest';
import {
  connectRealtime,
  createFallbackPoller,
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

  it('polls allowed keys, stops while hidden, and stops on logout', async () => {
    vi.useFakeTimers();
    const documentRef = { hidden: false };
    const refresh = vi.fn().mockResolvedValue(true);
    const poller = createFallbackPoller({ refresh, documentRef, timerRef: globalThis });
    poller.start();
    await vi.advanceTimersByTimeAsync(30000);
    expect(refresh).toHaveBeenCalledWith({ keys: ['notifications', 'transfers', 'transferStats', 'payments', 'receipts'] });

    refresh.mockClear();
    documentRef.hidden = true;
    poller.visibilityChanged();
    await vi.advanceTimersByTimeAsync(30000);
    expect(refresh).not.toHaveBeenCalled();

    documentRef.hidden = false;
    poller.visibilityChanged();
    await vi.advanceTimersByTimeAsync(0);
    expect(refresh).toHaveBeenCalledTimes(1);

    refresh.mockClear();
    poller.stop();
    await vi.advanceTimersByTimeAsync(30000);
    expect(refresh).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
