// Require this adapter inside file operations only. Metro reports an unhandled
// failure while evaluating a native package as fatal, even in deferred work.
export let fileSystem: typeof import('expo-file-system') | undefined;
try {
  fileSystem = require('expo-file-system');
} catch {
  // Text journaling does not require file access.
}
