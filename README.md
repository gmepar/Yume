<p align="center">
  <img src="docs/assets/yume-banner.svg" width="960" alt="Yume · 夢">
</p>

<p align="center"><strong>A quiet wake-up call and an English voice journal for iOS and Android.</strong></p>

<p align="center">
  <a href="https://docs.expo.dev/"><img src="https://img.shields.io/badge/Expo-SDK%2054-5B544B?style=flat-square&amp;labelColor=1D1B18&amp;logo=expo&amp;logoColor=EAE4D7" alt="Expo SDK 54"></a>
  <a href="https://reactnative.dev/"><img src="https://img.shields.io/badge/React%20Native-0.81-465C6B?style=flat-square&amp;labelColor=1D1B18&amp;logo=react&amp;logoColor=EAE4D7" alt="React Native 0.81"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.9-465C6B?style=flat-square&amp;labelColor=1D1B18&amp;logo=typescript&amp;logoColor=EAE4D7" alt="TypeScript 5.9"></a>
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
3. **Return to the journal.** Replay recordings, revisit readings, and keep the illustrations that accompany your dreams. The [roadmap](#roadmap) extends that practice with Omamori Charms, the Hanafuda Deck, and the Emakimono Realm.

## Sumi Twilight

| Token | Color | Token | Color |
| --- | --- | --- | --- |
| `sumi` | ![#141311](https://img.shields.io/badge/%23141311-141311?style=flat-square) | `washi` | ![#EAE4D7](https://img.shields.io/badge/%23EAE4D7-EAE4D7?style=flat-square) |
| `charcoal` | ![#1D1B18](https://img.shields.io/badge/%231D1B18-1D1B18?style=flat-square) | `stone` | ![#9C9488](https://img.shields.io/badge/%239C9488-9C9488?style=flat-square) |
| `ink` | ![#26231F](https://img.shields.io/badge/%2326231F-26231F?style=flat-square) | `shu` | ![#C4513D](https://img.shields.io/badge/%23C4513D-C4513D?style=flat-square) |
| `hairline` | ![#312D28](https://img.shields.io/badge/%23312D28-312D28?style=flat-square) | `kintsugi` | ![#C69C4D](https://img.shields.io/badge/%23C69C4D-C69C4D?style=flat-square) |
| `ai` | ![#5B7C91](https://img.shields.io/badge/%235B7C91-5B7C91?style=flat-square) | `koke` | ![#788F72](https://img.shields.io/badge/%23788F72-788F72?style=flat-square) |

[Theme tokens](src/theme/tokens.ts) · [Square brand mark](docs/assets/yume-logo.svg)

## Quick Start for iOS and Android

Use Node.js 22 or newer on a supported LTS release.

### Expo Go on a phone

```sh
npm ci
npx expo start --go
```

Scan the QR code with an Expo Go build that supports SDK 54. On Android, install the matching build from Expo. On an iPhone, Expo’s `eas go` command can distribute one through your TestFlight team with an Apple Developer Program membership. [Android download](https://expo.dev/go?sdkVersion=54&platform=android&device=true) · [iPhone setup](https://expo.dev/go?sdkVersion=54&platform=ios&device=true)

```sh
npx expo start --go --tunnel
```

Use the tunnel command if your phone can’t reach your computer over the local network. In **Rest**, tap **Test Incoming Call → Answer** to hear Yume using the device’s English speech voices. The call and local recording work without cloud credentials. To preview a finished reading, open **Journal** and tap **Load sample entries**.

### Native development builds

Run `npm run android` with Android Studio, the Android SDK, and a JDK. On macOS with Xcode, run `npm run ios`. Reconnect to an installed build with `npx expo start --dev-client`. Use a development build to test custom ringtone delivery, the `yume://wake-call` link, and Android’s lock-screen call presentation. [Expo local development builds](https://docs.expo.dev/guides/local-app-development/)

1. In **Alarm**, set a recurring alarm a minute or two ahead and grant notification permission. On Android, enable **Alarms & reminders** for exact timing and allow full-screen alerts if prompted.
2. Test with Yume open and with the phone locked. Android can open the call full-screen while locked if the system allows it. On iOS, tap the time-sensitive notification to open the incoming call. Sound and delivery follow system notification and Focus settings.
3. **Answer**, grant microphone permission, and speak. Pause for about five seconds to hear a nudge. **Mute / Pause** puts the microphone on hold. **End Call & Save** keeps the recording on the device and starts analysis when the cloud is configured.

If you already had an alarm in an older Android build, save it again in the development build to switch it to full-screen delivery.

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
- **Hanafuda Deck** — Collect illustrated cards inspired by recurring dream motifs.
- **Emakimono Realm** — Explore a painted map that grows with the places you dream about.

## Project Checks

```sh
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
