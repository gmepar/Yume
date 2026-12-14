// Loaded by getAudio() only. Keep Expo Audio's native lookup inside the
// local module factory so a failed package initializer stays recoverable.
function loadAudio(): typeof import('expo-audio') | undefined {
  try {
    return require('expo-audio') ?? undefined;
  } catch {
    return undefined;
  }
}

export const audio = loadAudio();
