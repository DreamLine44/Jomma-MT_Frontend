import { describe, expect, it } from 'vitest';
import { createTransferFilters, defaultTransferView } from './transferView';

describe('transfer view defaults', () => {
  it('opens on all records with newest transactions first', () => {
    expect(defaultTransferView()).toBe('ALL');
    expect(createTransferFilters()).toEqual({
      status: '',
      view: 'ALL',
      period: 'allTime',
      fromDate: '',
      toDate: '',
      sort: 'newest'
    });
  });
});
