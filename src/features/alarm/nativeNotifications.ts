// Loaded only on demand by schedule.ts. Keep the package require inside this
// factory's try block. Metro reports an uncaught outer module load as fatal,
// and the notifications package subscribes to native events during import.
async function loadNotifications() {
  try {
    return require('expo-notifications') as typeof import('expo-notifications');
  } catch {
    return null;
  }
}

export const service = loadNotifications();
