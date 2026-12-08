# Yume · 夢

Yume is an Expo app for remembering dreams by voice. A recurring wake-up notification opens a quiet call with the Zen Listener or Baku Spirit. Dreams go into a local journal and can receive a psychological reflection, a folklore reading, and an ink-wash illustration through Supabase.

## Quick start

Use Node.js 22 or newer on a supported LTS release.

```sh
npm ci
npm run web
```

On **Home**, select **Simulate Wake-Up Call** and **Answer**. Choose **Use sample dream** or type a short dream, then use **End Call & Analyze** to see the two readings in the dream entry. You can type a dream in English or Georgian. Choose **No dream today** on another call to test the blank check-in and streak. The journal persists across reloads on the same browser. Demo dreams and preloaded journal examples stay out of the streak.

## Run on an Android or iOS device

For a quick preview with a compatible Expo Go build, run `npm start -- --go` and scan its QR code. Use a development build to test scheduled calls, custom notification sounds, and the `yume://` scheme as configured in the standalone app.

```sh
npm run android
```

Android uses Android Studio, an installed Android SDK and JDK, and an emulator or USB-connected device. iOS uses Xcode on a Mac. Run `npm run ios` on the Mac. Use `npm start -- --dev-client` to reconnect to a development build after it is installed.

1. Open **Alarm**, turn on **Recurring alarm**, and set the time a minute or two ahead with today selected. Preview a tone, save the alarm, and grant notification permission. On Android 12 or later, enable the app in **Alarms & reminders** for precise timing.
2. Test with the app open, then repeat with the phone locked. When Yume is open, the alarm presents the full-screen incoming call. From the lock screen or another app, tap the notification to open the call. Delivery and sound follow the device’s notification and Focus settings.
3. Test **Snooze**, then test **Answer** and grant microphone access. Speak, pause for at least 4.5 seconds, and listen for a follow-up. **Mute / Need a second** suspends the countdown. Use **End Call & Analyze** to save the recording and use **No dream today** to test a blank streak check-in.

## Enable live AI and cloud storage

Copy `.env.example` to `.env` and set the Supabase project URL and publishable key. Enable anonymous sign-ins under Authentication in the Supabase project. From a logged-in Supabase CLI, link your project, apply the included migrations, and deploy the function.

```sh
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
supabase secrets set --env-file PATH_TO_SERVER_SECRETS_ENV
supabase functions deploy dream-voice
```

Put `OPENAI_API_KEY` in the server secrets file outside the app folder. See the [backend setup notes](supabase/README.md) for provider model overrides and local development. Restart Expo after editing `.env`.

The first greeting is in Georgian when the most recent detected or device language is Georgian, and in English otherwise. With the cloud service enabled, Yume follows the transcribed language after the first spoken turn. To test Georgian, speak a full sentence in Georgian on the device and check both the next spoken reply and the two written readings. The app controls remain in English. Recordings are persisted before analysis. If a network request fails, open the entry in **Journal** and retry. The device and the anonymous Supabase account hold the journal data for that installation.

## Local checks

```sh
npm run typecheck
npm run export -- --platform all
```

Metro exports iOS, Android, and web bundles to `dist`. The platform-specific development-build commands above compile and install the native app.

## Bundled illustrations

The bundled ImageGen illustrations follow the same Sumi-e ink wash and Japanese woodblock palette as the dream art service.

- [Wake-up artwork](assets/wake-moon.jpg) uses a brass moon over a quiet lake, layered ink-brush mountains and firs, a reflection in still water, and charcoal-brown paper with room for the alarm time.
- [Sample dream artwork](src/features/journal/assets/moonlit-river.jpg) uses a lantern boat in twilight, a cream moon, reflected ripples, textured paper, mineral indigo, and a rust accent.
