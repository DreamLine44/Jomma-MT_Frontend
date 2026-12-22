export const passwordPolicyError = value => Array.from(value || '').length >= 12 && new TextEncoder().encode(value || '').length <= 72
  ? ''
  : 'Password must be at least 12 characters and no more than 72 UTF-8 bytes.';

export const initialPasswordPolicyError = value => {
  const password = value || '';
  if (Array.from(password).length < 12 || !/\p{L}/u.test(password)) {
    return 'Initial password must be at least 12 characters and include a letter.';
  }
  if (new TextEncoder().encode(password).length > 72) {
    return 'Password must be no more than 72 UTF-8 bytes.';
  }
  return '';
};
