import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type { StateStorage } from 'zustand/middleware';

// Keep each Android SQLite row below the cursor window even with multibyte text.
// Legacy and small journals retain their ordinary single JSON value.
const limit = 256 * 1024;
const marker = 'yume-parts:';

function androidJournalStorage(): StateStorage {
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
      const value = await AsyncStorage.getItem(key);
      if (!value?.startsWith(marker)) {
        parts = 0;
        return value;
      }
      const count = Number(value.slice(marker.length));
      if (!Number.isSafeInteger(count) || count < 2 || count > 1024) throw new Error('Invalid journal header.');
      parts = count;
      const rows = await AsyncStorage.multiGet(keys(key));
      if (rows.length !== parts || rows.some(([, part]) => !part)) throw new Error('Incomplete journal.');
      return rows.map(([, part]) => part).join('');
    }),
    setItem: (key, value) => serial(async () => {
      if (!parts && value.length <= limit) return AsyncStorage.setItem(key, value);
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
      await AsyncStorage.multiSet(rows);
      parts = chunks.length;
    }),
    removeItem: (key) => serial(async () => {
      await AsyncStorage.multiRemove([key, ...keys(key)]);
      parts = 0;
    }),
  };
}

export const journalStorage = Platform.OS === 'android' ? androidJournalStorage() : AsyncStorage;
