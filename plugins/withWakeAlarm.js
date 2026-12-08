const { withMainActivity } = require('expo/config-plugins');

const WINDOW_HOOK = 'expo.modules.yumewakealarm.WakeAlarmWindow.applyForIntent';

module.exports = function withWakeAlarm(config) {
  return withMainActivity(config, (current) => {
    const activity = current.modResults;
    if (activity.contents.includes(WINDOW_HOOK)) return current;

    const onCreate = /(override fun onCreate\(savedInstanceState: Bundle\?\)\s*\{)/;
    if (activity.language !== 'kt' || !onCreate.test(activity.contents) || activity.contents.includes('override fun onNewIntent(')) {
      throw new Error('The Yume wake alarm needs the Expo Kotlin MainActivity template.');
    }

    activity.contents = activity.contents.replace(onCreate, `override fun onNewIntent(intent: android.content.Intent) {
    setIntent(intent)
    ${WINDOW_HOOK}(this, intent)
    super.onNewIntent(intent)
  }

  $1
    ${WINDOW_HOOK}(this, intent)`);
    return current;
  });
};
