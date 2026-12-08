import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import { createMusicKit, normalisePrivateKey } from '../server/musickit.mjs';

test('MusicKit developer tokens are ES256 JWTs from the team key, cached until near expiry', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  let now = Date.UTC(2026, 11, 8);
  const kit = createMusicKit({ teamId: 'TEAM123456', keyId: 'KEY1234567', privateKey: pem.replace(/\n/g, '\\n'), now: () => now });
  const { token, expires } = kit.token();
  const [header, payload, signature] = token.split('.');
  assert.deepEqual(JSON.parse(Buffer.from(header, 'base64url')), { alg: 'ES256', kid: 'KEY1234567', typ: 'JWT' });
  const claims = JSON.parse(Buffer.from(payload, 'base64url'));
  assert.equal(claims.iss, 'TEAM123456');
  assert.equal(claims.exp - claims.iat, 12 * 3600);
  assert.equal(expires, claims.exp);
  assert.ok(verify('sha256', Buffer.from(`${header}.${payload}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')));
  now += 3600e3;
  assert.equal(kit.token().token, token);
  now += 10 * 3600e3;
  assert.notEqual(kit.token().token, token);
  assert.equal(createMusicKit({ teamId: '', keyId: '', privateKey: '' }), null);
});

test('the MusicKit key is read however it was pasted', () => {
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  const body = pem.replace(/-----[A-Z ]+-----/g, '').replace(/\s/g, '');
  for (const pasted of [pem, pem.replace(/\n/g, '\\n'), pem.replace(/\n/g, ' '), `"${pem}"`, body]) {
    assert.ok(createMusicKit({ teamId: 'T', keyId: 'K', privateKey: pasted }).token().token, pasted.slice(0, 40));
  }
  assert.equal(normalisePrivateKey(body), pem);
});
