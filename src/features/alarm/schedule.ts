import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';
import * as Notifications from 'expo-notifications';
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
    source: require('./assets/furin_wind_chime.wav'),
  },
  {
    id: 'temple',
    label: 'Temple Bell',
    description: 'A low bell with a long, quiet resonance',
    sound: 'temple_bell.wav',
    source: require('./assets/temple_bell.wav'),
  },
  {
    id: 'rain',
    label: 'Morning Rain',
    description: 'Soft raindrops and the hush of a garden',
    sound: 'morning_rain.wav',
    source: require('./assets/morning_rain.wav'),
  },
  {
    id: 'koto',
    label: 'Koto Strings',
    description: 'A gently plucked morning melody',
    sound: 'koto_strings.wav',
    source: require('./assets/koto_strings.wav'),
  },
  {
    id: 'bamboo',
    label: 'Bamboo Water',
    description: 'Flowing water and a hollow bamboo knock',
    sound: 'bamboo_water.wav',
    source: require('./assets/bamboo_water.wav'),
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
  getAccess: () => AndroidAlarmAccess;
  openSettings: (kind: keyof AndroidAlarmAccess) => Promise<void>;
  scheduleWeekly: (hour: number, minute: number, weekdays: readonly number[], ringtone: RingtoneId, sound: string) => Promise<string>;
  scheduleSnooze: (minutes: number, ringtone: RingtoneId, sound: string) => Promise<string>;
  cancel: (id: string) => Promise<void>;
  dismissAlert: (id: string) => void;
  releaseWindow: (id: string) => Promise<void>;
};

const isExpoGo = isRunningInExpoGo();
const androidAlarm = Platform.OS === 'android' && !isExpoGo
  ? requireOptionalNativeModule<AndroidAlarmModule>('YumeWakeAlarm')
  : null;

export function getAndroidWakeAlarmAccess() {
  return androidAlarm?.getAccess() ?? null;
}

export async function openAndroidWakeAlarmSettings(kind: keyof AndroidAlarmAccess) {
  if (!androidAlarm) return false;
  try {
    await androidAlarm.openSettings(kind);
    return true;
  } catch {
    return Linking.openSettings().then(() => true, () => false);
  }
}

export function dismissWakeAlarmAlert(alarmId?: string) {
  if (!alarmId) return;
  if (alarmId.startsWith(ANDROID_ALARM_PREFIX)) androidAlarm?.dismissAlert(alarmId);
  else void Notifications.dismissNotificationAsync(alarmId).catch(() => undefined);
}

export async function releaseWakeAlarmWindow(alarmId?: string) {
  if (alarmId?.startsWith(ANDROID_ALARM_PREFIX)) await androidAlarm?.releaseWindow(alarmId).catch(() => undefined);
}

type AlarmSchedule = {
  hour: number;
  minute: number;
  /** JavaScript weekday indexes, with Sunday at zero. */
  weekdays: readonly number[];
  ringtone: RingtoneId;
};

function isWakeNotification(notification: Notifications.Notification) {
  return notification.request.content.data?.url === WAKE_URL;
}

Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const callScreenWillRing = AppState.currentState === 'active' && isWakeNotification(notification);
    return {
      shouldShowBanner: !callScreenWillRing,
      shouldShowList: !callScreenWillRing,
      shouldPlaySound: !callScreenWillRing,
      shouldSetBadge: false,
    };
  },
});

async function prepareNotifications(ringtone: RingtoneId) {
  const preset = getRingtonePreset(ringtone);
  const channelId = isExpoGo ? 'yume-wake-preview' : `yume-wake-${preset.id}`;
  // Expo Go does not include the sound files copied by the config plugin.
  const sound = isExpoGo ? 'default' : preset.sound;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: isExpoGo ? 'Yume preview alarms' : `Yume · ${preset.label}`,
      importance: Notifications.AndroidImportance.HIGH,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      sound,
      enableVibrate: true,
      vibrationPattern: [0, 250, 180, 250, 600, 250, 180, 250],
      audioAttributes: {
        usage: Notifications.AndroidAudioUsage.ALARM,
        contentType: Notifications.AndroidAudioContentType.MUSIC,
      },
    });
  }

  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true },
    });
  }

  if (!permission.granted) {
    throw new Error('Allow notifications in your device settings to use the wake-up alarm.');
  }

  const content: Notifications.NotificationContentInput = {
    title: 'Yume · 夢',
    body: 'Your wake-up call is ready. Tap to answer.',
    data: { url: WAKE_URL, ringtone: preset.id },
    sound,
    priority: Notifications.AndroidNotificationPriority.HIGH,
    interruptionLevel: isExpoGo ? 'active' : 'timeSensitive',
  };

  return { channelId, content };
}

export async function scheduleWakeAlarm({ hour, minute, weekdays, ringtone }: AlarmSchedule): Promise<string[]> {
  if (!weekdays.length) throw new Error('Choose at least one wake-up day.');

  const { channelId, content } = await prepareNotifications(ringtone);
  if (androidAlarm) {
    const preset = getRingtonePreset(ringtone);
    return [await androidAlarm.scheduleWeekly(hour, minute, weekdays, preset.id, preset.sound)];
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
  const results = await Promise.allSettled(ids.map((id) => id.startsWith(ANDROID_ALARM_PREFIX)
    ? androidAlarm?.cancel(id)
    : Notifications.cancelScheduledNotificationAsync(id)));
  const rejected = results.find((result) => result.status === 'rejected');
  if (rejected) throw rejected.reason;
}

export async function scheduleSnooze(ringtone: RingtoneId, minutes = SNOOZE_MINUTES) {
  const { channelId, content } = await prepareNotifications(ringtone);
  await Notifications.cancelScheduledNotificationAsync(SNOOZE_ID);
  if (androidAlarm) {
    const preset = getRingtonePreset(ringtone);
    return androidAlarm.scheduleSnooze(minutes, preset.id, preset.sound);
  }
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

export function listenForWakeCall(onWakeCall: (ringtone: RingtoneId, alarmId?: string) => void) {
  let latest: string | undefined;
  let subscribed = true;

  function open(notification: Notifications.Notification) {
    if (!subscribed || !isWakeNotification(notification)) return;
    const delivery = `${notification.request.identifier}:${notification.date}`;
    if (delivery === latest) return;
    latest = delivery;
    const ringtone = notification.request.content.data?.ringtone;
    onWakeCall(getRingtonePreset(typeof ringtone === 'string' ? ringtone : undefined).id, notification.request.identifier);
  }

  function onResponse(response: Notifications.NotificationResponse) {
    if (!subscribed || !isWakeNotification(response.notification)) return;
    open(response.notification);
    void Promise.resolve().then(Notifications.clearLastNotificationResponse).catch(() => undefined);
  }

  const foreground = Notifications.addNotificationReceivedListener(open);
  const response = Notifications.addNotificationResponseReceivedListener(onResponse);
  const native = androidAlarm?.addListener('onAlarm', ({ ringtone, alarmId }) => onWakeCall(ringtone, alarmId));
  void Promise.resolve().then(() => {
    if (!subscribed) return;
    const last = Notifications.getLastNotificationResponse();
    if (last) onResponse(last);
  }).catch(() => undefined);

  return () => {
    subscribed = false;
    foreground.remove();
    response.remove();
    native?.remove();
  };
}
