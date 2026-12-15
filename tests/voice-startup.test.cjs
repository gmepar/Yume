const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Children } = require('react');
const { load } = require('./load.cjs');

const flush = () => new Promise((resolve) => setImmediate(resolve));
const defaults = { voiceId: null, patienceMs: 4500, pace: 'calm' };
const storageModule = '@react-native-async-storage/async-storage';
const missing = () => { throw new Error('Native module unavailable'); };
const rejected = async () => { throw new Error('Native request failed'); };
const native = {
  Platform: { OS: 'android' }, StyleSheet: { create: (s) => s },
  Text: 'Text', View: 'View', Modal: 'Modal', Pressable: 'Pressable',
  AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) },
};
const hooks = {
  useCallback: fn => fn, useRef: current => ({ current }), useEffect: fn => fn(),
  useState: value => [typeof value === 'function' ? value() : value, () => {}],
};

function find(element, match) {
  if (!element?.props) return;
  if (match(element)) return element;
  for (const child of Children.toArray(element.props.children)) {
    const found = find(child, match);
    if (found) return found;
  }
}

function throwOnNativeImport(mocks) {
  const lookups = [];
  for (const name of ['expo', 'expo-speech', 'expo-audio', 'expo-file-system', storageModule]) {
    Object.defineProperty(mocks, name, { get() { lookups.push(name); return missing(); } });
  }
  return lookups;
}

test('fresh Rest waits for hydration, shows onboarding with real voice controls, and skips without TTS or permissions', async () => {
  const state = {
    hydrated: false,
    setupComplete: false,
    alarm: { hour: 7, minute: 0 },
    completeSetup: async () => { state.setupComplete = true; },
  };
  const icons = new Proxy({}, { get: (_, key) => key });
  const mocks = {
    react: hooks,
    'react-native': native,
    'react-native-safe-area-context': { SafeAreaProvider: 'Provider', SafeAreaView: 'SafeArea' },
    'expo-router': { usePathname: () => '/', useFocusEffect: effect => effect() },
    '../features/alarm/schedule': { requestWakePermissions: missing },
    '../features/alarm/saveWakeAlarm': { saveWakeAlarm: missing },
    '../store/useYumeStore': { useYumeStore: Object.assign(select => select(state), { getState: () => state }) },
    '../ui/Brand': { Brand: 'Brand' }, '../ui/icons': icons, '../../ui/icons': icons,
    '../analysis': { isDreamCloudEnabled: false },
    './voicePreferences': { useVoicePreferences: () => defaults },
  };
  const lookups = throwOnNativeImport(mocks);
  const { FirstLaunch } = load('src/components/FirstLaunch.tsx', mocks);
  assert.equal(FirstLaunch(), null);
  state.hydrated = true;
  const setup = FirstLaunch();
  const page = setup.type(setup.props);
  const controls = find(page, item => item.type.name === 'VoiceControls');
  const voice = controls.type(controls.props);
  assert.ok(find(voice, item => item.props.label === 'Preview Voice'));
  const skip = find(page, item => item.type === 'Pressable' && item.props.children.props.children === 'Skip setup');
  skip.props.onPress();
  await flush();
  assert.equal(state.setupComplete, true);
  assert.equal(FirstLaunch(), null);
  assert.deepEqual(lookups, []);
});

test('importing call routes and rendering the idle call never binds a voice, audio, file or storage module', () => {
  const mocks = { react: hooks, 'react-native': native, '../analysis': {} };
  const lookups = throwOnNativeImport(mocks);
  const { useWakeConversation } = load('src/features/call/useWakeConversation.ts', mocks);
  const { useIncomingRingtone } = load('src/features/call/useIncomingRingtone.ts', mocks);
  assert.equal(useWakeConversation({}).phase, 'idle');
  useIncomingRingtone(1, false);
  assert.deepEqual(lookups, []);
});

test('alarm and recording routes defer audio and a missing player leaves the dream readable', () => {
  const icons = new Proxy({}, { get: (_, key) => key });
  const mocks = {
    react: hooks, 'react-native': native,
    'react-native-safe-area-context': {},
    'expo-router': { useFocusEffect: fn => fn(), useRouter: () => ({}) },
    '../src/features/alarm/AlarmAccessBanner': { AlarmAccessBanner: 'AlarmAccessBanner' },
    '../src/features/alarm/saveWakeAlarm': {},
    '../src/features/alarm/schedule': { ringtonePresets: [{ id: 'test', label: 'Test' }] },
    '../src/features/alarm/WeekdayPills': { WeekdayPills: 'WeekdayPills' },
    '../src/store/useYumeStore': {
      useYumeStore: select => select({ hydrated: true, alarm: { hour: 7, minute: 0, weekdays: [] } }),
    },
    '../src/ui/StackPage': { StackPage: 'StackPage' },
    '../src/ui/icons': icons, '../../ui/icons': icons,
    '../alarm/assets/morning_rain.wav': 10,
  };
  const lookups = throwOnNativeImport(mocks);
  const alarm = load('app/alarm.tsx', mocks).default();
  const editor = alarm.props.children;
  const page = editor.type(editor.props);
  const preview = find(page, node => node.props.accessibilityLabel === 'Preview Test');
  const { RecordingPlayer } = load('src/features/journal/RecordingPlayer.tsx', mocks);
  assert.equal(RecordingPlayer({ clips: [] }), null);
  const row = RecordingPlayer({ clips: ['file:///voice.wav'] });
  const clip = find(row, node => node.type.name === 'ClipPlayer');
  assert.deepEqual(lookups, []);
  preview.props.onPress();
  assert.deepEqual(lookups, ['expo-audio']);
  assert.ok(clip.type(clip.props));
  assert.deepEqual(lookups, ['expo-audio', 'expo-audio']);
});

test('missing native packages keep speech, ringtone, permissions, recording and settings safe on demand', async () => {
  const mocks = { react: hooks, 'react-native': native, '../analysis': {} };
  throwOnNativeImport(mocks);
  const prefs = load('src/features/call/voicePreferences.ts', mocks);
  await prefs.initializeVoicePreferences();
  assert.deepEqual(prefs.getVoicePreferences(), defaults);
  await prefs.updateVoicePreferences({ pace: 'normal' });
  assert.equal(prefs.getVoicePreferences().pace, 'normal');
  await prefs.resetVoicePreferences();
  assert.deepEqual(prefs.getVoicePreferences(), defaults);
  const audio = load('src/features/call/nativeAudio.ts', mocks);
  assert.equal(await audio.requestMicrophone(), false);
  await audio.setPlaybackMode();
  const wake = load('src/features/call/wakeAudio.ts', mocks);
  assert.equal(wake.createCloudRecorder(), undefined);
  assert.equal((await wake.captureCloudTurn(undefined, 5300, () => {}, () => {}).result).error, 'unavailable');
  assert.equal((await wake.captureDeviceTurn(() => {}).result).text, '');
  const speech = load('src/features/call/speech.ts', mocks);
  assert.deepEqual(await speech.warmDeviceVoice(), []);
  assert.equal(await speech.createCallVoice(false).speak('Hello'), false);
  load('src/features/call/useIncomingRingtone.ts', mocks).useIncomingRingtone(1, true).current();
});

for (const [condition, fail] of [['throws', missing], ['rejects', rejected], ['returns null', () => null]]) {
  test('voice selection and capture gracefully fall back when the native service ' + condition, async () => {
    const mocks = {
      react: hooks, 'react-native': native,
      expo: { requireOptionalNativeModule: () => ({ isAvailable: fail, listen: fail, stop: fail, cancel: fail, addListener: missing }) },
      'expo-audio': { AudioModule: { requestRecordingPermissionsAsync: fail }, setIsAudioActiveAsync: fail,
        setAudioModeAsync: fail, createAudioPlayer: missing },
      'expo-speech': { getAvailableVoicesAsync: fail, speak: condition === 'returns null' ? missing : fail },
      '../analysis': { synthesizeDreamSpeech: async () => 'file:///voice.wav' },
      'expo-file-system': {},
    };
    const audio = load('src/features/call/nativeAudio.ts', mocks);
    assert.equal(await audio.requestMicrophone(), false);
    await audio.setPlaybackMode();
    const speech = load('src/features/call/speech.ts', mocks);
    assert.deepEqual(await speech.warmDeviceVoice(), []);
    const voice = speech.createCallVoice(true);
    assert.equal(await voice.speak('Good morning.'), false);
    voice.close();
    const device = load('src/features/call/deviceSpeech.ts', mocks);
    assert.equal(await device.isDeviceSpeechAvailable(), false);
    assert.equal((await device.listenForDeviceSpeech()).text, '');
    await device.stopDeviceSpeech();
    await device.cancelDeviceSpeech();
    device.observeDeviceSpeech(() => {}).remove();
  });
}

test('a malformed voice record cannot reach the picker or discard valid English voices', async () => {
  const valid = { name: 'Eng', identifier: 'eng', language: 'en' };
  const speech = load('src/features/call/speech.ts', {
    'react-native': native, '../analysis': {},
    'expo-speech': { getAvailableVoicesAsync: async () => [null, {}, { ...valid, name: {} }, valid] },
  });
  assert.deepEqual((await speech.warmDeviceVoice()).map(item => item.device), [valid]);
});

test('old, unreadable and corrupt voice settings load validated values without rewriting storage', async () => {
  const saved = { voiceId: 'eng', pace: 'normal', patienceMs: 6000 };
  for (const [raw, expected] of [
    [null, defaults], ['{broken', defaults], ['null', defaults],
    [JSON.stringify({ state: saved, version: 0 }), saved],
    [JSON.stringify(saved), saved],
    [JSON.stringify({ state: { voiceId: {}, patienceMs: -1, pace: 'normal' } }), { ...defaults, pace: 'normal' }],
    [rejected, defaults],
  ]) {
    let reads = 0, writes = 0;
    const prefs = load('src/features/call/voicePreferences.ts', {
      [storageModule]: { default: {
        getItem: async () => { reads++; return typeof raw === 'function' ? raw() : raw; },
        setItem: async () => { writes++; },
      } },
    });
    assert.equal(reads, 0);
    await Promise.all([prefs.initializeVoicePreferences(), prefs.initializeVoicePreferences()]);
    assert.equal(reads, 1);
    assert.equal(writes, 0);
    assert.deepEqual(prefs.getVoicePreferences(), expected);
  }
});

test('reset wins over late reads and queued preference writes', async () => {
  const events = [];
  let resolve;
  const prefs = load('src/features/call/voicePreferences.ts', {
    [storageModule]: { default: {
      getItem: () => new Promise(done => { resolve = done; }),
      setItem: async (_, json) => events.push(JSON.parse(json).state.pace),
      removeItem: async key => events.push(key),
    } },
  });
  const loaded = prefs.initializeVoicePreferences();
  const changed = prefs.updateVoicePreferences({ pace: 'normal' });
  await prefs.resetVoicePreferences();
  resolve(JSON.stringify({ state: { voiceId: 'stale' } }));
  await Promise.all([loaded, changed]);
  assert.deepEqual(events, ['normal', 'yume-voice-v1']);
  assert.deepEqual(prefs.getVoicePreferences(), defaults);
});
