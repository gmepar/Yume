<p align="center">
  <img src="docs/assets/yume-banner.svg" width="960" alt="Yume · 夢">
</p>

<p align="center"><strong>A quiet wake-up call and an English dream journal.</strong></p>

<p align="center">
  <a href="https://github.com/gmepar/Yume/releases/download/latest-apk/Yume.apk"><img src="https://img.shields.io/badge/Download_Yume.apk-C44D3B?style=for-the-badge&amp;labelColor=0E0F12&amp;logo=android&amp;logoColor=F4F0E8" alt="Download the latest Yume Android APK"></a>
</p>

<p align="center"><a href="https://github.com/gmepar/Yume/releases/tag/latest-apk">View release</a> · The APK download refreshes after each successful build on <code>main</code>.</p>

## Wake, remember, reflect

Yume is a mobile dream journal for iOS and Android. Answer a morning call and tell Yume what you remember. She asks follow-up questions, then saves the conversation and an illustrated entry when you’re ready.

- **Journal** keeps the dream narrative, call transcript, psychological reflection, and folklore reading together. Add a private note or share an illustrated postcard.
- **Realm** places dreams on a scroll map by biome. Pan, pinch, and tap a seal to reopen an entry.
- **Archive** collects recurring dream symbols as Hanafuda cards. Log daytime reality checks to build Lucidity Resonance.

## Install on Android

1. Open [**Download Yume.apk**](https://github.com/gmepar/Yume/releases/download/latest-apk/Yume.apk) on your Android phone.
2. Open the downloaded file. If prompted, allow your browser or file manager to install the app, then tap **Install**.
3. Open Yume and tap **Preview Morning Call** in **Rest**. Allow microphone access when asked. Try a few replies, then say **“save it”** or tap **Finish & Save**.

Voice input uses the phone’s installed English speech service. Typed replies are available when the speech service is unavailable. The optional cloud service provides AI follow-ups and analysis when configured. [Cloud service setup](supabase/README.md)

## Android release builds

GitHub Actions builds a signed standalone APK on pushes to `main` and on manual runs. A successful run uploads `Yume.apk` as a workflow artifact and replaces the direct download on the `latest-apk` prerelease. [Build runs](https://github.com/gmepar/Yume/actions/workflows/build-android-apk.yml)
