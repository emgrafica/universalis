import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const catalogue = JSON.parse(await readFile(resolve(root, 'config/artwork-catalogue.json'), 'utf8'));
const media = resolve(root, 'media');
const maxBytes = 20 * 1024 * 1024;
const formats = new Map([
  ['image/jpeg', '.jpg'], ['image/png', '.png'],
  ['image/webp', '.webp'], ['image/gif', '.gif'],
]);

await mkdir(media, { recursive: true });

async function importImage({ id, source, alt, credit }) {
  const url = new URL(source);
  if (!Number.isSafeInteger(id) || id <= 0 || url.origin !== 'https://expo.emgrafica.com' ||
      url.username || url.password || !url.pathname.startsWith('/wp-content/uploads/')) {
    throw Error('Unsupported source');
  }
  const supplied = extname(url.pathname).toLowerCase();
  const extension = supplied === '.jpeg' ? '.jpg' : supplied;
  if (![...formats.values()].includes(extension)) throw Error('Unsupported file format');
  const filename = id + extension;
  const destination = resolve(media, filename);
  const existing = await stat(destination).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (!existing?.size) {
    for (let attempt = 0; ; attempt++) {
      const temporary = destination + '.partial';
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(25000), redirect: 'error' });
        if (!response.ok) throw Error('HTTP ' + response.status);
        if (formats.get(response.headers.get('content-type')?.split(';')[0]) !== extension ||
            Number(response.headers.get('content-length')) > maxBytes) {
          throw Error('Unexpected artwork format or size');
        }
        let bytes = 0;
        const chunks = [];
        for await (const chunk of response.body) {
          bytes += chunk.length;
          if (bytes > maxBytes) throw Error('Artwork exceeds import size limit');
          chunks.push(chunk);
        }
        if (!bytes) throw Error('Empty image');
        await writeFile(temporary, Buffer.concat(chunks));
        await rename(temporary, destination);
        break;
      } catch (error) {
        await rm(temporary, { force: true });
        if (attempt === 2) throw error;
      }
    }
  }
  return { id, file: filename, alt, credit };
}

const results = Array(catalogue.length);
const errors = [];
let index = 0;
const workers = Array.from({ length: 6 }, async () => {
  while (index < catalogue.length) {
    const current = index++;
    const entry = catalogue[current];
    try {
      results[current] = await importImage(entry);
    } catch (error) {
      errors.push({ id: entry.id, reason: error.message });
    }
  }
});

await Promise.all(workers);
const images = results.filter(Boolean);
await writeFile(resolve(media, 'manifest.json'), JSON.stringify(images, null, 2) + '\n');
console.log(`Imported ${images.length}/${catalogue.length} published artwork files.`);
if (errors.length) {
  console.error(JSON.stringify(errors, null, 2));
  process.exitCode = 1;
}
