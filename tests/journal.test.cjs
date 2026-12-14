const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { setImmediate: settle } = require('node:timers/promises');
const { load } = require('./load.cjs');

const schema = load('supabase/functions/_shared/analysis.ts');
const { filterEntries } = load('src/features/journal/entries.ts', { '../analysis': schema });

function memoryStorage() {
  const rows = new Map();
  return {
    rows,
    writable: true,
    async getAllKeys() { return [...rows.keys()]; },
    async getItem(key) { return rows.get(key) ?? null; },
    async setItem(key, value) {
      if (!this.writable) throw new Error('Storage full');
      rows.set(key, value);
    },
    async multiGet(keys) { return keys.map((key) => [key, rows.get(key)]); },
    async multiSet(pairs) {
      if (!this.writable) throw new Error('Storage full');
      for (const [key, value] of pairs) rows.set(key, value);
    },
    async multiRemove(keys) { for (const key of keys) rows.delete(key); },
  };
}

function createStore(storage, cloud) {
  return load('src/store/useYumeStore.ts', {
    '@react-native-async-storage/async-storage': storage,
    'react-native': { Platform: { OS: 'android' } },
    'expo-crypto': { randomUUID },
    '../analysis': schema,
    '../features/analysis': { ...schema, isDreamCloudEnabled: Boolean(cloud), ...cloud },
    '../features/journal/removeDream': {
      removeCloudDream: cloud?.removeCloudDream,
      removeLocalRecordings() {},
    },
  });
}

async function openJournal(storage, cloud) {
  const { useYumeStore, ...dates } = createStore(storage, cloud);
  await dates.initializeJournal();
  await settle();
  const read = useYumeStore.getState;
  assert.equal(read().hydrated, true);
  return { read, ...read(), ...dates };
}

test('failed hydration cannot overwrite the journal, and retry restores the original data', async () => {
  const storage = memoryStorage();
  const original = await openJournal(storage);
  const id = await original.saveTextDream('A train crossed a bridge.');
  const goodRead = storage.getItem;
  storage.getItem = async () => { throw new Error('Read failed'); };
  const { useYumeStore, initializeJournal } = createStore(storage);
  await initializeJournal();
  assert.equal(useYumeStore.getState().hydrated, false);
  assert.equal(useYumeStore.getState().hydrationFailed, true);
  storage.getItem = goodRead;
  await initializeJournal();
  assert.equal(useYumeStore.getState().hydrationFailed, false);
  assert.equal(useYumeStore.getState().entries[0].id, id);
});

const journalKey = 'yume-journal-v1';

test('a fresh boot waits for explicit initialization, reads once and leaves onboarding incomplete', async () => {
  const storage = memoryStorage();
  let reads = 0;
  storage.getItem = async () => { reads++; return null; };
  const { useYumeStore, initializeJournal } = createStore(storage);
  await settle();
  assert.equal(reads, 0);
  assert.equal(useYumeStore.getState().hydrated, false);
  await Promise.all([initializeJournal(), initializeJournal()]);
  await initializeJournal();
  assert.equal(reads, 1);
  assert.equal(useYumeStore.getState().hydrated, true);
  assert.equal(useYumeStore.getState().setupComplete, false);
  assert.equal(storage.rows.size, 0);
});

test('upgrading the f2f9804 snapshot preserves alarms, dream readings, recordings and reflection', async () => {
  const storage = memoryStorage();
  const { exampleEntries } = load('src/features/journal/examples.ts');
  const dream = { ...exampleEntries[0], id: randomUUID(), demo: false, audioUris: ['file:///voice.m4a'],
    reflection: { text: 'An old reflection.', savedAt: '2026-12-10T09:00:00Z' } };
  const alarm = { hour: 5, minute: 38, enabled: true, weekdays: [2, 5], notificationIds: ['native-wake:23'], ringtone: 'koto' };
  const raw = JSON.stringify({ version: 0, state: { entries: [dream], alarm, persona: 'baku', realityChecks: 12 } });
  await storage.setItem(journalKey, raw);
  const journal = await openJournal(storage);
  assert.equal(journal.setupComplete, true);
  assert.deepEqual(journal.alarm, { ...alarm, chime: true, vibrate: true });
  assert.equal(journal.persona, 'baku');
  assert.equal(journal.realityChecks, 12);
  assert.deepEqual(journal.pendingDeletes, []);
  assert.deepEqual(journal.entries[0].analysis, dream.analysis);
  assert.deepEqual(journal.entries[0].reflection, dream.reflection);
  assert.deepEqual(journal.entries[0].audioUris, dream.audioUris);
  assert.equal(storage.rows.get(journalKey), raw);
});

test('malformed fields cannot replace actions or crash calendar, call, card and alarm views', async () => {
  const storage = memoryStorage();
  const state = {
    entries: [null, { id: 'one', status: 'complete', transcript: 'I watched a river.', analysis: { title: 'A title', symbols: [3, 'water'] },
      localDate: 'broken', createdAt: 'broken', reflection: 'Keep this thought.', messages: [null, { role: 'user', content: 'It was blue.' }] },
      { id: 'one', status: 'analyzing', audioUris: [null, 'file:///clip.m4a'] }],
    alarm: { enabled: true, hour: 30, minute: -1, weekdays: null, ringtone: false, notificationIds: {} },
    pendingDeletes: 8, persona: false, syncEntry: false, editDream: null, setupComplete: 'no', realityChecks: -2,
  };
  await storage.setItem(journalKey, JSON.stringify({ state }));
  const journal = await openJournal(storage);
  assert.equal(journal.alarm.enabled, false);
  assert.deepEqual(journal.alarm.weekdays, [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(journal.alarm.hour, 7);
  assert.deepEqual(journal.alarm.notificationIds, []);
  assert.equal(journal.persona, 'zen');
  assert.equal(journal.realityChecks, 0);
  assert.equal(typeof journal.syncEntry, 'function');
  assert.equal(typeof journal.editDream, 'function');
  const [first, second] = journal.entries;
  assert.equal(schema.parseDreamAnalysis(first.analysis).title, 'A title');
  assert.deepEqual(first.analysis.symbols, ['water']);
  assert.equal(first.messages.length, 1);
  assert.equal(first.reflection.text, 'Keep this thought.');
  assert.ok(Number.isFinite(Date.parse(first.localDate)));
  assert.notEqual(first.id, second.id);
  assert.deepEqual(second.audioUris, ['file:///clip.m4a']);
  assert.equal(second.status, 'pending');
});

test('corrupt JSON and incomplete multipart saves remain intact until an explicit, scoped reset', async () => {
  for (const raw of ['{"private":"do not display"', 'null', 'yume-parts:two', 'yume-parts:3']) {
    const storage = memoryStorage();
    await storage.setItem(journalKey, raw);
    await storage.setItem(journalKey + ':0', 'chunk');
    await storage.setItem(journalKey + ':12', 'old tail');
    await storage.setItem(journalKey + ':other', 'keep');
    await storage.setItem('unrelated', 'keep');
    const { initializeJournal, useYumeStore, resetJournal } = createStore(storage);
    await initializeJournal();
    const failed = useYumeStore.getState();
    assert.equal(failed.hydrationFailed, true);
    assert.equal(failed.hydrated, false);
    assert.doesNotMatch(failed.hydrationError, /do not display/);
    failed.setPersona('baku');
    assert.equal(storage.rows.get(journalKey), raw);
    await resetJournal();
    assert.deepEqual([...storage.rows.keys()], [journalKey + ':other', 'unrelated']);
    const ready = useYumeStore.getState();
    assert.equal(ready.hydrated, true);
    assert.equal(ready.setupComplete, false);
    assert.equal(ready.hydrationFailed, false);
    assert.equal(ready.persona, 'zen');
    assert.deepEqual(ready.entries, []);
    await ready.saveTextDream('A new beginning.');
    assert.equal((await openJournal(storage)).entries[0].transcript, 'A new beginning.');
  }
});

test('synchronous native storage faults and failed reset are recoverable', async () => {
  const storage = memoryStorage();
  const journal = await openJournal(storage);
  await journal.saveTextDream('I walked through the city.');
  const saved = storage.rows.get(journalKey);
  storage.getItem = () => { throw new Error('Native unavailable'); };
  storage.multiRemove = () => { throw new Error('Cannot clear'); };
  const { initializeJournal, resetJournal, useYumeStore } = createStore(storage);
  await initializeJournal();
  assert.equal(useYumeStore.getState().hydrationError, 'Native unavailable');
  await assert.rejects(resetJournal(), /Cannot clear/);
  assert.equal(storage.rows.get(journalKey), saved);
  assert.equal(useYumeStore.getState().hydrationFailed, true);
});

test('missing native storage is reported without opening an empty writable journal', async () => {
  for (const storage of [null, {}, { get default() { throw new Error('Native storage unavailable'); } }]) {
    const { initializeJournal, useYumeStore } = createStore(storage);
    await initializeJournal();
    const state = useYumeStore.getState();
    assert.equal(state.hydrated, false);
    assert.equal(state.hydrationFailed, true);
    assert.equal(state.hydrationError, 'Journal storage is unavailable.');
  }
});

test('a typed dream gets a full offline reading and survives a fresh store', async () => {
  const storage = memoryStorage();
  const journal = await openJournal(storage);
  await assert.rejects(journal.saveTextDream('  '), /English/);
  const id = await journal.saveTextDream('  I saw a calm river at sunset. ');
  const [dream] = (await openJournal(storage)).entries;
  assert.equal(dream.id, id);
  assert.equal(dream.status, 'complete');
  assert.equal(dream.transcript, 'I saw a calm river at sunset.');
  const analysis = schema.parseDreamAnalysis(dream.analysis);
  assert.ok(analysis.title);
  assert.equal(analysis.map_biome, 'Ocean');
  assert.ok(analysis.symbols.includes('water'));
  assert.ok(analysis.psychological_analysis.interpretation);
  assert.ok(analysis.folklore_analysis.traditional_meaning);
});

test('Android storage reads old journals and serializes large writes without splitting Unicode or retaining deleted text', async () => {
  const storage = memoryStorage();
  const open = () => load('src/store/journalStorage.ts', {
    '@react-native-async-storage/async-storage': storage,
    'react-native': { Platform: { OS: 'android' } },
  }).journalStorage;
  const journal = open();
  await storage.setItem('journal', '{"entries":[]}');
  assert.equal(await journal.getItem('journal'), '{"entries":[]}');
  const long = 'x'.repeat(256 * 1024 - 1) + '🌊' + 'dream'.repeat(128 * 1024);
  await Promise.all([journal.setItem('journal', long), journal.setItem('journal', long + ' final')]);
  for (const value of storage.rows.values()) {
    assert.ok(Buffer.byteLength(value) < 1024 * 1024);
    assert.equal(Buffer.from(value).toString(), value);
  }
  storage.writable = false;
  await assert.rejects(journal.setItem('journal', 'failed'));
  const restored = open();
  assert.equal(await restored.getItem('journal'), long + ' final');
  storage.writable = true;
  await restored.setItem('journal', 'small');
  assert.deepEqual([...storage.rows.values()].filter(Boolean), ['small']);
  await restored.setItem('journal', long);
  storage.rows.delete('journal:1');
  await assert.rejects(open().getItem('journal'), /Incomplete journal/);
});

test('search covers title, narrative, hyphenated symbols and reflections alongside each filter', async () => {
  const journal = await openJournal(memoryStorage());
  const first = await journal.saveTextDream('I walked through a grove. A wooden key lay by the fountain.');
  const second = await journal.saveTextDream('I flew above the clouds.');
  journal.addCheckIn();
  await journal.editDream(first, { favorite: true, title: 'After midnight', reflection: 'A secret garden.' });
  await journal.editDream(second, { lucid: true });
  const ids = (query, filter = 'All') => filterEntries(journal.read().entries, query, filter).map(({ id }) => id);
  assert.equal(ids('').length, 3);
  for (const term of [' MIDNIGHT ', 'fountain', 'lost keys', 'secret garden']) assert.deepEqual(ids(term), [first]);
  assert.deepEqual(ids('', 'Favorites'), [first]);
  assert.deepEqual(ids('', 'Lucid'), [second]);
  assert.deepEqual(ids('', 'Forest'), [first]);
  assert.deepEqual(ids('garden', 'Sky'), []);
  assert.deepEqual(ids('clouds', 'Sky'), [second]);
});

test('editing a dream refreshes symbols while retaining the original call and personal settings', async () => {
  const storage = memoryStorage();
  const journal = await openJournal(storage);
  journal.loadExamples();
  const { transcript, analysis } = journal.read().entries[0];
  const messages = [{ role: 'assistant', content: 'Good morning.' }, { role: 'user', content: transcript }];
  const id = await journal.saveConversation({ transcript, analysis, messages });
  await journal.editDream(id, { favorite: true, lucid: true, vividness: 5, reflection: 'Still feeling curious.' });
  await journal.editDream(id, { transcript: 'A stranger appeared in a forest.', title: 'The path' });
  for (const value of [0, 6, 2.5]) await assert.rejects(journal.editDream(id, { vividness: value }), /1 to 5/);
  await assert.rejects(journal.editDream(id, { transcript: '' }), /English/);
  const restored = await openJournal(storage);
  const dream = restored.entries[0];
  assert.equal(dream.analysis.title, 'The path');
  assert.equal(dream.analysis.map_biome, 'Forest');
  assert.ok(dream.analysis.symbols.includes('stranger'));
  assert.deepEqual(dream.messages, messages);
  assert.equal(dream.transcript, 'A stranger appeared in a forest.');
  assert.equal(dream.reflection.text, 'Still feeling curious.');
  assert.equal(dream.lucid, true);
  assert.equal(dream.favorite, true);
  assert.equal(dream.vividness, 5);
  await restored.editDream(id, { reflection: '', favorite: false, lucid: false });
  assert.equal(restored.read().entries[0].reflection, undefined);
  assert.equal(filterEntries(restored.read().entries, '', 'Favorites').length, 0);
});

test('failed writes roll back and deletion removes only the requested entry across restarts', async () => {
  const storage = memoryStorage();
  const journal = await openJournal(storage);
  const dream = await journal.saveTextDream('A mirror reflected the moon.');
  const check = journal.addCheckIn();
  storage.writable = false;
  await assert.rejects(journal.saveTextDream('The room changed.'));
  await assert.rejects(journal.editDream(dream, { favorite: true }));
  await assert.rejects(journal.deleteEntry(dream));
  assert.equal(journal.read().entries.length, 2);
  assert.equal(journal.read().entries.find(({ id }) => id === dream).favorite, undefined);
  storage.writable = true;
  await journal.deleteEntry(dream);
  assert.deepEqual((await openJournal(storage)).entries.map(({ id }) => id), [check]);
});

test('streak counts each calendar day once, includes check-ins and excludes examples', async () => {
  const { currentStreak, trackedDates } = await openJournal(memoryStorage());
  const dates = trackedDates([
    { localDate: '2026-01-01', status: 'check-in' },
    { localDate: '2026-01-01', status: 'complete' },
    { localDate: '2025-12-31', status: 'complete' },
    { localDate: '2025-12-30', status: 'complete', demo: true },
    { localDate: '2025-12-29', status: 'complete' },
  ]);
  assert.equal(currentStreak(dates, new Date(2026, 0, 1)), 2);
  assert.equal(currentStreak(dates, new Date(2026, 0, 2)), 2);
  assert.equal(currentStreak(dates, new Date(2026, 0, 3)), 0);
});

test('delayed cloud readings and writes never overwrite later edits', async () => {
  const reading = Promise.withResolvers();
  const upload = Promise.withResolvers();
  const uploaded = [];
  const journal = await openJournal(memoryStorage(), {
    analyzeDream: () => reading.promise,
    syncDreamEntry(entry) {
      uploaded.push(entry.analysis.title);
      return upload.promise;
    },
  });
  const id = await journal.saveTextDream('The river shimmered.');
  await journal.editDream(id, { title: 'My title' });
  reading.resolve({ analysis: { title: 'Older title' } });
  await settle();
  await journal.editDream(id, { title: 'My latest title' });
  upload.resolve();
  await settle();
  assert.deepEqual(uploaded, ['My title', 'My latest title']);
  assert.equal(journal.read().entries[0].analysis.title, 'My latest title');
  assert.equal(journal.read().entries[0].syncStatus, 'synced');
});

test('delete waits out an active upload, then retries failed cloud cleanup after restart', async () => {
  const storage = memoryStorage();
  const upload = Promise.withResolvers();
  const calls = [];
  const cloud = {
    async analyzeDream() { throw new Error('No hosted reading'); },
    syncDreamEntry: () => upload.promise,
    async removeCloudDream(id) {
      calls.push(id);
      if (calls.length === 1) throw new Error('Offline');
    },
  };
  const journal = await openJournal(storage, cloud);
  const id = await journal.saveTextDream('A mountain in moonlight.');
  await journal.deleteEntry(id);
  assert.deepEqual(calls, []);
  upload.resolve();
  await settle();
  assert.deepEqual(calls, [id]);
  const restored = await openJournal(storage, cloud);
  assert.deepEqual(calls, [id, id]);
  assert.deepEqual(restored.read().pendingDeletes, []);
  assert.deepEqual(restored.read().entries, []);
});

test('setup completion persists across restarts and existing alarms bypass onboarding', async () => {
  const storage = memoryStorage();
  const journal = await openJournal(storage);
  assert.equal(journal.setupComplete, false);
  await journal.completeSetup();
  assert.equal((await openJournal(storage)).setupComplete, true);

  const legacy = memoryStorage();
  const saved = await openJournal(legacy);
  await saved.setAlarm({ ...saved.alarm, enabled: true, hour: 6, minute: 39 });
  const reopened = await openJournal(legacy);
  assert.equal(reopened.setupComplete, true);
  assert.equal(reopened.alarm.minute, 39);
});

test('patterns count recurring symbols once per dream, lucid entries, moods and streaks', async () => {
  const journal = await openJournal(memoryStorage());
  const { journalInsights } = load('src/features/journal/insights.ts', { '../../store/useYumeStore': journal });
  const day = new Date(2026, 8, 21, 8);
  const first = { id: 'one', status: 'complete', localDate: '2026-09-21', lucid: true,
    analysis: { mood_score: 8, symbols: ['water', 'water', 'lost-keys', 'fire'] } };
  const second = { id: 'two', status: 'complete', localDate: '2026-09-19',
    analysis: { mood_score: 2, symbols: ['Water', 'lost_keys'] } };
  assert.deepEqual(journalInsights([
    first, second, { ...first, id: 'demo', demo: true },
    { id: 'three', status: 'check-in', localDate: '2026-09-20' },
  ], day), {
    total: 2, lucid: 1, streak: 3,
    recurring: [['lost keys', 2], ['water', 2]],
    moods: { Difficult: 1, Mixed: 0, Peaceful: 1 },
  });
  assert.deepEqual(journalInsights([first], day).recurring, []);
});
