import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const publicDirectory = path.join(root, 'public');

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
    return relative !== 'sw.js' && !relative.endsWith('.map');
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
