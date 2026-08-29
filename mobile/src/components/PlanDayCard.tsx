import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { useAppPalette } from '../theme';
import { PlanDay } from '../types';
import { DayVisualStatus } from '../utils/selectors';
import { PrimaryButton, StatusBadge } from './ui';

interface PlanDayCardProps {
  day: PlanDay;
  status: DayVisualStatus;
  onOpen: () => void;
  onStartFromHere: () => void;
  onQuickComplete?: () => void;
  onEditRecord?: () => void;
  onEditPlan?: () => void;
  onDeletePlan?: () => void;
}

export function PlanDayCard({
  day,
  status,
  onOpen,
  onStartFromHere,
  onQuickComplete,
  onEditRecord,
  onEditPlan,
  onDeletePlan,
}: PlanDayCardProps) {
  const palette = useAppPalette();

  const typeLabel = {
    cardio: '有氧',
    power: '爆发力',
    strength: '力量',
    sweat: '流汗间隔',
    fight: '搏击',
    recovery: '恢复训练',
    rest: '休息',
    challenge: '挑战',
    custom: '自定义',
  }[day.type];

  const config = {
    current: {
      label: '当前训练',
      icon: 'flash' as const,
      borderColor: palette.primary,
      backgroundColor: `${palette.primary}16`,
      iconColor: palette.primary,
      tone: 'accent' as const,
    },
    completed: {
      label: '已完成',
      icon: 'checkmark-circle' as const,
      borderColor: palette.success,
      backgroundColor: `${palette.success}18`,
      iconColor: palette.success,
      tone: 'success' as const,
    },
    skipped: {
      label: '已跳过',
      icon: 'play-skip-forward' as const,
      borderColor: palette.warning,
      backgroundColor: `${palette.warning}18`,
      iconColor: palette.warning,
      tone: 'warning' as const,
    },
    rescheduled: {
      label: '已改期',
      icon: 'calendar' as const,
      borderColor: palette.accent,
      backgroundColor: `${palette.accent}18`,
      iconColor: palette.accent,
      tone: 'accent' as const,
    },
    upcoming: {
      label: '未完成',
      icon: 'ellipse-outline' as const,
      borderColor: palette.border,
      backgroundColor: palette.surface,
      iconColor: palette.subtext,
      tone: 'muted' as const,
    },
  }[status];

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: config.backgroundColor,
          borderColor: config.borderColor,
          shadowColor: palette.shadow,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={[styles.dayNumber, { backgroundColor: `${config.iconColor}18` }]}>
          <Text style={[styles.dayNumberLabel, { color: config.iconColor }]}>Day {day.dayIndex}</Text>
        </View>
        <StatusBadge label={config.label} tone={config.tone} />
      </View>

      <View style={styles.titleRow}>
        <View style={[styles.iconWrap, { backgroundColor: `${config.iconColor}18` }]}>
          <Ionicons color={config.iconColor} name={config.icon} size={22} />
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={[styles.title, { color: palette.text }]}>{day.title}</Text>
          <Text style={[styles.meta, { color: palette.subtext }]}>
            第 {day.phase} 阶段 · {day.isRest ? '恢复 / 休息' : `${day.duration} 分钟`} · {typeLabel}
          </Text>
        </View>
      </View>

      {day.note ? <Text style={[styles.note, { color: palette.subtext }]}>{day.note}</Text> : null}

      <View style={styles.actions}>
        {status === 'current' && onQuickComplete ? (
          <PrimaryButton compact icon="checkmark" label="快速完成" onPress={onQuickComplete} />
        ) : null}
        {status !== 'upcoming' && onEditRecord ? (
          <PrimaryButton compact icon="create-outline" label="修改记录" onPress={onEditRecord} variant="outline" />
        ) : null}
        <PrimaryButton compact icon="open-outline" label="查看详情" onPress={onOpen} variant="outline" />
        <PrimaryButton compact icon="flag-outline" label="从这里开始" onPress={onStartFromHere} variant="ghost" />
        {onEditPlan ? (
          <PrimaryButton compact icon="build-outline" label="编辑计划" onPress={onEditPlan} variant="ghost" />
        ) : null}
        {onDeletePlan ? (
          <PrimaryButton compact icon="trash-outline" label="删除这天" onPress={onDeletePlan} variant="ghost" />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    borderWidth: 2,
    padding: 16,
    gap: 14,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  dayNumber: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dayNumberLabel: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  titleRow: {
    flexDirection: 'row',
    gap: 12,
  },
  iconWrap: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 24,
  },
  meta: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
  },
  note: {
    fontSize: 14,
    lineHeight: 21,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
});
