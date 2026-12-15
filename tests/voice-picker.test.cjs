const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Children } = require('react');
const { load } = require('./load.cjs');

const us = 'en-us-x-tpf-network';
const uk = 'en-gb-x-rjs-local';
const saved = 'en-us-x-tpf-local';
const flush = () => new Promise(resolve => setImmediate(resolve));

function elements(node) {
  if (!node?.props) return [];
  if (typeof node.type === 'function') return elements(node.type(node.props));
  return [node, ...Children.toArray(node.props.children).flatMap(elements)];
}

function text(node) {
  return elements(node).filter(item => item.type === 'Text').map(item => item.props.children).join(' ');
}

// Keep hook state across renders and run focus cleanup when the panel closes.
// The picker, catalog, and speech playback code all run as in the app.
function picker({ compact = false, voiceId = saved } = {}) {
  const prefs = { voiceId, pace: 'calm', patienceMs: 4500 };
  const slots = [], writes = [], playback = [];
  let cursor, focused, cleanup, nodes, discoveries = 0, finishStop;
  const { VoiceControls } = load('src/features/call/VoiceControls.tsx', {
    react: {
      useState(initial) {
        const index = cursor++;
        if (!(index in slots)) slots[index] = initial;
        return [slots[index], next => { slots[index] = next; }];
      },
      useRef(initial) { return slots[cursor++] ??= { current: initial }; },
      useCallback(fn, deps) {
        const index = cursor++, prev = slots[index];
        if (!prev || deps.some((value, i) => value !== prev.deps[i])) slots[index] = { fn, deps };
        return slots[index].fn;
      },
    },
    'expo-router': { useFocusEffect(fn) {
      if (fn !== focused) { cleanup?.(); focused = fn; cleanup = fn(); }
    } },
    'react-native': {
      Platform: { OS: 'android' }, StyleSheet: { create: styles => styles },
      View: 'View', Pressable: 'Pressable', Text: 'Text',
    },
    '../../ui/icons': new Proxy({}, { get: (_, name) => name }),
    '../../ui/primitives': { pageText: {}, Action: 'Action' },
    '../analysis': { isDreamCloudEnabled: true },
    './voicePreferences': {
      useVoicePreferences: () => prefs, getVoicePreferences: () => prefs,
      updateVoicePreferences(change) { writes.push(change); Object.assign(prefs, change); },
    },
    'expo-audio': { setAudioModeAsync() {}, setIsAudioActiveAsync() {} },
    'expo-speech': {
      async getAvailableVoicesAsync() {
        discoveries++;
        return [us, uk, saved, 'en-ie-x-zzz-network'].map(identifier => ({
          identifier, name: identifier, language: identifier.slice(0, 5), quality: 'Default',
        }));
      },
      speak(_, options) { playback.push(options.voice); options.onStart(); },
      stop() { playback.push('stop'); return new Promise(resolve => { finishStop = resolve; }); },
    },
  });

  function render() {
    cursor = 0;
    nodes = elements(VoiceControls({ compact }));
    const display = nodes.flatMap(({ type, props }) => [
      type === 'Text' && props.children, props.label, props.accessibilityLabel, props.accessibilityHint,
    ]).filter(Boolean).join(' ');
    assert.doesNotMatch(display, /en[-_][a-z]{2}\b|-network|-local|yume:cloud/i);
    return display;
  }
  function control(label) {
    const button = nodes.find(node => node.type === 'Pressable' &&
      label.test(node.props.accessibilityLabel ?? text(node)));
    assert.ok(button, 'Missing control ' + label);
    return button;
  }
  return {
    render, control, writes, playback, discoveries: () => discoveries, finishStop: () => finishStop(),
    async press(label) { control(label).props.onPress(); render(); await flush(); return render(); },
    async mount() { render(); await flush(); return render(); },
  };
}

test('settings show a checked recommendation, gender filters and an independent saved choice', async () => {
  const ui = picker({ voiceId: null });
  const list = await ui.mount();
  assert.match(list, /Recommended/);
  assert.match(list, /English · Irish Accent/);
  const selected = ui.control(/Female, English · US Accent, Recommended/);
  assert.equal(selected.props.accessibilityState.checked, true);
  assert.ok(elements(selected).some(node => node.type === 'Check'));
  assert.doesNotMatch(await ui.press(/^Female$/), /UK Accent|Irish Accent|Cloud voice/);
  assert.doesNotMatch(await ui.press(/^Male$/), /US Accent|Irish Accent|Cloud voice/);
  await ui.press(/Male, English · UK Accent/);
  assert.deepEqual(ui.writes, [{ voiceId: uk }]);
  assert.match(await ui.press(/^All$/), /Recommended/);
  assert.equal(ui.control(/Male, English · UK Accent/).props.accessibilityState.checked, true);
  assert.equal(ui.control(/Recommended/).props.accessibilityState.checked, false);
  assert.match(await ui.press(/^Voice & Pacing/), /· Male/);
});

test('compact onboarding keeps the saved ID private and only discovers voices on demand', async () => {
  const ui = picker({ compact: true });
  assert.match(await ui.mount(), /Preview Voice/);
  assert.equal(ui.discoveries(), 0);
  assert.match(await ui.press(/^Morning voice/), /English · US Accent/);
  assert.equal(ui.discoveries(), 1);
  const collapsed = await ui.press(/Male, English · UK Accent/);
  assert.match(collapsed, /· Male/);
  assert.doesNotMatch(collapsed, /Filter voices|Pause Patience|Speaking Pace/);
  assert.deepEqual(ui.writes, [{ voiceId: uk }]);
});

test('44-point preview switches wait for native stop and never change the saved voice', async () => {
  const ui = picker();
  await ui.mount();
  const style = Object.assign({}, ...[ui.control(/^Preview .*· Male$/).props.style].flat());
  assert.deepEqual([style.width, style.height], [44, 44]);
  await ui.press(/^Preview .*· Male$/);
  await ui.press(/^Preview .*· Female$/);
  assert.deepEqual(ui.playback, [uk, 'stop']);
  ui.finishStop();
  await flush();
  assert.deepEqual(ui.playback, [uk, 'stop', us]);
  await ui.press(/^Stop preview of .*· Female$/);
  ui.finishStop();
  await flush();
  assert.deepEqual(ui.playback, [uk, 'stop', us, 'stop']);
  assert.deepEqual(ui.writes, []);
});

test('pace and pause controls still persist their original values', async () => {
  const ui = picker();
  await ui.mount();
  for (const label of [/^Normal$/, /^Calm$/, /^3s$/, /^4\.5s$/, /^6s$/]) {
    await ui.press(label);
    assert.equal(ui.control(label).props.accessibilityState.checked, true);
  }
  assert.deepEqual(ui.writes, [
    { pace: 'normal' }, { pace: 'calm' }, { patienceMs: 3000 }, { patienceMs: 4500 }, { patienceMs: 6000 },
  ]);
});
