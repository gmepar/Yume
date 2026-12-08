import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, processLock, type Session } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
export const isCloudConfigured = Boolean(url && key);

export const supabase = url && key ? createClient(url, key, {
  auth: {
    storage: AsyncStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    lock: processLock,
  },
}) : null;

if (supabase && Platform.OS !== 'web') {
  const auth = supabase.auth;
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void auth.startAutoRefresh();
    else void auth.stopAutoRefresh();
  });
}

let signIn: Promise<Session> | undefined;

export async function requireCloudSession(): Promise<Session> {
  if (!supabase) throw new Error('Cloud services are unavailable.');
  const auth = supabase.auth;

  signIn ??= (async () => {
    const { data, error } = await auth.getSession();
    if (error) throw error;
    if (data.session) return data.session;

    const guest = await auth.signInAnonymously();
    if (guest.error || !guest.data.session) {
      throw new Error(guest.error?.message ?? 'Could not start a private cloud session.');
    }
    return guest.data.session;
  })().finally(() => { signIn = undefined; });

  return signIn;
}
