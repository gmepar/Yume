const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load.cjs');

const english = (id, quality = 'Default') => ({ identifier: id, name: id, quality, language: 'en-US' });
const voices = [english('robot-local'), english('custom-local', 'Enhanced'), english('en-us-x-tpf-network'),
  { ...english('other-network'), language: 'es-ES' }];
function setup({ speech, audio, preferences, synthesize } = {}) {
  return load('src/features/call/speech.ts', {
    'expo-audio': { setIsAudioActiveAsync: async () => {}, ...audio },
    'expo-file-system': {},
    'expo-speech': { getAvailableVoicesAsync: async () => voices, ...speech },
    'react-native': { Platform: { OS: 'android' } },
    '../analysis': { synthesizeDreamSpeech: synthesize },
    './voicePreferences': { getVoicePreferences: () => ({ pace: 'calm', voiceId: null, ...preferences }) },
  });
}

test('device discovery keeps network and enhanced English voices and removes robotic defaults', async () => {
  const list = await setup().warmDeviceVoice();
  assert.deepEqual(list.map(v => v.id), ['en-us-x-tpf-network', 'custom-local']);
});

test('calm voice resolves only after onDone and falls back to enhanced local on network errors', async () => {
  let done;
  const calls = [];
  const voice = setup({ speech: { speak(_, options) {
    calls.push(options);
    if (calls.length === 1) options.onError(new Error('offline'));
    else { options.onStart(); done = options.onDone; }
  } } }).createCallVoice(false);
  let finished = false;
  const result = voice.speak('Good morning.').then(ok => { finished = ok; });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(finished, false);
  assert.equal(calls[1].voice, 'custom-local');
  assert.equal(calls[1].pitch, 0.94);
  assert.equal(calls[1].rate, 0.84);
  done();
  await result;
  assert.equal(finished, true);
  voice.close();
});

test('manual voice choice and normal pace override automatic cloud speech', async () => {
  let options, cloud = false;
  const voice = setup({
    preferences: { voiceId: 'custom-local', pace: 'normal' },
    speech: { speak(_, opts) { options = opts; opts.onDone(); } },
    synthesize: async () => { cloud = true; },
  }).createCallVoice(true);
  assert.equal(await voice.speak('Take your time.'), true);
  assert.equal(cloud, false);
  assert.equal(options.voice, 'custom-local');
  assert.equal(options.rate, 1);
  voice.close();
});

test('new users and obsolete saved voices get the recommended device voice even with cloud configured', async () => {
  for (const voiceId of [null, 'robot-local', 'en-us-language']) {
    const spoken = [];
    let uploads = 0;
    const voice = setup({
      preferences: { voiceId },
      speech: { speak(_, options) { spoken.push(options.voice); options.onDone(); } },
      synthesize: async () => { uploads++; },
    }).createCallVoice(true);
    assert.equal(await voice.speak('Good morning.'), true);
    assert.deepEqual(spoken, ['en-us-x-tpf-network']);
    assert.equal(uploads, 0);
    voice.close();
  }
});

test('a selected local variant upgrades to network and retains the same offline speaker for calls', async () => {
  const spoken = [];
  const local = english('en-us-x-tpf-local');
  const api = setup({
    preferences: { voiceId: local.identifier },
    speech: {
      getAvailableVoicesAsync: async () => [...voices, local],
      speak(_, options) {
        spoken.push(options.voice);
        if (spoken.length === 1) options.onError(new Error('offline'));
        else options.onDone();
      },
    },
  });
  assert.equal((await api.warmDeviceVoice()).length, 2);
  const voice = api.createCallVoice(false);
  assert.equal(await voice.speak('Take your time.'), true);
  assert.deepEqual(spoken, ['en-us-x-tpf-network', local.identifier]);
  voice.close();
});

test('an unavailable audition never plays a different voice or sends a cloud request', async () => {
  const spoken = [];
  const api = setup({
    preferences: { voiceId: 'yume:cloud' },
    speech: { speak(_, options) { spoken.push(options.voice); options.onError(new Error('offline')); } },
    synthesize: async () => { spoken.push('cloud'); },
  });
  const choices = await api.warmDeviceVoice();
  const voice = api.createCallVoice(true, choices[0]);
  assert.equal(await voice.speak('A sample.'), false);
  assert.deepEqual(spoken, ['en-us-x-tpf-network']);
  voice.close();
});

test('a second audition waits for the global stop before speaking', async () => {
  const events = [];
  let finishStop;
  const api = setup({ speech: {
    stop() { return new Promise(resolve => { finishStop = resolve; }); },
    speak(_, options) {
      events.push(options.voice);
      if (events.length > 1) options.onDone();
    },
  } });
  const [first, second] = await api.warmDeviceVoice();
  const a = api.createCallVoice(false, first);
  const start = a.speak('First');
  await new Promise(resolve => setImmediate(resolve));
  a.close();
  const b = api.createCallVoice(false, second);
  const next = b.speak('Second');
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(events, [first.id]);
  finishStop();
  assert.deepEqual(await Promise.all([start, next]), [false, true]);
  assert.deepEqual(events, [first.id, second.id]);
  b.close();
});

test('empty discoveries retry and opening the picker can refresh installed voices', async () => {
  let list = [];
  const api = setup({ speech: { getAvailableVoicesAsync: async () => list } });
  assert.deepEqual(await api.warmDeviceVoice(), []);
  list = voices;
  assert.equal((await api.warmDeviceVoice()).length, 2);
  list = [english('en-us-x-sfg-network')];
  assert.equal((await api.warmDeviceVoice(true))[0].id, list[0].identifier);
});

test('cloud audio fades in, holds the turn until playback ends, and releases the player', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  let status, removed = false, done = false;
  const player = {
    addListener(_, cb) { status = cb; return { remove() {} }; },
    play() { status({ playing: true }); },
    setPlaybackRate() {},
    remove() { removed = true; },
  };
  const voice = setup({
    preferences: { voiceId: 'yume:cloud' },
    synthesize: async () => 'file:///morning.wav',
    audio: { createAudioPlayer: () => player },
  }).createCallVoice(true);
  const result = voice.speak('Good morning.').then(ok => { done = ok; });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(player.volume, 0.1);
  t.mock.timers.tick(240);
  assert.ok(player.volume > 0.7 && player.volume <= 0.8);
  assert.equal(done, false);
  status({ didJustFinish: true });
  await result;
  assert.ok(done && removed);
  voice.close();
});
