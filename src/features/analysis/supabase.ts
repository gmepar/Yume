import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const key = (process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY)?.trim();
export const isCloudConfigured = Boolean(url && /^https?:\/\/[^/\s]+(?:\/\S*)?$/i.test(url) && key);

let client: SupabaseClient | undefined;
let signIn: Promise<Session> | undefined;

// Loading a route must never start a session or read the native storage bridge.
function getCloudClient() {
  if (client) return client;
  if (!isCloudConfigured || !url || !key) throw new Error('Cloud services are unavailable.');
  const { storage } = require('../../store/nativeStorage') as typeof import('../../store/nativeStorage');
  const { sdk } = require('./nativeCloud') as typeof import('./nativeCloud');
  if (!storage || !sdk) throw new Error('Cloud services are unavailable.');
  client = sdk.createClient(url, key, {
    auth: {
      storage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      lock: sdk.processLock,
    },
  });

  const { auth } = client;
  try {
    AppState.addEventListener('change', async (state) => {
      try {
        if (state === 'active') await auth.startAutoRefresh();
        else await auth.stopAutoRefresh();
      } catch {
        // getSession can refresh an expired session on the next request.
      }
    });
  } catch {
    // Foreground refresh is optional when the lifecycle bridge is unavailable.
  }
  return client;
}

export async function requireCloudSession() {
  const supabase = getCloudClient();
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

  return { supabase, session: await signIn };
}
