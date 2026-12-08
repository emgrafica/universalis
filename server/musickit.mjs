// Apple MusicKit developer tokens: ES256 JWTs signed with the account's MusicKit key.
// The key stays on the server; browsers receive a token that expires within 12 hours.
import { createPrivateKey, sign } from 'node:crypto';

const base64url = value => Buffer.from(value).toString('base64url');

export function createMusicKit({ teamId, keyId, privateKey, now = () => Date.now() }) {
  if (!teamId || !keyId || !privateKey) return null;
  // Railway variables may hold the .p8 with literal \n sequences instead of line breaks.
  const pem = privateKey.includes('\\n') ? privateKey.replace(/\\n/g, '\n') : privateKey;
  const key = createPrivateKey(pem);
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
