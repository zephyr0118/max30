package com.max30.checkin

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class ReminderReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val title = intent.getStringExtra("title") ?: "Max30 Reminder"
    val body = intent.getStringExtra("body") ?: "Time to complete today's workout."
    val rescheduleDaily = intent.getBooleanExtra("rescheduleDaily", false)

    AlarmAccessModule.showReminderNotification(context, title, body, rescheduleDaily)
  }
}
