import { useYumeStore, type WakeAlarm } from '../../store/useYumeStore';
import { cancelWakeAlarm, scheduleWakeAlarm } from './schedule';

let saving = false;

export async function saveWakeAlarm(alarm: Omit<WakeAlarm, 'notificationIds'>) {
  if (saving) throw new Error('An alarm change is already being saved. Try again in a moment.');
  saving = true;
  const previous = useYumeStore.getState().alarm;
  let notificationIds: string[] = [];

  try {
    if (alarm.enabled) notificationIds = await scheduleWakeAlarm(alarm);
    await cancelWakeAlarm(previous.notificationIds);
    useYumeStore.getState().setAlarm({ ...alarm, notificationIds });
  } catch (error) {
    await cancelWakeAlarm(notificationIds).catch(() => undefined);
    throw error;
  } finally {
    saving = false;
  }
}
