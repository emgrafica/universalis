import assert from 'node:assert/strict';
import { generateKeyPairSync, createHash, sign } from 'node:crypto';
import { test, before, after } from 'node:test';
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
  if (target.startsWith('https://api.artic.edu/')) {
    return Response.json({ data: [
      { id: 27992, title: 'A Sunday on La Grande Jatte', artist_title: 'Georges Seurat', date_display: '1884–86',
        image_id: 'abc', is_public_domain: true, thumbnail: { alt_text: 'Painting of a park' } },
      { id: 1, title: 'Not public', image_id: 'def', is_public_domain: false },
    ] });
  }
  throw Error('Unexpected fetch ' + target);
};

let server, base;
before(async () => {
  await build({ target: 'play' });
  resetAppleKeysForTests();
  ({ server } = createServer({
    port: 0, publicUrl: 'http://localhost', databasePath: ':memory:', resendApiKey: 'test',
    mailFrom: 'Universalis <hello@universalis.music>', appleServicesId: 'music.universalis.web',
    appleBundleId: 'studio.emgrafica.universalis', controller: 'Test Controller', production: false,
  }, { fetchImpl: fakeFetch, log: () => {} }));
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise(done => server.close(done)));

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

test('the persistent-player demo is public and allows only the three services’ players', async () => {
  const demo = await get('/demo/');
  assert.equal(demo.status, 200);
  const policy = demo.headers.get('content-security-policy');
  assert.match(policy, /frame-src https:\/\/w\.soundcloud\.com https:\/\/embed\.music\.apple\.com https:\/\/bandcamp\.com/);
  assert.match(policy, /script-src 'self' https:\/\/w\.soundcloud\.com/);
  const html = await demo.text();
  assert.match(html, /universalis-player\.js/);
  assert.doesNotMatch(html, /Dempsey|Michael/);
  for (const page of ['/demo/exhibition/', '/demo/artists/', '/demo/visit/', '/assets/universalis-player.js', '/demo/assets/demo-pulse.wav']) {
    assert.equal((await get(page)).status, 200, page);
  }
  assert.equal((await get('/demo')).headers.get('location'), '/demo/');
});
