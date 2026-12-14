import type AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type { StateStorage } from 'zustand/middleware';

// Keep each Android SQLite row below the cursor window even with multibyte text.
// Legacy and small journals retain their ordinary single JSON value.
const limit = 256 * 1024;
const marker = 'yume-parts:';

// The native package itself can throw on import if the bridge is unavailable.
function getStorage(): typeof AsyncStorage {
  const { storage } = require('./nativeStorage') as typeof import('./nativeStorage');
  if (!storage) throw new Error('Journal storage is unavailable.');
  return storage;
}

async function read<T>(request: Promise<T>) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request,
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new Error('Journal storage did not respond.')), 8_000);
      }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
}

function createJournalStorage(): StateStorage {
  let parts = 0;
  let queue = Promise.resolve();
  function serial<T>(action: () => Promise<T>) {
    const result = queue.then(action);
    queue = result.then(() => undefined, () => undefined);
    return result;
  }
  const keys = (key: string) => Array.from({ length: parts }, (_, i) => `${key}:${i}`);

  return {
    getItem: (key) => serial(async () => {
      const storage = getStorage();
      const value = await read(storage.getItem(key));
      if (!value?.startsWith(marker)) {
        parts = 0;
        return value;
      }
      const count = Number(value.slice(marker.length));
      if (!Number.isSafeInteger(count) || count < 2 || count > 1024) throw new Error('Invalid journal header.');
      parts = count;
      const rows = await read(storage.multiGet(keys(key)));
      if (rows.length !== parts || rows.some(([, part]) => !part)) throw new Error('Incomplete journal.');
      return rows.map(([, part]) => part).join('');
    }),
    setItem: (key, value) => serial(async () => {
      const storage = getStorage();
      if (!parts && (Platform.OS !== 'android' || value.length <= limit)) return storage.setItem(key, value);
      const chunks: string[] = [];
      if (value.length > limit) {
        for (let start = 0; start < value.length;) {
          let end = start + limit;
          // Splitting a surrogate pair between native strings would corrupt the text.
          if (/[\uD800-\uDBFF]/.test(value.charAt(end - 1))) end--;
          chunks.push(value.slice(start, end));
          start = end;
        }
      }
      // Android commits multiSet as one transaction, including erasure of old tails.
      const rows: [string, string][] = [[key, chunks.length ? marker + chunks.length : value]];
      for (let i = 0; i < Math.max(chunks.length, parts); i++) rows.push([`${key}:${i}`, chunks[i] ?? '']);
      await storage.multiSet(rows);
      parts = chunks.length;
    }),
    removeItem: (key) => serial(async () => {
      // Reset must work even when the header is corrupt or a write left old tails.
      const storage = getStorage();
      const prefix = `${key}:`;
      const chunks = (await read(storage.getAllKeys())).filter((name) =>
        name.startsWith(prefix) && /^\d+$/.test(name.slice(prefix.length)));
      await storage.multiRemove([key, ...chunks]);
      parts = 0;
    }),
  };
}

export const journalStorage = createJournalStorage();
