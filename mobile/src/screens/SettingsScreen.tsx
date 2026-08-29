import { useCallback, useMemo, useState } from 'react';
import { Alert, Platform, StyleSheet, Switch, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useFocusEffect } from '@react-navigation/native';

import { EmptyState, PrimaryButton, ScreenScrollView, SectionCard, StatusBadge } from '../components/ui';
import { useAppData } from '../context/AppContext';
import {
  AndroidReminderStatus,
  getAndroidReminderStatus,
  getReminderPermissionState,
  openBatteryOptimizationSettings,
  openExactAlarmSettings,
  openReminderNotificationSettings,
  ReminderPermissionState,
  requestReminderPermission,
  sendTestReminder,
  syncDailyReminder,
} from '../services/notifications';
import { useAppPalette } from '../theme';
import { ReplacementType, ThemeMode } from '../types';
import { exportBackup, exportLogsCsv } from '../utils/importExport';
import { getCurrentPlanDay } from '../utils/selectors';

const themeOptions: ThemeMode[] = ['system', 'light', 'dark'];
const replacementOptions: ReplacementType[] = ['pulse', 'treadmill', 'walk', 'stretch', 'low-impact'];

function timeStringToDate(value: string) {
  const [hour, minute] = value.split(':').map(Number);
  const date = new Date();
  date.setHours(hour || 0);
  date.setMinutes(minute || 0);
  date.setSeconds(0);
  return date;
}

function dateToTimeString(date: Date) {
  const hour = `${date.getHours()}`.padStart(2, '0');
  const minute = `${date.getMinutes()}`.padStart(2, '0');
  return `${hour}:${minute}`;
}

function getPermissionBadgeTone(permissionState: ReminderPermissionState) {
  if (permissionState === 'granted') {
    return 'success' as const;
  }

  if (permissionState === 'denied') {
    return 'warning' as const;
  }

  return 'muted' as const;
}

function getPermissionLabel(permissionState: ReminderPermissionState) {
  if (permissionState === 'granted') {
    return '系统通知已授权';
  }

  if (permissionState === 'denied') {
    return '系统通知未授权';
  }

  return '等待系统授权';
}

function createDefaultAndroidStatus(): AndroidReminderStatus {
  return {
    exactAlarmSupported: false,
    exactAlarmGranted: true,
    needsExactAlarmPermission: false,
    ignoringBatteryOptimizations: true,
    manufacturer: '',
    sdkInt: 0,
  };
}

function getExactAlarmLabel(status: AndroidReminderStatus) {
  if (!status.exactAlarmSupported) {
    return '无需精确闹钟';
  }

  return status.exactAlarmGranted ? '精确闹钟已开启' : '精确闹钟待开启';
}

function getExactAlarmTone(status: AndroidReminderStatus) {
  if (!status.exactAlarmSupported) {
    return 'muted' as const;
  }

  return status.exactAlarmGranted ? 'success' as const : 'warning' as const;
}

function getBatteryLabel(status: AndroidReminderStatus) {
  return status.ignoringBatteryOptimizations ? '后台电池已放行' : '建议放开后台电池';
}

function getBatteryTone(status: AndroidReminderStatus) {
  return status.ignoringBatteryOptimizations ? 'success' as const : 'warning' as const;
}

export function SettingsScreen() {
  const { state, actions } = useAppData();
  const palette = useAppPalette();
  const currentDay = getCurrentPlanDay(state);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [permissionState, setPermissionState] = useState<ReminderPermissionState>('undetermined');
  const [androidStatus, setAndroidStatus] = useState<AndroidReminderStatus>(createDefaultAndroidStatus());
  const [busy, setBusy] = useState(false);

  const reminderDate = useMemo(
    () => timeStringToDate(state.settings.reminderTime),
    [state.settings.reminderTime],
  );

  const refreshReminderStatus = useCallback(async () => {
    try {
      const [nextPermissionState, nextAndroidStatus] = await Promise.all([
        getReminderPermissionState(),
        getAndroidReminderStatus(),
      ]);
      setPermissionState(nextPermissionState);
      setAndroidStatus(nextAndroidStatus);

      if (
        state.settings.reminderEnabled &&
        currentDay &&
        nextPermissionState === 'granted' &&
        (!nextAndroidStatus.exactAlarmSupported || nextAndroidStatus.exactAlarmGranted)
      ) {
        await syncDailyReminder({
          enabled: true,
          time: state.settings.reminderTime,
          dayTitle: currentDay.title,
          dayIndex: currentDay.dayIndex,
        });
      }
    } catch {
      setPermissionState('undetermined');
      setAndroidStatus(createDefaultAndroidStatus());
    }
  }, [
    currentDay?.dayIndex,
    currentDay?.title,
    state.settings.reminderEnabled,
    state.settings.reminderTime,
  ]);

  useFocusEffect(
    useCallback(() => {
      refreshReminderStatus().catch(() => undefined);
    }, [refreshReminderStatus]),
  );

  const handleReminderToggle = async (value: boolean) => {
    if (!value) {
      actions.updateSettings({ reminderEnabled: false });
      return;
    }

    if (!currentDay) {
      Alert.alert('当前没有可提醒的训练', '请先导入或恢复一套正在进行中的计划，再开启每日提醒。');
      return;
    }

    setBusy(true);
    try {
      const permission = await requestReminderPermission();
      setPermissionState(permission);

      if (permission !== 'granted') {
        actions.updateSettings({ reminderEnabled: false });
        Alert.alert('还不能开启提醒', '系统通知还没授权，请先允许通知，否则到点不会提醒你。', [
          { text: '稍后再说', style: 'cancel' },
          {
            text: '打开通知设置',
            onPress: () => {
              openReminderNotificationSettings().catch(() => undefined);
            },
          },
        ]);
        return;
      }

      actions.updateSettings({ reminderEnabled: true });
      const result = await syncDailyReminder({
        enabled: true,
        time: state.settings.reminderTime,
        dayTitle: currentDay.title,
        dayIndex: currentDay.dayIndex,
      });
      const nextAndroidStatus = await getAndroidReminderStatus();
      setAndroidStatus(nextAndroidStatus);

      if (result === 'exact-alarm-required') {
        Alert.alert(
          '还差一步',
          '系统通知已经允许了，但安卓还没有给这个 App 开启“精确闹钟”。不打开的话，一加后台可能不会准时弹提醒，甚至只会在你重新进入 App 时才补出来。',
          [
            { text: '稍后处理', style: 'cancel' },
            {
              text: '打开精确闹钟设置',
              onPress: () => {
                openExactAlarmSettings().catch(() => undefined);
              },
            },
          ],
        );
        return;
      }

      if (Platform.OS === 'android' && !nextAndroidStatus.ignoringBatteryOptimizations) {
        Alert.alert(
          '提醒已开启',
          `已经为你安排了每天 ${state.settings.reminderTime} 的提醒。为了让一加后台更稳，建议再把电池策略改成“不限制”。`,
          [
            { text: '先这样', style: 'cancel' },
            {
              text: '打开电池设置',
              onPress: () => {
                openBatteryOptimizationSettings().catch(() => undefined);
              },
            },
          ],
        );
        return;
      }

      Alert.alert('提醒已开启', `之后会在每天 ${state.settings.reminderTime} 提醒你完成当前训练。`);
    } catch (error) {
      Alert.alert('开启提醒失败', error instanceof Error ? error.message : '通知权限申请失败，请稍后重试。');
    } finally {
      setBusy(false);
    }
  };

  const handleTestReminder = async () => {
    setBusy(true);
    try {
      const result = await sendTestReminder(currentDay?.title, currentDay?.dayIndex);
      await refreshReminderStatus();

      if (result === 'permission-denied') {
        Alert.alert('测试提醒未发出', '当前没有通知权限，请先打开系统通知。', [
          { text: '知道了', style: 'cancel' },
          {
            text: '打开通知设置',
            onPress: () => {
              openReminderNotificationSettings().catch(() => undefined);
            },
          },
        ]);
        return;
      }

      if (result === 'exact-alarm-required') {
        Alert.alert('测试提醒还不能后台生效', '通知权限已经有了，但精确闹钟还没开启。先把它打开，再测试一次。', [
          { text: '稍后再试', style: 'cancel' },
          {
            text: '打开精确闹钟设置',
            onPress: () => {
              openExactAlarmSettings().catch(() => undefined);
            },
          },
        ]);
        return;
      }

      Alert.alert(
        '测试提醒已发送',
        '3 秒内你会收到一条本地通知。若一加后台仍不弹出，请再把精确闹钟和电池策略都打开。',
      );
    } catch (error) {
      Alert.alert('测试提醒失败', error instanceof Error ? error.message : '通知发送失败，请稍后重试。');
    } finally {
      setBusy(false);
    }
  };

  if (!state.plan) {
    return (
      <ScreenScrollView>
        <EmptyState
          title="设置页等待计划激活"
          description="导入计划后，这里可以配置每日提醒、主题、默认替代训练，以及备份恢复。"
        />
      </ScreenScrollView>
    );
  }

  return (
    <ScreenScrollView>
      <SectionCard
        title="每日训练提醒"
        subtitle="正式 APK 已支持本地通知。安卓上一加等机型如果想在后台更稳定地准时提醒，除了系统通知权限，通常还要把“精确闹钟”和“电池不限制”一起打开。"
      >
        <View style={styles.switchRow}>
          <Text style={{ color: palette.text, fontSize: 16, fontWeight: '800' }}>开启每日提醒</Text>
          <Switch
            disabled={busy}
            onValueChange={handleReminderToggle}
            thumbColor={state.settings.reminderEnabled ? palette.primary : undefined}
            trackColor={{ false: palette.surfaceAlt, true: `${palette.primary}66` }}
            value={state.settings.reminderEnabled}
          />
        </View>

        <View style={styles.badgeRow}>
          <StatusBadge label={getPermissionLabel(permissionState)} tone={getPermissionBadgeTone(permissionState)} />
          <StatusBadge
            label={state.settings.reminderEnabled ? `每日 ${state.settings.reminderTime}` : '提醒已关闭'}
            tone={state.settings.reminderEnabled ? 'accent' : 'muted'}
          />
          {Platform.OS === 'android' ? (
            <StatusBadge label={getExactAlarmLabel(androidStatus)} tone={getExactAlarmTone(androidStatus)} />
          ) : null}
          {Platform.OS === 'android' ? (
            <StatusBadge label={getBatteryLabel(androidStatus)} tone={getBatteryTone(androidStatus)} />
          ) : null}
        </View>

        <Text style={[styles.helperText, { color: palette.subtext }]}>
          当前训练：{currentDay ? `Day ${currentDay.dayIndex} · ${currentDay.title}` : '当前计划已完成，暂时没有待提醒内容。'}
        </Text>
        {Platform.OS === 'android' ? (
          <Text style={[styles.helperText, { color: palette.subtext }]}>
            系统环境：Android {androidStatus.sdkInt || '-'}
            {androidStatus.manufacturer ? ` · ${androidStatus.manufacturer}` : ''}
          </Text>
        ) : null}

        <PrimaryButton
          disabled={busy}
          label={`提醒时间 ${state.settings.reminderTime}`}
          onPress={() => setShowTimePicker(true)}
          variant="outline"
        />

        {showTimePicker ? (
          <DateTimePicker
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            mode="time"
            onChange={(_, selectedDate) => {
              if (!selectedDate) {
                setShowTimePicker(false);
                return;
              }

              const time = dateToTimeString(selectedDate);
              setShowTimePicker(false);
              actions.updateSettings({ reminderTime: time });
            }}
            value={reminderDate}
          />
        ) : null}

        <View style={styles.optionWrap}>
          <PrimaryButton disabled={busy} label="发送测试通知" onPress={handleTestReminder} />
          <PrimaryButton
            disabled={busy}
            label="打开通知设置"
            onPress={() => {
              openReminderNotificationSettings().catch(() => undefined);
            }}
            variant="outline"
          />
          {Platform.OS === 'android' ? (
            <PrimaryButton
              disabled={busy}
              label="打开精确闹钟设置"
              onPress={() => {
                openExactAlarmSettings().catch(() => undefined);
              }}
              variant="outline"
            />
          ) : null}
          {Platform.OS === 'android' ? (
            <PrimaryButton
              disabled={busy}
              label="打开电池后台设置"
              onPress={() => {
                openBatteryOptimizationSettings().catch(() => undefined);
              }}
              variant="ghost"
            />
          ) : null}
        </View>
      </SectionCard>

      <SectionCard title="默认替代训练" subtitle="可在首页和训练页默认推荐你的休息日替代动作。">
        <View style={styles.optionWrap}>
          {replacementOptions.map((item) => (
            <PrimaryButton
              compact
              key={item}
              label={item}
              onPress={() => actions.updateSettings({ defaultReplacement: item })}
              variant={state.settings.defaultReplacement === item ? 'solid' : 'outline'}
            />
          ))}
        </View>
      </SectionCard>

      <SectionCard title="主题" subtitle="支持系统、浅色、深色三种主题模式。">
        <View style={styles.optionWrap}>
          {themeOptions.map((item) => (
            <PrimaryButton
              compact
              key={item}
              label={item}
              onPress={() => actions.updateSettings({ theme: item })}
              variant={state.settings.theme === item ? 'solid' : 'outline'}
            />
          ))}
        </View>
      </SectionCard>

      <SectionCard title="备份与恢复" subtitle="支持整套计划、训练日志、身体记录和设置导出恢复。">
        <View style={styles.optionWrap}>
          <PrimaryButton
            label="导出 JSON 备份"
            onPress={async () => {
              const uri = await exportBackup(state);
              Alert.alert('已导出', uri);
            }}
          />
          <PrimaryButton
            label="导出 CSV 历史"
            onPress={async () => {
              const uri = await exportLogsCsv(state);
              Alert.alert('已导出', uri);
            }}
            variant="outline"
          />
          <PrimaryButton
            label="从文件恢复"
            onPress={async () => {
              try {
                const message = await actions.importPlanFromFile();
                Alert.alert('恢复结果', message);
              } catch (error) {
                Alert.alert('恢复失败', error instanceof Error ? error.message : '文件无法读取。');
              }
            }}
            variant="ghost"
          />
        </View>
        <StatusBadge label="默认本地存储，不强制登录" tone="accent" />
      </SectionCard>
    </ScreenScrollView>
  );
}

const styles = StyleSheet.create({
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  optionWrap: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  helperText: {
    fontSize: 14,
    lineHeight: 20,
  },
});
