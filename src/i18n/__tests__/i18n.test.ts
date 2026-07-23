import { describe, expect, it, vi } from 'vitest';

import en from '../locales/en.json';
import zhCN from '../locales/zh-CN.json';
import {
  LANGUAGE_STORAGE_KEY,
  applyLanguagePreference,
  normalizeLanguage,
  persistLanguage,
  readPreferredLanguage,
  resolvePreferredLanguage,
} from '../languagePreference';

function flattenKeys(value: object, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof child === 'object' && child !== null ? flattenKeys(child, path) : [path];
  });
}

describe('i18n language preference', () => {
  it('keeps the English and Simplified Chinese translation keys identical', () => {
    expect(flattenKeys(zhCN).sort()).toEqual(flattenKeys(en).sort());
  });

  it('normalizes supported language tags without accepting other languages', () => {
    expect(normalizeLanguage('zh-Hans-CN')).toBe('zh-CN');
    expect(normalizeLanguage('en-GB')).toBe('en');
    expect(normalizeLanguage('fr-FR')).toBeNull();
  });

  it('uses saved language before device language and English fallback', () => {
    expect(resolvePreferredLanguage('en', ['zh-CN'])).toBe('en');
    expect(resolvePreferredLanguage(null, ['fr-FR', 'zh-Hans-CN'])).toBe('zh-CN');
    expect(resolvePreferredLanguage(null, ['fr-FR'])).toBe('en');
  });

  it('continues with the device language when reading storage fails', async () => {
    const store = {
      getItem: vi.fn(async () => {
        throw new Error('storage unavailable');
      }),
      setItem: vi.fn(async () => undefined),
    };
    await expect(readPreferredLanguage(['zh-CN'], store)).resolves.toBe('zh-CN');
  });

  it('reports persistence failure without changing the requested language', async () => {
    const store = {
      getItem: vi.fn(async () => null),
      setItem: vi.fn(async () => {
        throw new Error('storage unavailable');
      }),
    };
    await expect(persistLanguage('zh-CN', store)).resolves.toBe(false);
    expect(store.setItem).toHaveBeenCalledWith(LANGUAGE_STORAGE_KEY, 'zh-CN');
  });

  it('applies the language change before reporting a persistence failure', async () => {
    const store = {
      getItem: vi.fn(async () => null),
      setItem: vi.fn(async () => {
        throw new Error('storage unavailable');
      }),
    };
    const changeLanguage = vi.fn(async () => undefined);
    await expect(applyLanguagePreference('zh-CN', changeLanguage, store)).resolves.toBe(false);
    expect(changeLanguage).toHaveBeenCalledWith('zh-CN');
    expect(store.setItem).toHaveBeenCalledWith(LANGUAGE_STORAGE_KEY, 'zh-CN');
  });
});
