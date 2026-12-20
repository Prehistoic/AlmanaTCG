import Database from '@tauri-apps/plugin-sql';
import type { KV } from './kv';

/** Key-value storage backed by a local SQLite file (used inside the Tauri shell). */
export class SqliteKV implements KV {
  private db: Promise<Database> = Database.load('sqlite:almana.db').then(async (db) => {
    await db.execute('CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
    return db;
  });

  async get<T>(key: string): Promise<T | undefined> {
    const rows = await (
      await this.db
    ).select<{ value: string }[]>('SELECT value FROM kv WHERE key = $1', [key]);
    return rows.length ? (JSON.parse(rows[0].value) as T) : undefined;
  }

  async set(key: string, value: unknown): Promise<void> {
    await (
      await this.db
    ).execute(
      'INSERT INTO kv (key, value) VALUES ($1, $2) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [key, JSON.stringify(value)],
    );
  }

  async remove(key: string): Promise<void> {
    await (await this.db).execute('DELETE FROM kv WHERE key = $1', [key]);
  }
}
