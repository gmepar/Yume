module.exports = function (api) {
  api.cache(true);
  return {
    // Reanimated 4 uses the Worklets plugin. Disable the preset's automatic
    // insertion so the explicit final transform below runs exactly once.
    presets: [['babel-preset-expo', { reanimated: false, worklets: false }]],
    plugins: ['react-native-worklets/plugin'],
  };
};
