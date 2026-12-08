// Apple MusicKit developer tokens: ES256 JWTs signed with the account's MusicKit key.
// The key stays on the server; browsers receive a token that expires within 12 hours.
import { createPrivateKey, sign } from 'node:crypto';

const base64url = value => Buffer.from(value).toString('base64url');

/**
 * Rebuilds the .p8 key however it was pasted: with its line breaks, with literal \n,
 * on one line, in quotes, or as the bare base64 body without the BEGIN and END lines.
 */
export function normalisePrivateKey(text) {
  const body = String(text)
    .replace(/\\n/g, '\n')
    .replace(/-----(BEGIN|END)[A-Z ]*-----/g, '')
    .replace(/["'\s]/g, '');
  if (!body) throw Error('The MusicKit key is empty');
  return `-----BEGIN PRIVATE KEY-----\n${body.match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----\n`;
}

export function createMusicKit({ teamId, keyId, privateKey, now = () => Date.now() }) {
  if (!teamId || !keyId || !privateKey) return null;
  const key = createPrivateKey(normalisePrivateKey(privateKey));
  let cached = null;
  return {
    token() {
      const issued = Math.floor(now() / 1000);
      if (cached && cached.expires - issued > 3600) return cached;
      const header = base64url(JSON.stringify({ alg: 'ES256', kid: keyId, typ: 'JWT' }));
      const expires = issued + 12 * 3600;
      const payload = base64url(JSON.stringify({ iss: teamId, iat: issued, exp: expires }));
      const signature = sign('sha256', Buffer.from(`${header}.${payload}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
      cached = { token: `${header}.${payload}.${signature}`, expires };
      return cached;
    },
  };
}
