import { useEffect, useMemo, useState } from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';

import {
  AppTextInput,
  FieldLabel,
  PrimaryButton,
  ScreenScrollView,
  SectionCard,
  StatusBadge,
} from '../components/ui';
import { useAppData } from '../context/AppContext';
import { useAppPalette } from '../theme';
import { PlanDay, ReplacementType, WorkoutStatus } from '../types';
import { formatDateLabel, localDateKey } from '../utils/date';
import { getCurrentPlanDay, getLatestLogForDay, getScheduledDateForDay } from '../utils/selectors';

const replacementOptions: Array<{ label: string; value: ReplacementType }> = [
  { label: '按原计划完成', value: 'none' },
  { label: 'Pulse / 恢复跳动', value: 'pulse' },
  { label: '跑步机 30 分钟', value: 'treadmill' },
  { label: '快走 / 散步', value: 'walk' },
  { label: '低冲击版本', value: 'low-impact' },
];

const statusOptions: Array<{ label: string; value: WorkoutStatus }> = [
  { label: '完成', value: 'completed' },
  { label: '跳过', value: 'skipped' },
  { label: '改期', value: 'rescheduled' },
];

type RecordMode = WorkoutStatus | 'uncompleted';

export function WorkoutScreen({ navigation, route }: { navigation: any; route: any }) {
  const { state, actions } = useAppData();
  const palette = useAppPalette();
  const currentDay = getCurrentPlanDay(state);
  const dayIndex = route.params?.dayIndex;

  const targetDay = useMemo<PlanDay | null>(() => {
    if (typeof dayIndex === 'number') {
      return state.planDays.find((item) => item.dayIndex === dayIndex) || null;
    }
    return currentDay;
  }, [currentDay, dayIndex, state.planDays]);

  const latestLog = useMemo(
    () => (targetDay ? getLatestLogForDay(state, targetDay.id) : null),
    [state, targetDay],
  );

  const isCurrentDay = !!targetDay && targetDay.dayIndex === currentDay?.dayIndex;
  const isEditingHistory = !isCurrentDay && !!latestLog;
  const trainNowDisabled = !!state.plan?.availableOnDate && state.plan.availableOnDate > localDateKey();
  const targetPlanDate = targetDay ? getScheduledDateForDay(state, targetDay) : null;

  const [statusMode, setStatusMode] = useState<RecordMode>('completed');
  const [rpe, setRpe] = useState('7');
  const [replacement, setReplacement] = useState<ReplacementType>(state.settings.defaultReplacement || 'pulse');
  const [note, setNote] = useState('');
  const [rescheduleDays, setRescheduleDays] = useState('1');
  const [followedVideo, setFollowedVideo] = useState(true);
  const [lowImpact, setLowImpact] = useState(false);

  useEffect(() => {
    if (latestLog) {
      setStatusMode(latestLog.status);
      setRpe(latestLog.rpe ? `${latestLog.rpe}` : '7');
      setReplacement(latestLog.replacementType || state.settings.defaultReplacement || 'pulse');
      setNote(latestLog.note || '');
      setRescheduleDays(`${latestLog.rescheduleDays || 1}`);
      setFollowedVideo(latestLog.followedVideo);
      setLowImpact(latestLog.lowImpact);
      return;
    }

    setStatusMode('completed');
    setRpe('7');
    setReplacement(state.settings.defaultReplacement || 'pulse');
    setNote('');
    setRescheduleDays('1');
    setFollowedVideo(true);
    setLowImpact(false);
  }, [latestLog, state.settings.defaultReplacement]);

  if (!targetDay) {
    return (
      <ScreenScrollView>
        <SectionCard title="暂无训练日" subtitle="请先导入计划，或者回到首页查看当前进度。" />
      </ScreenScrollView>
    );
  }

  const submit = () => {
    if (isEditingHistory && latestLog) {
      if (statusMode === 'uncompleted') {
        actions.removeWorkoutLog(latestLog.id);
        Alert.alert('已改为未完成', '这次打卡已经撤销，当前进度会回到这一天。', [
          { text: '返回', onPress: () => navigation.goBack() },
        ]);
        return;
      }

      actions.updateWorkoutLog(latestLog.id, {
        status: statusMode,
        rpe: statusMode === 'completed' ? Number(rpe) || undefined : undefined,
        lowImpact: statusMode === 'completed' ? lowImpact : false,
        followedVideo: statusMode === 'completed' ? followedVideo : false,
        replacementType: statusMode === 'completed' ? replacement : 'none',
        note,
        rescheduleDays: statusMode === 'rescheduled' ? Number(rescheduleDays) || 1 : undefined,
      });

      Alert.alert('已更新', '这条训练记录已经修改完成。', [
        { text: '返回', onPress: () => navigation.goBack() },
      ]);
      return;
    }

    if (!isCurrentDay) {
      Alert.alert('提示', '历史训练请直接修改已有记录，新的打卡只会记录当前训练日。');
      return;
    }

    if (statusMode === 'completed') {
      actions.completeWorkout({
        rpe: Number(rpe) || undefined,
        lowImpact,
        followedVideo,
        replacementType: replacement,
        note,
      });
      Alert.alert('已打卡', `已完成第 ${targetDay.dayIndex} 天，稍后仍然可以回来修改记录。`, [
        { text: '知道了', onPress: () => navigation.goBack() },
      ]);
      return;
    }

    if (statusMode === 'skipped') {
      actions.skipWorkout(note || '训练页直接跳过');
      Alert.alert('已跳过', '今天的课程已标记为跳过。', [
        { text: '返回', onPress: () => navigation.goBack() },
      ]);
      return;
    }

    actions.rescheduleWorkout({
      days: Number(rescheduleDays) || 1,
      note: note || '训练页手动顺延',
    });
    Alert.alert('已改期', '当前训练日已顺延，之后还可以再次回来修改。', [
      { text: '返回', onPress: () => navigation.goBack() },
    ]);
  };

  return (
    <ScreenScrollView>
      <SectionCard
        title={`Day ${targetDay.dayIndex} · ${targetDay.title}`}
        subtitle={`第 ${targetDay.phase} 阶段 · ${targetDay.isRest ? '恢复日' : `${targetDay.duration} 分钟`}`}
      >
        <View style={styles.metaRow}>
          <StatusBadge label={isCurrentDay ? '当前训练' : '历史训练'} tone={isCurrentDay ? 'accent' : 'muted'} />
          <StatusBadge
            label={`计划日期 ${formatDateLabel(targetPlanDate || state.plan?.availableOnDate || localDateKey())}`}
            tone="warning"
          />
          {latestLog ? (
            <StatusBadge
              label={
                latestLog.status === 'completed'
                  ? '已完成'
                  : latestLog.status === 'skipped'
                    ? '已跳过'
                    : '已改期'
              }
              tone={
                latestLog.status === 'completed'
                  ? 'success'
                  : latestLog.status === 'skipped'
                    ? 'warning'
                    : 'accent'
              }
            />
          ) : null}
        </View>
        <Text style={[styles.bodyText, { color: palette.subtext }]}>
          {targetDay.note || '这里可以查看课程详情、视频链接，并保存或修改训练记录。'}
        </Text>
        {targetDay.videoUrl ? (
          <PrimaryButton label="打开视频链接" onPress={() => Linking.openURL(targetDay.videoUrl || '')} variant="outline" />
        ) : null}
        {!isCurrentDay ? (
          <PrimaryButton
            label="从这里重新开始"
            onPress={() => actions.jumpToDay(targetDay.dayIndex)}
            variant="ghost"
          />
        ) : null}
      </SectionCard>

      <SectionCard
        title={isEditingHistory ? '修改已完成记录' : '训练打卡'}
        subtitle={
          isEditingHistory
            ? '历史记录可以反复修改，不再只有一次点击完成的机会。'
            : '训练后可以直接在这里记录强度、替代训练、跳过或改期。'
        }
      >
        <FieldLabel label="记录状态" />
        <View style={styles.optionWrap}>
          {statusOptions.map((option) => (
            <PrimaryButton
              compact
              key={option.value}
              label={option.label}
              onPress={() => setStatusMode(option.value)}
              variant={statusMode === option.value ? 'solid' : 'outline'}
            />
          ))}
          {isEditingHistory ? (
            <PrimaryButton
              compact
              label="未完成"
              onPress={() => setStatusMode('uncompleted')}
              variant={statusMode === 'uncompleted' ? 'solid' : 'outline'}
            />
          ) : null}
        </View>

        {statusMode === 'completed' ? (
          <>
            <FieldLabel label="RPE（1-10）" />
            <AppTextInput keyboardType="number-pad" onChangeText={setRpe} value={rpe} />

            <FieldLabel label="替代训练" />
            <View style={styles.optionWrap}>
              {replacementOptions.map((option) => (
                <PrimaryButton
                  compact
                  key={option.value}
                  label={option.label}
                  onPress={() => setReplacement(option.value)}
                  variant={replacement === option.value ? 'solid' : 'outline'}
                />
              ))}
            </View>

            <View style={styles.optionWrap}>
              <PrimaryButton
                compact
                label={followedVideo ? '已跟完整视频' : '未跟完整视频'}
                onPress={() => setFollowedVideo((current) => !current)}
                variant={followedVideo ? 'solid' : 'outline'}
              />
              <PrimaryButton
                compact
                label={lowImpact ? '已改低冲击版本' : '按标准动作'}
                onPress={() => setLowImpact((current) => !current)}
                variant={lowImpact ? 'solid' : 'outline'}
              />
            </View>
          </>
        ) : null}

        {statusMode === 'rescheduled' ? (
          <>
            <FieldLabel label="改期天数" />
            <AppTextInput keyboardType="number-pad" onChangeText={setRescheduleDays} value={rescheduleDays} />
          </>
        ) : null}

        {statusMode !== 'uncompleted' ? (
          <>
            <FieldLabel label="训练备注" />
            <AppTextInput
              multiline
              onChangeText={setNote}
              style={{ minHeight: 120, textAlignVertical: 'top' }}
              value={note}
            />
          </>
        ) : (
          <Text style={[styles.bodyText, { color: palette.subtext }]}>
            撤销后，这一天会重新回到“未完成”状态，并重新成为当前进度。
          </Text>
        )}

        <View style={styles.actionColumn}>
          <PrimaryButton
            disabled={!isEditingHistory && (!isCurrentDay || trainNowDisabled)}
            label={
              isEditingHistory
                ? statusMode === 'uncompleted'
                  ? '撤销打卡'
                  : '保存修改'
                : statusMode === 'completed'
                  ? '完成训练'
                  : statusMode === 'skipped'
                    ? '标记跳过'
                    : '确认改期'
            }
            onPress={submit}
          />
          {isEditingHistory ? null : (
            <PrimaryButton
              disabled={!isCurrentDay || trainNowDisabled}
              label="返回首页继续看当前阶段"
              onPress={() => navigation.navigate('Tabs', { screen: '首页' })}
              variant="ghost"
            />
          )}
        </View>
      </SectionCard>
    </ScreenScrollView>
  );
}

const styles = StyleSheet.create({
  metaRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  bodyText: {
    fontSize: 15,
    lineHeight: 22,
  },
  optionWrap: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  actionColumn: {
    gap: 10,
  },
});
