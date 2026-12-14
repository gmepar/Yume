const { test } = require('node:test');
const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');
const { Children } = require('react');
const { load } = require('./load.cjs');

const native = {
  Platform: { OS: 'android' }, StyleSheet: { create: styles => styles },
  ScrollView: 'ScrollView', View: 'View', Pressable: 'Pressable', Text: 'Text',
};

function descendants(element) {
  return element?.props ? [element, ...Children.toArray(element.props.children).flatMap(descendants)] : [];
}

function recovery(onReset) {
  let confirmation;
  let recovered = 0;
  const { StartupBoundary } = load('src/startup/StartupBoundary.tsx', {
    'react-native': { ...native, Alert: { alert: (...args) => { confirmation = args[2]; } } },
  });
  const boundary = new StartupBoundary({ children: 'App', onRecovery: () => recovered++, onReset });
  boundary.setState = patch => Object.assign(boundary.state, patch);
  assert.equal(boundary.render(), 'App');
  boundary.setState(StartupBoundary.getDerivedStateFromError(new Error('Invalid hook call')));
  boundary.componentDidCatch();
  assert.equal(recovered, 1);
  const elements = () => descendants(boundary.render());
  const text = () => elements().filter(node => node.type === 'Text').map(node => node.props.children).join(' ');
  function press(title) {
    const button = elements().find(node => node.type === 'Pressable' && node.props.children.props.children === title);
    assert.ok(button, title);
    button.props.onPress();
  }
  return { boundary, press, text, confirm: () => confirmation.find(button => button.style === 'destructive').onPress() };
}

test('Root render failure shows recovery, hides technical details and permits a nondestructive retry', () => {
  const view = recovery(assert.fail);
  assert.match(view.text(), /Reset Local State & Reload/);
  assert.doesNotMatch(view.text(), /Invalid hook call/);
  view.press('Show technical details');
  assert.match(view.text(), /Invalid hook call/);
  view.press('Hide technical details');
  assert.doesNotMatch(view.text(), /Invalid hook call/);
  view.press('Try again');
  assert.equal(view.boundary.render(), 'App');
});

test('Local reset requires confirmation and failed cleanup stays on the recovery screen', async () => {
  let attempts = 0;
  const view = recovery(async () => { if (++attempts === 1) throw new Error('Unavailable storage'); });
  view.press('Reset Local State & Reload');
  assert.equal(attempts, 0);
  view.confirm();
  await delay(0);
  assert.match(view.text(), /Unavailable storage/);
  view.press('Reset Local State & Reload');
  view.confirm();
  await delay(0);
  assert.equal(view.boundary.render(), 'App');
});

test('Splash exceptions, rejected bindings and unresolved startup work are contained', async () => {
  const fail = () => { throw new Error('No splash provider'); };
  for (const action of [fail, async () => fail()]) {
    let hides = 0;
    const { holdSplash, hideSplash, withDeadline } = load('src/startup/boot.ts', {
      'expo-router': { SplashScreen: { preventAutoHideAsync: action, hideAsync: action, hide: () => { hides++; } } },
      'react-native': native,
    });
    holdSplash();
    hideSplash();
    await assert.rejects(withDeadline(new Promise(() => {}), 5, 'Expired'), /Expired/);
    assert.equal(hides, 1);
  }
});

test('A broken font package selects Android system fonts without blocking launch', async () => {
  const theme = load('src/theme/tokens.ts', { 'react-native': native });
  const { prepareFonts } = load('src/startup/boot.ts', {
    'expo-router': {}, '../theme/tokens': theme,
    get 'expo-font'() { throw new Error('Font module missing'); },
  });
  await prepareFonts();
  assert.equal(theme.typography.body.fontFamily, 'sans-serif');
  assert.equal(theme.typography.screenTitle.fontFamily, 'serif');
});

test('Cold start defers alarm listening until the mounted navigator is ready and ignores duplicate deliveries', async () => {
  let ready = false, stateChanged, fire, stops = 0;
  const effects = [];
  const pushes = [];
  const root = load('app/_layout.tsx', {
    react: { ...require('react'), useEffect: effect => effects.push(effect), useRef: current => ({ current }), useState: value => [value === false ? true : undefined] },
    'react-native': native, 'react-native-gesture-handler': { GestureHandlerRootView: 'GestureRoot' },
    expo: {}, 'expo-status-bar': { StatusBar: 'StatusBar' },
    'expo-router': {
      Stack: Object.assign(() => null, { Screen: 'Screen' }),
      useNavigationContainerRef: () => ({
        isReady: () => ready, addListener: (_, callback) => { stateChanged = callback; return () => {}; },
      }),
      useRouter: () => ({ push: route => pushes.push(route) }), usePathname: () => '/',
    },
    '../src/features/alarm/schedule': { listenForWakeCall: callback => { fire = callback; return () => stops++; } },
    '../src/store/useYumeStore': {}, '../src/features/call/voicePreferences': {},
  }).default();
  const app = root.props.children.props.children;
  const routes = app.type();
  const listener = descendants(routes).find(node => node.type.name === 'WakeNotifications');
  listener.type();
  const cleanup = effects.at(-1)();
  await delay(5);
  assert.equal(fire, undefined);
  ready = true;
  stateChanged();
  ready = false;
  fire('koto');
  assert.deepEqual(pushes, []);
  ready = true;
  fire('koto', 'wake');
  fire('koto', 'wake');
  assert.deepEqual(pushes, [{ pathname: '/wake-call', params: { ringtone: 'koto', alarmId: 'wake' } }]);
  cleanup();
  assert.equal(stops, 1);
});
