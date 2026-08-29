import { StyleSheet, Text, View } from 'react-native';

import { TrendChart } from '../components/TrendChart';
import { EmptyState, MetricPill, ScreenScrollView, SectionCard } from '../components/ui';
import { useAppData } from '../context/AppContext';
import { useAppPalette } from '../theme';
import {
  getCompletedDays,
  getCourseCounts,
  getCurrentStreak,
  getMetricTrend,
  getPlanCompletionRatio,
  getRemainingDays,
  getSkippedDays,
  getThisWeekSessions,
} from '../utils/selectors';

export function StatsScreen() {
  const { state } = useAppData();
  const palette = useAppPalette();
  const completionRatio = getPlanCompletionRatio(state);
  const courseCounts = getCourseCounts(state);
  const metrics = getMetricTrend(state);

  if (!state.plan) {
    return (
      <ScreenScrollView>
        <EmptyState
          title="统计页待激活"
          description="导入计划并完成至少一次打卡后，这里会展示 8 周完成率、连续打卡和体重趋势。"
        />
      </ScreenScrollView>
    );
  }

  return (
    <ScreenScrollView>
      <SectionCard
        subtitle="围绕 8 周计划的完成率、连续性和课程分布做基础统计。"
        title="训练总览"
      >
        <View style={styles.pillRow}>
          <MetricPill label="完成天数" value={`${getCompletedDays(state)}`} />
          <MetricPill label="跳过天数" value={`${getSkippedDays(state)}`} tone="warning" />
          <MetricPill label="本周训练" value={`${getThisWeekSessions(state)}`} tone="accent" />
          <MetricPill label="连续打卡" value={`${getCurrentStreak(state)} 天`} tone="accent" />
          <MetricPill label="剩余天数" value={`${getRemainingDays(state)}`} />
        </View>
        <View style={[styles.progressTrack, { backgroundColor: palette.surfaceAlt }]}>
          <View
            style={[
              styles.progressFill,
              { backgroundColor: palette.primary, width: `${Math.min(completionRatio * 100, 100)}%` },
            ]}
          />
        </View>
        <Text style={[styles.progressLabel, { color: palette.subtext }]}>
          8 周完成率 {(completionRatio * 100).toFixed(0)}%
        </Text>
      </SectionCard>

      <SectionCard subtitle="用于查看哪些课程完成得最多，便于回顾自己的偏好和强弱项。" title="课程完成次数">
        {courseCounts.length ? (
          courseCounts.map((item) => (
            <View key={item.title} style={styles.courseRow}>
              <Text style={[styles.courseTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={[styles.courseCount, { color: palette.primary }]}>{item.count} 次</Text>
            </View>
          ))
        ) : (
          <Text style={{ color: palette.subtext }}>还没有完成记录。</Text>
        )}
      </SectionCard>

      <SectionCard subtitle="记录体重和腰围后，这里会自动生成近 8 条体重变化趋势。" title="体重趋势">
        <TrendChart points={metrics} />
      </SectionCard>
    </ScreenScrollView>
  );
}

const styles = StyleSheet.create({
  pillRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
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
  progressLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  courseRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  courseTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  courseCount: {
    fontSize: 16,
    fontWeight: '900',
  },
});
