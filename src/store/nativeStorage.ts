// Require this local module on demand. The nested native import must throw
// inside our factory, before Metro reports a failed outer load as fatal.
function loadStorage(): typeof import('@react-native-async-storage/async-storage').default | undefined {
  try {
    const module = require('@react-native-async-storage/async-storage');
    const storage = module.default ?? module;
    return typeof storage.getItem === 'function' ? storage : undefined;
  } catch {
    return undefined;
  }
}

export const storage = loadStorage();
