// This adapter is loaded only when the user requests a share sheet. Each
// optional package must fail independently so backups work without capture.
export let sharing: typeof import('expo-sharing') | undefined;
export let capture: typeof import('react-native-view-shot') | undefined;
try {
  sharing = require('expo-sharing');
} catch {
  // Text sharing remains available through React Native.
}
try {
  capture = require('react-native-view-shot');
} catch {
  // Some development builds do not include postcard capture.
}
