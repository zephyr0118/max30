import { Linking, NativeModules, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

const REMINDER_CHANNEL_ID = 'max30-daily-reminder';
const REMINDER_IDENTIFIER = 'max30-daily-reminder';
const TEST_REMINDER_IDENTIFIER = 'max30-test-reminder';

export type ReminderPermissionState = 'granted' | 'denied' | 'undetermined';
export type ReminderSyncResult = 'scheduled' | 'disabled' | 'permission-denied' | 'exact-alarm-required';

export interface AndroidReminderStatus {
  exactAlarmSupported: boolean;
  exactAlarmGranted: boolean;
  needsExactAlarmPermission: boolean;
  ignoringBatteryOptimizations: boolean;
  notificationsEnabled?: boolean;
  manufacturer: string;
  sdkInt: number;
}

type AlarmAccessModule = {
  getStatus: () => Promise<AndroidReminderStatus>;
  openExactAlarmSettings: () => Promise<void>;
  openBatteryOptimizationSettings: () => Promise<void>;
  openNotificationSettings: () => Promise<void>;
  scheduleDailyReminder: (hour: number, minute: number, title: string, body: string) => Promise<void>;
  cancelDailyReminder: () => Promise<void>;
  scheduleTestReminder: (delaySeconds: number, title: string, body: string) => Promise<void>;
};

const alarmAccessModule =
  Platform.OS === 'android' ? (NativeModules.AlarmAccess as AlarmAccessModule | undefined) : undefined;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    priority: Notifications.AndroidNotificationPriority.HIGH,
  }),
});

function toReminderPermissionState(granted: boolean, status?: string): ReminderPermissionState {
  if (granted) {
    return 'granted';
  }

  if (status === 'denied') {
    return 'denied';
  }

  return 'undetermined';
}

function getReminderTitle(dayTitle?: string, dayIndex?: number) {
  if (dayIndex) {
    return `Max30 Day ${dayIndex} Reminder`;
  }

  if (dayTitle) {
    return 'Max30 Workout Reminder';
  }

  return 'Max30 Reminder';
}

function getReminderBody(dayTitle?: string) {
  return dayTitle ? `Today's workout: ${dayTitle}` : "Time to complete today's workout.";
}

function parseReminderTime(value: string) {
  const [hour, minute] = value.split(':').map(Number);
  return {
    hour: Number.isFinite(hour) ? hour : 19,
    minute: Number.isFinite(minute) ? minute : 0,
  };
}

function getDefaultAndroidReminderStatus(): AndroidReminderStatus {
  return {
    exactAlarmSupported: false,
    exactAlarmGranted: true,
    needsExactAlarmPermission: false,
    ignoringBatteryOptimizations: true,
    notificationsEnabled: true,
    manufacturer: '',
    sdkInt: typeof Platform.Version === 'number' ? Platform.Version : 0,
  };
}

async function cancelScheduledNotification(identifier: string) {
  try {
    await Notifications.cancelScheduledNotificationAsync(identifier);
  } catch {
    // Ignore missing identifiers.
  }
}

export async function ensureNotificationChannel() {
  if (Platform.OS !== 'android') {
    return;
  }

  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: 'Max30 Reminder',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 150, 250],
    lightColor: '#E8603C',
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    sound: 'default',
  });
}

export async function getReminderPermissionState(): Promise<ReminderPermissionState> {
  await ensureNotificationChannel();
  const response = await Notifications.getPermissionsAsync();
  return toReminderPermissionState(response.granted, response.status);
}

export async function requestReminderPermission(): Promise<ReminderPermissionState> {
  await ensureNotificationChannel();

  const current = await Notifications.getPermissionsAsync();
  if (current.granted) {
    return 'granted';
  }

  const requested = await Notifications.requestPermissionsAsync();
  return toReminderPermissionState(requested.granted, requested.status);
}

export async function getAndroidReminderStatus(): Promise<AndroidReminderStatus> {
  if (Platform.OS !== 'android' || !alarmAccessModule?.getStatus) {
    return getDefaultAndroidReminderStatus();
  }

  try {
    return await alarmAccessModule.getStatus();
  } catch {
    return getDefaultAndroidReminderStatus();
  }
}

export async function openReminderNotificationSettings() {
  if (Platform.OS === 'android' && alarmAccessModule?.openNotificationSettings) {
    try {
      await alarmAccessModule.openNotificationSettings();
      return;
    } catch {
      // Fall back to generic settings.
    }
  }

  await Linking.openSettings();
}

export async function openExactAlarmSettings() {
  if (Platform.OS === 'android' && alarmAccessModule?.openExactAlarmSettings) {
    try {
      await alarmAccessModule.openExactAlarmSettings();
      return;
    } catch {
      // Fall back to generic settings.
    }
  }

  await Linking.openSettings();
}

export async function openBatteryOptimizationSettings() {
  if (Platform.OS === 'android' && alarmAccessModule?.openBatteryOptimizationSettings) {
    try {
      await alarmAccessModule.openBatteryOptimizationSettings();
      return;
    } catch {
      // Fall back to generic settings.
    }
  }

  await Linking.openSettings();
}

export async function syncDailyReminder({
  enabled,
  time,
  dayTitle,
  dayIndex,
}: {
  enabled: boolean;
  time: string;
  dayTitle?: string;
  dayIndex?: number;
}): Promise<ReminderSyncResult> {
  await ensureNotificationChannel();

  if (Platform.OS === 'android' && alarmAccessModule) {
    if (!enabled) {
      await alarmAccessModule.cancelDailyReminder();
      return 'disabled';
    }

    const permission = await getReminderPermissionState();
    if (permission !== 'granted') {
      await alarmAccessModule.cancelDailyReminder();
      return 'permission-denied';
    }

    const androidStatus = await getAndroidReminderStatus();
    if (androidStatus.exactAlarmSupported && !androidStatus.exactAlarmGranted) {
      return 'exact-alarm-required';
    }

    const { hour, minute } = parseReminderTime(time);
    await alarmAccessModule.scheduleDailyReminder(
      hour,
      minute,
      getReminderTitle(dayTitle, dayIndex),
      getReminderBody(dayTitle),
    );
    return 'scheduled';
  }

  await cancelScheduledNotification(REMINDER_IDENTIFIER);

  if (!enabled) {
    return 'disabled';
  }

  const permission = await getReminderPermissionState();
  if (permission !== 'granted') {
    return 'permission-denied';
  }

  const { hour, minute } = parseReminderTime(time);

  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_IDENTIFIER,
    content: {
      title: getReminderTitle(dayTitle, dayIndex),
      body: getReminderBody(dayTitle),
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      channelId: REMINDER_CHANNEL_ID,
      hour,
      minute,
    },
  });

  return 'scheduled';
}

export async function sendTestReminder(dayTitle?: string, dayIndex?: number): Promise<ReminderSyncResult> {
  await ensureNotificationChannel();

  const permission = await requestReminderPermission();
  if (permission !== 'granted') {
    return 'permission-denied';
  }

  if (Platform.OS === 'android' && alarmAccessModule) {
    const androidStatus = await getAndroidReminderStatus();
    if (androidStatus.exactAlarmSupported && !androidStatus.exactAlarmGranted) {
      return 'exact-alarm-required';
    }

    await alarmAccessModule.scheduleTestReminder(
      3,
      'Max30 Test Reminder',
      dayTitle ? `Test notification for ${dayTitle}` : 'If you receive this in the background, reminders are working.',
    );
    return 'scheduled';
  }

  await cancelScheduledNotification(TEST_REMINDER_IDENTIFIER);
  await Notifications.scheduleNotificationAsync({
    identifier: TEST_REMINDER_IDENTIFIER,
    content: {
      title: 'Max30 Test Reminder',
      body: dayTitle ? `Test notification for ${dayTitle}` : 'You should receive this in 3 seconds.',
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      channelId: REMINDER_CHANNEL_ID,
      seconds: 3,
    },
  });

  return 'scheduled';
}
