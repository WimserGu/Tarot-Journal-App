import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const publicDirectory = path.join(root, 'public');
const webBundleDirectory = path.join(dist, '_expo', 'static', 'js', 'web');
const expoIconFontsDirectory = path.join(
  dist,
  'assets',
  'node_modules',
  '@expo',
  'vector-icons',
  'build',
  'vendor',
  'react-native-vector-icons',
  'Fonts',
);
const publicIconFontsDirectory = path.join(dist, 'fonts');

const expoIconFontAssetPrefix =
  'assets/node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/';

async function filesIn(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await filesIn(absolute)));
    else files.push(absolute);
  }

  return files;
}

await stat(path.join(dist, 'index.html'));
await cp(publicDirectory, dist, { recursive: true, force: true });

// Expo's vector-icons package emits font URLs under `assets/node_modules`.
// EdgeOne does not reliably publish that nested node_modules path, so move
// the fonts to a stable public directory and rewrite the generated web bundle
// before the service worker precache is built. This is web-only; native builds
// continue using the package's normal font resources.
let relocatedIconFontNames = new Set();
try {
  const iconFontFiles = (await filesIn(expoIconFontsDirectory)).filter((file) => file.endsWith('.ttf'));
  if (iconFontFiles.length > 0) {
    await mkdir(publicIconFontsDirectory, { recursive: true });
    const rewrittenFontPaths = [];

    for (const iconFontFile of iconFontFiles) {
      const fontName = path.basename(iconFontFile);
      relocatedIconFontNames.add(fontName);
      await cp(iconFontFile, path.join(publicIconFontsDirectory, fontName), { force: true });

      const sourcePath = `${expoIconFontAssetPrefix}${fontName}`;
      rewrittenFontPaths.push({
        source: `/${sourcePath}`,
        encodedSource: `/${sourcePath.replace('@', '%40')}`,
        destination: `/fonts/${fontName}`,
      });
    }

    const bundleFiles = (await filesIn(webBundleDirectory)).filter((file) => file.endsWith('.js'));
    for (const bundleFile of bundleFiles) {
      const bundle = await readFile(bundleFile, 'utf8');
      const rewritten = rewrittenFontPaths.reduce(
        (result, fontPath) =>
          result
            .replaceAll(fontPath.source, fontPath.destination)
            .replaceAll(fontPath.encodedSource, fontPath.destination),
        bundle,
      );
      if (rewritten !== bundle) await writeFile(bundleFile, rewritten, 'utf8');
    }
  }
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
}

const indexPath = path.join(dist, 'index.html');
const indexHtml = await readFile(indexPath, 'utf8');
const pwaHead = `
    <!-- tarot-journal-pwa-head -->
    <meta name="theme-color" content="#19142f" />
    <meta name="description" content="Tarot Journal — a private tarot reflection journal." />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="Tarot Journal" />
    <link rel="manifest" href="/manifest.json" />
    <link rel="icon" href="/icons/icon-192.png" type="image/png" />
    <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />`;

if (!indexHtml.includes('tarot-journal-pwa-head')) {
  await writeFile(indexPath, indexHtml.replace('</head>', `${pwaHead}\n  </head>`), 'utf8');
}

const precacheFiles = (await filesIn(dist))
  .filter((file) => {
    const relative = path.relative(dist, file).split(path.sep).join('/');
    const isOriginalExpoIconFont =
      relative.startsWith(expoIconFontAssetPrefix) && relocatedIconFontNames.has(path.basename(file));
    return relative !== 'sw.js' && !relative.endsWith('.map') && !isOriginalExpoIconFont;
  })
  .sort();

const precacheUrls = precacheFiles
  .map((file) => path.relative(dist, file).split(path.sep).join('/'))
  .map((file) => `/${file.split('/').map(encodeURIComponent).join('/')}`)
  .sort();

const buildHash = createHash('sha256');
for (const file of precacheFiles) {
  const relative = path.relative(dist, file).split(path.sep).join('/');
  buildHash.update(relative);
  buildHash.update('\0');
  buildHash.update(await readFile(file));
}
const buildId = buildHash.digest('hex').slice(0, 16);

const serviceWorkerTemplate = await readFile(path.join(publicDirectory, 'sw.js'), 'utf8');
const serviceWorker = serviceWorkerTemplate.replace(
  '/*__BUILD_HASH__*/',
  buildId,
).replace(
  '/*__PRECACHE_URLS__*/[]',
  JSON.stringify(precacheUrls),
);

await mkdir(path.join(dist, 'icons'), { recursive: true });
await writeFile(path.join(dist, 'sw.js'), serviceWorker, 'utf8');

console.log(`PWA assets prepared: ${precacheUrls.length} files precached (build ${buildId}).`);
