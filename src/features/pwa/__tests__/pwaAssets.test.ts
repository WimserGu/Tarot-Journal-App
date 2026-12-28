import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '../../../..');
const manifest = JSON.parse(readFileSync(resolve(root, 'public/manifest.json'), 'utf8')) as {
  display: string;
  icons: { src: string; sizes: string; type: string; purpose: string }[];
  scope: string;
  start_url: string;
};
const edgeOne = JSON.parse(readFileSync(resolve(root, 'edgeone.json'), 'utf8')) as {
  rewrites?: { source: string; destination: string }[];
};
const preparePwa = readFileSync(resolve(root, 'scripts/prepare-pwa.mjs'), 'utf8');

describe('PWA web shell', () => {
  it('declares an installable standalone manifest with local icons', () => {
    expect(manifest).toMatchObject({
      display: 'standalone',
      scope: '/',
      start_url: '/',
    });
    expect(manifest.icons).toEqual([
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any maskable',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any maskable',
      },
    ]);
    for (const icon of manifest.icons) {
      expect(existsSync(resolve(root, 'public', icon.src.slice(1)))).toBe(true);
    }
  });

  it('keeps PWA metadata and the service worker local to the web build', () => {
    const html = readFileSync(resolve(root, 'app/+html.tsx'), 'utf8');
    const layout = readFileSync(resolve(root, 'app/_layout.tsx'), 'utf8');
    const serviceWorker = readFileSync(resolve(root, 'public/sw.js'), 'utf8');

    expect(html).toContain('apple-mobile-web-app-capable');
    expect(html).toContain('/manifest.json');
    expect(layout).toContain(".register('/sw.js'");
    expect(serviceWorker).toContain('url.origin !== self.location.origin');
    expect(serviceWorker).toContain('Never cache Supabase/Auth');
    expect(serviceWorker).toContain("const BUILD_HASH = '/*__BUILD_HASH__*/';");
    expect(serviceWorker).toContain("event.data?.type === 'ACTIVATE_UPDATE'");
    expect(serviceWorker).toContain('void self.skipWaiting();');
    expect(serviceWorker).not.toContain('.then(() => self.skipWaiting())');
    expect(serviceWorker).not.toMatch(/tarot-journal-pwa-v\d+/);
    expect(layout).toContain("document.visibilityState === 'hidden'");
    expect(layout).toContain("registration?.update()");
    expect(edgeOne.rewrites).toContainEqual({ source: '/*', destination: '/index.html' });
  });

  it('relocates Expo icon fonts to a stable same-origin path for EdgeOne', () => {
    expect(preparePwa).toContain("const publicIconFontsDirectory = path.join(dist, 'fonts');");
    expect(preparePwa).toContain('.replaceAll(fontPath.source, fontPath.destination)');
    expect(preparePwa).toContain("const expoNodeModuleAssetPrefix = 'assets/node_modules/';");
    expect(preparePwa).toContain('isUnsupportedEdgeOneAsset');
  });
});
