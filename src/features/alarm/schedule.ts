import * as Notifications from 'expo-notifications';
import { AppState, Platform } from 'react-native';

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

export const isNativeAlarmAvailable = Platform.OS === 'android' || Platform.OS === 'ios';
export const SNOOZE_MINUTES = 9;

const WAKE_URL = 'yume://wake-call';
const SNOOZE_ID = 'yume-wake-snooze';

type AlarmSchedule = {
  hour: number;
  minute: number;
  /** JavaScript weekday indexes, with Sunday at zero. */
  weekdays: readonly number[];
  ringtone: RingtoneId;
};

function isWakeNotification(notification: Notifications.Notification) {
  return notification.request.content.data.url === WAKE_URL;
}

if (isNativeAlarmAvailable) {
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
}

async function prepareNotifications(ringtone: RingtoneId) {
  const preset = getRingtonePreset(ringtone);
  const channelId = `yume-wake-${preset.id}`;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: `Yume · ${preset.label}`,
      importance: Notifications.AndroidImportance.HIGH,
      sound: preset.sound,
      enableVibrate: true,
      vibrationPattern: [0, 170, 300, 120],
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
    sound: preset.sound,
    priority: Notifications.AndroidNotificationPriority.HIGH,
  };

  return { channelId, content };
}

export async function scheduleWakeAlarm({ hour, minute, weekdays, ringtone }: AlarmSchedule): Promise<string[]> {
  if (!isNativeAlarmAvailable) return [];
  if (!weekdays.length) throw new Error('Choose at least one wake-up day.');

  const { channelId, content } = await prepareNotifications(ringtone);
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
  if (!isNativeAlarmAvailable) return;
  const results = await Promise.allSettled(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
  const rejected = results.find((result) => result.status === 'rejected');
  if (rejected) throw rejected.reason;
}

export async function scheduleSnooze(ringtone: RingtoneId, minutes = SNOOZE_MINUTES) {
  if (!isNativeAlarmAvailable) return;
  const { channelId, content } = await prepareNotifications(ringtone);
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

export function listenForWakeCall(onWakeCall: (ringtone: RingtoneId) => void) {
  if (!isNativeAlarmAvailable) return () => undefined;
  let latest: string | undefined;
  let subscribed = true;

  function open(notification: Notifications.Notification) {
    if (!subscribed || !isWakeNotification(notification)) return;
    const delivery = `${notification.request.identifier}:${notification.date}`;
    if (delivery === latest) return;
    latest = delivery;
    const ringtone = notification.request.content.data.ringtone;
    onWakeCall(getRingtonePreset(typeof ringtone === 'string' ? ringtone : undefined).id);
  }

  function onResponse(response: Notifications.NotificationResponse) {
    if (!isWakeNotification(response.notification)) return;
    open(response.notification);
    void Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
  }

  const foreground = Notifications.addNotificationReceivedListener(open);
  const response = Notifications.addNotificationResponseReceivedListener(onResponse);
  void Notifications.getLastNotificationResponseAsync().then((last) => {
    if (last && subscribed) onResponse(last);
  }).catch(() => undefined);

  return () => {
    subscribed = false;
    foreground.remove();
    response.remove();
  };
}
