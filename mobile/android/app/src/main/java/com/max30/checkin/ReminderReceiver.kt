package com.max30.checkin

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.PowerManager

class ReminderReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val powerManager = context.getSystemService(Context.POWER_SERVICE) as PowerManager
    val wakeLock = powerManager.newWakeLock(
      PowerManager.PARTIAL_WAKE_LOCK,
      "Max30:ReminderReceiver",
    )

    try {
      wakeLock.acquire(10_000L)

      when (intent.action) {
        AlarmAccessModule.ACTION_MARK_DONE -> {
          AlarmAccessModule.markTodayDone(context)
        }

        AlarmAccessModule.ACTION_SNOOZE -> {
          AlarmAccessModule.snooze(context, 15)
        }

        AlarmAccessModule.ACTION_SNOOZE_DELIVERY -> {
          AlarmAccessModule.showReminderNotification(
            context = context,
            title = intent.getStringExtra("title") ?: "Max30 · 该回来训练了",
            body = intent.getStringExtra("body") ?: "你选择的稍后提醒到了。现在开始训练。",
            rescheduleDaily = false,
          )
          AlarmAccessModule.scheduleStoredDailyReminder(context)
        }

        AlarmAccessModule.ACTION_TEST_REMINDER -> {
          AlarmAccessModule.showReminderNotification(
            context = context,
            title = intent.getStringExtra("title") ?: "Max30 Test Reminder",
            body = intent.getStringExtra("body") ?: "Background reminder is working.",
            rescheduleDaily = false,
            isTest = true,
          )
        }

        else -> {
          AlarmAccessModule.showReminderNotification(
            context = context,
            title = intent.getStringExtra("title") ?: "Max30 · 训练时间到了",
            body = intent.getStringExtra("body") ?: "现在开始今天的训练。",
            rescheduleDaily = intent.getBooleanExtra("rescheduleDaily", true),
          )
        }
      }
    } finally {
      if (wakeLock.isHeld) wakeLock.release()
    }
  }
}
