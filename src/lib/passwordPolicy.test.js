import { describe, expect, it } from 'vitest';
import { initialPasswordPolicyError, passwordPolicyError } from './passwordPolicy';

describe('password policies', () => {
  it('allows a strong bounded admin-provided initial password', () => {
    expect(initialPasswordPolicyError('initial12345')).toBe('');
    expect(initialPasswordPolicyError('short1!')).not.toBe('');
    expect(initialPasswordPolicyError('123456789012')).not.toBe('');
    expect(initialPasswordPolicyError('é'.repeat(37))).toMatch(/72 UTF-8 bytes/);
  });

  it('keeps the stronger policy for member-chosen passwords', () => {
    expect(passwordPolicyError('long-enough-password')).toBe('');
    expect(passwordPolicyError('short1!')).toMatch(/at least 12 characters/);
  });
});
