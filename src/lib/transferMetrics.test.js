import { describe, expect, it } from 'vitest';
import { transferMetricItems } from './transferMetrics';

describe('transfer metrics', () => {
  it('maps each metric to a clickable transfer view', () => {
    const items = transferMetricItems({
      PENDING_APPROVAL: 2,
      APPROVED: 1,
      ASSIGNED: 3,
      PROCESSING: 4,
      ON_HOLD: 5,
      PAID: 6,
      REJECTED: 7,
      CANCELLED: 8
    }, 'AGENT');

    expect(items.map(item => [item.label, item.value, item.view])).toEqual([
      ['Ready for you', 7, 'AWAITING_APPROVAL'],
      ['Confirmed & in progress', 13, 'CONFIRMED'],
      ['Completed', 6, 'COMPLETED'],
      ['Closed', 15, 'CLOSED']
    ]);
  });
});
