const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load.cjs');

const analysis = load('supabase/functions/_shared/analysis.ts');
const script = load('supabase/functions/_shared/call-script.ts');
const { readDreamReply, closingLine, vividQuestion } = load('src/features/call/dreamInterview.ts');
const flush = () => new Promise((resolve) => setImmediate(resolve));

// Drive the real call hook, cue parser, device turn and offline reading. The audio
// callbacks are externally controlled so a test cannot accidentally complete TTS.
function setup(t, { patienceMs = 4500, permission = true, reply, save } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const lines = [], turns = [], saves = [], opened = [];
  let update, mic, speaker, checkIns = 0, cleanup;
  const { useWakeConversation } = load('src/features/call/useWakeConversation.ts', {
    react: {
      useRef: (current) => ({ current }),
      useEffect: (effect) => { cleanup = effect(); },
      useState: (initial) => [initial, () => {}],
    },
    'react-native': { AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) } },
    'expo-audio': {
      useAudioRecorder: () => ({}),
      RecordingPresets: { HIGH_QUALITY: {} },
      setAudioModeAsync: async () => {},
      AudioModule: { requestRecordingPermissionsAsync: async () => ({ granted: permission }) },
    },
    'expo-file-system': {},
    '../analysis': {
      ...analysis, ...script, isDreamCloudEnabled: false,
      getDreamFollowUp: async (messages) => {
        turns.push(messages.at(-1).content);
        return reply;
      },
    },
    './deviceSpeech': {
      isDeviceSpeechAvailable: async () => true,
      observeDeviceSpeech: (listener) => {
        update = listener;
        return { remove() { update = undefined; } };
      },
      listenForDeviceSpeech: () => {
        assert.equal(speaker, undefined, 'mic must stay closed throughout TTS');
        assert.equal(mic, undefined, 'only one recognizer can be active');
        return new Promise((resolve) => { mic = resolve; });
      },
      stopDeviceSpeech: async () => finishCapture(''),
      cancelDeviceSpeech: async () => finishCapture('', 'cancelled'),
    },
    './voicePreferences': { getVoicePreferences: () => ({ patienceMs }) },
    './speech': {
      warmDeviceVoice() {},
      createCallVoice: () => ({
        speak(line) {
          assert.equal(mic, undefined, 'stop the recognizer before speaking');
          lines.push(line);
          return new Promise((resolve) => { speaker = resolve; });
        },
        close() {},
      }),
    },
  });
  const call = useWakeConversation({
    persona: 'zen',
    onSave: async (entry) => {
      saves.push(entry);
      return save ? save(entry) : 'dream-id';
    },
    onSaved: (id) => opened.push(id),
    onCheckIn: () => { checkIns++; },
  });
  t.after(() => cleanup?.());
  function finishCapture(text, error = text ? undefined : 'silence') {
    assert.ok(mic, 'recognizer must be listening');
    mic({ text, error });
    mic = undefined;
  }
  async function done() {
    assert.ok(speaker, 'TTS should be playing');
    speaker();
    speaker = undefined;
    await flush();
  }
  return {
    call, lines, turns, saves, opened, done,
    get listening() { return !!mic; },
    get checkIns() { return checkIns; },
    async begin() { void call.begin(); await flush(); await done(); },
    async tick(ms) { t.mock.timers.tick(ms); await flush(); },
    async say(text) { finishCapture(text); await flush(); },
    async type(text) { assert.equal(call.send(text), true); await flush(); },
    update: (event) => update(event),
    unmount() { cleanup(); cleanup = undefined; },
  };
}

test('the microphone waits for greeting and follow-up TTS completion', async (t) => {
  const s = setup(t);
  void s.call.begin();
  await flush();
  assert.deepEqual(s.lines, [script.dreamGreeting]);
  assert.equal(s.listening, false);
  await s.done();
  assert.equal(s.listening, true);
  await s.say('I walked into the forest.');
  await s.tick(4500);
  assert.equal(s.turns.length, 0);
  await s.tick(799);
  assert.equal(s.turns.length, 0);
  await s.tick(1);
  assert.equal(s.listening, false);
  assert.equal(s.lines.length, 2);
  await s.done();
  assert.equal(s.listening, true);
});

test('resuming after a 4 s pause cancels the deadline until the last final result', async (t) => {
  const s = setup(t);
  await s.begin();
  await s.say('I saw a forest.');
  assert.equal(s.listening, true);
  await s.tick(4000);
  s.update({ speechBegan: true });
  await s.tick(1800);
  assert.equal(s.turns.length, 0);
  s.update({ partialText: 'The trees' });
  await s.say('The trees glowed.');
  await s.tick(2200);
  await s.say(''); // A re-armed recognizer timing out is not a new utterance.
  await s.tick(3099);
  assert.equal(s.turns.length, 0);
  await s.tick(1);
  assert.deepEqual(s.turns, ['I saw a forest. The trees glowed.']);
});

for (const patienceMs of [3000, 6000]) {
  test('a partial result also resets the ' + patienceMs + ' ms preference', async (t) => {
    const s = setup(t, { patienceMs });
    await s.begin();
    await s.say('There was a tower.');
    await s.tick(patienceMs - 100);
    s.update({ partialText: 'It' });
    await s.tick(1200);
    assert.equal(s.turns.length, 0);
    await s.say('It vanished.');
    await s.tick(patienceMs + 799);
    assert.equal(s.turns.length, 0);
    await s.tick(1);
    assert.deepEqual(s.turns, ['There was a tower. It vanished.']);
  });
}

for (const cue of ['save it', "that's all", "I'm done", 'nothing else', "that's everything", 'stop', "I don't remember anything else"]) {
  test('immediate finish cue after buffered speech: ' + cue, async (t) => {
    let persist;
    const s = setup(t, { save: () => new Promise((resolve) => { persist = resolve; }) });
    await s.begin();
    await s.say('I saw the ocean');
    await s.say(cue);
    assert.equal(s.saves.length, 1);
    assert.equal(s.saves[0].transcript, 'I saw the ocean.');
    assert.equal(s.saves[0].analysis.map_biome, 'Ocean');
    assert.deepEqual(s.saves[0].messages.map(({ role }) => role), ['assistant', 'user', 'assistant']);
    analysis.parseDreamAnalysis(s.saves[0].analysis);
    assert.equal(s.listening, false);
    assert.equal(s.lines.length, 1);
    assert.equal(s.opened.length, 0);
    persist('persisted');
    await flush();
    assert.equal(s.lines.at(-1), closingLine);
    assert.equal(s.opened.length, 0);
    await s.done();
    await s.tick(10000);
    assert.deepEqual(s.opened, ['persisted']);
    assert.equal(s.saves.length, 1);
  });
}

test('only two short questions, even with a verbose hosted reply', async (t) => {
  const s = setup(t, { permission: false, reply: 'Interesting. Where? Who was there?' });
  await s.begin();
  assert.equal(s.listening, false);
  await s.type('I walked through a forest.');
  await s.done();
  await s.type('The trees shone.');
  await s.done();
  await s.type('Then came the stars.');
  assert.equal(s.saves[0].transcript, 'I walked through a forest.\n\nThe trees shone.\n\nThen came the stars.');
  const questions = s.lines.filter((line) => line.endsWith('?'));
  assert.equal(questions.length, 2);
  for (const question of questions) {
    assert.match(question, /^[^.!?]+\?$/);
    assert.ok(question.split(/\s+/).length <= 18);
  }
  assert.equal(s.lines.at(-1), closingLine);
});

test('a first turn with 40 words allows only the optional check-in', async (t) => {
  const s = setup(t);
  await s.begin();
  await s.say('one two three four five six seven eight nine ten '.repeat(4));
  await s.tick(5300);
  assert.deepEqual(s.lines, [script.dreamGreeting, vividQuestion]);
  await s.done();
  await s.say('I was happy.');
  await s.tick(5300);
  assert.equal(s.saves.length, 1);
  assert.match(s.saves[0].transcript, /I was happy\.$/);
  assert.equal(s.lines.at(-1), closingLine);
});

test('manual submit, pause, switching to text and Save & End keep all finalized words', async (t) => {
  const s = setup(t);
  await s.begin();
  await s.say('I saw a hill.');
  await s.call.toggleMute();
  await s.tick(10000);
  assert.equal(s.turns.length, 0);
  await s.call.toggleMute();
  assert.ok(s.call.send());
  await flush();
  assert.deepEqual(s.turns, ['I saw a hill.']);
  await s.done();
  await s.say('There were birds.');
  await s.call.switchToText();
  assert.ok(s.call.send('I felt calm.', true));
  assert.equal(s.call.send('Duplicate', true), false);
  await flush();
  assert.equal(s.saves[0].transcript, 'I saw a hill.\n\nThere were birds. I felt calm.');
});

test('failed storage never triggers a goodbye or navigation and supports retry', async (t) => {
  let calls = 0;
  const s = setup(t, { save: async () => {
    if (!calls++) throw new Error('Storage unavailable');
    return 'retry';
  } });
  await s.begin();
  await s.say('I saw a lake, that’s all.');
  assert.equal(s.lines.length, 1);
  assert.equal(s.opened.length, 0);
  assert.ok(s.call.send('', true));
  await flush();
  assert.equal(s.saves[1].transcript, 'I saw a lake.');
  await s.done();
  assert.deepEqual(s.opened, ['retry']);
});

test('no recall at the start records one check-in, never a fabricated dream', async (t) => {
  const s = setup(t);
  await s.begin();
  await s.say("I don't remember anything.");
  await s.call.checkIn();
  assert.equal(s.checkIns, 1);
  assert.equal(s.saves.length, 0);
});

test('leaving the screen cancels the re-armed mic and pending reply', async (t) => {
  const s = setup(t);
  await s.begin();
  await s.say('I wandered.');
  s.unmount();
  await s.tick(10000);
  assert.equal(s.listening, false);
  assert.equal(s.turns.length, 0);
  assert.equal(s.saves.length, 0);
});

test('a bus stop and quoted instructions remain dream details', () => {
  assert.equal(readDreamReply('I saw a bus stop.', false).finish, false);
  assert.equal(readDreamReply('A guide said, save it.', false).finish, false);
});

test('a short “yes” can still be followed by a detail during the patience window', async (t) => {
  const s = setup(t);
  await s.begin();
  await s.say('I flew over the hill.');
  await s.tick(5300);
  await s.done();
  await s.say('The air was cool.');
  await s.tick(5300);
  await s.done();
  await s.say('Yes');
  await s.tick(3000);
  assert.equal(s.saves.length, 0);
  await s.say('there was a bear.');
  await s.tick(5300);
  assert.match(s.saves[0].transcript, /Yes there was a bear\.$/);
});

test('No dream today works before answering the call and never opens the mic', async (t) => {
  const s = setup(t);
  await s.call.checkIn();
  assert.equal(s.checkIns, 1);
  assert.equal(s.listening, false);
  assert.equal(s.lines.length, 0);
});

test('cloud fallback keeps one recording across a pause and transcribes after the beat', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval', 'setTimeout'] });
  let power = -25, uploads = 0;
  const { captureCloudTurn } = load('src/features/call/wakeAudio.ts', {
    'expo-file-system': {},
    'expo-audio': { RecordingPresets: { HIGH_QUALITY: {} }, setAudioModeAsync: async () => {} },
    '../analysis': { transcribeDream: async () => {
      uploads++;
      return { transcript: 'There was a field. The sun was rising.' };
    } },
    './deviceSpeech': {},
  });
  const recorder = {
    uri: 'file://audio.m4a',
    prepareToRecordAsync: async () => {},
    record() {},
    getStatus: () => ({ isRecording: true, metering: power }),
    stop: async () => {},
  };
  const clip = captureCloudTurn(recorder, 5300, () => {}, () => {});
  await flush();
  t.mock.timers.tick(480);
  power = -80;
  t.mock.timers.tick(3960);
  await flush();
  assert.equal(uploads, 0);
  power = -25;
  t.mock.timers.tick(480);
  power = -80;
  t.mock.timers.tick(5299);
  await flush();
  assert.equal(uploads, 0);
  t.mock.timers.tick(120);
  const result = await clip.result;
  assert.equal(uploads, 1);
  assert.match(result.text, /sun was rising/);
});
