const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load.cjs');

const { buildVoiceCatalog, filterVoices, formatVoice, resolveVoice } = load('src/voice/voiceCatalog.ts');
const voice = (identifier, language = 'en-US', quality = 'Default', name = identifier) =>
  ({ identifier, language, quality, name });
const google = (region, code, variant = 'network') =>
  voice(`en-${region.toLowerCase()}-x-${code}-${variant}`, `en-${region}`);
const apple = (region, name) =>
  voice(`com.apple.voice.enhanced.en-${region}.${name}`, `en-${region}`, 'Enhanced', name);

function checkDisplay(entry) {
  const { title, subtitle } = formatVoice(entry);
  assert.ok(title.includes(entry.label));
  assert.equal(entry.language, 'English');
  assert.equal(subtitle, `English · ${entry.accent} Accent`);
  if (entry.gender) assert.ok(title.includes(entry.gender));
  else assert.doesNotMatch(title, /female|male/i);
  assert.doesNotMatch([entry.label, title, subtitle].join(' '),
    /en[-_][a-z]{2}\b|-x-|-local|-network|com\.apple\.|vendor|fallback|pico|espeak/i);
}

const android = [
  ['US', 'US', ['sfg', 'tpf', 'tpc', 'iob', 'iog'], ['tpd', 'iom', 'iol']],
  ['GB', 'UK', ['gba', 'gbc', 'gbg', 'fis'], ['gbb', 'gbd', 'rjs']],
  ['AU', 'Australian', ['afa', 'afc', 'aua', 'auc'], ['afb', 'afd', 'aub', 'aud']],
  ['IN', 'Indian', ['ena', 'enc'], ['end', 'ene']],
];

test('Google English signatures map to a verified gender, accent, and readable title', () => {
  for (const [region, accent, female, male] of android) {
    for (const code of [...female, ...male]) {
      const source = google(region, code);
      const [entry] = buildVoiceCatalog([source]);
      assert.equal(entry.gender, female.includes(code) ? 'Female' : 'Male', source.identifier);
      assert.equal(entry.accent, accent);
      assert.equal(entry.natural, true);
      checkDisplay(entry);
    }
  }
  const us = android[0][2].map(code => google('US', code));
  assert.equal(new Set(buildVoiceCatalog(us).map(entry => entry.label)).size, us.length);
});

test('enhanced Apple voices retain verified metadata without exposing system identifiers', () => {
  for (const [source, gender, accent] of [
    [apple('US', 'Samantha'), 'Female', 'US'],
    [apple('GB', 'Daniel'), 'Male', 'UK'],
    [apple('IE', 'Moira'), 'Female', 'Irish'],
  ]) {
    const [entry] = buildVoiceCatalog([source]);
    assert.equal(entry.gender, gender);
    assert.equal(entry.accent, accent);
    assert.equal(entry.natural, true);
    checkDisplay(entry);
  }
});

test('only explicit Siri identifiers supply gender and premium beats the compact version', () => {
  const siri = 'com.apple.ttsbundle.siri_female_en-US_';
  const voices = buildVoiceCatalog([
    voice(siri + 'compact'), voice(siri + 'premium'),
    voice('com.apple.siri.2', 'en-CA', 'Enhanced', 'Siri Voice 2'),
    voice('com.apple.voice.enhanced.en-US.Unknown', 'en-US', 'Enhanced', 'Samantha'),
  ]);
  assert.equal(voices.length, 3);
  assert.equal(voices[0].id, siri + 'premium');
  assert.equal(voices[0].label, 'Nicky');
  assert.equal(voices[0].gender, 'Female');
  for (const other of voices.slice(1)) assert.equal(other.gender, undefined);
  voices.forEach(checkDisplay);
});

test('engine quality claims cannot let legacy voices displace natural choices', () => {
  const legacy = [
    'en-US-language', 'en-us-x-sfg#male_1-local', 'Samsung-default', 'pico',
    'com.apple.voice.compact.en-US.Samantha', 'com.apple.ttsbundle.siri_male_en-US_compact',
  ].map(id => voice(id, 'en-US', 'Enhanced'));
  const choices = buildVoiceCatalog([...legacy, google('US', 'sfg')]);
  assert.equal(choices.length, 1);
  assert.equal(choices[0].gender, 'Female');
  assert.equal(choices[0].id, 'en-us-x-sfg-network');
});

test('an unknown speaker without a region gets no invented accent, gender or system label', () => {
  const [entry] = buildVoiceCatalog([voice('vendor#male-local', 'en', 'Default', 'en-US-x-tpf-local')]);
  assert.deepEqual(formatVoice(entry), { title: 'Voice 1', subtitle: 'English' });
  assert.equal(entry.gender, undefined);
});

test('natural options suppress robotic defaults even if the saved preference was a basic voice', () => {
  const basic = ['en-us-language', 'pico', 'espeak', 'samsung-default', 'fallback',
    'com.apple.voice.compact.en-US.Samantha'].map(id => voice(id));
  const best = google('US', 'tpf');
  const entries = buildVoiceCatalog([...basic, best, voice('extra-network', 'es-ES')], 'pico');
  assert.deepEqual(entries.map(entry => entry.id), [best.identifier]);
  assert.equal(resolveVoice(entries, 'pico').id, best.identifier);
  assert.equal(resolveVoice(entries, 'removed-voice').id, best.identifier);
});

test('matching network and local voices collapse to one row and old preferences still resolve', () => {
  const local = google('GB', 'rjs', 'local');
  const network = google('GB', 'rjs');
  for (const pair of [[local, network], [network, local]]) {
    const entries = buildVoiceCatalog([google('US', 'tpf'), ...pair, local], local.identifier);
    assert.equal(entries.length, 2);
    assert.equal(resolveVoice(entries, local.identifier).id, network.identifier);
    assert.equal(resolveVoice(entries, network.identifier).id, network.identifier);
  }
  const offline = buildVoiceCatalog([google('US', 'tpf', 'local'), local], network.identifier);
  assert.equal(resolveVoice(offline, network.identifier).id, local.identifier);
});

test('unverified voices have safe labels and no inferred gender, even with misleading vendor names', () => {
  const entries = buildVoiceCatalog([
    voice('en-ie-x-zzz-network', 'en-IE', 'Default', 'vendor female en-us-x-tpf-local'),
    voice('en-ca-x-zzz-network', 'en-CA', 'Default', 'vendor male en-gb-x-rjs-network'),
  ]);
  assert.deepEqual(entries.map(entry => entry.accent).sort(), ['Canadian', 'Irish']);
  for (const entry of entries) {
    assert.equal(entry.gender, undefined);
    assert.match(entry.label, /^Voice \d+$/);
    checkDisplay(entry);
  }
  assert.deepEqual(filterVoices(entries, 'All'), entries);
  for (const gender of ['Female', 'Male']) assert.deepEqual(filterVoices(entries, gender), []);
});

test('four distinct verified natural voices hide unknowns and gender filters retain matching rows', () => {
  const unknown = google('IE', 'zzz');
  const batch = [unknown, google('US', 'tpf'), google('US', 'tpf', 'local'),
    google('GB', 'rjs'), google('US', 'sfg')];
  const sparse = buildVoiceCatalog(batch);
  assert.equal(sparse.length, 4);
  assert.ok(sparse[0].gender);
  assert.equal(resolveVoice(sparse, null).id, sparse[0].id);
  assert.ok(sparse.some(entry => entry.id === unknown.identifier));
  const full = buildVoiceCatalog([...batch, google('US', 'tpd')]);
  assert.equal(full.length, 4);
  assert.ok(full.every(entry => entry.gender));
  for (const gender of ['Female', 'Male']) {
    const selected = filterVoices(full, gender);
    assert.equal(selected.length, 2);
    assert.ok(selected.every(entry => entry.gender === gender));
  }
});

test('a large natural catalog is capped and free of duplicate rows', () => {
  const sources = android.flatMap(([region, , female, male]) =>
    [...female, ...male].flatMap(code => [google(region, code), google(region, code, 'local')]));
  const entries = buildVoiceCatalog(sources);
  assert.ok(entries.length >= 8 && entries.length <= 12);
  assert.equal(new Set(entries.map(entry => entry.id)).size, entries.length);
  for (const entry of entries) checkDisplay(entry);
  const saved = sources.find(v => !entries.some(entry => entry.id === v.identifier) && v.identifier.endsWith('-network'));
  const restored = buildVoiceCatalog(sources.reverse(), saved.identifier);
  assert.equal(restored.length, entries.length);
  assert.equal(resolveVoice(restored, saved.identifier).id, saved.identifier);
  assert.equal(restored[0].id, entries[0].id);
});

test('a basic English voice is still usable when it is the only option', () => {
  const entries = buildVoiceCatalog([voice('en-us-language'), voice('network', 'de-DE')]);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].natural, false);
  assert.equal(entries[0].gender, undefined);
  checkDisplay(entries[0]);
  assert.deepEqual(buildVoiceCatalog([]), []);
});
