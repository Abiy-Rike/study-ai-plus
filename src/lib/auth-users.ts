import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function saveGoogleUser(profile: {sub: string; email: string; email_verified: boolean; name?: string; picture?: string}) {
  if (!profile.sub || !profile.email || profile.email_verified !== true) throw new Error('Verified Google identity required');
  const directory = path.resolve(process.env.AUTH_DATA_DIR || '.data');
  mkdirSync(directory, {recursive: true});
  const db = new DatabaseSync(path.join(directory, 'auth.sqlite'));
  try {
    db.exec(`PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT, picture TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS accounts (provider TEXT NOT NULL, subject TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id), PRIMARY KEY(provider,subject));`);
    db.exec('BEGIN IMMEDIATE');
    const id = 'google_' + createHash('sha256').update(profile.sub).digest('hex');
    const existing = db.prepare('SELECT user_id FROM accounts WHERE provider=? AND subject=?').get('google', profile.sub);
    const userId = existing?.user_id as string || id;
    const now = new Date().toISOString();
    db.prepare(`INSERT INTO users VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET email=excluded.email,name=excluded.name,picture=excluded.picture,updated_at=excluded.updated_at`)
      .run(userId, profile.email, profile.name || '', profile.picture || '', now, now);
    db.prepare('INSERT OR IGNORE INTO accounts VALUES (?,?,?)').run('google', profile.sub, userId);
    db.exec('COMMIT');
    return userId;
  } catch (error) {
    try { db.exec('ROLLBACK'); } catch { /* No open transaction. */ }
    throw error;
  } finally { db.close(); }
}
