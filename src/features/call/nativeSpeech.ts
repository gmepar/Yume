// Both lookups run within a dynamically required Metro factory. Recognition
// and synthesis are independent and either one may be unavailable.
function loadSpeech(): typeof import('expo-speech') | undefined {
  try {
    return require('expo-speech') ?? undefined;
  } catch {
    return undefined;
  }
}

function loadExpo(): typeof import('expo') | undefined {
  try {
    return require('expo') ?? undefined;
  } catch {
    return undefined;
  }
}

export const synthesis = loadSpeech();
export const expo = loadExpo();
