// Accounts store: SQLite through Node's built-in driver. On Railway the file lives on a
// mounted volume (DATABASE_PATH), so it survives deploys.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

export const hash = value => createHash('sha256').update(value).digest('hex');
export const token = () => randomBytes(32).toString('base64url');

const SESSION_DAYS = 30;
const EMAIL_TOKEN_MINUTES = 15;

export function openDatabase(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE COLLATE NOCASE,
      apple_sub TEXT UNIQUE,
      plan TEXT NOT NULL DEFAULT 'free',
      news INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      last_seen_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS email_tokens (
      token_hash TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      news INTEGER NOT NULL DEFAULT 0,
      next TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );
  `);

  const now = () => Date.now();
  const q = sql => db.prepare(sql);
  const statements = {
    userById: q('SELECT * FROM users WHERE id = ?'),
    userByEmail: q('SELECT * FROM users WHERE email = ?'),
    userByApple: q('SELECT * FROM users WHERE apple_sub = ?'),
    insertUser: q('INSERT INTO users (id, email, apple_sub, news, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)'),
    linkApple: q('UPDATE users SET apple_sub = ? WHERE id = ?'),
    setEmail: q('UPDATE users SET email = ? WHERE id = ? AND email IS NULL'),
    setNews: q('UPDATE users SET news = ? WHERE id = ?'),
    seen: q('UPDATE users SET last_seen_at = ? WHERE id = ?'),
    deleteUser: q('DELETE FROM users WHERE id = ?'),
    insertSession: q('INSERT INTO sessions (id_hash, user_id, kind, created_at, expires_at) VALUES (?, ?, ?, ?, ?)'),
    session: q('SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id WHERE id_hash = ? AND expires_at > ?'),
    deleteSession: q('DELETE FROM sessions WHERE id_hash = ?'),
    insertEmailToken: q('INSERT INTO email_tokens (token_hash, email, news, next, expires_at) VALUES (?, ?, ?, ?, ?)'),
    takeEmailToken: q('DELETE FROM email_tokens WHERE token_hash = ? AND expires_at > ? RETURNING email, news, next'),
    peekEmailToken: q('SELECT email FROM email_tokens WHERE token_hash = ? AND expires_at > ?'),
    purge: q('DELETE FROM sessions WHERE expires_at <= ?'),
    purgeTokens: q('DELETE FROM email_tokens WHERE expires_at <= ?'),
    count: q('SELECT COUNT(*) AS users FROM users'),
  };

  function createUser({ email = null, appleSub = null, news = false }) {
    const id = randomUUID();
    statements.insertUser.run(id, email, appleSub, news ? 1 : 0, now(), now());
    return statements.userById.get(id);
  }

  return {
    raw: db,
    close: () => db.close(),
    userCount: () => statements.count.get().users,

    /** Finds or creates the account for a verified email address. */
    userForEmail(email, news) {
      const user = statements.userByEmail.get(email) ?? createUser({ email, news });
      if (news && !user.news) statements.setNews.run(1, user.id);
      return statements.userById.get(user.id);
    },

    /** Finds or creates the account for an Apple ID, joining an existing account with the same verified email. */
    userForApple(sub, email) {
      let user = statements.userByApple.get(sub);
      if (user) {
        if (email && !user.email && !statements.userByEmail.get(email)) statements.setEmail.run(email, user.id);
        return statements.userById.get(user.id);
      }
      user = email ? statements.userByEmail.get(email) : undefined;
      if (user && !user.apple_sub) {
        statements.linkApple.run(sub, user.id);
        return statements.userById.get(user.id);
      }
      return createUser({ email: email && !user ? email : null, appleSub: sub });
    },

    createSession(userId, kind = 'web') {
      const value = token();
      statements.insertSession.run(hash(value), userId, kind, now(), now() + SESSION_DAYS * 864e5);
      return { value, maxAge: SESSION_DAYS * 86400 };
    },
    userForSession(value) {
      if (!value) return undefined;
      const user = statements.session.get(hash(value), now());
      if (user && now() - user.last_seen_at > 36e5) statements.seen.run(now(), user.id);
      return user;
    },
    endSession: value => value && statements.deleteSession.run(hash(value)),

    createEmailToken(email, news, next) {
      const value = token();
      statements.insertEmailToken.run(hash(value), email, news ? 1 : 0, next, now() + EMAIL_TOKEN_MINUTES * 6e4);
      return value;
    },
    peekEmailToken: value => statements.peekEmailToken.get(hash(value), now()),
    takeEmailToken: value => statements.takeEmailToken.get(hash(value), now()),

    setNews: (userId, news) => statements.setNews.run(news ? 1 : 0, userId),
    deleteUser: userId => statements.deleteUser.run(userId),
    purge() {
      statements.purge.run(now());
      statements.purgeTokens.run(now());
    },
  };
}
