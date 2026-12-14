import { useYumeStore, type WakeAlarm } from '../../store/useYumeStore';
import { cancelWakeAlarm, scheduleWakeAlarm } from './schedule';

let saving = false;

export async function saveWakeAlarm(alarm: Omit<WakeAlarm, 'notificationIds'>) {
  if (saving) throw new Error('An alarm change is already being saved. Try again in a moment.');
  saving = true;
  const previous = useYumeStore.getState().alarm;
  let notificationIds: string[] = [];
  let changed = false;

  try {
    if (alarm.enabled) notificationIds = await scheduleWakeAlarm(alarm);
    // Keep the old alarm live until both scheduling and persistence succeed.
    changed = true;
    await useYumeStore.getState().setAlarm({ ...alarm, notificationIds });
    await cancelWakeAlarm(previous.notificationIds);
  } catch (error) {
    await cancelWakeAlarm(notificationIds).catch(() => undefined);
    if (changed) await Promise.resolve(useYumeStore.getState().setAlarm(previous)).catch(() => undefined);
    throw error;
  } finally {
    saving = false;
  }
}
