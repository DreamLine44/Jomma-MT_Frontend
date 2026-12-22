import { describe, expect, it } from 'vitest';
import { dateRangeForPreset } from './dateRanges';

describe('dateRangeForPreset', () => {
  const now = new Date(2026, 11, 22, 14, 30);

  it('returns inclusive local-calendar ranges for day presets', () => {
    expect(dateRangeForPreset('today', now)).toEqual({ fromDate: '2026-12-22', toDate: '2026-12-22' });
    expect(dateRangeForPreset('yesterday', now)).toEqual({ fromDate: '2026-12-21', toDate: '2026-12-21' });
    expect(dateRangeForPreset('last7Days', now)).toEqual({ fromDate: '2026-12-16', toDate: '2026-12-22' });
    expect(dateRangeForPreset('last30Days', now)).toEqual({ fromDate: '2026-11-23', toDate: '2026-12-22' });
  });

  it('returns Monday-based week and calendar month/year ranges', () => {
    expect(dateRangeForPreset('thisWeek', now)).toEqual({ fromDate: '2026-12-21', toDate: '2026-12-22' });
    expect(dateRangeForPreset('lastWeek', now)).toEqual({ fromDate: '2026-12-14', toDate: '2026-12-20' });
    expect(dateRangeForPreset('thisMonth', now)).toEqual({ fromDate: '2026-12-01', toDate: '2026-12-22' });
    expect(dateRangeForPreset('lastMonth', now)).toEqual({ fromDate: '2026-11-01', toDate: '2026-11-30' });
    expect(dateRangeForPreset('thisYear', now)).toEqual({ fromDate: '2026-01-01', toDate: '2026-12-22' });
    expect(dateRangeForPreset('lastYear', now)).toEqual({ fromDate: '2025-01-01', toDate: '2025-12-31' });
  });

  it('leaves custom and all-time ranges open', () => {
    expect(dateRangeForPreset('allTime', now)).toEqual({ fromDate: '', toDate: '' });
    expect(dateRangeForPreset('custom', now)).toEqual({ fromDate: '', toDate: '' });
  });
});
