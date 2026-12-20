// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getLanguage, getLocale, LanguageProvider, LanguageToggle, Localized, translate } from './i18n';

describe('English and Spanish language support', () => {
  let host;
  let root;
  let originalStorage;

  beforeEach(() => {
    const stored = new Map();
    originalStorage = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', { configurable:true, value:{
      getItem: key => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, String(value)),
      removeItem: key => stored.delete(key),
      clear: () => stored.clear()
    }});
    window.localStorage.clear();
    host = document.createElement('div');
    document.body.appendChild(host);
  });

  afterEach(async () => {
    if (root) {
      await act(async () => root.unmount());
      root = null;
    }
    host?.remove();
    window.localStorage.clear();
    if (originalStorage) Object.defineProperty(window, 'localStorage', originalStorage);
    else delete window.localStorage;
  });

  it('persists the selected language and updates the document locale', async () => {
    window.localStorage.setItem('jm_language', 'en');
    root = createRoot(host);

    await act(async () => {
      root.render(<LanguageProvider><><LanguageToggle/><Localized><button id="sample" title="Approve">Overview</button></Localized></></LanguageProvider>);
    });
    expect(document.documentElement.lang).toBe('en');

    await act(async () => {
      host.querySelectorAll('button')[1].click();
    });

    expect(getLanguage()).toBe('es');
    expect(getLocale()).toBe('es-ES');
    expect(document.documentElement.lang).toBe('es');
    expect(host.querySelectorAll('button')[1].getAttribute('aria-pressed')).toBe('true');
    expect(host.querySelector('#sample').textContent).toBe('Resumen');
    expect(host.querySelector('#sample').title).toBe('Aprobar');
  });

  it('translates interface text and dynamic pagination values', () => {
    expect(translate('Overview', 'es')).toBe('Resumen');
    expect(translate('Page 2 of 4', 'es')).toBe('Página 2 de 4');
    expect(translate('Page 2 of 4', 'en')).toBe('Page 2 of 4');
  });
});
