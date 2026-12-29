import Database from '@tauri-apps/plugin-sql';
import type { KV } from './kv';

/** Key-value storage backed by a local SQLite file (used inside the Tauri shell). */
export class SqliteKV implements KV {
  private db: Promise<Database> = Database.load('sqlite:almana.db').then(async (db) => {
    await db.execute('CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
    return db;
  });

  /**
   * Writes run one after the other. Card lists are several MB each: two of them at once (or one next
   * to a save of the collection) keep SQLite's lock until its wait runs out, and they all get slow.
   */
  private writes: Promise<void> = Promise.resolve();
  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = this.writes.then(job);
    // The caller gets the failure from `run`; the queue only has to carry on after it.
    this.writes = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  async get<T>(key: string): Promise<T | undefined> {
    const rows = await (
      await this.db
    ).select<{ value: string }[]>('SELECT value FROM kv WHERE key = $1', [key]);
    return rows.length ? (JSON.parse(rows[0].value) as T) : undefined;
  }

  async set(key: string, value: unknown): Promise<void> {
    const json = JSON.stringify(value);
    await this.enqueue(async () => {
      await (
        await this.db
      ).execute(
        'INSERT INTO kv (key, value) VALUES ($1, $2) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        [key, json],
      );
    });
  }

  async remove(key: string): Promise<void> {
    await this.enqueue(async () => {
      await (await this.db).execute('DELETE FROM kv WHERE key = $1', [key]);
    });
  }
}
