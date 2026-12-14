const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load.cjs');

const wake = { enabled: true, hour: 6, minute: 7, weekdays: [1, 4], ringtone: 'furin' };

function scheduler({ native = true, granted = true } = {}) {
  const calls = [];
  const android = {
    scheduleWeekly: async (...args) => { calls.push(['weekly', ...args]); return 'native-wake:new'; },
    scheduleSnooze: async (...args) => { calls.push(['snooze', ...args]); return 'native-wake:snooze'; },
    cancel: async id => { calls.push(['cancel', id]); },
  };
  const notifications = {
    setNotificationHandler() {},
    AndroidImportance: { HIGH: 6, NONE: 2 },
    AndroidNotificationVisibility: { PUBLIC: 1 },
    AndroidAudioUsage: { ALARM: 4 },
    AndroidAudioContentType: { MUSIC: 3 },
    AndroidNotificationPriority: { HIGH: 'high' },
    SchedulableTriggerInputTypes: { WEEKLY: 'weekly' },
    setNotificationChannelAsync: async (id, channel) => { calls.push(['channel', id, channel]); return channel; },
    getPermissionsAsync: async () => ({ granted, canAskAgain: false }),
    scheduleNotificationAsync: async request => { calls.push(['notification', request]); return 'id-' + request.trigger.weekday; },
    cancelScheduledNotificationAsync: async id => { calls.push(['cancel', id]); },
  };
  const assets = ['furin_wind_chime', 'temple_bell', 'morning_rain', 'koto_strings', 'bamboo_water'];
  const api = load('src/features/alarm/schedule.ts', {
    expo: { isRunningInExpoGo: () => false, requireOptionalNativeModule: () => native ? android : null },
    'expo-notifications': notifications,
    'react-native': { Platform: { OS: 'android' } },
    ...Object.fromEntries(assets.map((name, index) => ['./assets/' + name + '.wav', index])),
  });
  return { api, calls };
}

test('Alarm picker parses midnight and exact minutes, rejecting empty or out-of-range fields', () => {
  const { formatWakeTime, parseWakeTime } = load('src/features/alarm/WakeTimePicker.tsx', {
    'react-native': { StyleSheet: { create: value => value } },
    '../../ui/icons': {},
  });
  assert.deepEqual(formatWakeTime(wake), { hour: '06', minute: '07' });
  assert.deepEqual(parseWakeTime({ hour: '00', minute: '00' }), { hour: 0, minute: 0 });
  assert.deepEqual(parseWakeTime({ hour: '23', minute: '59' }), { hour: 23, minute: 59 });
  for (const [hour, minute] of [['', '20'], ['00', ''], ['24', '00'], ['11', '60'], ['-1', '10']]) {
    assert.equal(parseWakeTime({ hour, minute }), null);
  }
});

test('Weekly wake-up and snooze use matching Android channels and alert preferences', async () => {
  for (const chime of [true, false]) for (const vibrate of [true, false]) {
    const { api, calls } = scheduler();
    const values = { ...wake, chime, vibrate };
    assert.deepEqual(await api.scheduleWakeAlarm(values), ['native-wake:new']);
    assert.equal(await api.scheduleSnooze(wake.ringtone, api.SNOOZE_MINUTES, values), 'native-wake:snooze');
    const channel = calls[0][2];
    assert.equal(channel.sound, chime ? 'furin_wind_chime.wav' : null);
    assert.equal(channel.enableVibrate, vibrate);
    assert.equal(!!channel.vibrationPattern, vibrate);
    assert.equal(calls[0][1], 'yume-wake-' + (chime ? 'furin' : 'silent') + (vibrate ? '' : '-still'));
    assert.deepEqual(calls[1], ['weekly', 6, 7, [1, 4], 'furin', 'furin_wind_chime.wav', chime, vibrate]);
    assert.deepEqual(calls[2], calls[0]);
    assert.deepEqual(calls[3], ['snooze', 9, 'furin', 'furin_wind_chime.wav', chime, vibrate]);
  }
});

test('Bad recurrence or denied notifications never arm an alarm', async () => {
  const { api, calls } = scheduler({ granted: false });
  await assert.rejects(api.scheduleWakeAlarm({ ...wake, weekdays: [] }), /wake-up day/);
  await assert.rejects(api.scheduleWakeAlarm({ ...wake, minute: 60 }), /00:00/);
  assert.equal(calls.length, 0);
  await assert.rejects(api.scheduleWakeAlarm(wake), /Allow notifications/);
  assert.deepEqual(calls.map(call => call[0]), ['channel']);
});

test('Fallback uses one trigger per unique weekday and preserves silent settings', async () => {
  const { api, calls } = scheduler({ native: false });
  assert.equal(api.getAndroidWakeAlarmAccess(), null);
  const ids = await api.scheduleWakeAlarm({ ...wake, weekdays: [0, 0, 6], chime: false, vibrate: false });
  assert.deepEqual(ids, ['id-1', 'id-7']);
  assert.equal(calls[1][1].content.sound, false);
  assert.deepEqual(calls[1][1].content.vibrate, []);
  await api.cancelWakeAlarm(ids);
  assert.deepEqual(calls.slice(-2), [['cancel', 'id-1'], ['cancel', 'id-7']]);
});

test('Alarm edit keeps the previous schedule until replacement and local persistence succeed', async () => {
  for (const failure of ['schedule', 'persist', 'cancel', null]) {
    const previous = { ...wake, minute: 1, notificationIds: ['old'] };
    const actions = [];
    const store = {
      alarm: previous,
      async setAlarm(alarm) {
        this.alarm = alarm;
        actions.push('persist ' + alarm.notificationIds[0]);
        if (failure === 'persist' && alarm !== previous) throw new Error('persist');
      },
    };
    const { saveWakeAlarm } = load('src/features/alarm/saveWakeAlarm.ts', {
      '../../store/useYumeStore': { useYumeStore: { getState: () => store } },
      './schedule': {
        async scheduleWakeAlarm() {
          actions.push('schedule');
          if (failure === 'schedule') throw new Error('schedule');
          return ['new'];
        },
        async cancelWakeAlarm(ids) {
          if (!ids.length) return;
          actions.push('cancel ' + ids[0]);
          if (failure === 'cancel' && ids[0] === 'old') throw new Error('cancel');
        },
      },
    });
    if (failure) {
      await assert.rejects(saveWakeAlarm(wake), { message: failure });
      assert.equal(store.alarm, previous);
      if (failure !== 'cancel') assert.equal(actions.includes('cancel old'), false);
      if (failure !== 'schedule') assert.deepEqual(actions.slice(-2), ['cancel new', 'persist old']);
    } else {
      await saveWakeAlarm(wake);
      assert.deepEqual(actions, ['schedule', 'persist new', 'cancel old']);
      assert.deepEqual(store.alarm, { ...wake, notificationIds: ['new'] });
    }
  }
});
