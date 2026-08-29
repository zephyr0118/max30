package com.max30.checkin

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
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
import java.util.Calendar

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
      val intent = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }

      launchIntent(context, intent)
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
      prefs
        .edit()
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
      cancelReminder(context, DAILY_REQUEST_CODE, ACTION_DAILY_REMINDER)
      context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit().clear().apply()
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

    private const val CHANNEL_ID = "max30-daily-reminder"
    private const val CHANNEL_NAME = "Max30 Reminder"
    private const val ACTION_DAILY_REMINDER = "com.max30.checkin.action.DAILY_REMINDER"
    private const val ACTION_TEST_REMINDER = "com.max30.checkin.action.TEST_REMINDER"
    private const val DAILY_REQUEST_CODE = 4031
    private const val TEST_REQUEST_CODE = 4032
    private const val DAILY_NOTIFICATION_ID = 7031
    private const val TEST_NOTIFICATION_ID = 7032

    fun ensureNotificationChannel(context: Context) {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
        return
      }

      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      val existing = manager.getNotificationChannel(CHANNEL_ID)
      if (existing != null) {
        return
      }

      val channel = NotificationChannel(CHANNEL_ID, CHANNEL_NAME, NotificationManager.IMPORTANCE_HIGH).apply {
        description = "Max30 workout reminders"
        enableVibration(true)
        lockscreenVisibility = NotificationCompat.VISIBILITY_PUBLIC
      }
      manager.createNotificationChannel(channel)
    }

    fun scheduleStoredDailyReminder(context: Context) {
      val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      if (!prefs.getBoolean(KEY_ENABLED, false)) {
        return
      }

      val hour = prefs.getInt(KEY_HOUR, 19)
      val minute = prefs.getInt(KEY_MINUTE, 0)
      val title = prefs.getString(KEY_TITLE, "Max30 Reminder") ?: "Max30 Reminder"
      val body = prefs.getString(KEY_BODY, "Time to complete today's workout.") ?: "Time to complete today's workout."
      val triggerAtMillis = computeNextTriggerAtMillis(hour, minute)

      scheduleReminder(
        context = context,
        triggerAtMillis = triggerAtMillis,
        title = title,
        body = body,
        requestCode = DAILY_REQUEST_CODE,
        action = ACTION_DAILY_REMINDER,
        rescheduleDaily = true,
      )
    }

    fun showReminderNotification(context: Context, title: String, body: String, rescheduleDaily: Boolean) {
      ensureNotificationChannel(context)

      val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)?.apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      }

      val contentIntent =
        launchIntent?.let {
          PendingIntent.getActivity(
            context,
            CONTENT_INTENT_REQUEST_CODE,
            it,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
          )
        }

      val notificationId = if (rescheduleDaily) DAILY_NOTIFICATION_ID else TEST_NOTIFICATION_ID
      val notification =
        NotificationCompat.Builder(context, CHANNEL_ID)
          .setSmallIcon(context.applicationInfo.icon)
          .setContentTitle(title)
          .setContentText(body)
          .setStyle(NotificationCompat.BigTextStyle().bigText(body))
          .setPriority(NotificationCompat.PRIORITY_HIGH)
          .setCategory(NotificationCompat.CATEGORY_REMINDER)
          .setAutoCancel(true)
          .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
          .setDefaults(NotificationCompat.DEFAULT_ALL)
          .apply {
            if (contentIntent != null) {
              setContentIntent(contentIntent)
            }
          }
          .build()

      NotificationManagerCompat.from(context).notify(notificationId, notification)

      if (rescheduleDaily) {
        scheduleStoredDailyReminder(context)
      }
    }

    private fun computeNextTriggerAtMillis(hour: Int, minute: Int): Long {
      val calendar = Calendar.getInstance().apply {
        set(Calendar.HOUR_OF_DAY, hour)
        set(Calendar.MINUTE, minute)
        set(Calendar.SECOND, 0)
        set(Calendar.MILLISECOND, 0)
      }

      if (calendar.timeInMillis <= System.currentTimeMillis()) {
        calendar.add(Calendar.DAY_OF_YEAR, 1)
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
    ) {
      ensureNotificationChannel(context)

      val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val intent =
        Intent(context, ReminderReceiver::class.java).apply {
          this.action = action
          putExtra("title", title)
          putExtra("body", body)
          putExtra("rescheduleDaily", rescheduleDaily)
        }

      val pendingIntent =
        PendingIntent.getBroadcast(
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

    private fun cancelReminder(context: Context, requestCode: Int, action: String) {
      val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val intent = Intent(context, ReminderReceiver::class.java).apply {
        this.action = action
      }
      val pendingIntent =
        PendingIntent.getBroadcast(
          context,
          requestCode,
          intent,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
      alarmManager.cancel(pendingIntent)
      pendingIntent.cancel()
    }

    private const val CONTENT_INTENT_REQUEST_CODE = 4041
  }
}
