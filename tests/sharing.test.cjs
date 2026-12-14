const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PNG } = require('pngjs');
const { load } = require('./load.cjs');

const { buildOfflineDreamAnalysis } = load('src/features/call/dreamInterview.ts');
const transcript = 'A blue lantern floated along the river.';
const dream = {
  id: 'river', createdAt: '2026-04-12T09:32:17.000Z', localDate: '2026-04-12', status: 'complete',
  transcript, analysis: buildOfflineDreamAnalysis(transcript), audioUri: 'file:///private/file.m4a',
  artUrl: 'https://example.com/private', reflection: { text: 'I remembered the summer.', savedAt: '2026-04-13' },
  messages: [{ role: 'assistant', content: 'How did you feel?' }, { role: 'user', content: 'Calm.' }],
  favorite: true, lucid: true, vividness: 4,
};
const entries = [dream, { id: 'morning', status: 'check-in', localDate: '2026-04-11' }, { ...dream, id: 'sample', demo: true }];

for (const format of ['json', 'md']) test('native ' + format + ' backup contains personal readings and excludes samples, signed URLs and media paths', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let contents, shared, file;
  class File {
    constructor(cache, name) { this.uri = cache + name; file = this; }
    create() { this.exists = true; }
    write(text) { contents = text; }
    delete() { this.exists = false; }
  }
  const { shareJournal } = load('src/features/journal/exportJournal.ts', {
    'expo-file-system': { File, Paths: { cache: 'cache/' } },
    'expo-sharing': { isAvailableAsync: async () => true, shareAsync: async (uri, options) => { shared = { uri, options }; } },
  });
  await shareJournal(entries, format);
  assert.ok(shared.uri.endsWith('.' + format));
  assert.equal(shared.options.mimeType, format === 'json' ? 'application/json' : 'text/markdown');
  assert.ok(file.exists);
  assert.doesNotMatch(contents, /file:\/|example\.com|sample/);
  if (format === 'json') {
    const parsed = JSON.parse(contents);
    assert.equal(parsed.version, 1);
    const { audioUri, artUrl, ...portable } = dream;
    assert.deepEqual(parsed.entries, [portable, entries[1]]);
  } else {
    assert.ok(contents.startsWith('# Yume'));
    for (const value of [transcript, 'Vividness 4/5', 'Lucid', 'Favorite', 'No dream recalled.',
      dream.analysis.title, dream.analysis.psychological_analysis.interpretation,
      dream.analysis.folklore_analysis.traditional_meaning, dream.reflection.text, '**Me** Calm.', '**Yume** How did you feel?']) {
      assert.ok(contents.includes(value), value);
    }
  }
  t.mock.timers.tick(300000);
  assert.equal(file.exists, false);
});

for (const os of ['android', 'ios']) test(os + ' postcard preserves measured dimensions in PNG and shares the file', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let png, shared, closed, captured;
  const scale = os === 'ios' ? 3 : 1;
  const card = { height: 609, width: 352 };
  const { sharePostcard, matchesPostcard } = load('src/features/journal/postcard.ts', {
    'react-native': { Platform: { OS: os }, PixelRatio: { get: () => scale } },
    'expo-file-system': {
      FileMode: { ReadOnly: 1 },
      File: class {
        open() {
          return { readBytes: async count => png.subarray(0, count), close: () => { closed = true; } };
        }
      },
    },
    'expo-sharing': { isAvailableAsync: async () => true, shareAsync: async (uri, options) => { shared = { uri, options }; } },
    'react-native-view-shot': {
      captureRef: async (target, options) => {
        assert.equal(target, card);
        assert.equal(options.format, 'png');
        assert.equal(options.result, 'tmpfile');
        captured = new PNG({ width: options.width * scale, height: options.height * scale });
        png = PNG.sync.write(captured);
        return 'file://postcard.png';
      },
      releaseCapture() {},
    },
  });
  assert.equal(await sharePostcard(card, card), true);
  assert.equal(captured.width, 1080);
  assert.ok(Math.abs(captured.width / captured.height - card.width / card.height) < 0.001);
  assert.equal(shared.uri, 'file://postcard.png');
  assert.equal(shared.options.mimeType, 'image/png');
  assert.ok(closed);
  assert.equal(matchesPostcard(png.subarray(0, 8), card), false);
  assert.equal(matchesPostcard(png, { width: 352, height: 520 }), false);
});
