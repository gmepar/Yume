import type { Notification, NotificationContentInput, NotificationResponse } from 'expo-notifications';
import { AppState, Linking, Platform } from 'react-native';

export type RingtoneId = 'furin' | 'temple' | 'rain' | 'koto' | 'bamboo';

type RingtonePreset = {
  id: RingtoneId;
  label: string;
  description: string;
  sound: string;
  source: number;
};

export const ringtonePresets = [
  {
    id: 'furin',
    label: 'Furin Wind Chime',
    description: 'Light glass chimes drifting on a breeze',
    sound: 'furin_wind_chime.wav',
    get source(): number { return require('./assets/furin_wind_chime.wav'); },
  },
  {
    id: 'temple',
    label: 'Temple Bell',
    description: 'A low bell with a long, quiet resonance',
    sound: 'temple_bell.wav',
    get source(): number { return require('./assets/temple_bell.wav'); },
  },
  {
    id: 'rain',
    label: 'Morning Rain',
    description: 'Soft raindrops and the hush of a garden',
    sound: 'morning_rain.wav',
    get source(): number { return require('./assets/morning_rain.wav'); },
  },
  {
    id: 'koto',
    label: 'Koto Strings',
    description: 'A gently plucked morning melody',
    sound: 'koto_strings.wav',
    get source(): number { return require('./assets/koto_strings.wav'); },
  },
  {
    id: 'bamboo',
    label: 'Bamboo Water',
    description: 'Flowing water and a hollow bamboo knock',
    sound: 'bamboo_water.wav',
    get source(): number { return require('./assets/bamboo_water.wav'); },
  },
] as const satisfies readonly RingtonePreset[];

export function getRingtonePreset(ringtone?: string) {
  return ringtonePresets.find((preset) => preset.id === ringtone) ?? ringtonePresets[0];
}

export const SNOOZE_MINUTES = 9;

const WAKE_URL = 'yume://wake-call';
const SNOOZE_ID = 'yume-wake-snooze';
const ANDROID_ALARM_PREFIX = 'native-wake:';

type AndroidAlarmAccess = { exact: boolean; fullScreen: boolean };
type AndroidAlarmEvent = { ringtone: RingtoneId; alarmId: string };
type AndroidAlarmModule = {
  addListener: (name: 'onAlarm', listener: (event: AndroidAlarmEvent) => void) => { remove: () => void };
  getAccess: () => AndroidAlarmAccess | null;
  restoreIfNeeded: () => Promise<void>;
  reset: () => Promise<void>;
  openSettings: (kind: keyof AndroidAlarmAccess) => Promise<void>;
  scheduleWeekly: (hour: number, minute: number, weekdays: readonly number[], ringtone: RingtoneId, sound: string, chime: boolean, vibrate: boolean) => Promise<string>;
  scheduleSnooze: (minutes: number, ringtone: RingtoneId, sound: string, chime: boolean, vibrate: boolean) => Promise<string>;
  cancel: (id: string) => Promise<void>;
  dismissAlert: (id: string) => void;
  releaseWindow: (id: string) => Promise<void>;
};

async function notifications() {
  const service = await (require('./nativeNotifications') as typeof import('./nativeNotifications')).service;
  if (!service) throw new Error('Notifications are unavailable on this device.');
  return service;
}

function isExpoGo() {
  try {
    return (require('expo') as typeof import('expo')).isRunningInExpoGo();
  } catch {
    return false;
  }
}

function getAndroidAlarm() {
  try {
    if (Platform.OS !== 'android' || isExpoGo()) return null;
    return (require('expo') as typeof import('expo')).requireOptionalNativeModule<AndroidAlarmModule>('YumeWakeAlarm');
  } catch {
    return null;
  }
}

// Only for optional delivery, cleanup and recovery. Scheduling errors must reach the editor.
async function bestEffort<T>(work: () => T | Promise<T>) {
  try { return await work(); }
  catch { return undefined; }
}

export function getAndroidWakeAlarmAccess() {
  try {
    const access = getAndroidAlarm()?.getAccess();
    return typeof access?.exact === 'boolean' && typeof access.fullScreen === 'boolean' ? access : null;
  } catch {
    return null;
  }
}

export async function openAndroidWakeAlarmSettings(kind: keyof AndroidAlarmAccess) {
  const androidAlarm = getAndroidAlarm();
  if (!androidAlarm) return false;
  try {
    await androidAlarm.openSettings(kind);
    return true;
  } catch {
    return await bestEffort(async () => { await Linking.openSettings(); return true; }) ?? false;
  }
}

export function dismissWakeAlarmAlert(alarmId?: string) {
  if (typeof alarmId !== 'string' || !alarmId) return;
  void bestEffort(async () => alarmId.startsWith(ANDROID_ALARM_PREFIX)
    ? getAndroidAlarm()?.dismissAlert(alarmId)
    : (await notifications()).dismissNotificationAsync(alarmId));
}

export async function releaseWakeAlarmWindow(alarmId?: string) {
  if (typeof alarmId === 'string' && alarmId.startsWith(ANDROID_ALARM_PREFIX)) {
    await bestEffort(() => getAndroidAlarm()?.releaseWindow(alarmId));
  }
}

type AlertPreferences = { chime?: boolean; vibrate?: boolean };

type AlarmSchedule = AlertPreferences & {
  hour: number;
  minute: number;
  /** JavaScript weekday indexes, with Sunday at zero. */
  weekdays: readonly number[];
  ringtone: RingtoneId;
};

function isWakeNotification(notification: Notification) {
  return notification?.request?.content?.data?.url === WAKE_URL && typeof notification.request.identifier === 'string';
}

const vibrationPattern = [0, 250, 180, 250, 600, 250, 180, 250];

async function prepareChannel(ringtone: RingtoneId, { chime = true, vibrate = true }: AlertPreferences) {
  const Notifications = await notifications();
  const preview = isExpoGo();
  const preset = getRingtonePreset(ringtone);
  // Android fixes a channel's sound and vibration at creation. Keep this ID in sync with WakeAlarmModule.
  const tone = chime ? (preview ? 'preview' : preset.id) : 'silent';
  const channelId = `yume-wake-${tone}${vibrate ? '' : '-still'}`;
  const sound = chime ? (preview ? 'default' : preset.sound) : null;

  if (Platform.OS === 'android') {
    const channel = await Notifications.setNotificationChannelAsync(channelId, {
      name: `Yume · ${chime ? preset.label : 'Silent'}${vibrate ? '' : ' · No vibration'}`,
      importance: Notifications.AndroidImportance.HIGH,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      sound,
      enableVibrate: vibrate,
      vibrationPattern: vibrate ? vibrationPattern : null,
      audioAttributes: {
        usage: Notifications.AndroidAudioUsage.ALARM,
        contentType: Notifications.AndroidAudioContentType.MUSIC,
      },
    });
    if (channel?.importance === Notifications.AndroidImportance.NONE) {
      throw new Error('Enable this alarm in Yume’s notification settings to receive wake-up calls.');
    }
  }
  return { channelId, preset, sound, vibrate, preview, Notifications };
}

async function ensurePermission(Notifications: typeof import('expo-notifications')) {
  let permission = await Notifications.getPermissionsAsync();
  if (!permission?.granted && permission?.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true },
    });
  }

  return permission?.granted === true;
}

export async function requestWakePermissions(ringtone: RingtoneId = 'furin') {
  return await bestEffort(async () => {
    const { Notifications } = await prepareChannel(ringtone, {});
    return ensurePermission(Notifications);
  }) ?? false;
}

async function prepareNotifications(ringtone: RingtoneId, preferences: AlertPreferences) {
  const { channelId, preset, sound, vibrate, preview, Notifications } = await prepareChannel(ringtone, preferences);
  if (!await ensurePermission(Notifications)) {
    throw new Error('Allow notifications in your device settings to use the wake-up alarm.');
  }

  const content: NotificationContentInput = {
    title: 'Yume · 夢',
    body: 'Your wake-up call is ready. Tap to answer.',
    data: { url: WAKE_URL, ringtone: preset.id, chime: !!sound },
    sound: sound ?? false,
    vibrate: vibrate ? vibrationPattern : [],
    priority: Notifications.AndroidNotificationPriority.HIGH,
    interruptionLevel: preview ? 'active' : 'timeSensitive',
  };

  return { channelId, content, preset, Notifications };
}

export async function scheduleWakeAlarm({ hour, minute, weekdays, ringtone, chime = true, vibrate = true }: AlarmSchedule): Promise<string[]> {
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw new Error('Enter a time between 00:00 and 23:59.');
  }
  if (!Array.isArray(weekdays) || !weekdays.length || weekdays.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) {
    throw new Error('Choose at least one wake-up day.');
  }

  const { channelId, content, preset, Notifications } = await prepareNotifications(ringtone, { chime, vibrate });
  const androidAlarm = getAndroidAlarm();
  if (androidAlarm) {
    return [await androidAlarm.scheduleWeekly(hour, minute, weekdays, preset.id, preset.sound, chime, vibrate)];
  }
  const ids: string[] = [];

  try {
    for (const weekday of new Set(weekdays)) {
      const id = await Notifications.scheduleNotificationAsync({
        content,
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday: weekday + 1,
          hour,
          minute,
          channelId,
        },
      });
      ids.push(id);
    }
  } catch (error) {
    await cancelWakeAlarm(ids).catch(() => undefined);
    throw error;
  }

  return ids;
}

export async function cancelWakeAlarm(ids: readonly string[]) {
  const results = await Promise.allSettled(ids.map(async (id) => id.startsWith(ANDROID_ALARM_PREFIX)
    ? getAndroidAlarm()?.cancel(id)
    : (await notifications()).cancelScheduledNotificationAsync(id)));
  const rejected = results.find((result) => result.status === 'rejected');
  if (rejected) throw rejected.reason;
}

export async function scheduleSnooze(ringtone: RingtoneId, minutes = SNOOZE_MINUTES, { chime = true, vibrate = true }: AlertPreferences = {}) {
  const { channelId, content, preset, Notifications } = await prepareNotifications(ringtone, { chime, vibrate });
  const androidAlarm = getAndroidAlarm();
  if (androidAlarm) {
    return androidAlarm.scheduleSnooze(minutes, preset.id, preset.sound, chime, vibrate);
  }
  await Notifications.cancelScheduledNotificationAsync(SNOOZE_ID);
  return Notifications.scheduleNotificationAsync({
    identifier: SNOOZE_ID,
    content,
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: minutes * 60,
      channelId,
    },
  });
}

/** Explicit recovery only. Native schedules can outlive an unreadable local journal. */
export async function resetWakeAlarms() {
  const nativeReset = bestEffort(() => getAndroidAlarm()?.reset());
  const service = await bestEffort(notifications);
  if (!service) {
    await nativeReset;
    return;
  }
  await Promise.all([
    nativeReset,
    bestEffort(async () => {
      const scheduled = await service.getAllScheduledNotificationsAsync();
      await Promise.all(scheduled.filter(item => item?.content?.data?.url === WAKE_URL)
        .map(item => bestEffort(() => service.cancelScheduledNotificationAsync(item.identifier))));
    }),
    bestEffort(async () => {
      const visible = await service.getPresentedNotificationsAsync();
      await Promise.all(visible.filter(isWakeNotification)
        .map(item => bestEffort(() => service.dismissNotificationAsync(item.request.identifier))));
    }),
    bestEffort(async () => {
      const last = await service.getLastNotificationResponse();
      if (last && isWakeNotification(last.notification)) await service.clearLastNotificationResponse();
    }),
  ]);
}

export function listenForWakeCall(onWakeCall: (ringtone: RingtoneId, alarmId?: string) => void) {
  let latest: string | undefined;
  let subscribed = true;
  const subscriptions: Array<{ remove(): void }> = [];

  async function register(add: () => { remove(): void } | undefined) {
    const handle = await bestEffort(add);
    if (!handle) return false;
    if (!subscribed) {
      void bestEffort(() => handle.remove());
      return false;
    }
    subscriptions.push(handle);
    return true;
  }

  function open(notification: Notification) {
    if (!subscribed || !isWakeNotification(notification)) return;
    const delivery = `${notification.request.identifier}:${notification.date}`;
    if (delivery === latest) return;
    latest = delivery;
    const ringtone = notification.request.content.data?.ringtone;
    void bestEffort(() => onWakeCall(getRingtonePreset(typeof ringtone === 'string' ? ringtone : undefined).id, notification.request.identifier));
  }

  function onResponse(response: NotificationResponse) {
    if (!subscribed || !isWakeNotification(response?.notification)) return;
    open(response.notification);
    void bestEffort(async () => (await notifications()).clearLastNotificationResponse());
  }

  // Subscribe only after the routing tree has committed. A broken provider must
  // not suppress delivery through the other provider or prevent app launch.
  async function start() {
    const android = getAndroidAlarm();
    if (android) {
      void register(() => android.addListener('onAlarm', (event) => {
        if (!subscribed || typeof event?.alarmId !== 'string') return;
        void bestEffort(() => onWakeCall(getRingtonePreset(event.ringtone).id, event.alarmId));
      }));
      void bestEffort(() => android.restoreIfNeeded());
    }
    const service = await bestEffort(notifications);
    if (!service || !subscribed) return;
    const foreground = register(() => service.addNotificationReceivedListener(open));
    void register(() => service.addNotificationResponseReceivedListener(onResponse));
    void bestEffort(() => service.setNotificationHandler({
      handleNotification: async (notification) => {
        const ringing = subscribed && AppState?.currentState === 'active' && isWakeNotification(notification) && await foreground;
        return {
          shouldShowBanner: !ringing,
          shouldShowList: !ringing,
          shouldPlaySound: !ringing && notification?.request?.content?.data?.chime !== false,
          shouldSetBadge: false,
        };
      },
    }));
    void bestEffort(async () => {
      const last = await service.getLastNotificationResponse();
      if (last) onResponse(last);
    });
  }

  const startup = setTimeout(() => { void bestEffort(start); }, 0);
  return () => {
    subscribed = false;
    clearTimeout(startup);
    for (const handle of subscriptions) void bestEffort(() => handle.remove());
  };
}
