import { cp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const json = async path => JSON.parse(await readFile(resolve(root, path), 'utf8'));
const browserFiles = new Set(['.html', '.css', '.js', '.mjs', '.json', '.svg', '.png',
  '.jpg', '.jpeg', '.webp', '.gif', '.bin', '.woff2', '.txt', '.md']);
const plugin = 'plugins/studio-persistent-soundcloud';
const localImage = /^\d+\.(?:png|jpg|webp|gif)$/;

export async function build({ output = resolve(root, 'dist'), optionalMedia = true } = {}) {
  const settings = await json('config/settings.json');
  for (const key of ['playlist', 'profile']) {
    const url = new URL(settings[key]);
    if (url.origin !== 'https://soundcloud.com' || url.username || url.password) {
      throw Error(`Invalid SoundCloud ${key}`);
    }
  }

  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  const isBrowserFile = async path => (await stat(path)).isDirectory() ||
    browserFiles.has(extname(path).toLowerCase());
  for (const directory of ['plugins', 'app', 'tools']) {
    await cp(resolve(root, directory), resolve(output, directory), { recursive: true, filter: isBrowserFile });
  }
  for (const directory of ['dist', 'viewers/bearna-1043/dist', 'wordpress/leic-aimhreidh/scene', 'wordpress/studio-expo-67/scene']) {
    const path = 'landscapes/' + directory;
    await cp(resolve(root, path), resolve(output, path), { recursive: true, filter: isBrowserFile });
  }
  await cp(resolve(root, 'landscapes/wordpress/studio-landscape/landscape-audio.js'),
    resolve(output, 'landscapes/wordpress/studio-landscape/landscape-audio.js'));
  await cp(resolve(root, 'app/index.html'), resolve(output, 'index.html'));
  await rm(resolve(output, 'app/index.html'));
  const bearna = resolve(output, 'landscapes/viewers/bearna-1043/dist/viewer.js');
  const bearnaCode = await readFile(bearna, 'utf8');
  await writeFile(bearna, bearnaCode.replace("event.origin !== 'https://expo.emgrafica.com'", 'event.origin !== location.origin'));
  await cp(resolve(root, 'config/artwork-catalogue.json'), resolve(output, 'artwork-catalogue.json'));

  const manifest = !optionalMedia ? [] : await json('media/manifest.json').catch(error => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  const images = [];
  if (manifest.length) await mkdir(resolve(output, 'media'));
  for (const { id, file, alt, credit } of manifest) {
    if (!Number.isSafeInteger(id) || !localImage.test(file) || !file.startsWith(id + '.')) {
      throw Error('Invalid local media filename');
    }
    await cp(resolve(root, 'media', file), resolve(output, 'media', file));
    images.push({ id, url: 'media/' + file, alt, credit });
  }
  if (!images.length) {
    images.push({ id: 1, url: plugin + '/assets/mu-mark.svg', alt: 'Musica Universalis studio mark',
      credit: { title: 'Musica Universalis', artist: 'Emgrafica' } });
  }
  settings.artwork.images = images;
  await writeFile(resolve(output, 'settings.js'),
    'window.StudioSoundCloudConfig = ' + JSON.stringify(settings, null, 2) + ';\n');

  const cover = images[0].url;
  const viewer = resolve(output, plugin, 'cassiopeia/index.html');
  if (images.length > 1) {
    const html = await readFile(viewer, 'utf8');
    // The exported viewer sits three directories below the application root.
    await writeFile(viewer, html.replace('../assets/mu-mark.svg', '../../../' + cover));
  }
  return { output, artworkCount: images.length, imported: manifest.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await build();
  console.log(`Built standalone site with ${result.artworkCount} selected artwork file(s).`);
}
