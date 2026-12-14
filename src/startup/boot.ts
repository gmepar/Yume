import { SplashScreen } from 'expo-router';
import { applySystemFonts } from '../theme/tokens';

export async function optional<T>(work: () => T | Promise<T>) {
  try { return await work(); }
  catch { return undefined; }
}

export async function withDeadline<T>(work: Promise<T>, ms: number, message: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function holdSplash() {
  void optional(() => SplashScreen.preventAutoHideAsync());
}

export function hideSplash() {
  void optional(async () => {
    try { await withDeadline(SplashScreen.hideAsync(), 500, 'Splash timeout'); }
    catch { SplashScreen.hide(); }
  });
}

export async function prepareFonts() {
  const loaded = await optional(() => withDeadline(
    (require('./fonts') as typeof import('./fonts')).fontsLoaded, 1800, 'Font timeout',
  ));
  if (!loaded) applySystemFonts();
}
