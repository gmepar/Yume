<p align="center">
  <img src="docs/assets/yume-banner.svg" width="960" alt="Yume · 夢">
</p>

<p align="center"><strong>A quiet wake-up call and an English voice journal for iOS and Android.</strong></p>

<p align="center">
  <a href="https://docs.expo.dev/versions/v58.0.0/"><img src="https://img.shields.io/badge/Expo-SDK%2058-5B544B?style=flat-square&amp;labelColor=1D1B18&amp;logo=expo&amp;logoColor=EAE4D7" alt="Expo SDK 58"></a>
  <a href="https://reactnative.dev/"><img src="https://img.shields.io/badge/React%20Native-0.88-465C6B?style=flat-square&amp;labelColor=1D1B18&amp;logo=react&amp;logoColor=EAE4D7" alt="React Native 0.88"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-6.0-465C6B?style=flat-square&amp;labelColor=1D1B18&amp;logo=typescript&amp;logoColor=EAE4D7" alt="TypeScript 6.0"></a>
  <a href="https://www.nativewind.dev/"><img src="https://img.shields.io/badge/NativeWind-v4-885547?style=flat-square&amp;labelColor=1D1B18" alt="NativeWind v4"></a>
  <a href="https://supabase.com/docs"><img src="https://img.shields.io/badge/Supabase-optional-53634F?style=flat-square&amp;labelColor=1D1B18&amp;logo=supabase&amp;logoColor=EAE4D7" alt="Supabase optional"></a>
</p>

## App Preview

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/screenshots/home-rest.png" width="195" alt="Home dashboard with a seven o’clock alarm and the wake-up call simulator"></td>
    <td align="center" width="25%"><img src="docs/screenshots/wake-call.png" width="195" alt="An incoming Yume wake-up call with a moon illustration"></td>
    <td align="center" width="25%"><img src="docs/screenshots/dream-detail.png" width="195" alt="A dream entry with psychological and folklore readings"></td>
    <td align="center" width="25%"><img src="docs/screenshots/realm-archive.png" width="195" alt="The journal archive showing a list of dream entries"></td>
  </tr>
  <tr>
    <td align="center"><strong>Rest &amp; alarm</strong></td>
    <td align="center"><strong>Incoming call</strong></td>
    <td align="center"><strong>Psychology &amp; folklore</strong></td>
    <td align="center"><strong>Dream journal</strong></td>
  </tr>
</table>

App previews at 390 × 844. The dream journal holds recordings, readings, and morning check-ins.

## The Morning Loop

1. **Wake and remember.** Answer a recurring wake-up call. Yume says good morning in a soft voice and listens while you speak. After about five seconds of quiet, she may offer a short nudge, up to twice in a call. A **No dream today** check-in keeps the morning streak going.
2. **Read through two lenses.** The psychology lens offers a reflection and a journaling prompt. The folklore lens explores the same dream through traditional symbolism and superstition. Calls and readings are in English.
3. **Return to the journal.** Replay voice memos, save personal reflections, and share illustrated postcards. Each dream has its own ink-wash cover, painted on-device when a generated cover is unavailable.
4. **Explore your collection.** Follow dreams across the Emakimono Realm and collect Hanafuda cards for recurring symbols. Log daytime reality checks to build Lucidity Resonance.

## Sumi Twilight

| Token | Color | Token | Color |
| --- | --- | --- | --- |
| `sumi` | ![#0E0F12](https://img.shields.io/badge/%230E0F12-0E0F12?style=flat-square) | `washi` | ![#F4F0E8](https://img.shields.io/badge/%23F4F0E8-F4F0E8?style=flat-square) |
| `charcoal` | ![#15171C](https://img.shields.io/badge/%2315171C-15171C?style=flat-square) | `stone` | ![#9E998E](https://img.shields.io/badge/%239E998E-9E998E?style=flat-square) |
| `ink` | ![#1C1F26](https://img.shields.io/badge/%231C1F26-1C1F26?style=flat-square) | `muted` | ![#68645D](https://img.shields.io/badge/%2368645D-68645D?style=flat-square) |
| `shu` | ![#C44D3B](https://img.shields.io/badge/%23C44D3B-C44D3B?style=flat-square) | `kintsugi` | ![#C8A055](https://img.shields.io/badge/%23C8A055-C8A055?style=flat-square) |

[Theme tokens](src/theme/tokens.ts) · [Square brand mark](docs/assets/yume-logo.svg)

## Quick Start for iOS and Android

Use Node.js 22.13 or newer on a supported LTS release. [Expo SDK 58 requirements](https://docs.expo.dev/versions/v58.0.0/)

### Expo Go on a phone

Install Expo Go with SDK 58 support. On a physical iPhone, run `npx expo login` and sign in to Expo Go with the same account. [Download Expo Go](https://expo.dev/go) · [Expo Go sign-in](https://docs.expo.dev/troubleshooting/expo-go-sign-in-required/)

```sh
npm ci
npx expo start --go
```

On the same Wi-Fi network, scan the terminal QR code using Camera on iOS or the QR scanner in Expo Go on Android. If your phone can’t reach Metro over Wi-Fi, run `npx expo login`, start a tunnel, and scan the new QR code. [Connection troubleshooting](https://docs.expo.dev/troubleshooting/development-server-connection/)

```sh
npx expo start --go --tunnel
```

In **Rest**, tap **Preview Morning Call → Answer** to hear Yume using the device’s English speech voices. The call and local recording work without cloud credentials. To preview a finished reading, open **Journal** and tap **Load sample entries**.

Expo Go uses the system sound for scheduled notifications. Yume plays your selected ringtone when the incoming-call screen opens.

### Try the dream collection

1. In an empty **Journal**, tap **Load sample entries**. Open a sample to explore **Overview**, **Psychology**, **Folklore**, and **Audio**. Sample voice memos play a quiet rain preview.
2. Save a note under **Psychology** to stamp the dream **Reflected** and earn 15 XP on this device. Tap **Share Card** to export a postcard with the dream’s cover and omen.
3. In **Realm**, drag and pinch the scroll, tap a seal to preview its dream, or choose **Center Scroll** to reset the map.
4. In **Archive**, flip Water or Forest to view its two readings. Collect symbols in 1, 3, and 7 dreams to reach Sumi, Gin, and Kintsugi. Tap **I checked my hands** to log a daytime reality check.

### Native development builds

Run `npm run android` with Android Studio, the Android SDK, and a JDK. On macOS with Xcode, run `npm run ios`. Reconnect to an installed build with `npx expo start --dev-client`. Use a development build to test custom ringtone delivery, the `yume://wake-call` link, and Android’s lock-screen call presentation. [Expo local development builds](https://docs.expo.dev/guides/local-app-development/)

1. In **Alarm**, set a recurring alarm a minute or two ahead and grant notification permission. On Android, enable **Alarms & reminders** for exact timing and allow full-screen alerts if prompted.
2. Test with Yume open and with the phone locked. Android can open the call full-screen while locked if the system allows it. On iOS, tap the time-sensitive notification to open the incoming call. Sound and delivery follow system notification and Focus settings.
3. **Answer**, grant microphone permission, and speak. Pause for about five seconds to hear a nudge. **Mute / Pause** puts the microphone on hold. **End Call & Save** keeps the recording on the device and starts analysis when the cloud is configured.

If you already had an alarm in an older Android build, save it again in the development build to switch it to full-screen delivery.

### Standalone Android preview

The EAS `preview` profile builds an APK for internal distribution. [Expo APK builds](https://docs.expo.dev/build-reference/apk/)

```sh
npx eas-cli build --platform android --profile preview
```

### Optional live AI and cloud storage

Copy [`.env.example`](.env.example) to `.env` and fill in `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Enable anonymous sign-ins in your Supabase project and run the following with the Supabase CLI.

```sh
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
supabase secrets set --env-file PATH_TO_SERVER_SECRETS_ENV
supabase functions deploy dream-voice
```

Put `OPENAI_API_KEY` in the server secrets file outside the repository. Restart Expo after editing `.env`. The cloud uses a soft English voice, transcribes recordings, and creates the two readings. You can retry an interrupted reading from the journal. [Backend setup and model configuration](supabase/README.md)

## Roadmap

- **Omamori Charms** — Earn keepsakes for steady morning rituals.

## Project Checks

```sh
npx expo-doctor
npx tsc --noEmit
npx expo export --platform ios --platform android
```

Metro writes the iOS and Android bundles to the ignored `dist` directory.

<details>
<summary>Illustration notes</summary>

The bundled ImageGen illustrations follow the Sumi-e ink wash and Japanese woodblock palette used for dream art.

- [Wake-up artwork](assets/wake-moon.jpg) places a brass moon over a quiet lake, with layered ink-brush mountains, firs, and charcoal-brown paper.
- [Sample dream artwork](src/features/journal/assets/moonlit-river.jpg) sets a lantern boat in twilight under a cream moon, with reflected ripples, mineral indigo, and a rust accent.

</details>
