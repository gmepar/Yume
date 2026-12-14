// Keep the URL polyfill and SDK out of offline startup. Catch initialization
// errors inside the lazy module so Metro can finish loading its factory.
export let sdk: typeof import('@supabase/supabase-js') | undefined;
try {
  require('react-native-url-polyfill/auto');
  sdk = require('@supabase/supabase-js');
} catch {
  // Cloud requests can fail independently of the on-device journal.
}
