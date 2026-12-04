import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { build } from '../scripts/build.mjs';

test('a checkout builds the player and its visualisers without WordPress or a media import', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'universalis-build-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const target = join(temp, 'dist');
  const result = await build({ output: target, optionalMedia: false });
  assert.equal(result.artworkCount, 1);
  const read = path => readFile(join(target, path), 'utf8');
  const page = await read('index.html');
  for (const match of page.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (!match[1].startsWith('#')) assert.ok(existsSync(join(target, match[1])), match[1]);
  }
  const sandbox = { window: {} };
  vm.runInNewContext(await read('settings.js'), sandbox);
  const settings = sandbox.window.StudioSoundCloudConfig;
  assert.equal(settings.playlist, 'https://soundcloud.com/emgrafica/sets/beautiful-aural-aesthetics');
  assert.equal(settings.artwork.seconds, 20);
  assert.equal(settings.artwork.rotate, false);
  assert.ok(existsSync(join(target, settings.artwork.images[0].url)));
  assert.equal(JSON.parse(await read('artwork-catalogue.json')).length, 250);
  const plugin = 'plugins/studio-persistent-soundcloud';
  assert.ok(existsSync(join(target, plugin, 'gpu-evolution.js')));
  assert.ok(existsSync(join(target, plugin, 'cassiopeia/pentagram.html')));
  assert.ok(!existsSync(join(target, plugin, 'studio-persistent-soundcloud.php')));
  for (const art of [
    'landscapes/dist/scene.html',
    'landscapes/dist/canonical.js',
    'landscapes/wordpress/leic-aimhreidh/scene/index.html',
    'landscapes/wordpress/studio-expo-67/scene/index.html',
    'landscapes/viewers/bearna-1043/dist/index.html',
  ]) assert.ok(existsSync(join(target, art)), art);
});
