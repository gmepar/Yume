// Required on first mount. Resolve packages inside the guarded module factory
// so Metro cannot report a broken native font binding as a fatal load error.
async function loadFonts() {
  try {
    const { loadAsync } = require('expo-font') as typeof import('expo-font');
    await loadAsync({
      Inter_400Regular: require('@expo-google-fonts/inter/400Regular').Inter_400Regular,
      Inter_500Medium: require('@expo-google-fonts/inter/500Medium').Inter_500Medium,
      Inter_600SemiBold: require('@expo-google-fonts/inter/600SemiBold').Inter_600SemiBold,
      ShipporiMincho_400Regular: require('@expo-google-fonts/shippori-mincho/400Regular').ShipporiMincho_400Regular,
      ShipporiMincho_600SemiBold: require('@expo-google-fonts/shippori-mincho/600SemiBold').ShipporiMincho_600SemiBold,
    });
    return true;
  } catch {
    return false;
  }
}

export const fontsLoaded = loadFonts();
