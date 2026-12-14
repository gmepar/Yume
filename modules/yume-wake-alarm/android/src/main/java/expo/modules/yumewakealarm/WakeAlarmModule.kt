package expo.modules.yumewakealarm

import android.app.Activity
import android.app.AlarmManager
import android.app.KeyguardManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import android.view.WindowManager
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.UUID

class WakeAlarmModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext)

  override fun definition() = ModuleDefinition {
    Name("YumeWakeAlarm")
    Events("onAlarm")

    OnStartObserving("onAlarm") {
      WakeAlarmScheduler.presentInApp = { alarm ->
        val activity = appContext.currentActivity
        val locked = context.service<KeyguardManager>().isKeyguardLocked
        if (activity?.hasWindowFocus() != true || locked) false else {
          sendEvent("onAlarm", mapOf("alarmId" to alarm.id, "ringtone" to alarm.ringtone))
          true
        }
      }
    }
    OnStopObserving("onAlarm") { WakeAlarmScheduler.presentInApp = null }
    OnDestroy { WakeAlarmScheduler.presentInApp = null }

    // Do not read preferences or contact AlarmManager on the listener registration path.
    AsyncFunction<Unit>("restoreIfNeeded") {
      val app = appContext.reactContext
      if (app != null && !WakeAlarmScheduler.canScheduleExactly(app)) WakeAlarmScheduler.restore(app)
    }

    AsyncFunction("reset") { WakeAlarmScheduler.reset(context) }

    Function("getAccess") {
      appContext.reactContext?.let { app ->
        mapOf(
          "exact" to WakeAlarmScheduler.canScheduleExactly(app),
          "fullScreen" to WakeAlarmScheduler.canPresentFullScreen(app)
        )
      }
    }

    AsyncFunction("openSettings") { kind: String ->
      val action = if (kind == "exact") Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM
        else Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT
      context.startActivity(Intent(action, Uri.parse("package:${context.packageName}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    AsyncFunction("scheduleWeekly") { hour: Int, minute: Int, weekdays: List<Int>, ringtone: String, sound: String, chime: Boolean, vibrate: Boolean ->
      require(hour in 0..23 && minute in 0..59 && weekdays.isNotEmpty() && weekdays.all { it in 0..6 })
      val id = "$ANDROID_ALARM_PREFIX${UUID.randomUUID()}"
      WakeAlarmScheduler.save(context, WakeAlarm(id, ringtone, sound, hour, minute, weekdays.toSet(), chime = chime, vibrate = vibrate))
      id
    }

    AsyncFunction("scheduleSnooze") { minutes: Int, ringtone: String, sound: String, chime: Boolean, vibrate: Boolean ->
      require(minutes > 0)
      val id = "${ANDROID_ALARM_PREFIX}snooze"
      WakeAlarmScheduler.save(context, WakeAlarm(id, ringtone, sound, timestamp = System.currentTimeMillis() + minutes * 60_000L, chime = chime, vibrate = vibrate))
      id
    }

    AsyncFunction("cancel") { id: String -> WakeAlarmScheduler.cancel(context, id) }

    Function("dismissAlert") { id: String -> WakeAlarmScheduler.dismissAlert(context, id) }

    AsyncFunction("releaseWindow") { id: String ->
      appContext.currentActivity?.let { WakeAlarmWindow.release(it, id) }
    }.runOnQueue(Queues.MAIN)
  }
}

private const val ANDROID_ALARM_PREFIX = "native-wake:"
private const val ALARM_ACTION = "expo.modules.yumewakealarm.WAKE"
private const val LAUNCH_TOKEN = "expo.modules.yumewakealarm.LAUNCH_TOKEN"
private const val ALARM_NOTIFICATION_ID = 1

private inline fun <reified T : Any> Context.service(): T = requireNotNull(getSystemService(T::class.java))

internal data class WakeAlarm(
  val id: String,
  val ringtone: String,
  val sound: String,
  val hour: Int = 0,
  val minute: Int = 0,
  val weekdays: Set<Int> = emptySet(),
  val timestamp: Long = 0L,
  val chime: Boolean = true,
  val vibrate: Boolean = true
) {
  fun nextAfter(now: Long): Long? {
    if (timestamp != 0L) return timestamp.takeIf { it > now }
    val day = Calendar.getInstance().apply { timeInMillis = now }
    repeat(8) {
      if (day.get(Calendar.DAY_OF_WEEK) - Calendar.SUNDAY in weekdays) {
        val wake = (day.clone() as Calendar).apply {
          set(Calendar.HOUR_OF_DAY, hour)
          set(Calendar.MINUTE, minute)
          set(Calendar.SECOND, 0)
          set(Calendar.MILLISECOND, 0)
        }
        if (wake.timeInMillis > now) return wake.timeInMillis
      }
      day.add(Calendar.DAY_OF_YEAR, 1)
    }
    return null
  }

  fun toJson(): String = JSONObject()
    .put("id", id)
    .put("ringtone", ringtone)
    .put("sound", sound)
    .put("hour", hour)
    .put("minute", minute)
    .put("weekdays", JSONArray(weekdays.toList()))
    .put("timestamp", timestamp)
    .put("chime", chime)
    .put("vibrate", vibrate)
    .toString()

  companion object {
    fun decode(value: String?): WakeAlarm? {
      if (value == null) return null
      return runCatching {
        val record = JSONObject(value)
        val weekdays = record.getJSONArray("weekdays")
        require(weekdays.length() <= 7)
        WakeAlarm(
          record.getString("id"), record.getString("ringtone"), record.getString("sound"),
          record.getInt("hour"), record.getInt("minute"),
          (0 until weekdays.length()).map { weekdays.getInt(it) }.toSet(), record.getLong("timestamp"),
          record.optBoolean("chime", true), record.optBoolean("vibrate", true)
        ).also { alarm ->
          require(alarm.id.startsWith(ANDROID_ALARM_PREFIX))
          require(alarm.hour in 0..23 && alarm.minute in 0..59)
          require(alarm.weekdays.all { it in 0..6 })
          require(alarm.timestamp > 0L || alarm.weekdays.isNotEmpty())
        }
      }.getOrNull()
    }
  }
}

internal object WakeAlarmScheduler {
  @Volatile var presentInApp: ((WakeAlarm) -> Boolean)? = null

  fun state(context: Context) = context.getSharedPreferences("yume.wake.alarms", Context.MODE_PRIVATE)

  fun canScheduleExactly(context: Context) = Build.VERSION.SDK_INT < 31 ||
    context.service<AlarmManager>().canScheduleExactAlarms()

  fun canPresentFullScreen(context: Context) = Build.VERSION.SDK_INT < 34 ||
    context.service<NotificationManager>().canUseFullScreenIntent()

  private fun alarmIntent(context: Context, id: String) = PendingIntent.getBroadcast(
    context, 0, Intent(context, WakeAlarmReceiver::class.java)
      .setAction(ALARM_ACTION)
      .setData(Uri.fromParts("yume-wake", id, null)),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
  )

  @Synchronized
  fun save(context: Context, alarm: WakeAlarm) {
    val previous = state(context).getString("alarm.${alarm.id}", null)
    check(state(context).edit().putString("alarm.${alarm.id}", alarm.toJson()).commit()) {
      "Yume could not save the wake-up alarm on this device."
    }
    try {
      scheduleNext(context, alarm)
    } catch (error: RuntimeException) {
      state(context).edit().putString("alarm.${alarm.id}", previous).apply()
      throw error
    }
  }

  @Synchronized
  fun cancel(context: Context, id: String) {
    context.service<AlarmManager>().cancel(alarmIntent(context, id))
    state(context).edit().remove("alarm.$id").apply()
    dismissAlert(context, id)
  }

  @Synchronized
  fun reset(context: Context) {
    val preferences = state(context)
    preferences.all.keys.map { it.substringAfter('.') }
      .filter { it.startsWith(ANDROID_ALARM_PREFIX) }.toSet().forEach { id ->
        runCatching { cancel(context, id) }
          .onFailure { Log.w("YumeWakeAlarm", "Could not cancel a wake-up alarm", it) }
      }
    // Only this module's private alarm schedules and one-use launch tokens.
    preferences.edit().clear().commit()
  }

  fun dismissAlert(context: Context, id: String) {
    context.service<NotificationManager>().cancel(id, ALARM_NOTIFICATION_ID)
    state(context).edit().remove("launch.$id").apply()
  }

  private fun scheduleNext(context: Context, alarm: WakeAlarm) {
    val next = alarm.nextAfter(System.currentTimeMillis()) ?: return cancel(context, alarm.id)
    val manager = context.service<AlarmManager>()
    val delivery = alarmIntent(context, alarm.id)
    val launcher = context.packageManager.getLaunchIntentForPackage(context.packageName)
    if (canScheduleExactly(context) && launcher != null) {
      val openApp = PendingIntent.getActivity(context, 0, launcher, PendingIntent.FLAG_IMMUTABLE)
      try {
        manager.setAlarmClock(AlarmManager.AlarmClockInfo(next, openApp), delivery)
        return
      } catch (_: SecurityException) {
        // Permission can change between checking it and scheduling this alarm.
      }
    }
    manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, delivery)
  }

  @Synchronized
  fun restore(context: Context) {
    state(context).all.filterKeys { it.startsWith("alarm.") }.forEach { (key, value) ->
      val alarm = WakeAlarm.decode(value as? String) ?: return@forEach
      if (key != "alarm.${alarm.id}") return@forEach
      runCatching { scheduleNext(context, alarm) }
        .onFailure { Log.w("YumeWakeAlarm", "Could not restore a wake-up alarm", it) }
    }
  }

  @Synchronized
  fun ring(context: Context, id: String) {
    val alarm = WakeAlarm.decode(state(context).all["alarm.$id"] as? String) ?: return
    if (alarm.id != id) return
    if (alarm.timestamp == 0L) {
      // An error re-arming tomorrow should never swallow the alert due now.
      runCatching { scheduleNext(context, alarm) }
        .onFailure { Log.w("YumeWakeAlarm", "Could not schedule the next wake-up", it) }
    } else state(context).edit().remove("alarm.$id").apply()

    if (runCatching { presentInApp?.invoke(alarm) }.getOrNull() == true) return
    showAlert(context, alarm)
  }

  private fun showAlert(context: Context, alarm: WakeAlarm) {
    val manager = context.service<NotificationManager>()
    if (!manager.areNotificationsEnabled()) return
    val mainActivity = context.packageManager.getLaunchIntentForPackage(context.packageName)?.component ?: return
    val token = UUID.randomUUID().toString()
    if (!state(context).edit().putString("launch.${alarm.id}", token).commit()) return
    val callUri = Uri.Builder().scheme("yume").authority("wake-call")
      .appendQueryParameter("ringtone", alarm.ringtone)
      .appendQueryParameter("alarmId", alarm.id)
      .build()
    val incoming = Intent(Intent.ACTION_VIEW, callUri).setComponent(mainActivity)
      .putExtra(LAUNCH_TOKEN, token)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    val presentCall = PendingIntent.getActivity(context, 0, incoming, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    val vibration = longArrayOf(0, 250, 180, 250, 600, 250, 180, 250)
    val sound = if (alarm.chime) Uri.parse("android.resource://${context.packageName}/raw/${alarm.sound.substringBeforeLast('.')}") else null
    val tone = if (alarm.chime) alarm.ringtone else "silent"
    val channelId = "yume-wake-$tone" + if (alarm.vibrate) "" else "-still"
    val audio = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
      .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build()
    val builder = if (Build.VERSION.SDK_INT >= 26) {
      if (manager.getNotificationChannel(channelId) == null) {
        manager.createNotificationChannel(NotificationChannel(channelId, "Yume wake-up alarm", NotificationManager.IMPORTANCE_HIGH).apply {
          lockscreenVisibility = Notification.VISIBILITY_PUBLIC
          setSound(sound, audio)
          if (alarm.vibrate) vibrationPattern = vibration
          enableVibration(alarm.vibrate)
        })
      }
      Notification.Builder(context, channelId)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(context).setPriority(Notification.PRIORITY_HIGH).apply {
        if (alarm.chime) setSound(sound, audio)
        if (alarm.vibrate) setVibrate(vibration)
      }
    }

    builder.setSmallIcon(R.drawable.yume_alarm_moon)
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setContentTitle("Yume · 夢")
      .setContentText("Your wake-up call is ready. Tap to answer.")
      .setContentIntent(presentCall)
      .setAutoCancel(true)
    if (canPresentFullScreen(context)) builder.setFullScreenIntent(presentCall, true)
    manager.notify(alarm.id, ALARM_NOTIFICATION_ID, builder.build())
  }
}

class WakeAlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    try {
      if (intent.action == ALARM_ACTION) {
        intent.data?.schemeSpecificPart?.let { WakeAlarmScheduler.ring(context, it) }
      } else {
        WakeAlarmScheduler.restore(context)
      }
    } catch (error: RuntimeException) {
      Log.w("YumeWakeAlarm", "Alarm delivery unavailable", error)
    }
  }
}

object WakeAlarmWindow {
  private var activeAlarm: String? = null

  fun applyForIntent(activity: Activity, intent: Intent?) {
    // Called before MainActivity.onCreate. Ordinary launcher intents should never
    // touch alarm storage, and malformed extras must not prevent the activity starting.
    try {
      val uri = intent?.data
      if (uri?.isHierarchical == true && uri.scheme == "yume" && uri.host == "wake-call") {
        val alarm = uri.getQueryParameter("alarmId")
        val token = intent?.getStringExtra(LAUNCH_TOKEN)
        if (alarm != null && token != null) {
          val state = WakeAlarmScheduler.state(activity)
          if (state.all["launch.$alarm"] == token) {
            state.edit().remove("launch.$alarm").apply()
            activeAlarm = alarm
            setVisible(activity, true)
            return
          }
        }
      }
    } catch (error: RuntimeException) {
      Log.w("YumeWakeAlarm", "Ignoring an invalid alarm launch", error)
    }
    activeAlarm?.let { release(activity, it) }
  }

  fun release(activity: Activity, alarm: String) {
    if (activeAlarm != alarm) return
    activeAlarm = null
    runCatching { setVisible(activity, false) }
      .onFailure { Log.w("YumeWakeAlarm", "Could not release alarm window", it) }
  }

  private fun setVisible(activity: Activity, visible: Boolean) {
    if (Build.VERSION.SDK_INT >= 27) {
      activity.setShowWhenLocked(visible)
      activity.setTurnScreenOn(visible)
    } else {
      @Suppress("DEPRECATION")
      val flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
      if (visible) activity.window.addFlags(flags) else activity.window.clearFlags(flags)
    }
  }
}
