import type { AppStateStatus } from 'react-native';

// Expo Audio looks up native classes as soon as the package is evaluated.
// Keep that work off the import path for Rest, onboarding and the route registry.
export function getAudio(): typeof import('expo-audio') | undefined {
  return (require('./audioModule') as typeof import('./audioModule')).audio;
}

export const playbackMode = { playsInSilentMode: true, allowsRecording: false };

export async function setPlaybackMode() {
  try {
    await getAudio()?.setAudioModeAsync(playbackMode);
  } catch {
    // Device speech may still work without the media player.
  }
}

export async function requestMicrophone() {
  try {
    const permission = await getAudio()?.AudioModule.requestRecordingPermissionsAsync();
    return permission?.granted === true;
  } catch {
    return false;
  }
}

export function observeCallActivity(listener: (state: AppStateStatus) => void) {
  try {
    const { AppState } = require('react-native') as typeof import('react-native');
    const subscription = AppState.addEventListener('change', listener);
    return () => {
      try { subscription?.remove(); } catch { /* Activity already destroyed. */ }
    };
  } catch {
    return () => {};
  }
}
