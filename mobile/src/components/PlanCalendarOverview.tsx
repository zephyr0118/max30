import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { AppPalette, useAppPalette } from '../theme';
import { AppState, DayType, PlanDay } from '../types';
import { formatDateLabel, localDateKey, parseDateKey } from '../utils/date';
import { DayVisualStatus, getCurrentPlanDay, getScheduledDateForDay, getStatusForDay } from '../utils/selectors';
import { PrimaryButton, SectionCard, StatusBadge } from './ui';

const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

type PlanCalendarOverviewProps = {
  state: AppState;
  onOpenDay: (dayIndex: number) => void;
  onStartFromHere: (dayIndex: number) => void;
  onEditRecord: (dayIndex: number) => void;
  onQuickCompleteCurrent?: () => void;
};

type CalendarDayEntry = {
  day: PlanDay;
  dateKey: string;
  monthKey: string;
  status: DayVisualStatus;
};

type CalendarCell = {
  dateKey: string;
  inMonth: boolean;
  entry: CalendarDayEntry | null;
};

function toMonthKey(dateKey: string) {
  return dateKey.slice(0, 7);
}

function addMonths(monthKey: string, amount: number) {
  const date = parseDateKey(`${monthKey}-01`);
  date.setMonth(date.getMonth() + amount);
  return `${date.getFullYear()}-${`${date.getMonth() + 1}`.padStart(2, '0')}`;
}

function getMonthLabel(monthKey: string) {
  const date = parseDateKey(`${monthKey}-01`);
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月`;
}

function getStatusLabel(status: DayVisualStatus) {
  switch (status) {
    case 'current':
      return '当前训练';
    case 'completed':
      return '已完成';
    case 'skipped':
      return '已跳过';
    case 'rescheduled':
      return '已改期';
    default:
      return '待完成';
  }
}

function getStatusTone(status: DayVisualStatus): 'success' | 'warning' | 'muted' | 'accent' {
  switch (status) {
    case 'completed':
      return 'success';
    case 'skipped':
      return 'warning';
    case 'current':
    case 'rescheduled':
      return 'accent';
    default:
      return 'muted';
  }
}

function getTypeLabel(type: DayType) {
  switch (type) {
    case 'cardio':
      return '有氧';
    case 'power':
      return '爆发';
    case 'strength':
      return '力量';
    case 'sweat':
      return '流汗';
    case 'fight':
      return '搏击';
    case 'recovery':
      return '恢复';
    case 'rest':
      return '休息';
    case 'challenge':
      return '挑战';
    default:
      return '自定';
  }
}

function getCompactCalendarLabel(day: PlanDay) {
  const title = day.title.toLowerCase();

  if (day.isRest) {
    return '休息';
  }
  if (title.includes('round 1')) {
    return '搏击 R1';
  }
  if (title.includes('round 2')) {
    return '搏击 R2';
  }
  if (title.includes('max out cardio')) {
    return 'MAX 有氧';
  }
  if (title.includes('max out power')) {
    return 'MAX 爆发';
  }
  if (title.includes('max out sweat')) {
    return 'MAX 流汗';
  }
  if (title.includes('max out strength')) {
    return 'MAX 力量';
  }
  if (title.includes('cardio challenge')) {
    return '挑战有氧';
  }
  if (title.includes('tabata power')) {
    return '塔爆发';
  }
  if (title.includes('tabata strength')) {
    return '塔力量';
  }
  if (title.includes('sweat intervals')) {
    return '流汗间隔';
  }
  if (title.includes('pulse')) {
    return '跳动';
  }

  return getTypeLabel(day.type);
}

function getStatusAccentColor(status: DayVisualStatus, palette: AppPalette) {
  switch (status) {
    case 'completed':
      return palette.success;
    case 'skipped':
      return palette.warning;
    case 'rescheduled':
      return palette.accent;
    case 'current':
      return palette.primary;
    default:
      return palette.subtext;
  }
}

function chunkCells(cells: CalendarCell[], size: number) {
  const rows: CalendarCell[][] = [];
  for (let index = 0; index < cells.length; index += size) {
    rows.push(cells.slice(index, index + size));
  }
  return rows;
}

function buildCalendarRows(activeMonthKey: string, entryByDate: Map<string, CalendarDayEntry>) {
  const monthStart = parseDateKey(`${activeMonthKey}-01`);
  const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0);
  const leadingDays = (monthStart.getDay() + 6) % 7;
  const totalDays = monthEnd.getDate();
  const totalCells = Math.ceil((leadingDays + totalDays) / 7) * 7;
  const firstCellDate = new Date(monthStart);
  firstCellDate.setDate(firstCellDate.getDate() - leadingDays);

  const cells: CalendarCell[] = Array.from({ length: totalCells }, (_, index) => {
    const date = new Date(firstCellDate);
    date.setDate(firstCellDate.getDate() + index);
    const dateKey = localDateKey(date);

    return {
      dateKey,
      inMonth: toMonthKey(dateKey) === activeMonthKey,
      entry: entryByDate.get(dateKey) || null,
    };
  });

  return chunkCells(cells, 7);
}

export function PlanCalendarOverview({
  state,
  onOpenDay,
  onStartFromHere,
  onEditRecord,
  onQuickCompleteCurrent,
}: PlanCalendarOverviewProps) {
  const palette = useAppPalette();
  const currentDay = getCurrentPlanDay(state);

  const entries = useMemo<CalendarDayEntry[]>(() => {
    if (!state.plan) {
      return [];
    }

    return [...state.planDays]
      .sort((left, right) => left.dayIndex - right.dayIndex)
      .flatMap((day) => {
        const dateKey = getScheduledDateForDay(state, day);
        if (!dateKey) {
          return [];
        }

        return {
          day,
          dateKey,
          monthKey: toMonthKey(dateKey),
          status: getStatusForDay(state, day),
        };
      });
  }, [state]);

  const monthKeys = useMemo(() => {
    if (!entries.length) {
      return [] as string[];
    }

    const startMonth = entries[0].monthKey;
    const endMonth = entries[entries.length - 1].monthKey;
    const keys: string[] = [];
    let cursor = startMonth;

    while (true) {
      keys.push(cursor);
      if (cursor === endMonth) {
        break;
      }
      cursor = addMonths(cursor, 1);
    }

    return keys;
  }, [entries]);

  const currentDayDateKey = currentDay ? getScheduledDateForDay(state, currentDay) : null;
  const defaultMonthKey = currentDayDateKey ? toMonthKey(currentDayDateKey) : monthKeys[0] || toMonthKey(localDateKey());

  const [activeMonthKey, setActiveMonthKey] = useState(defaultMonthKey);
  const [selectedDayId, setSelectedDayId] = useState<string | null>(currentDay?.id || entries[0]?.day.id || null);

  useEffect(() => {
    if (!monthKeys.length) {
      return;
    }

    if (!monthKeys.includes(activeMonthKey)) {
      setActiveMonthKey(defaultMonthKey);
    }
  }, [activeMonthKey, defaultMonthKey, monthKeys]);

  useEffect(() => {
    if (!entries.length) {
      setSelectedDayId(null);
      return;
    }

    setActiveMonthKey(defaultMonthKey);
    setSelectedDayId(currentDay?.id || entries[0].day.id);
  }, [currentDay?.id, defaultMonthKey, entries]);

  const entryByDate = useMemo(() => {
    const map = new Map<string, CalendarDayEntry>();
    entries.forEach((entry) => {
      map.set(entry.dateKey, entry);
    });
    return map;
  }, [entries]);

  const monthEntries = useMemo(
    () => entries.filter((entry) => entry.monthKey === activeMonthKey),
    [activeMonthKey, entries],
  );

  const selectedEntry =
    entries.find((entry) => entry.day.id === selectedDayId) ||
    entries.find((entry) => entry.day.id === currentDay?.id) ||
    entries[0] ||
    null;

  const activeMonthIndex = monthKeys.indexOf(activeMonthKey);
  const calendarRows = useMemo(() => buildCalendarRows(activeMonthKey, entryByDate), [activeMonthKey, entryByDate]);

  const monthSummary = useMemo(() => {
    const completed = monthEntries.filter((entry) => entry.status === 'completed').length;
    const skipped = monthEntries.filter((entry) => entry.status === 'skipped').length;
    const restDays = monthEntries.filter((entry) => entry.day.isRest).length;

    return {
      total: monthEntries.length,
      completed,
      skipped,
      restDays,
    };
  }, [monthEntries]);

  if (!state.plan || !selectedEntry) {
    return null;
  }

  const selectedStatus = selectedEntry.status;

  return (
    <SectionCard
      title="日历总览"
      subtitle="把整套计划铺进月历里。完成、跳过、改期和当前训练一眼就能看出来，点某一天还能直接继续操作。"
    >
      <LinearGradient
        colors={[`${palette.primary}EE`, `${palette.secondary}DD`, `${palette.accent}CC`]}
        end={{ x: 1, y: 1 }}
        start={{ x: 0, y: 0 }}
        style={styles.heroCard}
      >
        <View style={styles.heroHeader}>
          <View style={styles.heroCopy}>
            <Text style={styles.heroEyebrow}>Calendar Overview</Text>
            <Text style={styles.heroTitle}>{getMonthLabel(activeMonthKey)}</Text>
          </View>
          <StatusBadge label={`第 ${currentDay?.phase || 1} 阶段`} tone="warning" />
        </View>
        <Text style={styles.heroMeta}>
          本月安排 {monthSummary.total} 天，已完成 {monthSummary.completed} 天，休息 / 恢复 {monthSummary.restDays} 天
        </Text>
      </LinearGradient>

      <View style={styles.monthNavRow}>
        <Pressable
          disabled={activeMonthIndex <= 0}
          onPress={() => setActiveMonthKey(monthKeys[Math.max(activeMonthIndex - 1, 0)])}
          style={[
            styles.monthArrow,
            {
              backgroundColor: activeMonthIndex <= 0 ? palette.surfaceAlt : palette.surface,
              borderColor: palette.border,
              opacity: activeMonthIndex <= 0 ? 0.45 : 1,
            },
          ]}
        >
          <Ionicons color={palette.text} name="chevron-back" size={18} />
        </Pressable>

        <View style={styles.monthCenter}>
          <Text style={[styles.monthTitle, { color: palette.text }]}>{getMonthLabel(activeMonthKey)}</Text>
          <Text style={[styles.monthSubtitle, { color: palette.subtext }]}>
            点击某一天可查看详情，长周期也不会迷路
          </Text>
        </View>

        <Pressable
          disabled={activeMonthIndex >= monthKeys.length - 1}
          onPress={() => setActiveMonthKey(monthKeys[Math.min(activeMonthIndex + 1, monthKeys.length - 1)])}
          style={[
            styles.monthArrow,
            {
              backgroundColor: activeMonthIndex >= monthKeys.length - 1 ? palette.surfaceAlt : palette.surface,
              borderColor: palette.border,
              opacity: activeMonthIndex >= monthKeys.length - 1 ? 0.45 : 1,
            },
          ]}
        >
          <Ionicons color={palette.text} name="chevron-forward" size={18} />
        </Pressable>
      </View>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: palette.primary }]} />
          <Text style={[styles.legendLabel, { color: palette.subtext }]}>当前</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: palette.success }]} />
          <Text style={[styles.legendLabel, { color: palette.subtext }]}>完成</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: palette.warning }]} />
          <Text style={[styles.legendLabel, { color: palette.subtext }]}>跳过</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: palette.accent }]} />
          <Text style={[styles.legendLabel, { color: palette.subtext }]}>改期</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: palette.surfaceAlt }]} />
          <Text style={[styles.legendLabel, { color: palette.subtext }]}>待完成 / 休息</Text>
        </View>
      </View>

      <View style={[styles.calendarShell, { borderColor: palette.border }]}>
        <View style={styles.weekdayRow}>
          {WEEKDAY_LABELS.map((label) => (
            <Text key={label} maxFontSizeMultiplier={1} style={[styles.weekdayLabel, { color: palette.subtext }]}>
              {label}
            </Text>
          ))}
        </View>

        <View style={styles.calendarWrap}>
          {calendarRows.map((row, rowIndex) => (
            <View key={`row-${rowIndex}`} style={styles.calendarRow}>
              {row.map((cell) => {
                const isSelected = cell.entry?.day.id === selectedEntry.day.id;
                const isCurrent = cell.entry?.status === 'current';
                const isToday = cell.dateKey === localDateKey();

                const backgroundColor = !cell.entry
                  ? palette.surface
                  : cell.entry.status === 'completed'
                    ? `${palette.success}16`
                    : cell.entry.status === 'skipped'
                      ? `${palette.warning}18`
                      : cell.entry.status === 'rescheduled'
                        ? `${palette.accent}16`
                        : isCurrent
                          ? `${palette.primary}18`
                          : cell.entry.day.isRest
                            ? `${palette.secondary}14`
                            : palette.surface;

                const borderColor = !cell.entry
                  ? palette.border
                  : isSelected
                    ? palette.primary
                    : cell.entry.status === 'completed'
                      ? `${palette.success}AA`
                      : cell.entry.status === 'skipped'
                        ? `${palette.warning}AA`
                        : cell.entry.status === 'rescheduled'
                          ? `${palette.accent}AA`
                          : cell.entry.day.isRest
                            ? `${palette.secondary}88`
                            : palette.border;

                const dayLabelColor = !cell.inMonth ? palette.subtext : palette.text;

                return (
                  <Pressable
                    key={cell.dateKey}
                    disabled={!cell.entry}
                    onPress={() => {
                      if (!cell.entry) {
                        return;
                      }
                      setSelectedDayId(cell.entry.day.id);
                    }}
                    style={({ pressed }) => [
                      styles.calendarCell,
                      {
                        backgroundColor,
                        borderColor,
                        opacity: !cell.inMonth ? 0.42 : pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <View style={styles.cellTopRow}>
                      <View style={styles.dateBadge}>
                        <Text
                          maxFontSizeMultiplier={1}
                          style={[styles.cellDateNumber, { color: dayLabelColor }]}
                        >
                          {Number(cell.dateKey.slice(8, 10))}
                        </Text>
                      </View>
                      {isToday ? <View style={[styles.todayDot, { backgroundColor: palette.primary }]} /> : null}
                    </View>

                    {cell.entry ? (
                      <>
                        <View style={styles.cellBadges}>
                          <View
                            style={[
                              styles.dayChip,
                              {
                                backgroundColor: isCurrent ? palette.primary : `${palette.text}10`,
                              },
                            ]}
                          >
                            <Text
                              maxFontSizeMultiplier={1}
                              style={[styles.dayChipText, { color: isCurrent ? '#FFF7EF' : palette.text }]}
                            >
                              D{cell.entry.day.dayIndex}
                            </Text>
                          </View>
                          {cell.entry.day.isRest ? (
                            <Ionicons color={palette.secondary} name="moon-outline" size={12} />
                          ) : (
                            <View style={[styles.statusDot, { backgroundColor: getStatusAccentColor(cell.entry.status, palette) }]} />
                          )}
                        </View>
                        <Text
                          maxFontSizeMultiplier={1}
                          numberOfLines={3}
                          style={[styles.cellTitle, { color: palette.text }]}
                        >
                          {getCompactCalendarLabel(cell.entry.day)}
                        </Text>
                      </>
                    ) : (
                      <View style={styles.emptyCellBody} />
                    )}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      </View>

      <View
        style={[
          styles.detailCard,
          {
            backgroundColor: palette.surfaceAlt,
            borderColor: selectedStatus === 'current' ? palette.primary : palette.border,
          },
        ]}
      >
        <View style={styles.detailHeader}>
          <View style={styles.detailCopy}>
            <Text style={[styles.detailDate, { color: palette.subtext }]}>{formatDateLabel(selectedEntry.dateKey)}</Text>
            <Text style={[styles.detailTitle, { color: palette.text }]}>
              Day {selectedEntry.day.dayIndex} · {selectedEntry.day.title}
            </Text>
          </View>
          <StatusBadge label={getStatusLabel(selectedStatus)} tone={getStatusTone(selectedStatus)} />
        </View>

        <Text style={[styles.detailMeta, { color: palette.subtext }]}>
          第 {selectedEntry.day.phase} 阶段 · {selectedEntry.day.isRest ? '休息 / 恢复' : `${selectedEntry.day.duration} 分钟`} ·{' '}
          {getTypeLabel(selectedEntry.day.type)}
        </Text>

        {selectedEntry.day.note ? (
          <Text style={[styles.detailNote, { color: palette.subtext }]}>{selectedEntry.day.note}</Text>
        ) : null}

        <View style={styles.detailActions}>
          {selectedStatus === 'current' && onQuickCompleteCurrent ? (
            <PrimaryButton compact label="快速完成" onPress={onQuickCompleteCurrent} />
          ) : null}
          {selectedStatus !== 'upcoming' ? (
            <PrimaryButton
              compact
              label="修改记录"
              onPress={() => onEditRecord(selectedEntry.day.dayIndex)}
              variant="outline"
            />
          ) : null}
          <PrimaryButton compact label="查看详情" onPress={() => onOpenDay(selectedEntry.day.dayIndex)} variant="outline" />
          <PrimaryButton compact label="从这里开始" onPress={() => onStartFromHere(selectedEntry.day.dayIndex)} variant="ghost" />
        </View>
      </View>
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: 24,
    padding: 18,
    gap: 10,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  heroCopy: {
    flex: 1,
    gap: 6,
  },
  heroEyebrow: {
    color: '#FFF4E8',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  heroTitle: {
    color: '#FFF9F2',
    fontSize: 28,
    fontWeight: '900',
  },
  heroMeta: {
    color: '#FFF0DF',
    fontSize: 14,
    lineHeight: 20,
  },
  monthNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  monthArrow: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthCenter: {
    flex: 1,
    gap: 4,
  },
  monthTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  monthSubtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
  legendLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  weekdayRow: {
    flexDirection: 'row',
    gap: 4,
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '800',
  },
  calendarShell: {
    marginHorizontal: -8,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 10,
    gap: 10,
  },
  calendarWrap: {
    gap: 4,
  },
  calendarRow: {
    flexDirection: 'row',
    gap: 4,
    alignItems: 'stretch',
  },
  calendarCell: {
    flex: 1,
    minHeight: 112,
    borderRadius: 16,
    borderWidth: 1.5,
    paddingHorizontal: 6,
    paddingVertical: 7,
    gap: 6,
  },
  cellTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  dateBadge: {
    minWidth: 18,
  },
  cellDateNumber: {
    fontSize: 12,
    fontWeight: '900',
  },
  todayDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  cellBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  dayChip: {
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  dayChipText: {
    fontSize: 9,
    fontWeight: '900',
  },
  cellTitle: {
    fontSize: 9,
    lineHeight: 12,
    fontWeight: '700',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  emptyCellBody: {
    flex: 1,
  },
  detailCard: {
    borderRadius: 22,
    borderWidth: 1.5,
    padding: 16,
    gap: 12,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  detailCopy: {
    flex: 1,
    gap: 6,
  },
  detailDate: {
    fontSize: 13,
    fontWeight: '700',
  },
  detailTitle: {
    fontSize: 18,
    fontWeight: '900',
    lineHeight: 24,
  },
  detailMeta: {
    fontSize: 13,
    lineHeight: 20,
  },
  detailNote: {
    fontSize: 14,
    lineHeight: 20,
  },
  detailActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
});
