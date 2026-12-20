import { createStore, del, get, set, type UseStore } from 'idb-keyval';

export interface KV {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
}

class IndexedDbKV implements KV {
  private store: UseStore | undefined;
  private db(): UseStore {
    this.store ??= createStore('almana-tcg', 'kv');
    return this.store;
  }
  get<T>(key: string) {
    return get<T>(key, this.db());
  }
  set(key: string, value: unknown) {
    return set(key, value, this.db());
  }
  remove(key: string) {
    return del(key, this.db());
  }
}

let instance: KV | undefined;

/** Single key-value backend. A SQLite implementation is selected inside the Tauri shell. */
export function getKV(): KV {
  instance ??= new IndexedDbKV();
  return instance;
}

export function setKV(kv: KV): void {
  instance = kv;
}
