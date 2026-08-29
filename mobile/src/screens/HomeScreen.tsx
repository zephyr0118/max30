import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { useAppData } from '../context/AppContext';
import { useAppPalette } from '../theme';
import { formatDateLabel, localDateKey } from '../utils/date';
import {
  getCompletedDays,
  getCurrentPhase,
  getCurrentPhaseDays,
  getCurrentPlanDay,
  getCurrentStreak,
  getInterruptionDays,
  getLastProgress,
  getPhaseProgress,
  getRemainingDays,
  getScheduledDateForDay,
  getStatusForDay,
} from '../utils/selectors';
import { EmptyState, MetricPill, PrimaryButton, ScreenScrollView, SectionCard, StatusBadge } from '../components/ui';

export function HomeScreen({ navigation }: { navigation: any }) {
  const { state, actions } = useAppData();
  const palette = useAppPalette();
  const planDay = getCurrentPlanDay(state);
  const currentPhase = getCurrentPhase(state);
  const currentPhaseDays = getCurrentPhaseDays(state);
  const currentPhaseProgress = getPhaseProgress(state, currentPhase);
  const remainingDays = getRemainingDays(state);
  const lastProgress = getLastProgress(state);
  const streak = getCurrentStreak(state);
  const completed = getCompletedDays(state);
  const interruptionDays = getInterruptionDays(state);
  const canTrainToday = !!state.plan && state.plan.availableOnDate <= localDateKey();
  const currentPlanDate = planDay ? getScheduledDateForDay(state, planDay) : null;

  const quickComplete = () => {
    if (!planDay) {
      return;
    }

    Alert.alert(
      '快速完成今天训练？',
      '会按默认参数保存：RPE 7、已跟练、非低冲击。后续仍然可以在计划页或训练页修改这条记录。',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '直接完成',
          onPress: () => {
            actions.completeWorkout({
              rpe: 7,
              lowImpact: false,
              followedVideo: true,
              replacementType: 'none',
              note: '首页快速完成',
            });
          },
        },
      ],
    );
  };

  if (!state.plan) {
    return (
      <ScreenScrollView>
        <EmptyState
          title="还没有训练计划"
          description="先导入内置 Max30 模板，或者去计划页从 CSV / JSON 手动建计划。"
          action={
            <View style={{ gap: 10, marginTop: 8 }}>
              <PrimaryButton label="一键导入 Max30" onPress={() => actions.initializeBuiltInPlan()} />
              <PrimaryButton label="去计划页继续" onPress={() => navigation.navigate('计划')} variant="outline" />
            </View>
          }
        />
      </ScreenScrollView>
    );
  }

  return (
    <ScreenScrollView>
      <LinearGradient
        colors={[palette.primary, '#B72E1A', '#4A1712']}
        end={{ x: 1, y: 1 }}
        start={{ x: 0, y: 0 }}
        style={styles.hero}
      >
        <View style={styles.heroHeader}>
          <Text style={styles.eyebrow}>当前阶段优先</Text>
          <StatusBadge label={`第 ${currentPhase} 阶段`} tone="warning" />
        </View>
        <Text style={styles.heroTitle}>
          {planDay ? `今天练 Day ${planDay.dayIndex}` : '整套计划已完成'}
        </Text>
        <Text style={styles.heroSubtitle}>
          {planDay
            ? `${planDay.title} · ${planDay.isRest ? '恢复 / 休息' : `${planDay.duration} 分钟`} · 计划日期 ${formatDateLabel(currentPlanDate || state.plan.availableOnDate)}`
            : '你已经完成这套计划，现在适合复盘、修改记录或重新开始新的周期。'}
        </Text>
        <View style={styles.heroActions}>
          {planDay ? (
            <>
              <PrimaryButton label="快速完成" onPress={quickComplete} />
              <PrimaryButton label="详细记录" onPress={() => navigation.navigate('训练')} variant="outline" />
            </>
          ) : (
            <PrimaryButton label="重新开始 8 周计划" onPress={() => actions.initializeBuiltInPlan()} />
          )}
        </View>
      </LinearGradient>

      <View style={styles.pillRow}>
        <MetricPill label="剩余天数" value={`${remainingDays}`} />
        <MetricPill label="连续打卡" value={`${streak} 天`} tone="accent" />
        <MetricPill label="已完成" value={`${completed} 天`} tone="warning" />
      </View>

      {interruptionDays >= 3 && planDay ? (
        <SectionCard
          title="进度中断提醒"
          subtitle={`你已经 ${interruptionDays} 天没有训练记录，当前仍停在第 ${planDay.dayIndex} 天。`}
        >
          <View style={styles.row}>
            <PrimaryButton label="今天继续练" onPress={() => actions.continueToday()} compact />
            <PrimaryButton
              label="顺延 1 天"
              onPress={() => actions.rescheduleWorkout({ days: 1, note: '中断后顺延一天' })}
              variant="outline"
              compact
            />
          </View>
        </SectionCard>
      ) : null}

      <SectionCard
        title="当前阶段概览"
        subtitle="每次重新打开时，优先先看正在进行的阶段和本阶段后续安排。"
      >
        <View style={styles.phaseProgressHeader}>
          <Text style={[styles.phaseProgressTitle, { color: palette.text }]}>
            第 {currentPhase} 阶段进度
          </Text>
          <Text style={[styles.phaseProgressValue, { color: palette.primary }]}>
            {currentPhaseProgress.completed}/{currentPhaseProgress.total}
          </Text>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: palette.surfaceAlt }]}>
          <View
            style={[
              styles.progressFill,
              {
                backgroundColor: palette.primary,
                width: `${currentPhaseProgress.total ? (currentPhaseProgress.completed / currentPhaseProgress.total) * 100 : 0}%`,
              },
            ]}
          />
        </View>
        <View style={styles.phaseList}>
          {currentPhaseDays
            .filter((item) => !planDay || item.dayIndex >= Math.max(planDay.dayIndex - 1, 1))
            .slice(0, 4)
            .map((day) => {
              const status = getStatusForDay(state, day);
              return (
                <Pressable
                  key={day.id}
                  onPress={() => navigation.navigate('训练', { dayIndex: day.dayIndex })}
                  style={[
                    styles.phaseItem,
                    {
                      backgroundColor:
                        status === 'completed'
                          ? `${palette.success}14`
                          : status === 'current'
                            ? `${palette.primary}14`
                            : palette.surfaceAlt,
                      borderColor:
                        status === 'completed'
                          ? palette.success
                          : status === 'current'
                            ? palette.primary
                            : palette.border,
                    },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.phaseItemTitle, { color: palette.text }]}>
                      Day {day.dayIndex} · {day.title}
                    </Text>
                    <Text style={[styles.phaseItemMeta, { color: palette.subtext }]}>
                      {day.isRest ? '恢复 / 休息' : `${day.duration} 分钟`} ·{' '}
                      {status === 'completed'
                        ? '已完成'
                        : status === 'current'
                          ? '正在进行'
                          : '待完成'}
                    </Text>
                  </View>
                  <StatusBadge
                    label={
                      status === 'completed'
                        ? '已完成'
                        : status === 'current'
                          ? '当前'
                          : '待完成'
                    }
                    tone={status === 'completed' ? 'success' : status === 'current' ? 'accent' : 'muted'}
                  />
                </Pressable>
              );
            })}
        </View>
      </SectionCard>

      <SectionCard
        title="上次记录"
        subtitle={
          lastProgress
            ? `${lastProgress.dateLabel} · ${lastProgress.title}`
            : '导入计划后，你的上次训练记录会显示在这里。'
        }
      >
        {lastProgress ? (
          <>
            <View style={styles.lastProgressRow}>
              <Text style={[styles.bigNumber, { color: palette.text }]}>第 {lastProgress.dayIndex} 天</Text>
              <StatusBadge
                label={
                  lastProgress.status === 'completed'
                    ? '已完成'
                    : lastProgress.status === 'skipped'
                      ? '已跳过'
                      : '已改期'
                }
                tone={
                  lastProgress.status === 'completed'
                    ? 'success'
                    : lastProgress.status === 'skipped'
                      ? 'warning'
                      : 'accent'
                }
              />
            </View>
            <View style={styles.row}>
              <PrimaryButton
                label="修改这次记录"
                onPress={() => navigation.navigate('训练', { dayIndex: lastProgress.dayIndex })}
                variant="outline"
              />
              <PrimaryButton label="查看计划" onPress={() => navigation.navigate('计划')} variant="ghost" />
            </View>
          </>
        ) : (
          <Text style={[styles.bodyText, { color: palette.subtext }]}>还没有打卡记录。</Text>
        )}
      </SectionCard>

      {planDay ? (
        <SectionCard
          title="今日训练卡"
          subtitle="无需先进入详情页，在这里就可以直接完成今天训练。"
        >
          <Text style={[styles.sectionHeadline, { color: palette.text }]}>{planDay.title}</Text>
          <Text style={[styles.bodyText, { color: palette.subtext }]}>
            {planDay.note || '建议按视频完成训练，并在结束后记录 RPE、替代训练和低冲击情况。'}
          </Text>
          <View style={styles.metaLine}>
            <StatusBadge label={`第 ${planDay.phase} 阶段`} tone="accent" />
            <StatusBadge label={planDay.isRest ? '恢复日' : `${planDay.duration} 分钟`} tone="muted" />
            <StatusBadge
              label={
                canTrainToday
                  ? `计划日期 ${formatDateLabel(currentPlanDate || localDateKey())}`
                  : `等待到 ${formatDateLabel(currentPlanDate || state.plan.availableOnDate)}`
              }
              tone="warning"
            />
          </View>
          <View style={styles.row}>
            <PrimaryButton label="快速完成" onPress={quickComplete} />
            <PrimaryButton label="进入详情" onPress={() => navigation.navigate('训练')} variant="outline" />
            <PrimaryButton
              label="今天跳过"
              onPress={() => actions.skipWorkout('首页直接跳过')}
              variant="ghost"
            />
          </View>
        </SectionCard>
      ) : null}
    </ScreenScrollView>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: 30,
    padding: 22,
    gap: 14,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  eyebrow: {
    color: '#FFE9D1',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  heroTitle: {
    color: '#FFF8F0',
    fontSize: 34,
    fontWeight: '900',
    lineHeight: 40,
  },
  heroSubtitle: {
    color: '#FFE9D1',
    fontSize: 15,
    lineHeight: 22,
  },
  heroActions: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  pillRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  phaseProgressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  phaseProgressTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  phaseProgressValue: {
    fontSize: 20,
    fontWeight: '900',
  },
  progressTrack: {
    height: 14,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  phaseList: {
    gap: 10,
  },
  phaseItem: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  phaseItemTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  phaseItemMeta: {
    fontSize: 13,
    marginTop: 4,
  },
  lastProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  bigNumber: {
    fontSize: 26,
    fontWeight: '900',
  },
  sectionHeadline: {
    fontSize: 24,
    fontWeight: '900',
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 22,
  },
  metaLine: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
});
