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

test('the iOS target bundles the renderer with the native bridge and no third-party catalogue', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'universalis-ios-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const target = join(temp, 'Web');
  await build({ output: target, target: 'ios' });
  const read = path => readFile(join(target, path), 'utf8');
  const page = await read('index.html');
  assert.match(page, /<body class="mu-standalone mu-native">/);
  assert.match(page, /viewport-fit=cover/);
  for (const match of page.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (!match[1].startsWith('#')) assert.ok(existsSync(join(target, match[1])), match[1]);
  }
  assert.ok(!existsSync(join(target, 'artwork-catalogue.json')));
  assert.ok(!existsSync(join(target, 'tools')));
  const host = await read('app/standalone.js');
  assert.doesNotThrow(() => new vm.Script(host));
  assert.ok(!host.includes('tools/'));
  for (const study of ['app/musica-universalis-case-study.html', 'app/cassiopeia-case-study.html']) {
    assert.doesNotMatch(await read(study), /<p>By /);
  }
  const artwork = { seconds: 30, rotate: false, images: [{ id: 27992, url: 'https://www.artic.edu/iiif/2/x/full/843,/0/default.jpg' }] };
  const sandbox = { window: { UniversalisNativeConfig: { artwork } } };
  vm.runInNewContext(await read('settings.js'), sandbox);
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.window.StudioSoundCloudConfig.artwork)), artwork);
});

test('the website embed carries the original player, patched to take tracks from the mixed queue', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'universalis-embed-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  await build({ output: temp, target: 'embed' });
  const read = path => readFile(join(temp, path), 'utf8');
  for (const file of ['mu.js', 'mu-queue.js', 'mu-queue.css', 'mu-embed.css', 'plugin/player.js', 'plugin/experience.js', 'plugin/gpu-evolution.js', 'plugin/assets/mu-mark.svg']) {
    assert.ok(existsSync(join(temp, file)), file);
  }
  const player = await read('plugin/player.js');
  assert.match(player, /widget=MQ\?MQ\.widget\(iframe\):window\.SC\.Widget\(iframe\)/);
  assert.match(player, /const accent=config\.accent\|\|/);
  assert.match(await read('plugin/waveform.js'), /sound\.waveform_samples/);
  assert.match(await read('mu.js'), /const BUILD = '[0-9a-f]{12}';/);
  // The plugin itself is untouched.
  assert.doesNotMatch(await readFile(new URL('../plugins/studio-persistent-soundcloud/player.js', import.meta.url), 'utf8'), /MUQueue/);
});

test('the browser player build includes performer mode', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'universalis-perform-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  await build({ output: temp, target: 'play' });
  const page = await readFile(join(temp, 'perform.html'), 'utf8');
  assert.match(page, /<base href="\/play\/">/);
  assert.match(page, /app\/perform-host\.js/);
  assert.doesNotMatch(page, /play-host\.js|play-config\.js/);
  for (const match of page.matchAll(/(?:src|href)="([^"/#][^"]*)"/g)) assert.ok(existsSync(join(temp, match[1])), match[1]);
});
