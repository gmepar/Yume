const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load.cjs');

function configured(entry, mocks) {
  const original = process.env;
  try {
    process.env = {
      ...original,
      EXPO_PUBLIC_SUPABASE_URL: 'https://yume.invalid',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'test',
    };
    return load(entry, mocks);
  } finally {
    process.env = original;
  }
}

test('opening a configured journal defers cloud and file bindings, and a failed retry preserves the entry', async () => {
  const touched = [];
  const entry = { id: 'morning', status: 'check-in', syncStatus: 'pending' };
  const api = configured('src/store/useYumeStore.ts', {
    'react-native': { Platform: { OS: 'android' } },
    '@react-native-async-storage/async-storage': {
      async getItem() { return JSON.stringify({ state: { entries: [entry] } }); },
      async setItem() {},
    },
    get 'expo-file-system'() { touched.push('files'); throw new Error(); },
    get 'react-native-url-polyfill/auto'() { touched.push('url'); return {}; },
    get '@supabase/supabase-js'() { touched.push('sdk'); throw new Error(); },
  });
  const read = api.useYumeStore.getState;
  await api.initializeJournal();
  assert.equal(read().hydrated, true);
  assert.deepEqual(touched, []);
  await read().syncEntry(entry.id);
  assert.deepEqual(touched, ['url', 'sdk']);
  assert.equal(read().entries[0].id, entry.id);
  assert.equal(read().entries[0].syncStatus, 'error');
  assert.equal(read().hydrationFailed, false);
});

test('cloud work shares one client and sign-in, and tolerates failed foreground refresh', async () => {
  let clients = 0, sessions = 0, refresh;
  const storage = { async getItem() { return null; } };
  const service = configured('src/features/analysis/supabase.ts', {
    'react-native': { AppState: { addEventListener(_, handler) { refresh = handler; } } },
    '@react-native-async-storage/async-storage': storage,
    'react-native-url-polyfill/auto': {},
    '@supabase/supabase-js': {
      createClient(_url, _key, { auth }) {
        clients++;
        assert.equal(auth.storage, storage);
        return { auth: {
          async getSession() { sessions++; return { data: { session: { user: { id: 'guest' } } } }; },
          async startAutoRefresh() { throw new Error('Network unavailable'); },
          stopAutoRefresh() { throw new Error('Unavailable'); },
        } };
      },
    },
  });
  assert.equal(clients, 0);
  const [a, b] = await Promise.all([service.requireCloudSession(), service.requireCloudSession()]);
  assert.equal(clients, 1);
  assert.equal(sessions, 1);
  assert.equal(a.supabase, b.supabase);
  assert.equal(a.session.user.id, 'guest');
  await refresh('active');
  await refresh('inactive');
});

test('missing file, capture and sharing bindings do not prevent text export or route loading', async () => {
  let attempts = 0;
  const mocks = {
    'react-native': { Platform: { OS: 'android' } },
    get 'expo-file-system'() { attempts++; throw new Error(); },
    get 'expo-sharing'() { attempts++; throw new Error(); },
    get 'react-native-view-shot'() { attempts++; throw new Error(); },
  };
  const { shareJournal, formatJournal } = load('src/features/journal/exportJournal.ts', mocks);
  const { sharePostcard } = load('src/features/journal/postcard.ts', mocks);
  const { removeLocalRecordings } = load('src/features/journal/removeDream.ts', mocks);
  assert.equal(formatJournal([], 'md').trim(), '# Yume · Dream journal');
  assert.equal(attempts, 0);
  removeLocalRecordings({ audioUri: 'file:///missing.m4a' });
  await assert.rejects(shareJournal([], 'md'), /Sharing is unavailable/);
  assert.equal(await sharePostcard({}, { width: 100, height: 160 }), false);
  assert.ok(attempts > 0);
});
