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

test('device discovery ranks soft network and enhanced English voices above local defaults', async () => {
  const list = await setup().warmDeviceVoice();
  assert.deepEqual(list.map(v => v.name), ['en-us-x-tpf-network', 'custom-local', 'robot-local']);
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
