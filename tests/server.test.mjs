import assert from 'node:assert/strict';
import { generateKeyPairSync, createHash, sign } from 'node:crypto';
import { test, before, after } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../scripts/build.mjs';
import { createServer } from '../server/server.mjs';
import { resetAppleKeysForTests } from '../server/apple.mjs';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'test-key', alg: 'RS256', use: 'sig' };
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
function appleToken(claims) {
  const now = Math.floor(Date.now() / 1000);
  const head = encode({ alg: 'RS256', kid: 'test-key' });
  const body = encode({ iss: 'https://appleid.apple.com', iat: now, exp: now + 600, ...claims });
  return `${head}.${body}.${sign('RSA-SHA256', Buffer.from(head + '.' + body), privateKey).toString('base64url')}`;
}

const mail = [];
const fakeFetch = async (url, options = {}) => {
  const target = String(url);
  if (target === 'https://appleid.apple.com/auth/keys') return Response.json({ keys: [jwk] });
  if (target === 'https://api.resend.com/emails') {
    mail.push(JSON.parse(options.body));
    return Response.json({ id: 'sent' });
  }
  if (target.startsWith('https://commons.wikimedia.org/w/api.php')) {
    const info = (licence, mime = 'image/jpeg') => ({ imageinfo: [{ url: 'https://upload.wikimedia.org/a.jpg', thumburl: 'https://upload.wikimedia.org/a-1280.jpg',
      descriptionurl: 'https://commons.wikimedia.org/wiki/File:A.jpg', mime, extmetadata: { LicenseShortName: { value: licence },
      Artist: { value: '<a href="x">Alphonse Mucha</a>' }, ObjectName: { value: 'Job' }, DateTimeOriginal: { value: '1896' } } }] });
    return Response.json({ query: { pages: {
      1: { title: 'File:A.jpg', index: 1, ...info('Public domain') },
      2: { title: 'File:B.jpg', index: 2, ...info('All rights reserved') },
      3: { title: 'File:C.jpg', index: 3, ...info('CC BY-SA 4.0') },
    } } });
  }
  if (target.startsWith('https://api.artic.edu/')) {
    return Response.json({ data: [
      { id: 27992, title: 'A Sunday on La Grande Jatte', artist_title: 'Georges Seurat', date_display: '1884–86',
        image_id: 'abc', is_public_domain: true, thumbnail: { alt_text: 'Painting of a park' } },
      { id: 1, title: 'Not public', image_id: 'def', is_public_domain: false },
    ] });
  }
  throw Error('Unexpected fetch ' + target);
};

const mediaTemp = mkdtempSync(join(tmpdir(), 'universalis-media-'));
let server, base;
before(async () => {
  await build({ target: 'play' });
  resetAppleKeysForTests();
  ({ server } = createServer({
    port: 0, publicUrl: 'http://localhost', databasePath: ':memory:', resendApiKey: 'test',
    mailFrom: 'Universalis <hello@universalis.music>', mediaDir: mediaTemp, appleServicesId: 'music.universalis.web',
    appleBundleId: 'studio.emgrafica.universalis', controller: 'Test Controller', production: false,
  }, { fetchImpl: fakeFetch, log: () => {} }));
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise(done => server.close(done)).then(() => rmSync(mediaTemp, { recursive: true, force: true })));

const get = (path, headers = {}) => fetch(base + path, { headers, redirect: 'manual' });
const post = (path, form, headers = {}) => fetch(base + path, {
  method: 'POST', redirect: 'manual',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'http://localhost', ...headers },
  body: new URLSearchParams(form),
});
const sessionFrom = response => response.headers.getSetCookie().find(c => c.startsWith('session='))?.split(';')[0];

async function signInByEmail(email, extra = {}) {
  const before = mail.length;
  const sent = await post('/auth/email', { email, next: '/play/', ...extra });
  assert.equal(sent.status, 200);
  assert.match(await sent.text(), /Check your email/);
  assert.equal(mail.length, before + 1);
  const link = new URL(mail.at(-1).text.match(/https?:\/\/\S+/)[0]);
  const tokenValue = link.searchParams.get('token');
  const confirm = await get('/auth/email?token=' + tokenValue);
  assert.equal(confirm.status, 200, 'opening the link shows a button and keeps the token');
  const done = await post('/auth/email/confirm', { token: tokenValue });
  assert.equal(done.status, 303);
  assert.equal(done.headers.get('location'), '/play/');
  return { cookie: sessionFrom(done), tokenValue };
}

test('the home page is public, protected by a CSP and carries no personal name', async () => {
  const response = await get('/');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-security-policy'), /default-src 'self'/);
  const page = await response.text();
  assert.match(page, /Music you can see/);
  assert.doesNotMatch(page, /Dempsey|Michael/);
});

test('the player needs an account', async () => {
  const response = await get('/play/');
  assert.equal(response.status, 303);
  assert.equal(response.headers.get('location'), '/signin?next=/play/');
});

test('email links sign people in once and open the player', async () => {
  const { cookie, tokenValue } = await signInByEmail('Listener@Example.com', { news: '1' });
  assert.ok(cookie);
  const player = await get('/play/', { Cookie: cookie });
  assert.equal(player.status, 200);
  const html = await player.text();
  assert.match(html, /play-host\.js/);
  assert.match(player.headers.get('permissions-policy'), /microphone=\(self\)/);
  assert.equal((await post('/auth/email/confirm', { token: tokenValue })).status, 410);
  const account = await (await get('/account', { Cookie: cookie })).text();
  assert.match(account, /listener@example\.com/);
  assert.match(account, /You get occasional news/);
});

test('forms from other sites and bad addresses are refused', async () => {
  assert.equal((await post('/auth/email', { email: 'a@b.co' }, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await post('/auth/email', { email: 'not-an-email' })).status, 400);
});

test('sign-in links only go to this site', async () => {
  const before = mail.length;
  await post('/auth/email', { email: 'next@example.com', next: '//evil.example/' });
  const tokenValue = new URL(mail.at(-1).text.match(/https?:\/\/\S+/)[0]).searchParams.get('token');
  assert.equal(mail.length, before + 1);
  const done = await post('/auth/email/confirm', { token: tokenValue });
  assert.equal(done.headers.get('location'), '/play/');
});

test('the apps exchange a Sign in with Apple token for a session', async () => {
  const nonce = 'raw-nonce';
  const identityToken = appleToken({
    aud: 'studio.emgrafica.universalis', sub: 'apple-user-1', email: 'listener@example.com', email_verified: 'true',
    nonce: createHash('sha256').update(nonce).digest('hex'),
  });
  const response = await fetch(base + '/api/auth/apple', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identityToken, nonce }),
  });
  assert.equal(response.status, 200);
  const { token, user } = await response.json();
  assert.equal(user.email, 'listener@example.com', 'joins the account that verified the same email');
  const me = await (await get('/api/me', { Authorization: 'Bearer ' + token })).json();
  assert.equal(me.id, user.id);

  const wrong = appleToken({ aud: 'someone.else', sub: 'x', nonce });
  const refused = await fetch(base + '/api/auth/apple', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identityToken: wrong, nonce }),
  });
  assert.equal(refused.status, 401);
});

test('the website Apple callback checks state and nonce', async () => {
  const start = await post('/auth/apple/start', { next: '/account' });
  assert.equal(start.status, 303);
  const authorize = new URL(start.headers.get('location'));
  assert.equal(authorize.origin, 'https://appleid.apple.com');
  assert.equal(authorize.searchParams.get('response_mode'), 'form_post');
  const stateCookie = start.headers.getSetCookie().find(c => c.startsWith('apple_auth='));
  assert.match(stateCookie, /SameSite=None/);
  const state = authorize.searchParams.get('state');
  const nonce = authorize.searchParams.get('nonce');
  const id_token = appleToken({ aud: 'music.universalis.web', sub: 'apple-user-2', nonce });
  const callback = await fetch(base + '/auth/apple/callback', {
    method: 'POST', redirect: 'manual',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'https://appleid.apple.com', Cookie: stateCookie.split(';')[0] },
    body: new URLSearchParams({ state, id_token }),
  });
  assert.equal(callback.status, 303);
  assert.equal(callback.headers.get('location'), '/account');
  assert.ok(sessionFrom(callback));

  const forged = await fetch(base + '/auth/apple/callback', {
    method: 'POST', redirect: 'manual',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: stateCookie.split(';')[0] },
    body: new URLSearchParams({ state: 'other', id_token }),
  });
  assert.equal(forged.headers.get('location'), '/signin?error=apple');
});

test('the gallery is for signed-in listeners and only lists public-domain works', async () => {
  assert.equal((await get('/api/gallery/impressionism')).status, 401);
  const { cookie } = await signInByEmail('gallery@example.com');
  const { works } = await (await get('/api/gallery/impressionism', { Cookie: cookie })).json();
  assert.equal(works.length, 1);
  assert.equal(works[0].caption, 'Georges Seurat. A Sunday on La Grande Jatte, 1884–86. The Art Institute of Chicago.');
  assert.equal(works[0].image.url, 'https://www.artic.edu/iiif/2/abc/full/843,/0/default.jpg');
  assert.equal((await get('/api/gallery/unknown', { Cookie: cookie })).status, 404);
});

test('deleting an account ends its sessions', async () => {
  const { cookie } = await signInByEmail('leaving@example.com');
  const deleted = await post('/account/delete', { confirm: 'yes' }, { Cookie: cookie });
  assert.equal(deleted.status, 200);
  assert.equal((await get('/account', { Cookie: cookie })).status, 303);
});

test('the privacy notice names the data controller', async () => {
  assert.match(await (await get('/privacy')).text(), /The data controller is Test Controller/);
});

test('the website demo is public and carries the Musica Universalis embed', async () => {
  const demo = await get('/demo/');
  assert.equal(demo.status, 200);
  const policy = demo.headers.get('content-security-policy');
  assert.match(policy, /frame-src https:\/\/w\.soundcloud\.com https:\/\/embed\.music\.apple\.com https:\/\/bandcamp\.com/);
  assert.match(policy, /script-src 'self' 'wasm-unsafe-eval' https:\/\/w\.soundcloud\.com https:\/\/js-cdn\.music\.apple\.com/);
  const html = await demo.text();
  assert.match(html, /<script defer src="\/mu\/mu\.js" data-config="\{&quot;title&quot;: &quot;Meridian Hall&quot;/);
  assert.doesNotMatch(html, /Dempsey|Michael/);
  for (const page of ['/demo/exhibition/', '/demo/artists/', '/demo/visit/', '/demo/assets/demo-pulse.wav']) {
    assert.equal((await get(page)).status, 200, page);
  }
  assert.equal((await get('/demo')).headers.get('location'), '/demo/');
});

test('seven demo galleries are themed sites that carry the Musica Universalis embed', async () => {
  const directory = await get('/galleries/');
  assert.equal(directory.status, 200);
  const list = await directory.text();
  for (const theme of ['renaissance', 'victorian', 'nouveau', 'bauhaus', 'swiss', 'psychedelic', 'memphis']) assert.match(list, new RegExp(`swatch-${theme}`));
  const home = await get('/g/maison-mucha/');
  assert.equal(home.status, 200);
  const policy = home.headers.get('content-security-policy');
  assert.match(policy, /frame-src https:\/\/w\.soundcloud\.com https:\/\/embed\.music\.apple\.com https:\/\/bandcamp\.com/);
  assert.match(policy, /script-src [^;]*https:\/\/js-cdn\.music\.apple\.com/);
  const page = await home.text();
  assert.match(page, /data-theme="nouveau"/);
  assert.match(page, /<script defer src="\/mu\/mu\.js" data-gallery="maison-mucha"><\/script>/);
  assert.match(page, /data-mu-room/);
  const collection = page.match(/href="(\/g\/maison-mucha\/c\/[\w-]+\/)"/)[1];
  const works = await (await get(collection)).text();
  const work = works.match(/href="(\/g\/maison-mucha\/w\/[\w-]+\/)"/)[1];
  const detail = await (await get(work)).text();
  assert.match(detail, /<dt>Licence<\/dt>/);
  assert.equal((await get('/g/nope/')).status, 404);
});

test('the embed reads a gallery queue, artwork and accent from any website', async () => {
  const response = await get('/api/mu/maison-mucha');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), '*');
  const room = await response.json();
  assert.deepEqual(room.queue.map(entry => new URL(entry.url).hostname), ['bandcamp.com', 'soundcloud.com', 'music.apple.com']);
  assert.equal(room.queue[0].title, 'Dalberto plays Debussy');
  assert.equal(room.queue[2].title, 'Erik Satie Essentials');
  assert.ok(room.artwork.images.length > 3);
  assert.ok(room.artwork.images.every(image => Number.isInteger(image.id) && image.url.startsWith('http')));
  assert.equal(room.accent, '#c39a52');
  assert.equal(room.musicKit, false);
  assert.equal((await get('/api/mu/nope')).status, 404);
  assert.equal((await get('/api/musickit/token')).status, 404);
  const loader = await get('/mu/mu.js');
  if (loader.status === 200) {
    assert.equal(loader.headers.get('cache-control'), 'no-cache');
    assert.equal(loader.headers.get('access-control-allow-origin'), '*');
  }
});

test('managers create galleries, arrange one queue across services and uploads, and get the embed code', async () => {
  assert.equal((await get('/manage')).headers.get('location'), '/signin?next=/manage');
  const { cookie } = await signInByEmail('curator@example.com');
  const auth = { Cookie: cookie };
  const created = await post('/manage/new', { name: 'Bauhaus Archive', theme: 'bauhaus' }, auth);
  assert.equal(created.status, 303);
  const editor = created.headers.get('location').split('?')[0];
  assert.equal(editor, '/manage/bauhaus-archive');
  assert.match(await (await get('/g/bauhaus-archive/')).text(), /data-theme="bauhaus"/);

  // Someone else can't edit it, and demos can't be edited.
  const other = { Cookie: (await signInByEmail('other@example.com')).cookie };
  assert.equal((await get(editor, other)).status, 404);
  assert.equal((await post('/manage/raster/settings', { name: 'Mine now' }, auth)).status, 404);

  assert.equal((await post(editor + '/settings', { name: 'Bauhaus Archive', tagline: 'Form follows function', theme: 'swiss' }, auth)).status, 303);
  assert.match(await (await get('/g/bauhaus-archive/')).text(), /data-theme="swiss"/);

  // The queue: links from each service, checked, in the order the manager sets.
  assert.equal((await post(editor + '/queue', { url: 'https://evil.example/x' }, auth)).status, 400);
  assert.equal((await post(editor + '/queue', { url: 'https://someone.bandcamp.com/album/x' }, auth)).status, 400);
  for (const url of ['https://soundcloud.com/a/sets/b', 'https://music.apple.com/us/album/kind-of-blue/268443092',
    '<iframe src="https://bandcamp.com/EmbeddedPlayer/album=1/size=large/"></iframe>']) {
    assert.equal((await post(editor + '/queue', { url }, auth)).status, 303);
  }
  await post(editor + '/queue/2/move', { direction: 'up' }, auth);
  let room = await (await get('/api/mu/bauhaus-archive')).json();
  assert.deepEqual(room.queue.map(e => new URL(e.url).hostname), ['soundcloud.com', 'bandcamp.com', 'music.apple.com']);
  assert.equal(room.queue[2].title, 'Kind Of Blue');
  assert.equal(room.accent, '#ff2a36');
  const editorPage = await (await get(editor, auth)).text();
  assert.match(editorPage, /src="http:\/\/localhost(:\d+)?\/mu\/mu\.js" data-gallery="bauhaus-archive"/);

  const added = await post(editor + '/collections', { title: 'Posters', source: 'commons', query: 'Mucha' }, auth);
  assert.equal(added.status, 303);
  assert.match(await (await get(editor, auth)).text(), /Posters<\/strong><br><span class="small">2 works/);
  assert.equal((await post(editor + '/collections', { title: 'Paintings', source: 'aic', query: 'Seurat' }, auth)).status, 303);
  room = await (await get('/api/mu/bauhaus-archive')).json();
  assert.equal(room.artwork.images[0].credit.artist, 'Alphonse Mucha');

  // Uploads: wrong type refused, audio accepted, served with ranges to any site, and queued.
  const put = (body, type, headers = auth) => fetch(base + editor + '/media?name=Overture.mp3', { method: 'PUT', body, headers: { 'Content-Type': type, Origin: 'http://localhost', ...headers } });
  assert.equal((await put('x', 'text/html')).status, 415);
  assert.equal((await put('x', 'audio/mpeg', other)).status, 404);
  const uploaded = await put(Buffer.alloc(4000, 7), 'audio/mpeg');
  assert.equal(uploaded.status, 201);
  const { id, url, title } = await uploaded.json();
  assert.equal(title, 'Overture');
  const part = await get(url, { Range: 'bytes=0-99' });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get('content-range'), 'bytes 0-99/4000');
  assert.equal(part.headers.get('access-control-allow-origin'), '*');
  assert.equal((await part.arrayBuffer()).byteLength, 100);
  room = await (await get('/api/mu/bauhaus-archive')).json();
  assert.equal(room.queue.length, 4);
  assert.deepEqual(room.queue[3], { url: 'http://localhost' + url, title: 'Overture', kind: 'audio' });
  await post(editor + '/queue/0/delete', {}, auth);
  await post(editor + '/media/' + id + '/delete', {}, auth);
  assert.equal((await get(url)).status, 404);
  room = await (await get('/api/mu/bauhaus-archive')).json();
  assert.deepEqual(room.queue.map(e => new URL(e.url).hostname), ['bandcamp.com', 'music.apple.com']);

  // Starting from a demo copies its collections.
  const copy = await post('/manage/copy', { from: 'squiggle' }, auth);
  assert.match(copy.headers.get('location'), /^\/manage\/[a-z-]*squiggle-copy/);
  assert.equal((await post(editor + '/delete', { confirm: 'yes' }, auth)).headers.get('location'), '/manage');
  assert.equal((await get('/g/bauhaus-archive/')).status, 404);
});

test('performer mode needs an account', async () => {
  assert.equal((await get('/perform/')).headers.get('location'), '/signin?next=/perform/');
});
