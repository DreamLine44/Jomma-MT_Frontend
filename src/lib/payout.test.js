import { describe, expect, it } from 'vitest';
import { payoutRequestBody } from './payout';

describe('payout request body', () => {
  it('uses the assigned transfer details when the form state is empty', () => {
    expect(payoutRequestBody({}, {
      recipientName: 'Ali Jadama',
      recipientPhone: '758595944'
    })).toEqual({
      recipientConfirmed: true,
      recipientName: 'Ali Jadama',
      recipientPhone: '758595944',
      payoutNote: ''
    });
  });

  it('preserves explicit user edits, including an empty required field', () => {
    expect(payoutRequestBody({
      recipientName: '',
      recipientPhone: '758595944',
      payoutNote: 'Paid'
    }, {
      recipientName: 'Ali Jadama',
      recipientPhone: '758595944'
    })).toEqual({
      recipientConfirmed: true,
      recipientName: '',
      recipientPhone: '758595944',
      payoutNote: 'Paid'
    });
  });
});
