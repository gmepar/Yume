<p align="center">
  <a href="https://github.com/gmepar/Yume/releases/download/latest-apk/Yume.apk"><img src="https://img.shields.io/badge/Download_Yume.apk-C44D3B?style=for-the-badge&amp;labelColor=0E0F12&amp;logo=android&amp;logoColor=F4F0E8" alt="Download the latest Yume Android APK"></a>
</p>

<p align="center">
  <img src="docs/assets/yume-banner.svg" width="960" alt="Yume · 夢">
</p>

<p align="center"><strong>A quiet wake-up call and an English dream journal.</strong></p>

<p align="center"><a href="https://github.com/gmepar/Yume/releases/tag/latest-apk">View release</a> · The APK download refreshes after each successful build on <code>main</code>.</p>

## Wake, remember, reflect

**Rest** · Tap the clock to set a wake time, choose weekdays, and adjust the chime and vibration. Preview a call whenever you like. If nothing comes to mind, **No dream today** keeps your streak going.

**Journal** · Use **New Dream** to speak or write at any hour. Search a phrase, symbol, or reflection. Bookmark a favorite, mark a lucid dream, rate its vividness, or revise your entry. Open a dream for a psychological reading, a folklore interpretation, and an illustrated postcard.

**Realm** · Follow your dreams across six regions of an illustrated scroll. Pinch to zoom and tap a seal to revisit an entry.

**Archive** · See how often symbols return, look back at your dream moods, and explore the Hanafuda deck. Log a daytime reality check to build Lucidity Resonance.

## Install on Android

1. Download [**Yume.apk**](https://github.com/gmepar/Yume/releases/download/latest-apk/Yume.apk) on your phone and open the file.
2. If prompted, allow your browser or file manager to install the app and tap **Install**.
3. Choose a wake time and preview a voice, or skip setup. Enable notifications for wake-up calls. If **Rest** shows an alarm access reminder, tap it to review Android’s timing permissions.

## Try a morning call

In **Rest**, tap **Preview Morning Call** and answer. Describe a dream in English, pause for a moment, then add another detail. Yume listens through short pauses and asks at most two follow-up questions. Say **“save it”** or tap **Save & End** to open your entry.

Use the header gear for **Voice & Pacing**. Choose an English voice, set a calm or normal pace, and choose how long Yume waits after you pause. The default is 4.5 seconds. You can type if microphone access or speech recognition is unavailable.

## Keep a copy

In **Settings**, use **Export Journal** to share a JSON or Markdown backup with a trusted destination. The files contain private text, including dialogue and reflections. Recordings, images, and sample entries stay out of the backup. Make a copy before uninstalling.

The standalone app works with a local journal and built-in readings. Network voices depend on your phone’s speech service. [Optional cloud setup](supabase/README.md) enables hosted voice, analysis, and sync.

GitHub Actions builds a signed standalone APK on pushes to `main` and on manual runs. A successful run uploads `Yume.apk` as a workflow artifact and replaces the direct download on the `latest-apk` prerelease. [Build runs](https://github.com/gmepar/Yume/actions/workflows/build-android-apk.yml)
