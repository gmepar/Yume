package expo.modules.yumewakealarm

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DreamSpeechModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private var current: Turn? = null

  override fun definition() = ModuleDefinition {
    Name("YumeDreamSpeech")
    Events("onSpeechUpdate")

    AsyncFunction("isAvailable") {
      val context = appContext.reactContext
      context != null && (hasDeviceRecognizer(context) || hasSystemRecognizer(context))
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("listen") { promise: Promise ->
      val context = appContext.reactContext
      when {
        context == null -> promise.resolve(result(error = "unavailable"))
        context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED ->
          promise.resolve(result(error = "permission"))
        current != null -> promise.resolve(result(error = "failed"))
        else -> {
          val turn = Turn(context, promise, hasSystemRecognizer(context))
          current = turn
          when {
            hasDeviceRecognizer(context) -> turn.start(onDevice = true)
            turn.hasSystem -> turn.start(onDevice = false)
            else -> turn.finish(error = "unavailable")
          }
        }
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("stop") { current?.stop() }.runOnQueue(Queues.MAIN)
    AsyncFunction("cancel") { cancel() }.runOnQueue(Queues.MAIN)
    OnActivityEntersBackground { main.post { cancel() } }
    OnDestroy { main.post { cancel() } }
  }

  private fun cancel() {
    current?.finish(error = "cancelled")
  }

  private inner class Turn(private val context: Context, private val promise: Promise, val hasSystem: Boolean) {
    private var recognizer: SpeechRecognizer? = null
    private var deadline: Runnable? = null
    private var partial = ""
    private var version = 0
    private var lastMeterAt = 0L
    private var finalizing = false

    fun start(onDevice: Boolean) {
      val attempt = ++version
      val listener = listener(attempt, onDevice)
      try {
        val speech = if (onDevice && Build.VERSION.SDK_INT >= 31) {
          SpeechRecognizer.createOnDeviceSpeechRecognizer(context)
        } else {
          SpeechRecognizer.createSpeechRecognizer(context)
        }
        recognizer = speech
        speech.setRecognitionListener(listener)
        speech.startListening(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
          putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
          putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US")
          putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
          putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
          if (onDevice) putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
        })
        schedule(8_000) { recover(onDevice) }
      } catch (_: SecurityException) {
        finish(error = "permission")
      } catch (_: RuntimeException) {
        recover(onDevice)
      }
    }

    private fun listener(attempt: Int, onDevice: Boolean) = object : RecognitionListener {
      private fun active() = current === this@Turn && attempt == version

      override fun onReadyForSpeech(params: Bundle?) {
        if (active() && !finalizing) schedule(45_000) { stop() }
      }

      override fun onBeginningOfSpeech() {
        if (active() && !finalizing) {
          // Interrupt the JS silence window before the first partial words arrive.
          sendEvent("onSpeechUpdate", mapOf("speechBegan" to true))
          schedule(45_000) { stop() }
        }
      }

      override fun onRmsChanged(rmsdB: Float) {
        val now = SystemClock.elapsedRealtime()
        if (!active() || finalizing || !rmsdB.isFinite() || now - lastMeterAt < 80) return
        lastMeterAt = now
        sendEvent("onSpeechUpdate", mapOf("level" to (rmsdB / 10).coerceIn(0f, 1f)))
      }

      override fun onBufferReceived(buffer: ByteArray?) {}

      override fun onEndOfSpeech() {
        if (active() && !finalizing) {
          sendEvent("onSpeechUpdate", mapOf("level" to 0))
          schedule(7_000) { finish(partial, "silence") }
        }
      }

      override fun onError(error: Int) {
        if (!active()) return
        when (error) {
          SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> finish(partial, "silence")
          SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> finish(error = "permission")
          else -> if (partial.isNotEmpty()) finish(partial) else recover(onDevice)
        }
      }

      override fun onResults(results: Bundle?) {
        if (active()) finish(transcript(results).ifBlank { partial }, "silence")
      }

      override fun onPartialResults(partialResults: Bundle?) {
        val text = transcript(partialResults)
        if (!active() || text.isBlank() || text == partial) return
        partial = text
        sendEvent("onSpeechUpdate", mapOf("partialText" to text))
      }

      override fun onEvent(eventType: Int, params: Bundle?) {}
    }

    fun stop() {
      if (finalizing) return
      finalizing = true
      schedule(2_500) { finish(partial, "silence") }
      try {
        recognizer?.stopListening()
      } catch (_: RuntimeException) {
        finish(partial, "failed")
      }
    }

    fun finish(text: String = "", error: String? = null) {
      if (current !== this) return
      current = null
      releaseRecognizer()
      promise.resolve(result(text, error))
    }

    private fun recover(onDevice: Boolean) {
      if (finalizing || !onDevice || !hasSystem) {
        finish(partial, "unavailable")
        return
      }
      releaseRecognizer()
      start(onDevice = false)
    }

    private fun releaseRecognizer() {
      ++version
      deadline?.let(main::removeCallbacks)
      deadline = null
      val speech = recognizer
      recognizer = null
      if (speech != null) {
        runCatching { speech.cancel() }
        runCatching { speech.destroy() }
      }
    }

    private fun schedule(milliseconds: Long, task: () -> Unit) {
      deadline?.let(main::removeCallbacks)
      deadline = Runnable(task).also { main.postDelayed(it, milliseconds) }
    }
  }
}

private fun hasDeviceRecognizer(context: Context) = Build.VERSION.SDK_INT >= 31 &&
  runCatching { SpeechRecognizer.isOnDeviceRecognitionAvailable(context) }.getOrDefault(false)

private fun hasSystemRecognizer(context: Context) =
  runCatching { SpeechRecognizer.isRecognitionAvailable(context) }.getOrDefault(false)

private fun transcript(bundle: Bundle?) = bundle?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
  ?.firstOrNull()?.trim().orEmpty()

private fun result(text: String = "", error: String? = null): Map<String, String> =
  if (text.isNotEmpty() || error == null) mapOf("text" to text) else mapOf("text" to "", "error" to error)
