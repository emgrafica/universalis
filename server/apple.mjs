// Sign in with Apple: verifies Apple's identity tokens (RS256 JWTs) against Apple's
// published keys. Used by the website (form_post callback) and by the apps (native token).
import { createHash, createPublicKey, verify } from 'node:crypto';

const ISSUER = 'https://appleid.apple.com';
let keys;
let keysFetchedAt = 0;

async function appleKeys(fetchImpl, force = false) {
  if (!force && keys && Date.now() - keysFetchedAt < 36e5) return keys;
  const response = await fetchImpl(ISSUER + '/auth/keys');
  if (!response.ok) throw Error('Apple keys unavailable');
  keys = (await response.json()).keys;
  keysFetchedAt = Date.now();
  return keys;
}

const part = text => JSON.parse(Buffer.from(text, 'base64url').toString('utf8'));

/**
 * Returns the verified claims, or throws.
 * nonce: the raw nonce the client generated. Web flows send it to Apple as is; the iOS
 * SDK sends its SHA-256, so both forms are accepted.
 */
export async function verifyAppleToken(idToken, { audiences, nonce, fetchImpl = fetch }) {
  const pieces = String(idToken || '').split('.');
  if (pieces.length !== 3) throw Error('Malformed token');
  const [encodedHeader, encodedPayload, signature] = pieces;
  const header = part(encodedHeader);
  if (header.alg !== 'RS256' || !header.kid) throw Error('Unexpected token algorithm');
  let jwk = (await appleKeys(fetchImpl)).find(key => key.kid === header.kid);
  if (!jwk) jwk = (await appleKeys(fetchImpl, true)).find(key => key.kid === header.kid);
  if (!jwk) throw Error('Unknown signing key');
  const valid = verify('RSA-SHA256', Buffer.from(encodedHeader + '.' + encodedPayload),
    createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(signature, 'base64url'));
  if (!valid) throw Error('Bad signature');
  const claims = part(encodedPayload);
  const now = Math.floor(Date.now() / 1000);
  if (claims.iss !== ISSUER) throw Error('Wrong issuer');
  if (!audiences.filter(Boolean).includes(claims.aud)) throw Error('Wrong audience');
  if (!(claims.exp > now) || !(claims.iat <= now + 60)) throw Error('Expired token');
  if (!claims.sub) throw Error('No subject');
  if (nonce) {
    const hashed = createHash('sha256').update(nonce).digest('hex');
    if (claims.nonce !== nonce && claims.nonce !== hashed) throw Error('Nonce mismatch');
  }
  const verifiedEmail = claims.email && (claims.email_verified === true || claims.email_verified === 'true');
  return { sub: claims.sub, email: verifiedEmail ? String(claims.email).toLowerCase() : null };
}

export function resetAppleKeysForTests() {
  keys = undefined;
  keysFetchedAt = 0;
}
