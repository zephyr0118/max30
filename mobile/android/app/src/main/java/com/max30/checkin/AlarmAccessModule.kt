package com.max30.checkin

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

class AlarmAccessModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "AlarmAccess"

  @ReactMethod
  fun getStatus(promise: Promise) {
    try {
      val context = reactApplicationContext
      val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val powerManager = context.getSystemService(Context.POWER_SERVICE) as PowerManager
      val exactAlarmSupported = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
      val exactAlarmGranted = if (exactAlarmSupported) alarmManager.canScheduleExactAlarms() else true

      val payload = Arguments.createMap().apply {
        putBoolean("exactAlarmSupported", exactAlarmSupported)
        putBoolean("exactAlarmGranted", exactAlarmGranted)
        putBoolean("needsExactAlarmPermission", exactAlarmSupported && !exactAlarmGranted)
        putBoolean("ignoringBatteryOptimizations", powerManager.isIgnoringBatteryOptimizations(context.packageName))
        putBoolean("notificationsEnabled", NotificationManagerCompat.from(context).areNotificationsEnabled())
        putString("manufacturer", Build.MANUFACTURER ?: "")
        putInt("sdkInt", Build.VERSION.SDK_INT)
      }

      promise.resolve(payload)
    } catch (error: Exception) {
      promise.reject("ALARM_ACCESS_STATUS_ERROR", error)
    }
  }

  @ReactMethod
  fun openExactAlarmSettings(promise: Promise) {
    try {
      val context = reactApplicationContext
      val intent =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
            data = Uri.parse("package:${context.packageName}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
        } else {
          createAppDetailsIntent(context)
        }

      launchIntent(context, intent)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("OPEN_EXACT_ALARM_SETTINGS_ERROR", error)
    }
  }

  @ReactMethod
  fun openBatteryOptimizationSettings(promise: Promise) {
    try {
      val context = reactApplicationContext
      val powerManager = context.getSystemService(Context.POWER_SERVICE) as PowerManager

      if (!powerManager.isIgnoringBatteryOptimizations(context.packageName) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        val requestIntent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
          data = Uri.parse("package:${context.packageName}")
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        if (requestIntent.resolveActivity(context.packageManager) != null) {
          context.startActivity(requestIntent)
          promise.resolve(null)
          return
        }
      }

      val vendorIntent = createVendorBackgroundIntent(context)
      launchIntent(context, vendorIntent ?: createAppDetailsIntent(context))
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("OPEN_BATTERY_SETTINGS_ERROR", error)
    }
  }

  @ReactMethod
  fun openNotificationSettings(promise: Promise) {
    try {
      val context = reactApplicationContext
      val intent =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
            putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
        } else {
          createAppDetailsIntent(context)
        }

      launchIntent(context, intent)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("OPEN_NOTIFICATION_SETTINGS_ERROR", error)
    }
  }

  @ReactMethod
  fun scheduleDailyReminder(hour: Int, minute: Int, title: String, body: String, promise: Promise) {
    try {
      val context = reactApplicationContext
      val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      prefs.edit()
        .putBoolean(KEY_ENABLED, true)
        .putInt(KEY_HOUR, hour)
        .putInt(KEY_MINUTE, minute)
        .putString(KEY_TITLE, title)
        .putString(KEY_BODY, body)
        .apply()

      scheduleStoredDailyReminder(context)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("SCHEDULE_DAILY_REMINDER_ERROR", error)
    }
  }

  @ReactMethod
  fun cancelDailyReminder(promise: Promise) {
    try {
      val context = reactApplicationContext
      cancelScheduledBurst(context)
      context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit().clear().apply()
      NotificationManagerCompat.from(context).cancel(DAILY_NOTIFICATION_ID)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("CANCEL_DAILY_REMINDER_ERROR", error)
    }
  }

  @ReactMethod
  fun scheduleTestReminder(delaySeconds: Int, title: String, body: String, promise: Promise) {
    try {
      val context = reactApplicationContext
      scheduleReminder(
        context = context,
        triggerAtMillis = System.currentTimeMillis() + (delaySeconds * 1000L),
        title = title,
        body = body,
        requestCode = TEST_REQUEST_CODE,
        action = ACTION_TEST_REMINDER,
        rescheduleDaily = false,
        tier = 0,
      )
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("SCHEDULE_TEST_REMINDER_ERROR", error)
    }
  }

  private fun createAppDetailsIntent(context: Context): Intent {
    return Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
      data = Uri.parse("package:${context.packageName}")
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
  }

  private fun createVendorBackgroundIntent(context: Context): Intent? {
    val candidates = listOf(
      ComponentName("com.oplus.battery", "com.oplus.powermanager.fuelgaue.PowerUsageModelActivity"),
      ComponentName("com.coloros.oppoguardelf", "com.coloros.powermanager.fuelgaue.PowerUsageModelActivity"),
      ComponentName("com.oneplus.security", "com.oneplus.security.chainlaunch.view.ChainLaunchAppListActivity"),
      ComponentName("com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity"),
    )

    for (component in candidates) {
      val intent = Intent().apply {
        this.component = component
        putExtra("packageName", context.packageName)
        putExtra("pkgName", context.packageName)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      if (intent.resolveActivity(context.packageManager) != null) {
        return intent
      }
    }
    return null
  }

  private fun launchIntent(context: Context, intent: Intent) {
    val safeIntent =
      if (intent.resolveActivity(context.packageManager) != null) {
        intent
      } else {
        createAppDetailsIntent(context)
      }

    context.startActivity(safeIntent)
  }

  companion object {
    private const val PREFS_NAME = "max30_alarm_prefs"
    private const val KEY_ENABLED = "enabled"
    private const val KEY_HOUR = "hour"
    private const val KEY_MINUTE = "minute"
    private const val KEY_TITLE = "title"
    private const val KEY_BODY = "body"
    private const val KEY_MUTED_DATE = "muted_date"

    private const val CHANNEL_ID = "max30-strong-reminder-v2"
    private const val CHANNEL_NAME = "Max30 强提醒"
    const val ACTION_DAILY_REMINDER = "com.max30.checkin.action.DAILY_REMINDER"
    const val ACTION_TEST_REMINDER = "com.max30.checkin.action.TEST_REMINDER"
    const val ACTION_MARK_DONE = "com.max30.checkin.action.MARK_DONE"
    const val ACTION_SNOOZE = "com.max30.checkin.action.SNOOZE"
    const val ACTION_SNOOZE_DELIVERY = "com.max30.checkin.action.SNOOZE_DELIVERY"

    private const val BASE_REQUEST_CODE = 4100
    private const val TEST_REQUEST_CODE = 4032
    private const val SNOOZE_REQUEST_CODE = 4099
    private const val CONTENT_INTENT_REQUEST_CODE = 4041
    private const val DONE_ACTION_REQUEST_CODE = 4042
    private const val SNOOZE_ACTION_REQUEST_CODE = 4043

    private const val DAILY_NOTIFICATION_ID = 7031
    private const val TEST_NOTIFICATION_ID = 7032

    private const val HORIZON_DAYS = 30
    private val REMINDER_OFFSETS_MINUTES = intArrayOf(0, 20, 60, 120)

    fun ensureNotificationChannel(context: Context) {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return

      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      if (manager.getNotificationChannel(CHANNEL_ID) != null) return

      val alarmSound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
      val audioAttributes = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()

      val channel = NotificationChannel(CHANNEL_ID, CHANNEL_NAME, NotificationManager.IMPORTANCE_HIGH).apply {
        description = "Max30 训练强提醒：声音、震动、锁屏横幅与重复催促"
        enableVibration(true)
        vibrationPattern = longArrayOf(0, 500, 220, 500, 220, 900)
        enableLights(true)
        lockscreenVisibility = NotificationCompat.VISIBILITY_PUBLIC
        setSound(alarmSound, audioAttributes)
      }
      manager.createNotificationChannel(channel)
    }

    fun scheduleStoredDailyReminder(context: Context) {
      val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      if (!prefs.getBoolean(KEY_ENABLED, false)) return

      ensureNotificationChannel(context)
      cancelScheduledBurst(context)

      val hour = prefs.getInt(KEY_HOUR, 19)
      val minute = prefs.getInt(KEY_MINUTE, 0)
      val now = System.currentTimeMillis()

      for (dayOffset in 0 until HORIZON_DAYS) {
        for (tier in REMINDER_OFFSETS_MINUTES.indices) {
          val trigger = computeTriggerAtMillis(hour, minute, dayOffset, REMINDER_OFFSETS_MINUTES[tier]) ?: continue
          if (trigger <= now + 1000L) continue

          val requestCode = BASE_REQUEST_CODE + (dayOffset * 10) + tier
          scheduleReminder(
            context = context,
            triggerAtMillis = trigger,
            title = tierTitle(tier),
            body = tierBody(tier),
            requestCode = requestCode,
            action = ACTION_DAILY_REMINDER,
            rescheduleDaily = true,
            tier = tier,
          )
        }
      }
    }

    fun showReminderNotification(
      context: Context,
      title: String,
      body: String,
      rescheduleDaily: Boolean,
      isTest: Boolean = false,
    ) {
      ensureNotificationChannel(context)

      if (!isTest && isMutedToday(context)) {
        if (rescheduleDaily) scheduleStoredDailyReminder(context)
        return
      }

      val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)?.apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      }
      val contentIntent = launchIntent?.let {
        PendingIntent.getActivity(
          context,
          CONTENT_INTENT_REQUEST_CODE,
          it,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
      }

      val doneIntent = PendingIntent.getBroadcast(
        context,
        DONE_ACTION_REQUEST_CODE,
        Intent(context, ReminderReceiver::class.java).apply { action = ACTION_MARK_DONE },
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )

      val snoozeIntent = PendingIntent.getBroadcast(
        context,
        SNOOZE_ACTION_REQUEST_CODE,
        Intent(context, ReminderReceiver::class.java).apply { action = ACTION_SNOOZE },
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )

      val notificationId = if (isTest) TEST_NOTIFICATION_ID else DAILY_NOTIFICATION_ID
      val builder = NotificationCompat.Builder(context, CHANNEL_ID)
        .setSmallIcon(context.applicationInfo.icon)
        .setContentTitle(title)
        .setContentText(body)
        .setStyle(NotificationCompat.BigTextStyle().bigText(body))
        .setPriority(NotificationCompat.PRIORITY_MAX)
        .setCategory(NotificationCompat.CATEGORY_ALARM)
        .setAutoCancel(false)
        .setOnlyAlertOnce(false)
        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        .setDefaults(0)
        .setVibrate(longArrayOf(0, 500, 220, 500, 220, 900))
        .setOngoing(false)

      if (contentIntent != null) builder.setContentIntent(contentIntent)
      if (!isTest) {
        builder.addAction(0, "15分钟后提醒", snoozeIntent)
        builder.addAction(0, "今天已完成", doneIntent)
      }

      try {
        NotificationManagerCompat.from(context).notify(notificationId, builder.build())
      } catch (_: SecurityException) {
        // Android 13+ notification permission may have been revoked after scheduling.
      }

      if (rescheduleDaily) {
        scheduleStoredDailyReminder(context)
      }
    }

    fun markTodayDone(context: Context) {
      context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .edit()
        .putString(KEY_MUTED_DATE, todayKey())
        .apply()
      cancelReminder(context, SNOOZE_REQUEST_CODE, ACTION_SNOOZE_DELIVERY)
      NotificationManagerCompat.from(context).cancel(DAILY_NOTIFICATION_ID)
    }

    fun snooze(context: Context, minutes: Int = 15) {
      if (isMutedToday(context)) return
      NotificationManagerCompat.from(context).cancel(DAILY_NOTIFICATION_ID)
      scheduleReminder(
        context = context,
        triggerAtMillis = System.currentTimeMillis() + minutes * 60_000L,
        title = "Max30 · 该回来训练了",
        body = "你刚才选择了稍后提醒。现在就是那个“稍后”。",
        requestCode = SNOOZE_REQUEST_CODE,
        action = ACTION_SNOOZE_DELIVERY,
        rescheduleDaily = false,
        tier = 9,
      )
    }

    private fun tierTitle(tier: Int): String =
      when (tier) {
        0 -> "Max30 · 训练时间到了"
        1 -> "Max30 · 20分钟过去了"
        2 -> "Max30 · 今天还没打卡"
        else -> "Max30 · 最后一次强提醒"
      }

    private fun tierBody(tier: Int): String =
      when (tier) {
        0 -> "现在开始，先做5分钟也算开始。点开 Max30，别把今天留给明天。"
        1 -> "提醒不是来陪你划掉的。穿鞋、起身、开始第一组。"
        2 -> "一个小时过去了。今天的训练还在等你，完成后点“今天已完成”即可停止催促。"
        else -> "今天还没结束。给自己最后一次机会：现在开始，完成后本日不再提醒。"
      }

    private fun computeTriggerAtMillis(hour: Int, minute: Int, dayOffset: Int, extraMinutes: Int): Long? {
      val calendar = Calendar.getInstance().apply {
        add(Calendar.DAY_OF_YEAR, dayOffset)
        set(Calendar.HOUR_OF_DAY, hour)
        set(Calendar.MINUTE, minute)
        set(Calendar.SECOND, 0)
        set(Calendar.MILLISECOND, 0)
      }
      val targetYear = calendar.get(Calendar.YEAR)
      val targetDay = calendar.get(Calendar.DAY_OF_YEAR)
      calendar.add(Calendar.MINUTE, extraMinutes)
      if (calendar.get(Calendar.YEAR) != targetYear || calendar.get(Calendar.DAY_OF_YEAR) != targetDay) {
        return null
      }
      return calendar.timeInMillis
    }

    private fun scheduleReminder(
      context: Context,
      triggerAtMillis: Long,
      title: String,
      body: String,
      requestCode: Int,
      action: String,
      rescheduleDaily: Boolean,
      tier: Int,
    ) {
      ensureNotificationChannel(context)

      val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val intent = Intent(context, ReminderReceiver::class.java).apply {
        this.action = action
        putExtra("title", title)
        putExtra("body", body)
        putExtra("rescheduleDaily", rescheduleDaily)
        putExtra("tier", tier)
      }
      val pendingIntent = PendingIntent.getBroadcast(
        context,
        requestCode,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )

      alarmManager.cancel(pendingIntent)

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && alarmManager.canScheduleExactAlarms()) {
        alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pendingIntent)
      } else {
        alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pendingIntent)
      }
    }

    private fun cancelScheduledBurst(context: Context) {
      for (dayOffset in 0 until HORIZON_DAYS) {
        for (tier in REMINDER_OFFSETS_MINUTES.indices) {
          cancelReminder(context, BASE_REQUEST_CODE + (dayOffset * 10) + tier, ACTION_DAILY_REMINDER)
        }
      }
      cancelReminder(context, SNOOZE_REQUEST_CODE, ACTION_SNOOZE_DELIVERY)
    }

    private fun cancelReminder(context: Context, requestCode: Int, action: String) {
      val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val pendingIntent = PendingIntent.getBroadcast(
        context,
        requestCode,
        Intent(context, ReminderReceiver::class.java).apply { this.action = action },
        PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE,
      )
      if (pendingIntent != null) {
        alarmManager.cancel(pendingIntent)
        pendingIntent.cancel()
      }
    }

    private fun isMutedToday(context: Context): Boolean {
      return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .getString(KEY_MUTED_DATE, null) == todayKey()
    }

    private fun todayKey(): String =
      SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
  }
}
