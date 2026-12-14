const { test } = require('node:test');
const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');
const { load } = require('./load.cjs');

const platform = { Platform: { OS: 'android' }, AppState: { currentState: 'active' } };
const wake = { date: 123, request: { identifier: 'call', content: { data: { url: 'yume://wake-call', ringtone: 'rain' } } } };
const unavailable = () => { throw new Error('Unavailable'); };
const rejected = async () => unavailable();

function boot(android, notifications) {
  return load('src/features/alarm/schedule.ts', {
    'react-native': platform,
    expo: { isRunningInExpoGo: () => false, requireOptionalNativeModule: () => android },
    'expo-notifications': notifications,
  });
}

test('Production Metro contains a failing package initializer without reporting a fatal startup error', async () => {
  const { readFileSync } = require('node:fs');
  const { dirname } = require('node:path');
  const vm = require('node:vm');
  const ts = require('typescript');
  const loader = require.resolve('@expo/cli/build/metro-require/require', {
    paths: [dirname(require.resolve('expo/package.json'))],
  });
  const fatal = [];
  const runtime = vm.createContext({
    __METRO_GLOBAL_PREFIX__: '', __DEV__: false, clearTimeout, setTimeout,
    ErrorUtils: { reportFatalError: error => fatal.push(error.message) },
  });
  runtime.global = runtime;
  vm.runInContext(readFileSync(loader, 'utf8'), runtime);
  function register(id, file) {
    const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    const factory = '(function (global, require, importDefault, importAll, module, exports) {\n' + outputText + '\n})';
    runtime.__d(vm.runInContext(factory, runtime), id, []);
  }
  let attempts = 0;
  runtime.__d(() => { attempts++; unavailable(); }, 'expo-notifications', []);
  runtime.__d((global, require, d, a, module) => { module.exports = platform; }, 'react-native', []);
  runtime.__d((global, require, d, a, module) => {
    module.exports = { isRunningInExpoGo: () => false, requireOptionalNativeModule: () => null };
  }, 'expo', []);
  register('./nativeNotifications', 'src/features/alarm/nativeNotifications.ts');
  register('schedule', 'src/features/alarm/schedule.ts');
  const service = runtime.__r('schedule');
  assert.equal(attempts, 0);
  const cleanup = service.listenForWakeCall(unavailable);
  await delay(5);
  cleanup();
  assert.equal(attempts, 1);
  assert.deepEqual(fatal, []);
});

test('Importing the alarm routes and unmounting before startup never touch notification bindings', async () => {
  const imports = [];
  const api = load('src/features/alarm/schedule.ts', {
    'react-native': platform,
    get expo() { imports.push('expo'); return unavailable(); },
    get 'expo-notifications'() { imports.push('notifications'); return unavailable(); },
  });
  assert.equal(api.getRingtonePreset().id, 'furin');
  const stop = api.listenForWakeCall(unavailable);
  stop();
  await delay(5);
  assert.deepEqual(imports, []);
  const cleanup = api.listenForWakeCall(unavailable);
  await delay(5);
  cleanup();
  assert.ok(imports.includes('notifications'));
  assert.equal(await api.requestWakePermissions(), false);
});

test('Null, incomplete, throwing and rejected providers do not break startup or teardown', async () => {
  for (const provider of [null, {}, new Proxy({}, { get: unavailable }), {
    addListener: unavailable, getAccess: unavailable, restoreIfNeeded: rejected,
    addNotificationReceivedListener: rejected, addNotificationResponseReceivedListener: unavailable,
    getLastNotificationResponse: rejected, setNotificationHandler: rejected,
    dismissAlert: unavailable, releaseWindow: rejected, reset: rejected,
  }]) {
    const api = boot(provider, provider);
    let deliveries = 0;
    const stop = api.listenForWakeCall(() => deliveries++);
    await delay(5);
    assert.equal(api.getAndroidWakeAlarmAccess(), null);
    api.dismissWakeAlarmAlert('native-wake:old');
    await api.releaseWakeAlarmWindow('native-wake:old');
    await api.resetWakeAlarms();
    stop();
    assert.equal(deliveries, 0);
  }
});

test('Native alarm events survive a failed notification provider and failed restore', async () => {
  let listener;
  const deliveries = [];
  const api = boot({
    addListener: (_, fn) => { listener = fn; return { remove: unavailable }; },
    restoreIfNeeded: rejected,
  }, null);
  const stop = api.listenForWakeCall((...args) => deliveries.push(args));
  await delay(5);
  listener(null);
  listener({ alarmId: 'native-wake:1', ringtone: 'koto' });
  stop();
  listener({ alarmId: 'native-wake:2', ringtone: 'rain' });
  assert.deepEqual(deliveries, [['koto', 'native-wake:1']]);
});

test('Initial notification is delivered once, malformed callbacks are ignored and teardown is isolated', async () => {
  let respond, receive, handle;
  const calls = [];
  const api = boot({ addListener: unavailable }, {
    addNotificationReceivedListener: fn => { receive = fn; return { remove: unavailable }; },
    addNotificationResponseReceivedListener: fn => { respond = fn; return { remove: () => calls.push('removed') }; },
    setNotificationHandler: handler => { handle = handler.handleNotification; },
    getLastNotificationResponse: () => ({ notification: wake }),
    clearLastNotificationResponse: unavailable,
  });
  const stop = api.listenForWakeCall((...args) => calls.push(args));
  await delay(5);
  receive(wake);
  respond({ notification: wake });
  respond(null);
  receive({ request: null });
  assert.equal((await handle(null)).shouldShowBanner, true);
  assert.equal((await handle(wake)).shouldShowBanner, false);
  stop();
  assert.equal((await handle(wake)).shouldShowBanner, true);
  assert.deepEqual(calls, [['rain', 'call'], 'removed']);
});

test('Explicit reset removes native alarms and wake notifications even with no readable journal', async () => {
  const removed = [];
  const other = { request: { identifier: 'other', content: { data: {} } } };
  const api = boot({ reset: async () => removed.push('native') }, {
    getAllScheduledNotificationsAsync: async () => [wake.request, other.request],
    cancelScheduledNotificationAsync: async id => removed.push('schedule ' + id),
    getPresentedNotificationsAsync: async () => [wake, other],
    dismissNotificationAsync: async id => removed.push('visible ' + id),
    getLastNotificationResponse: () => ({ notification: wake }),
    clearLastNotificationResponse: () => removed.push('response'),
  });
  await api.resetWakeAlarms();
  assert.deepEqual(removed.sort(), ['native', 'response', 'schedule call', 'visible call']);
});
