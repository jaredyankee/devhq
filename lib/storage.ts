import { getStore } from '@netlify/blobs';

/** The small slice of a key-value store that Dev HQ needs. */
export interface KeyValueStore {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  list(prefix: string): Promise<string[]>;
}

export function createBlobStore(): KeyValueStore {
  const store = getStore({ name: 'hq', consistency: 'strong' });
  return {
    async get<T>(key: string) {
      return (await store.get(key, { type: 'json' })) as T | null;
    },
    async set(key, value) {
      await store.setJSON(key, value);
    },
    async list(prefix) {
      const { blobs } = await store.list({ prefix });
      return blobs.map((blob) => blob.key);
    },
  };
}

/** Used by tests and local experiments. */
export function createMemoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    async get<T>(key: string) {
      const raw = data.get(key);
      return raw === undefined ? null : (JSON.parse(raw) as T);
    },
    async set(key, value) {
      data.set(key, JSON.stringify(value));
    },
    async list(prefix) {
      return [...data.keys()].filter((key) => key.startsWith(prefix));
    },
  };
}
