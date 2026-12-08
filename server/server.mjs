// universalis.music: product site, accounts and the browser player.
// No dependencies: node:http, node:crypto and node:sqlite (Node 22.13+).
import { createServer as createHttpServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream, readFileSync } from 'node:fs';
import { mkdir, readFile, rename, rm, stat, unlink } from 'node:fs/promises';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './db.mjs';
import { verifyAppleToken } from './apple.mjs';
import { createMailer } from './mail.mjs';
import { createGallery } from './gallery.mjs';
import * as pages from './pages.mjs';
import { setupGalleries, fetchWorks, themeIds, SOURCES, queueFor, storedQueue, normaliseQueueLink, THEME_ACCENTS } from './galleries.mjs';
import * as gp from './gallery-pages.mjs';
import { createMusicKit } from './musickit.mjs';

// Uploads gallery managers can play in their gallery's player.
const MEDIA_TYPES = {
  'audio/mpeg': ['audio', 'mp3'], 'audio/mp3': ['audio', 'mp3'], 'audio/mp4': ['audio', 'm4a'], 'audio/x-m4a': ['audio', 'm4a'],
  'audio/aac': ['audio', 'aac'], 'audio/ogg': ['audio', 'ogg'], 'audio/wav': ['audio', 'wav'], 'audio/x-wav': ['audio', 'wav'],
  'audio/wave': ['audio', 'wav'], 'audio/flac': ['audio', 'flac'], 'audio/x-flac': ['audio', 'flac'],
  'video/mp4': ['video', 'mp4'], 'video/webm': ['video', 'webm'],
};
const MEDIA_FILE_LIMIT = 250 * 1048576;
const MEDIA_GALLERY_LIMIT = 1024 * 1048576;

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.bin': 'application/octet-stream', '.glb': 'model/gltf-binary',
};
const emailPattern = /^[^\s@<>()",;:]{1,64}@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;

export function configFromEnvironment(env = process.env) {
  const port = Number(env.PORT) || 3000;
  const config = {
    port,
    publicUrl: (env.PUBLIC_URL || `http://localhost:${port}`).replace(/\/$/, ''),
    databasePath: env.DATABASE_PATH || resolve(root, 'data/universalis.db'),
    mediaDir: env.MEDIA_DIR || '',
    resendApiKey: env.RESEND_API_KEY || '',
    mailFrom: env.MAIL_FROM || 'Universalis <hello@universalis.music>',
    appleServicesId: env.APPLE_SERVICES_ID || '',
    appleBundleId: env.APPLE_BUNDLE_ID || 'studio.emgrafica.universalis',
    controller: env.DATA_CONTROLLER || '',
    musicKit: { teamId: env.APPLE_MUSIC_TEAM_ID || '', keyId: env.APPLE_MUSIC_KEY_ID || '',
      // The key itself, or (handy locally) the path to the downloaded .p8 file.
      privateKey: env.APPLE_MUSIC_PRIVATE_KEY || (env.APPLE_MUSIC_PRIVATE_KEY_FILE ? readFileSync(env.APPLE_MUSIC_PRIVATE_KEY_FILE.replace(/^~(?=\/)/, process.env.HOME || '~'), 'utf8') : '') },
    production: env.NODE_ENV === 'production',
  };
  if (config.production) {
    const missing = ['DATA_CONTROLLER', 'RESEND_API_KEY', 'PUBLIC_URL'].filter(key => !env[key]);
    if (missing.length) throw Error('Missing required settings: ' + missing.join(', '));
  }
  return config;
}

export function createServer(config, { fetchImpl = fetch, log = console.log } = {}) {
  const db = openDatabase(config.databasePath);
  const sendLink = createMailer({ apiKey: config.resendApiKey, from: config.mailFrom, fetchImpl, log });
  const gallery = createGallery({ fetchImpl });
  let musicKit = null;
  try { musicKit = createMusicKit(config.musicKit || {}); } catch (error) { log('MusicKit key could not be read: ' + error.message); }
  const galleries = setupGalleries(db.raw);
  galleries.seed();
  const mediaDir = config.mediaDir || (config.databasePath === ':memory:' ? resolve(root, 'data/media-test') : resolve(dirname(config.databasePath), 'media'));
  const origin = new URL(config.publicUrl).origin;
  gp.setPublicOrigin(origin);
  const secure = origin.startsWith('https:');
  const sessionCookie = secure ? '__Host-session' : 'session';
  const appleEnabled = Boolean(config.appleServicesId);
  const controller = config.controller || 'the operator of universalis.music (details to follow)';
  const purge = setInterval(() => db.purge(), 36e5);
  purge.unref();

  // ---------- Small helpers ----------
  const limits = new Map();
  function allowed(key, max, windowMs) {
    const now = Date.now();
    const hits = (limits.get(key) || []).filter(time => now - time < windowMs);
    if (hits.length >= max) {
      limits.set(key, hits);
      return false;
    }
    hits.push(now);
    limits.set(key, hits);
    if (limits.size > 10000) limits.clear();
    return true;
  }
  const clientIp = request => String(request.headers['x-forwarded-for'] || request.socket.remoteAddress || '')
    .split(',')[0].trim();
  const cookies = request => Object.fromEntries(String(request.headers.cookie || '').split(';')
    .map(pair => pair.trim().split('=')).filter(([key]) => key).map(([key, ...value]) => [key, value.join('=')]));
  const cookie = (name, value, { maxAge, sameSite = 'Lax', path = '/' } = {}) =>
    `${name}=${value}; Path=${path}; HttpOnly; SameSite=${sameSite}${secure ? '; Secure' : ''}` +
    (maxAge === undefined ? '' : `; Max-Age=${maxAge}`);
  const safeNext = value => {
    const next = String(value || '');
    return next.startsWith('/') && !next.startsWith('//') && !next.includes('\\') ? next : '/play/';
  };

  // Pages that host the MU player: the three services' players and scripts, MusicKit, and
  // artwork from anywhere over HTTPS. Inline styles are needed by the player's renderer.
  const roomPolicy = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://w.soundcloud.com https://js-cdn.music.apple.com; " +
    "frame-src https://w.soundcloud.com https://embed.music.apple.com https://bandcamp.com https://*.apple.com; " +
    "connect-src 'self' https://wave.sndcdn.com https://wis.sndcdn.com https://api.music.apple.com https://*.apple.com https://*.itunes.apple.com; " +
    "img-src 'self' data: blob: https:; media-src 'self' blob: https:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; " +
    "frame-ancestors 'none'; base-uri 'none'; object-src 'none'";
  const securityHeaders = (mode = 'site') => ({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...(secure ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}),
    ...(mode === 'play'
      ? { 'X-Frame-Options': 'SAMEORIGIN', 'Permissions-Policy': 'camera=(self), microphone=(self), fullscreen=(self)' }
      : mode === 'gallery' || mode === 'demo'
      ? { 'X-Frame-Options': 'DENY', 'Permissions-Policy': 'camera=(self), microphone=(self), fullscreen=(self)', 'Content-Security-Policy': roomPolicy }
      : mode === 'embed'
      ? { 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin' }
      : mode === 'manage'
      ? { 'X-Frame-Options': 'DENY', 'Permissions-Policy': 'camera=(), microphone=()',
          'Content-Security-Policy': "default-src 'self'; img-src 'self' data: https:; script-src 'self'; style-src 'self'; " +
            "form-action 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'" }
      : mode === 'media'
      ? { 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Cross-Origin-Resource-Policy': 'cross-origin', 'Access-Control-Allow-Origin': '*' }
      : {
          'X-Frame-Options': 'DENY',
          'Permissions-Policy': 'camera=(), microphone=()',
          'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; script-src 'self'; style-src 'self'; " +
            "form-action 'self' https://appleid.apple.com; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
        }),
  });

  function send(response, status, body, headers = {}) {
    response.writeHead(status, { ...securityHeaders(), ...headers });
    response.end(body);
  }
  function html(response, status, page, extraHeaders = {}, mode = 'site') {
    response.writeHead(status, { ...securityHeaders(mode), 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', ...extraHeaders });
    response.end(pages.layout(page));
  }
  function galleryHtml(response, status, view) {
    response.writeHead(status, { ...securityHeaders('gallery'), 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    response.end(gp.galleryLayout(view));
  }
  function redirect(response, location, headers = {}) {
    send(response, 303, '', { Location: location, 'Cache-Control': 'no-store', ...headers });
  }
  function json(response, status, value, headers = {}) {
    send(response, status, JSON.stringify(value), { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers });
  }

  async function body(request) {
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
      size += chunk.length;
      if (size > 65536) throw Object.assign(Error('Too large'), { status: 413 });
      chunks.push(chunk);
    }
    const text = Buffer.concat(chunks).toString('utf8');
    if (String(request.headers['content-type'] || '').includes('application/json')) {
      try { return JSON.parse(text || '{}'); } catch { throw Object.assign(Error('Bad JSON'), { status: 400 }); }
    }
    return Object.fromEntries(new URLSearchParams(text));
  }

  async function serveFile(response, base, relative, mode = 'site') {
    const directory = resolve(root, base);
    let file = resolve(directory, '.' + decodeURIComponent(relative));
    if (file !== directory && !file.startsWith(directory + sep)) return false;
    try {
      if ((await stat(file)).isDirectory()) file = resolve(file, 'index.html');
      const data = await readFile(file);
      response.writeHead(200, {
        ...securityHeaders(mode),
        'Content-Type': types[extname(file).toLowerCase()] || 'application/octet-stream',
        // The embed's loader is fetched fresh so every site picks up updates at once.
        'Cache-Control': extname(file) === '.html' || (mode === 'embed' && relative === '/mu.js') ? 'no-cache' : 'public, max-age=3600',
      });
      response.end(data);
      return true;
    } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'EISDIR' || error.code === 'ENOTDIR') return false;
      throw error;
    }
  }

  function signIn(response, user, next, extraCookies = []) {
    const session = db.createSession(user.id, 'web');
    redirect(response, safeNext(next), {
      'Set-Cookie': [cookie(sessionCookie, session.value, { maxAge: session.maxAge }), ...extraCookies],
    });
  }

  // ---------- Galleries ----------
  const owned = (slug, user) => {
    const item = galleries.bySlug(slug);
    return item && user && item.owner_id === user.id ? item : null;
  };
  function manageView(response, status, { title = 'Your galleries', body, user }) {
    html(response, status, { title, body, user, page: 'manage', styles: ['/assets/themes.css'], scripts: ['/assets/manage.js'] }, {}, 'manage');
  }
  function manageGalleryView(response, user, status, item, { error = '', notice = '' } = {}) {
    manageView(response, status, { user, title: item.name, body: gp.manageGallery({
      gallery: item, collections: galleries.collections(item.id), media: galleries.media(item.id), error, notice,
      queue: queueFor(item, galleries.media(item.id)), musicKit: Boolean(musicKit),
      usedBytes: galleries.mediaBytes(item.id), limitBytes: MEDIA_GALLERY_LIMIT,
    }) });
  }
  const mediaPath = item => resolve(mediaDir, item.gallery_id, `${item.id}.${item.ext}`);

  /** What the MU player on a gallery's website needs: its queue, artwork and accent. */
  function galleryRoom(item) {
    const absolute = path => new URL(path, config.publicUrl).href;
    const queue = queueFor(item, galleries.media(item.id)).map(entry => entry.media
      ? { url: absolute(gp.mediaUrl(item, entry.media)), title: entry.media.title, kind: entry.media.kind }
      : { url: entry.url, title: entry.title || '' });
    const images = [];
    for (const collection of galleries.collections(item.id)) {
      for (const work of galleries.works(collection.id)) {
        if (images.length >= 48) break;
        images.push({ id: images.length + 1, url: work.image, alt: work.title,
          credit: { title: work.title, artist: work.creator || '', year: work.date || '' } });
      }
    }
    return {
      title: item.name, launcherLabel: item.name, profile: absolute(`/g/${item.slug}/`),
      accent: THEME_ACCENTS[item.theme] || '', queue, musicKit: Boolean(musicKit),
      artwork: { seconds: 20, rotate: true, images },
    };
  }

  async function serveMedia(request, response, item) {
    const file = mediaPath(item);
    let size;
    try { size = (await stat(file)).size; } catch { return send(response, 404, 'Not found', { 'Content-Type': 'text/plain' }); }
    const headers = { ...securityHeaders('media'), 'Content-Type': item.mime, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400' };
    const range = String(request.headers.range || '').match(/^bytes=(\d*)-(\d*)$/);
    let start = 0, end = size - 1, status = 200;
    if (range && (range[1] || range[2])) {
      if (range[1]) { start = Number(range[1]); if (range[2]) end = Math.min(Number(range[2]), size - 1); }
      else start = Math.max(0, size - Number(range[2]));
      if (start > end || start >= size) {
        response.writeHead(416, { ...headers, 'Content-Range': `bytes */${size}` });
        return response.end();
      }
      status = 206;
      headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
    }
    headers['Content-Length'] = end - start + 1;
    response.writeHead(status, headers);
    if (request.method === 'HEAD' || size === 0) return response.end();
    await pipeline(createReadStream(file, { start, end }), response).catch(() => {});
  }

  async function receiveUpload(request, response, item) {
    const mime = String(request.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    const type = MEDIA_TYPES[mime];
    if (!type) return json(response, 415, { error: 'Upload MP3, M4A, AAC, OGG, WAV or FLAC audio, or MP4 or WebM video.' });
    const declared = Number(request.headers['content-length'] || 0);
    if (declared > MEDIA_FILE_LIMIT) return json(response, 413, { error: 'Files can be up to 250 MB.' });
    const room = MEDIA_GALLERY_LIMIT - galleries.mediaBytes(item.id);
    if (declared > room) return json(response, 413, { error: 'This gallery’s 1 GB of uploads is full. Delete something first.' });
    const name = new URL(request.url, origin).searchParams.get('name') || 'Upload';
    const title = name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 100) || 'Upload';
    const directory = resolve(mediaDir, item.id);
    await mkdir(directory, { recursive: true });
    const temporary = resolve(directory, `.upload-${randomBytes(8).toString('hex')}`);
    let bytes = 0;
    const limit = Math.min(MEDIA_FILE_LIMIT, room);
    const counter = new Transform({
      transform(chunk, _encoding, done) {
        bytes += chunk.length;
        if (bytes > limit) return done(Object.assign(Error('Too large'), { status: 413 }));
        done(null, chunk);
      },
    });
    try {
      await pipeline(request, counter, createWriteStream(temporary));
    } catch (error) {
      await rm(temporary, { force: true });
      if (error.status === 413) return json(response, 413, { error: bytes > MEDIA_FILE_LIMIT ? 'Files can be up to 250 MB.' : 'This gallery’s 1 GB of uploads is full.' });
      throw error;
    }
    if (!bytes) { await rm(temporary, { force: true }); return json(response, 400, { error: 'That file is empty.' }); }
    const media = galleries.addMedia(item.id, { kind: type[0], ext: type[1], mime, bytes, title });
    await rename(temporary, mediaPath(media));
    if (Array.isArray(item.music?.queue)) galleries.update(item, { music: { ...item.music, queue: [...item.music.queue, { media: media.id }] } });
    return json(response, 201, { id: media.id, title: media.title, url: gp.mediaUrl(item, media) });
  }

  // ---------- Routes ----------
  async function handle(request, response) {
    const url = new URL(request.url, origin);
    const path = url.pathname;
    const method = request.method;
    const jar = cookies(request);
    const user = db.userForSession(jar[sessionCookie]);
    const bearer = String(request.headers.authorization || '').match(/^Bearer (\S+)$/)?.[1];
    const page = (status, name, options) => html(response, status, { ...options, user, page: name });

    if ((method === 'POST' || method === 'PUT') && !path.startsWith('/api/') && path !== '/auth/apple/callback') {
      // Forms must come from this site.
      if (request.headers.origin !== origin) return send(response, 403, 'Forbidden', { 'Content-Type': 'text/plain' });
    }

    if (method === 'GET' || method === 'HEAD') {
      if (path === '/healthz') return send(response, 200, 'ok', { 'Content-Type': 'text/plain' });
      if (path === '/') return page(200, 'home', { body: pages.home({ user, appleEnabled }) });
      if (path === '/signup' || path === '/signin') {
        if (user) return redirect(response, '/account');
        const mode = path.slice(1);
        const error = url.searchParams.get('error') === 'apple' ? 'Sign in with Apple didn’t complete. Please try again.' : '';
        return page(200, mode, {
          title: mode === 'signup' ? 'Sign up' : 'Sign in',
          body: pages.authPage({ mode, next: safeNext(url.searchParams.get('next')), appleEnabled, error }),
        });
      }
      if (path === '/auth/email') {
        const value = url.searchParams.get('token') || '';
        // A page with a button, so email scanners that open links don't use up the token.
        if (!db.peekEmailToken(value)) return page(410, 'auth', { title: 'Link expired', body: pages.linkExpired() });
        return page(200, 'auth', { title: 'Sign in', body: pages.confirmEmail(value) });
      }
      if (path === '/account') {
        if (!user) return redirect(response, '/signin?next=/account');
        return page(200, 'account', { title: 'Account', body: pages.account({ user }) });
      }
      if (path === '/privacy') return page(200, 'prose', { title: 'Privacy', body: pages.privacy({ controller }) });
      if (path === '/support') return page(200, 'prose', { title: 'Support', body: pages.support() });
      if (path.startsWith('/assets/') && await serveFile(response, 'site/public', path.slice('/assets'.length))) return;
      if (path.startsWith('/mu/') && await serveFile(response, 'site/mu', path.slice('/mu'.length), 'embed')) return;
      const muConfig = path.match(/^\/api\/mu\/([a-z0-9-]{1,60})$/);
      if (muConfig) {
        const item = galleries.bySlug(muConfig[1]);
        const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=60' };
        if (!item) return json(response, 404, { error: 'Not found' }, headers);
        return json(response, 200, galleryRoom(item), headers);
      }
      if (path === '/api/musickit/token') {
        const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };
        if (!musicKit) return json(response, 404, { error: 'Apple Music is not connected' }, headers);
        if (!allowed('musickit:' + clientIp(request), 120, 36e5)) return json(response, 429, { error: 'Try again later' }, headers);
        const { token, expires } = musicKit.token();
        return json(response, 200, { token, expires }, headers);
      }
      if (path === '/play') return redirect(response, '/play/');
      if (path === '/perform') return redirect(response, '/perform/');
      if (path === '/perform/') {
        if (!user) return redirect(response, '/signin?next=/perform/');
        if (await serveFile(response, 'site/play', '/perform.html', 'play')) return;
      }
      if (path === '/demo') return redirect(response, '/demo/');
      if (path.startsWith('/demo/') && await serveFile(response, 'site/demo', path.slice('/demo'.length), 'demo')) return;
      if (path.startsWith('/play/')) {
        if (!user) return redirect(response, '/signin?next=/play/');
        if (await serveFile(response, 'site/play', path.slice('/play'.length) || '/', 'play')) return;
      }
      if (path.startsWith('/api/gallery/')) {
        if (!user) return json(response, 401, { error: 'Sign in first' });
        if (!allowed('gallery:' + user.id, 30, 6e4)) return json(response, 429, { error: 'Too many requests' });
        try {
          const works = await gallery(path.slice('/api/gallery/'.length));
          return works ? json(response, 200, { works }) : json(response, 404, { error: 'Unknown collection' });
        } catch {
          return json(response, 502, { error: 'Art Institute unavailable' });
        }
      }
      if (path === '/galleries' || path === '/manage/') return redirect(response, path === '/galleries' ? '/galleries/' : '/manage');
      if (path === '/galleries/') {
        return html(response, 200, { user, page: 'galleries', title: 'Seven gallery styles', styles: ['/assets/themes.css'],
          body: gp.directory({ demos: galleries.demos() }) });
      }
      const g = path.match(/^\/g\/([a-z0-9-]{1,60})(\/(?:about\/|c\/([\w-]{1,60})\/|w\/([\w-]{1,60})\/)?)?$/);
      if (g) {
        const item = galleries.bySlug(g[1]);
        if (item) {
          if (!g[2]) return redirect(response, `/g/${item.slug}/`);
          const upload = item.upload_id ? galleries.mediaById(item.id, item.upload_id) : null;
          const view = { gallery: item };
          if (g[2] === '/') return galleryHtml(response, 200, { ...view, body: gp.galleryHome({ gallery: item, collections: galleries.collections(item.id), upload }) });
          if (g[2] === '/about/') return galleryHtml(response, 200, { ...view, title: 'About', body: gp.aboutPage({ gallery: item }) });
          if (g[3]) {
            const collection = galleries.collection(item.id, g[3]);
            if (collection) return galleryHtml(response, 200, { ...view, title: collection.title, description: collection.intro,
              body: gp.collectionPage({ gallery: item, collection, works: galleries.works(collection.id) }) });
          }
          if (g[4]) {
            const work = galleries.work(item.id, g[4]);
            if (work) {
              const collection = galleries.collection(item.id, work.collection_id);
              const list = galleries.works(collection.id);
              const index = list.findIndex(w => w.id === work.id);
              return galleryHtml(response, 200, { ...view, title: work.title, description: [work.title, work.creator, work.date].filter(Boolean).join(', '),
                body: gp.workPage({ gallery: item, collection, work, previous: list[index - 1], next: list[index + 1] }) });
            }
          }
        }
        return page(404, 'auth', { title: 'Not found', body: pages.notFound() });
      }
      const m = path.match(/^\/media\/([\w-]{36})\/([\w-]{36})\.([a-z0-9]{2,5})$/);
      if (m) {
        const item = galleries.mediaById(m[1], m[2]);
        if (item && item.ext === m[3]) return serveMedia(request, response, item);
        return send(response, 404, 'Not found', { 'Content-Type': 'text/plain' });
      }
      if (path === '/manage') {
        if (!user) return redirect(response, '/signin?next=/manage');
        return manageView(response, 200, { user, body: gp.manageHome({ mine: galleries.mine(user.id), demos: galleries.demos(), error: url.searchParams.get('error') || '' }) });
      }
      const mg = path.match(/^\/manage\/([a-z0-9-]{1,60})$/);
      if (mg) {
        if (!user) return redirect(response, `/signin?next=${encodeURIComponent(path)}`);
        const item = owned(mg[1], user);
        if (!item) return page(404, 'auth', { title: 'Not found', body: pages.notFound() });
        const notice = { saved: 'Saved.', added: 'Collection added.', deleted: 'Deleted.' }[url.searchParams.get('notice')] || '';
        return manageGalleryView(response, user, 200, item, { notice });
      }
      if (path === '/api/me') {
        const account = db.userForSession(bearer);
        if (!account) return json(response, 401, { error: 'Not signed in' });
        return json(response, 200, { id: account.id, email: account.email, plan: account.plan });
      }
      return page(404, 'auth', { title: 'Not found', body: pages.notFound() });
    }

    if (method === 'PUT') {
      const up = path.match(/^\/manage\/([a-z0-9-]{1,60})\/media$/);
      if (!up) return send(response, 404, 'Not found', { 'Content-Type': 'text/plain' });
      if (!user) return json(response, 401, { error: 'Sign in first' });
      const item = owned(up[1], user);
      if (!item) return json(response, 404, { error: 'Not found' });
      if (!allowed('upload:' + user.id, 20, 36e5)) return json(response, 429, { error: 'Too many uploads. Try again later.' });
      return receiveUpload(request, response, item);
    }
    if (method !== 'POST') return send(response, 405, 'Method not allowed', { Allow: 'GET, HEAD, POST, PUT' });
    const form = await body(request);

    if (path.startsWith('/manage/')) {
      if (!user) return redirect(response, '/signin?next=/manage');
      if (path === '/manage/new' || path === '/manage/copy') {
        if (galleries.mine(user.id).length >= 10) return redirect(response, '/manage?error=' + encodeURIComponent('You can have up to 10 galleries.'));
        if (path === '/manage/copy') {
          const source = galleries.bySlug(String(form.from || ''));
          if (!source || !(source.demo || source.owner_id === user.id)) return redirect(response, '/manage');
          const copy = galleries.copy(source, user.id, `${source.name} (copy)`.slice(0, 80));
          return redirect(response, `/manage/${copy.slug}?notice=saved`);
        }
        const name = String(form.name || '').trim().slice(0, 80);
        const theme = themeIds.has(form.theme) ? form.theme : 'swiss';
        if (!name) return redirect(response, '/manage?error=' + encodeURIComponent('Give the gallery a name.'));
        const created = galleries.createGallery({ ownerId: user.id, name, slug: galleries.freeSlug(name), theme });
        return redirect(response, `/manage/${created.slug}?notice=saved`);
      }
      const route = path.match(/^\/manage\/([a-z0-9-]{1,60})\/(settings|delete|queue|collections|collections\/([\w-]{1,60})\/(move|delete)|media\/([\w-]{1,60})\/delete|queue\/(\d{1,2})\/(move|delete))$/);
      const item = route && owned(route[1], user);
      if (!item) return page(404, 'auth', { title: 'Not found', body: pages.notFound() });
      const back = `/manage/${item.slug}`;
      if (route[2] === 'settings') {
        const name = String(form.name || '').trim().slice(0, 80);
        if (!name) return manageGalleryView(response, user, 400, item, { error: 'Give the gallery a name.' });
        galleries.update(item, { name, tagline: String(form.tagline || '').trim().slice(0, 140), theme: themeIds.has(form.theme) ? form.theme : item.theme });
        return redirect(response, back + '?notice=saved');
      }
      if (route[2] === 'queue' || route[6]) {
        const queue = storedQueue(queueFor(item, galleries.media(item.id)));
        if (route[2] === 'queue') {
          if (queue.length >= 40) return manageGalleryView(response, user, 400, item, { error: 'A queue can hold up to 40 entries.' });
          if (form.media && !form.url) {
            if (!galleries.mediaById(item.id, String(form.media))) return redirect(response, back);
            queue.push({ media: String(form.media) });
          } else {
            const { item: entry, error } = normaliseQueueLink(form.url, form.title);
            if (error) return manageGalleryView(response, user, 400, item, { error });
            queue.push(entry);
          }
        } else {
          const at = Number(route[6]);
          if (!(at >= 0 && at < queue.length)) return redirect(response, back);
          if (route[7] === 'delete') queue.splice(at, 1);
          else {
            const to = form.direction === 'up' ? at - 1 : at + 1;
            if (to >= 0 && to < queue.length) [queue[at], queue[to]] = [queue[to], queue[at]];
          }
        }
        galleries.update(item, { music: { ...item.music, queue } });
        return redirect(response, back + '?notice=saved#queue-title');
      }
      if (route[2] === 'delete') {
        if (form.confirm !== 'yes') return redirect(response, back);
        galleries.deleteGallery(item.id);
        await rm(resolve(mediaDir, item.id), { recursive: true, force: true });
        return redirect(response, '/manage');
      }
      if (route[2] === 'collections') {
        const title = String(form.title || '').trim().slice(0, 100);
        const source = String(form.source || '');
        if (!title || !SOURCES[source]) return manageGalleryView(response, user, 400, item, { error: 'Give the collection a title and choose a source.' });
        if (!allowed('collect:' + user.id, 20, 36e5)) return manageGalleryView(response, user, 429, item, { error: 'Too many new collections. Try again later.' });
        let works;
        try {
          works = await fetchWorks(source, String(form.query || '').slice(0, 4000), { fetchImpl, gallery });
        } catch (error) {
          return manageGalleryView(response, user, 400, item, { error: error.message.startsWith('Enter') || error.message.startsWith('Paste') ? error.message : 'The collection source didn’t answer. Try again shortly.' });
        }
        if (!works.length) return manageGalleryView(response, user, 400, item, { error: 'Nothing openly licensed matched. Try other words.' });
        galleries.addCollection(item.id, { title, intro: String(form.intro || '').trim().slice(0, 300), source, query: String(form.query || '').slice(0, 500) }, works);
        return redirect(response, back + '?notice=added');
      }
      if (route[4] === 'move') { galleries.move(item.id, route[3], form.direction); return redirect(response, back); }
      if (route[4] === 'delete') { galleries.deleteCollection(item.id, route[3]); return redirect(response, back + '?notice=deleted'); }
      if (route[5]) {
        const media = galleries.mediaById(item.id, route[5]);
        if (media) {
          if (item.upload_id === media.id) galleries.update(item, { upload_id: null, listen: item.listen === 'upload' ? (['soundcloud', 'apple', 'bandcamp'].find(s => item.music[s]) || 'soundcloud') : item.listen });
          galleries.deleteMedia(item.id, media.id);
          await unlink(mediaPath(media)).catch(() => {});
        }
        return redirect(response, back + '?notice=deleted');
      }
    }

    if (path === '/auth/email') {
      const email = String(form.email || '').trim().toLowerCase();
      const next = safeNext(form.next);
      const mode = String(request.headers.referer || '').includes('/signup') ? 'signup' : 'signin';
      if (!emailPattern.test(email) || email.length > 254) {
        return page(400, mode, { title: 'Sign in', body: pages.authPage({ mode, next, appleEnabled, email, error: 'Please enter a valid email address.' }) });
      }
      if (!allowed('ip:' + clientIp(request), 10, 9e5) || !allowed('email:' + email, 3, 9e5)) {
        return page(429, mode, { title: 'Sign in', body: pages.authPage({ mode, next, appleEnabled, email, error: 'Too many sign-in links. Please wait a few minutes and try again.' }) });
      }
      const value = db.createEmailToken(email, form.news === '1', next);
      try {
        await sendLink(email, `${origin}/auth/email?token=${value}`);
      } catch (error) {
        log('[mail] ' + error.message);
        return page(502, mode, { title: 'Sign in', body: pages.authPage({ mode, next, appleEnabled, email, error: 'We couldn’t send the email just now. Please try again shortly.' }) });
      }
      return page(200, 'auth', { title: 'Check your email', body: pages.checkEmail(email) });
    }

    if (path === '/auth/email/confirm') {
      const claim = db.takeEmailToken(String(form.token || ''));
      if (!claim) return page(410, 'auth', { title: 'Link expired', body: pages.linkExpired() });
      return signIn(response, db.userForEmail(claim.email, claim.news === 1), claim.next);
    }

    if (path === '/auth/apple/start') {
      if (!appleEnabled) return redirect(response, '/signin');
      const state = randomBytes(16).toString('base64url');
      const nonce = randomBytes(16).toString('base64url');
      const next = Buffer.from(safeNext(form.next)).toString('base64url');
      const params = new URLSearchParams({
        client_id: config.appleServicesId,
        redirect_uri: origin + '/auth/apple/callback',
        response_type: 'code id_token',
        response_mode: 'form_post',
        scope: 'email',
        state,
        nonce,
      });
      // Apple posts the result back cross-site, so this short-lived cookie must be SameSite=None.
      return redirect(response, 'https://appleid.apple.com/auth/authorize?' + params, {
        'Set-Cookie': cookie('apple_auth', `${state}.${nonce}.${next}`, { maxAge: 600, sameSite: 'None', path: '/auth/apple' }),
      });
    }

    if (path === '/auth/apple/callback') {
      const [state, nonce, next] = String(jar.apple_auth || '').split('.');
      const clear = cookie('apple_auth', '', { maxAge: 0, sameSite: 'None', path: '/auth/apple' });
      if (!state || form.state !== state || !form.id_token) {
        return redirect(response, '/signin?error=apple', { 'Set-Cookie': clear });
      }
      try {
        const claims = await verifyAppleToken(form.id_token, { audiences: [config.appleServicesId], nonce, fetchImpl });
        const target = Buffer.from(next || '', 'base64url').toString('utf8');
        return signIn(response, db.userForApple(claims.sub, claims.email), target, [clear]);
      } catch (error) {
        log('[apple] ' + error.message);
        return redirect(response, '/signin?error=apple', { 'Set-Cookie': clear });
      }
    }

    if (path === '/signout') {
      db.endSession(jar[sessionCookie]);
      return redirect(response, '/', { 'Set-Cookie': cookie(sessionCookie, '', { maxAge: 0 }) });
    }

    if (path === '/account/news') {
      if (!user) return redirect(response, '/signin?next=/account');
      db.setNews(user.id, form.news === '1');
      return redirect(response, '/account');
    }

    if (path === '/account/delete') {
      if (!user) return redirect(response, '/signin?next=/account');
      if (form.confirm !== 'yes') return redirect(response, '/account');
      for (const item of galleries.mine(user.id)) await rm(resolve(mediaDir, item.id), { recursive: true, force: true });
      db.deleteUser(user.id);
      return html(response, 200, { title: 'Account deleted', body: pages.deleted(), page: 'auth' },
        { 'Set-Cookie': cookie(sessionCookie, '', { maxAge: 0 }) });
    }

    // Apps: exchange a native Sign in with Apple token for an account session.
    if (path === '/api/auth/apple') {
      if (!allowed('api:' + clientIp(request), 20, 9e5)) return json(response, 429, { error: 'Too many requests' });
      try {
        const claims = await verifyAppleToken(form.identityToken, {
          audiences: [config.appleBundleId, config.appleServicesId], nonce: form.nonce, fetchImpl,
        });
        const account = db.userForApple(claims.sub, claims.email);
        const session = db.createSession(account.id, 'app');
        return json(response, 200, { token: session.value, expiresIn: session.maxAge,
          user: { id: account.id, email: account.email, plan: account.plan } });
      } catch (error) {
        log('[apple] ' + error.message);
        return json(response, 401, { error: 'Sign in with Apple could not be verified' });
      }
    }
    if (path === '/api/signout') {
      db.endSession(bearer);
      return json(response, 200, { ok: true });
    }

    return send(response, 404, 'Not found', { 'Content-Type': 'text/plain' });
  }

  const server = createHttpServer((request, response) => {
    handle(request, response).catch(error => {
      if (!error.status) log('[error] ' + (error.stack || error.message));
      if (!response.headersSent) send(response, error.status || 500, 'Something went wrong', { 'Content-Type': 'text/plain' });
      else response.end();
    });
  });
  server.on('close', () => {
    clearInterval(purge);
    db.close();
  });
  return { server, db };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const config = configFromEnvironment();
  const { server, db } = createServer(config);
  server.listen(config.port, () => {
    console.log(`Universalis on ${config.publicUrl} (port ${config.port}, ${db.userCount()} accounts)`);
  });
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close(() => process.exit(0)));
}
