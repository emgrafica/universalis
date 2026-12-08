import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const json = async path => JSON.parse(await readFile(resolve(root, path), 'utf8'));
const browserFiles = new Set(['.html', '.css', '.js', '.mjs', '.json', '.svg', '.png',
  '.jpg', '.jpeg', '.webp', '.gif', '.bin', '.woff2', '.txt', '.md']);
const plugin = 'plugins/studio-persistent-soundcloud';
const localImage = /^\d+\.(?:png|jpg|webp|gif)$/;

// target 'web' builds the original listening room. Target 'ios' builds the renderer bundle
// that the native app hosts: no editing tools, no third-party catalogue, no SoundCloud
// playback, and a bridge through which the app supplies audio levels and gallery artwork.
// Target 'play' is the same bundle with a browser host in place of the app, served at
// universalis.music/play.
// Exact-text edits that let the original MU player take its tracks from the mixed queue
// (app/mu-queue.js) as well as from SoundCloud. Applied to the built copy only, so the
// plugin directory stays as deployed. A build fails if the original text has moved.
const queuePatches = {
  'player.js': [
    ["if(!iframe||widget||!window.SC||!window.SC.Widget)return;",
      "if(!iframe||widget||!(window.MUQueue?.active||window.SC&&window.SC.Widget))return;"],
    ["widget=window.SC.Widget(iframe);const E=window.SC.Widget.Events;",
      "const MQ=window.MUQueue?.active;widget=MQ?MQ.widget(iframe):window.SC.Widget(iframe);const E=MQ?MQ.Events:window.SC.Widget.Events;"],
    ["widget.bind(E.ERROR,()=>fail('SoundCloud could not load this selection. See its player below.'));",
      "widget.bind(E.ERROR,event=>MQ?(status.textContent=event?.message||'This track could not play.'):fail('SoundCloud could not load this selection. See its player below.'));"],
    ["if(iframe||loading)return;",
      "if(iframe||loading)return;if(window.MUQueue?.active){startRequested=true;loading=true;play.disabled=true;label(play,'Loading');status.textContent='Loading the queue…';" +
      "iframe=document.createElement('div');iframe.id='ssc-widget';q('.ssc-embed').textContent='';q('.ssc-embed').appendChild(iframe);" +
      "timer=setTimeout(()=>fail('The queue could not load.'),45000);connect();return;}"],
    ["const accent=accentPalette.reduce(", "const accent=config.accent||accentPalette.reduce("],
    ["provider.textContent=' · SoundCloud';", "provider.textContent=' · '+(window.MUQueue?.active?.provider()||'SoundCloud');"],
    ["const marqueeLabel=name+' · Musica Universalis™ · SoundCloud';",
      "const marqueeLabel=name+' · Musica Universalis™ · '+(window.MUQueue?.active?.provider()||'SoundCloud');"],
  ],
  'waveform.js': [
    ["credit.textContent=(sound.user?.username||'Creator')+' · Listen on SoundCloud';if(safe)credit.href=href;else credit.removeAttribute('href');",
      "const service={apple:'Apple Music',bandcamp:'Bandcamp'}[sound.service],own=sound.service==='file'||sound.service==='video';" +
      "credit.textContent=(sound.user?.username||'Creator')+(own?'':' · Listen on '+(service||'SoundCloud'));" +
      "if(safe||service&&/^https:\\/\\//.test(href))credit.href=href;else credit.removeAttribute('href');"],
    ["if(next===key){progress(position);return;}",
      "if(Array.isArray(sound.waveform_samples)&&sound.waveform_samples.length){if(key!==next&&key!==next+':s')position=0;key=next+':s';controller?.abort();" +
      "let peak=0;for(const n of sound.waveform_samples)peak=Math.max(peak,n);data={samples:sound.waveform_samples,peak:peak||1};" +
      "host.classList.add('ssc-waveform-ready');caption.textContent='Waveform · drag or use arrow keys to seek.';progress(position);return;}" +
      "if(next===key||next+':s'===key){progress(position);return;}"],
  ],
  'playlist.js': [
    ["(u.hostname==='sndcdn.com'||u.hostname.endsWith('.sndcdn.com'))", "(u.origin===location.origin||u.protocol==='https:')"],
  ],
};

async function applyQueuePatches(directory) {
  for (const [file, edits] of Object.entries(queuePatches)) {
    const path = resolve(directory, file);
    let code = await readFile(path, 'utf8');
    for (const [from, to] of edits) {
      if (code.split(from).length !== 2) throw Error(`Queue patch no longer matches ${file}: ${from.slice(0, 60)}`);
      code = code.replace(from, () => to);
    }
    await writeFile(path, code);
  }
}

export async function build({ output, optionalMedia = true, target = 'web' } = {}) {
  if (!['web', 'ios', 'play', 'embed'].includes(target)) throw Error('Unknown build target ' + target);
  if (target === 'embed') return buildEmbed(output);
  const ios = target !== 'web';
  output ??= resolve(root, { web: 'dist', ios: 'ios/Web', play: 'site/play' }[target]);
  if (ios) optionalMedia = false;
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
  for (const directory of ios ? ['plugins', 'app'] : ['plugins', 'app', 'tools']) {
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
  if (!ios) {
    await applyQueuePatches(resolve(output, plugin));
    const page = resolve(output, 'index.html');
    const html = await readFile(page, 'utf8');
    const tag = '<script defer src="plugins/studio-persistent-soundcloud/player.js"></script>';
    if (!html.includes(tag)) throw Error('Host page has changed');
    await writeFile(page, html.replace(tag, '<script defer src="app/mu-queue.js"></script>\n  ' + tag)
      .replace('<link rel="stylesheet" href="app/standalone.css">', '<link rel="stylesheet" href="app/standalone.css">\n  <link rel="stylesheet" href="app/mu-queue.css">'));
  }
  const bearna = resolve(output, 'landscapes/viewers/bearna-1043/dist/viewer.js');
  const bearnaCode = await readFile(bearna, 'utf8');
  await writeFile(bearna, bearnaCode.replace("event.origin !== 'https://expo.emgrafica.com'", 'event.origin !== location.origin'));
  if (!ios) await cp(resolve(root, 'config/artwork-catalogue.json'), resolve(output, 'artwork-catalogue.json'));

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
  const settingsCode = 'window.StudioSoundCloudConfig = ' + JSON.stringify(settings, null, 2) + ';\n';
  await writeFile(resolve(output, 'settings.js'), ios ? settingsCode +
    // The app injects UniversalisNativeConfig before any page script runs.
    'window.UniversalisNativeConfig?.artwork && Object.assign(window.StudioSoundCloudConfig.artwork,' +
    ' window.UniversalisNativeConfig.artwork);\n' : settingsCode);
  if (ios) await nativeHost(output, target === 'play');

  const cover = images[0].url;
  const viewer = resolve(output, plugin, 'cassiopeia/index.html');
  if (images.length > 1) {
    const html = await readFile(viewer, 'utf8');
    // The exported viewer sits three directories below the application root.
    await writeFile(viewer, html.replace('../assets/mu-mark.svg', '../../../' + cover));
  }
  return { output, artworkCount: images.length, imported: manifest.length };
}

// Target 'embed': the original MU player, queue and visuals for other websites, loaded by
// app/mu-embed.js (served as /mu/mu.js). Built to site/mu.
async function buildEmbed(output = resolve(root, 'site/mu')) {
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  const isBrowserFile = async path => (await stat(path)).isDirectory() || browserFiles.has(extname(path).toLowerCase());
  await cp(resolve(root, plugin), resolve(output, 'plugin'), { recursive: true, filter: isBrowserFile });
  await rm(resolve(output, 'plugin/cassiopeia'), { recursive: true, force: true });
  await applyQueuePatches(resolve(output, 'plugin'));
  for (const file of ['mu-queue.js', 'mu-queue.css', 'mu-embed.css']) await cp(resolve(root, 'app', file), resolve(output, file));
  // The loader names this build in its asset addresses, so a release reaches browsers at once.
  const hash = createHash('sha256');
  for (const file of ['mu-queue.js', 'mu-queue.css', 'mu-embed.css', 'plugin/player.js', 'plugin/waveform.js', 'plugin/playlist.js']) {
    hash.update(await readFile(resolve(output, file)));
  }
  const loader = await readFile(resolve(root, 'app/mu-embed.js'), 'utf8');
  if (!loader.includes("'__MU_BUILD__'")) throw Error('Embed loader has no build marker');
  await writeFile(resolve(output, 'mu.js'), loader.replace("'__MU_BUILD__'", `'${hash.digest('hex').slice(0, 12)}'`));
  return { output, artworkCount: 0, imported: 0 };
}

async function nativeHost(output, play) {
  const page = resolve(output, 'index.html');
  let html = await readFile(page, 'utf8');
  const bridge = '  <link rel="stylesheet" href="app/native.css">\n' +
    '  <script defer src="app/native-bridge.js"></script>\n' +
    (play ? '  <link rel="stylesheet" href="app/play.css">\n  <script defer src="app/play-host.js"></script>\n' : '') +
    '</head>';
  if (!html.includes('</head>') || !html.includes('<script defer src="settings.js">')) throw Error('Host page has changed');
  if (play) {
    // Runs before settings.js so the listener's gallery choice reaches the renderer.
    html = html.replace('<script defer src="settings.js">', '<script src="app/play-config.js"></script>\n  <script defer src="settings.js">')
      .replace(/<title>[^<]*<\/title>/, '<title>Universalis · Play</title>')
      .replace(/<meta name="description"[^>]*>/, '<meta name="description" content="Universalis turns the music around you into live particle art.">');
  }
  html = html.replace('</head>', bridge)
    .replace('initial-scale=1">', 'initial-scale=1, viewport-fit=cover">').replace('<body class="mu-standalone">', '<body class="mu-standalone mu-native">');
  await writeFile(page, html);
  if (play) {
    // Performer mode: the same renderer with the stage controls in place of the listener's.
    const perform = html
      .replace('<head>', '<head>\n  <base href="/play/">')
      .replace('<script src="app/play-config.js"></script>\n  ', '')
      .replace('<link rel="stylesheet" href="app/play.css">\n  <script defer src="app/play-host.js"></script>',
        '<link rel="stylesheet" href="app/perform.css">\n  <script defer src="app/perform-host.js"></script>')
      .replace('<title>Universalis · Play</title>', '<title>Universalis · Perform</title>');
    if (!perform.includes('perform-host.js') || perform.includes('play-host.js')) throw Error('Performer page could not be built');
    await writeFile(resolve(output, 'perform.html'), perform);
  }
  // The app is public-facing and carries no personal bylines.
  for (const study of ['app/musica-universalis-case-study.html', 'app/cassiopeia-case-study.html']) {
    const path = resolve(output, study);
    const text = await readFile(path, 'utf8');
    await writeFile(path, text.replace(/<p>By [^<]*<\/p>\n?/g, ''));
  }
  const host = resolve(output, 'app/standalone.js');
  const code = await readFile(host, 'utf8');
  const about = /'<p>Emgrafica’s listening room pairs[^']*'/;
  const tools = /\s*'<li><a href="tools\/[^']*' \+\n\s*'<li><a href="tools\/[^']*<\/ul>';/;
  if (!about.test(code) || !tools.test(code)) throw Error('Standalone host text has changed; update the iOS build');
  await writeFile(host, code
    .replace(about, "'<p>Universalis listens to the music around you and answers with live particle studies and public-domain art. Play music from any app or speaker, or open your own audio files.</p>'")
    .replace(tools, " '</ul>';"));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const target = process.argv.includes('--ios') ? 'ios' : process.argv.includes('--play') ? 'play' : process.argv.includes('--embed') ? 'embed' : 'web';
  const result = await build({ target });
  console.log(`Built ${{ web: 'standalone site', ios: 'iOS renderer bundle', play: 'browser player', embed: 'website embed' }[target]} with ${result.artworkCount} selected artwork file(s).`);
}
