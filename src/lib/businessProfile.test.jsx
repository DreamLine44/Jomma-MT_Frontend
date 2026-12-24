// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from './i18n';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const apiMocks = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn()
}));

vi.mock('./api', () => ({
  api: vi.fn(),
  get: apiMocks.get,
  post: vi.fn(),
  patch: vi.fn(),
  put: apiMocks.put,
  download: vi.fn(),
  saveSession: vi.fn(),
  clearSession: vi.fn(),
  cachedUser: vi.fn(() => null),
  createIdempotencyKey: vi.fn(() => 'test-key'),
  isSecureApiTransport: vi.fn(() => true)
}));

import { BusinessProfile } from '../App';

describe('BusinessProfile', () => {
  let host;
  let root;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    apiMocks.get.mockReset();
    apiMocks.put.mockReset();
  });

  afterEach(async () => {
    await act(async () => root?.unmount());
    host?.remove();
  });

  it('loads and saves system-managed receipt branding', async () => {
    apiMocks.get.mockResolvedValue({
      data: { businessName: 'Jomma-MT', businessAddress: 'Main Street', businessPhone: '+220 1234567' }
    });
    apiMocks.put.mockResolvedValue({
      data: { businessName: 'Jomma Transfers', businessAddress: 'New Address', businessPhone: '+220 7654321' }
    });
    const notify = vi.fn();

    await act(async () => {
      root.render(<LanguageProvider><BusinessProfile notify={notify}/></LanguageProvider>);
    });

    expect(apiMocks.get).toHaveBeenCalledWith('/business-settings');
    expect(host.querySelector('.business-profile-form input[type="text"]')?.value ||
      host.querySelectorAll('.business-profile-form input')[0]?.value).toBe('Jomma-MT');

    await act(async () => {
      const name = host.querySelectorAll('.business-profile-form input')[0];
      const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      valueSetter.call(name, 'Jomma Transfers');
      name.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(apiMocks.put).toHaveBeenCalledWith('/business-settings', {
      businessName: 'Jomma Transfers',
      businessAddress: 'Main Street',
      businessPhone: '+220 1234567',
      agentAgentChatEnabled: false
    });
    expect(notify).toHaveBeenCalledWith('Business profile saved. Receipt branding is now up to date.');
  });

  it('shows a retry action when loading the profile fails', async () => {
    apiMocks.get.mockRejectedValueOnce(new Error('Business profile unavailable')).mockResolvedValueOnce({
      data: { businessName: 'Jomma-MT', businessAddress: '', businessPhone: '' }
    });

    await act(async () => {
      root.render(<LanguageProvider><BusinessProfile notify={vi.fn()}/></LanguageProvider>);
    });

    expect(host.textContent).toContain('Business profile unavailable');
    const retry = Array.from(host.querySelectorAll('button')).find(button => button.textContent === 'Retry');
    expect(retry).toBeTruthy();

    await act(async () => retry.click());
    expect(apiMocks.get).toHaveBeenCalledTimes(2);
    expect(host.querySelectorAll('.business-profile-form input')[0]?.value).toBe('Jomma-MT');
  });
});
