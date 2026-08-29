import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { PlanCalendarOverview } from '../components/PlanCalendarOverview';
import { PlanDayCard } from '../components/PlanDayCard';
import {
  AppTextInput,
  EmptyState,
  FieldLabel,
  PrimaryButton,
  ScreenScrollView,
  SectionCard,
  StatusBadge,
} from '../components/ui';
import { useAppData } from '../context/AppContext';
import { useAppPalette } from '../theme';
import { PlanDay, SavedPlanBundle } from '../types';
import { localDateKey } from '../utils/date';
import { getCurrentPhase, getCurrentPlanDay, getPhaseProgress, getStatusForDay } from '../utils/selectors';

const MANUAL_PLACEHOLDER = `1|1|Cardio Challenge|cardio|30|false|挑战有氧|
2|1|Tabata Power|power|30|false|塔巴塔爆发力|
3|1|Sweat Intervals|sweat|30|false|流汗间隔|`;

type FilterKey = 'all' | 'phase1' | 'phase2' | 'rest';
type ViewMode = 'calendar' | 'list';

function phaseToFilter(phase: number): FilterKey {
  return phase === 2 ? 'phase2' : 'phase1';
}

function getPlanSummary(bundle: SavedPlanBundle) {
  const completed = bundle.logs.filter((item) => item.status === 'completed').length;
  const skipped = bundle.logs.filter((item) => item.status === 'skipped').length;

  return {
    completed,
    skipped,
    total: bundle.days.length,
  };
}

export function PlanScreen({ navigation }: { navigation: any }) {
  const { state, actions } = useAppData();
  const palette = useAppPalette();
  const scrollRef = useRef<ScrollView | null>(null);
  const currentPhase = getCurrentPhase(state);
  const currentDay = getCurrentPlanDay(state);

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [filter, setFilter] = useState<FilterKey>(state.plan ? phaseToFilter(currentPhase) : 'all');
  const [manualOpen, setManualOpen] = useState(false);
  const [manualName, setManualName] = useState('我的训练计划');
  const [manualStartDate, setManualStartDate] = useState(localDateKey());
  const [manualText, setManualText] = useState(MANUAL_PLACEHOLDER);
  const [editingDay, setEditingDay] = useState<PlanDay | null>(null);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [currentAnchorY, setCurrentAnchorY] = useState(0);
  const [calendarAnchorY, setCalendarAnchorY] = useState(0);
  const [currentDayCardY, setCurrentDayCardY] = useState<number | null>(null);
  const [selectedPlanIds, setSelectedPlanIds] = useState<string[]>([]);
  const pendingFocusScrollRef = useRef(false);
  const [editDraft, setEditDraft] = useState({
    title: '',
    duration: '',
    note: '',
    videoUrl: '',
  });

  const scrollToCurrentTraining = useCallback(
    (animated = false) => {
      if (!state.plan) {
        return;
      }

      const targetY =
        viewMode === 'calendar'
          ? currentAnchorY + (calendarAnchorY || 0)
          : currentAnchorY + (currentDayCardY ?? 0);

      if (targetY <= 0) {
        return;
      }

      scrollRef.current?.scrollTo({
        y: Math.max(targetY - 8, 0),
        animated,
      });
      pendingFocusScrollRef.current = false;
    },
    [calendarAnchorY, currentAnchorY, currentDayCardY, state.plan, viewMode],
  );

  useFocusEffect(
    useCallback(() => {
      if (state.plan) {
        setFilter(phaseToFilter(getCurrentPhase(state)));
      }

      pendingFocusScrollRef.current = true;
      const timer = setTimeout(() => scrollToCurrentTraining(false), 220);

      return () => {
        pendingFocusScrollRef.current = false;
        clearTimeout(timer);
      };
    }, [scrollToCurrentTraining, state.plan]),
  );

  useEffect(() => {
    if (!pendingFocusScrollRef.current) {
      return;
    }

    const timer = setTimeout(() => scrollToCurrentTraining(false), 80);
    return () => clearTimeout(timer);
  }, [calendarAnchorY, currentAnchorY, currentDay?.id, currentDayCardY, scrollToCurrentTraining, viewMode]);

  useEffect(() => {
    setCurrentDayCardY(null);
  }, [currentDay?.id, filter, hideCompleted, viewMode]);

  useEffect(() => {
    setSelectedPlanIds((current) => current.filter((id) => state.savedPlans.some((item) => item.plan.id === id)));
  }, [state.savedPlans]);

  useEffect(() => {
    if (!selectionMode) {
      setSelectedPlanIds([]);
    }
  }, [selectionMode]);

  const days = useMemo(() => {
    const sorted = [...state.planDays].sort((left, right) => left.dayIndex - right.dayIndex);
    const phaseFiltered =
      filter === 'phase1'
        ? sorted.filter((item) => item.phase === 1)
        : filter === 'phase2'
          ? sorted.filter((item) => item.phase === 2)
          : filter === 'rest'
            ? sorted.filter((item) => item.isRest)
            : sorted;

    return hideCompleted
      ? phaseFiltered.filter((item) => getStatusForDay(state, item) !== 'completed')
      : phaseFiltered;
  }, [filter, hideCompleted, state]);

  const progress = getPhaseProgress(state, currentPhase);

  const openWorkout = (dayIndex?: number) => {
    navigation.navigate('训练', dayIndex ? { dayIndex } : undefined);
  };

  const openEdit = (day: PlanDay) => {
    setEditingDay(day);
    setEditDraft({
      title: day.title,
      duration: `${day.duration}`,
      note: day.note || '',
      videoUrl: day.videoUrl || '',
    });
  };

  const applyEdit = () => {
    if (!editingDay) {
      return;
    }

    actions.updatePlanDay(editingDay.id, {
      title: editDraft.title || editingDay.title,
      duration: Number(editDraft.duration) || editingDay.duration,
      note: editDraft.note,
      videoUrl: editDraft.videoUrl,
    });
    setEditingDay(null);
  };

  const confirmDeleteDay = (day: PlanDay) => {
    Alert.alert('删除这一天的计划？', `会删除 Day ${day.dayIndex}「${day.title}」以及它对应的训练记录。`, [
      { text: '取消', style: 'cancel' },
      {
        text: '确认删除',
        style: 'destructive',
        onPress: () => {
          actions.deletePlanDay(day.id);
          if (editingDay?.id === day.id) {
            setEditingDay(null);
          }
        },
      },
    ]);
  };

  const quickCompleteCurrent = () => {
    if (!currentDay) {
      return;
    }

    Alert.alert('快速完成今天训练？', `会直接把 Day ${currentDay.dayIndex} 标记为已完成，之后仍然可以再修改。`, [
      { text: '取消', style: 'cancel' },
      {
        text: '直接完成',
        onPress: () => {
          actions.completeWorkout({
            rpe: 7,
            lowImpact: false,
            followedVideo: true,
            replacementType: 'none',
            note: '计划页快速完成',
          });
        },
      },
    ]);
  };

  const confirmDeletePlans = (planIds: string[], message: string) => {
    if (!planIds.length) {
      return;
    }

    Alert.alert('删除计划？', message, [
      { text: '取消', style: 'cancel' },
      {
        text: '确认删除',
        style: 'destructive',
        onPress: () => {
          actions.deletePlans(planIds);
          setSelectedPlanIds((current) => current.filter((id) => !planIds.includes(id)));
          setSelectionMode(false);
        },
      },
    ]);
  };

  const togglePlanSelection = (planId: string) => {
    setSelectedPlanIds((current) =>
      current.includes(planId) ? current.filter((id) => id !== planId) : [...current, planId],
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenScrollView
        onContentSizeChange={() => {
          if (!pendingFocusScrollRef.current) {
            return;
          }

          setTimeout(() => scrollToCurrentTraining(false), 40);
        }}
        onScroll={(event) => setShowBackToTop(event.nativeEvent.contentOffset.y > 680)}
        scrollEventThrottle={16}
        scrollRef={scrollRef}
      >
        <SectionCard
          title="计划管理"
          subtitle="支持导入模板、手动建计划、保存多套计划，也支持删除单天训练项。"
        >
          <View style={styles.actionRow}>
            <PrimaryButton label="导入 Max30 模板" onPress={() => actions.initializeBuiltInPlan()} />
            <PrimaryButton
              label="导入 CSV / JSON"
              onPress={async () => {
                try {
                  const message = await actions.importPlanFromFile();
                  Alert.alert('导入结果', message);
                } catch (error) {
                  Alert.alert('导入失败', error instanceof Error ? error.message : '文件无法读取。');
                }
              }}
              variant="outline"
            />
          </View>
          <View style={styles.actionRow}>
            <PrimaryButton
              label={manualOpen ? '收起手动建计划' : '手动建计划'}
              onPress={() => setManualOpen((current) => !current)}
              variant="ghost"
            />
            {state.plan ? (
              <PrimaryButton label="今天改休息日" onPress={() => actions.insertRestDayAfterCurrent()} variant="outline" />
            ) : null}
          </View>
        </SectionCard>

        {manualOpen ? (
          <SectionCard
            title="手动创建计划"
            subtitle="每行格式：dayIndex|phase|title|type|duration|isRest|note|videoUrl"
          >
            <FieldLabel label="计划名称" />
            <AppTextInput onChangeText={setManualName} value={manualName} />
            <FieldLabel label="开始日期（YYYY-MM-DD）" />
            <AppTextInput onChangeText={setManualStartDate} value={manualStartDate} />
            <FieldLabel label="训练日内容" />
            <AppTextInput
              multiline
              numberOfLines={7}
              onChangeText={setManualText}
              style={{ minHeight: 180, textAlignVertical: 'top' }}
              value={manualText}
            />
            <PrimaryButton
              label="生成手动计划"
              onPress={() => {
                try {
                  actions.createManualPlan(manualName, manualStartDate, manualText);
                  Alert.alert('已创建', '新的计划已经保存，并自动切换为当前计划。');
                } catch (error) {
                  Alert.alert('创建失败', error instanceof Error ? error.message : '请检查输入格式。');
                }
              }}
            />
          </SectionCard>
        ) : null}

        <SectionCard
          title="已保存计划"
          subtitle={
            state.savedPlans.length
              ? `当前共保存 ${state.savedPlans.length} 套计划，可切换启用，也可单删或多选删除。`
              : '当前还没有已保存计划。导入或创建后会自动出现在这里。'
          }
        >
          <View style={styles.actionRow}>
            <PrimaryButton
              label={selectionMode ? '退出多选' : '多选删除'}
              onPress={() => setSelectionMode((current) => !current)}
              variant={selectionMode ? 'solid' : 'outline'}
            />
            {selectionMode ? (
              <PrimaryButton
                label={selectedPlanIds.length ? `删除选中（${selectedPlanIds.length}）` : '删除选中'}
                onPress={() =>
                  confirmDeletePlans(
                    selectedPlanIds,
                    `将删除选中的 ${selectedPlanIds.length} 套计划，这些计划的训练记录也会一起删除。`,
                  )
                }
                variant="ghost"
              />
            ) : null}
          </View>

          {state.savedPlans.length ? (
            <View style={styles.planLibrary}>
              {state.savedPlans.map((bundle) => {
                const summary = getPlanSummary(bundle);
                const isActive = state.plan?.id === bundle.plan.id;
                const isSelected = selectedPlanIds.includes(bundle.plan.id);

                return (
                  <Pressable
                    key={bundle.plan.id}
                    onPress={() => {
                      if (selectionMode) {
                        togglePlanSelection(bundle.plan.id);
                        return;
                      }

                      if (!isActive) {
                        actions.activatePlan(bundle.plan.id);
                      }
                    }}
                    style={[
                      styles.planLibraryCard,
                      {
                        backgroundColor: isActive ? `${palette.primary}12` : palette.surface,
                        borderColor: isSelected ? palette.warning : isActive ? palette.primary : palette.border,
                      },
                    ]}
                  >
                    <View style={styles.planLibraryHeader}>
                      <View style={{ flex: 1, gap: 8 }}>
                        <Text style={[styles.planLibraryTitle, { color: palette.text }]}>{bundle.plan.name}</Text>
                        <View style={styles.badgeRow}>
                          {isActive ? <StatusBadge label="当前计划" tone="accent" /> : null}
                          <StatusBadge label={`Day ${bundle.plan.currentDayIndex}`} tone="muted" />
                          <StatusBadge label={`${summary.completed}/${summary.total} 已完成`} tone="success" />
                        </View>
                      </View>
                      {selectionMode ? (
                        <View
                          style={[
                            styles.selectCircle,
                            {
                              backgroundColor: isSelected ? palette.warning : palette.surfaceAlt,
                              borderColor: isSelected ? palette.warning : palette.border,
                            },
                          ]}
                        >
                          {isSelected ? <Ionicons color="#FFF7EF" name="checkmark" size={16} /> : null}
                        </View>
                      ) : null}
                    </View>

                    <Text style={[styles.planLibraryMeta, { color: palette.subtext }]}>
                      {bundle.days.length} 天 · 已跳过 {summary.skipped} 次 · 来源 {bundle.plan.sourceType}
                    </Text>

                    <View style={styles.actionRow}>
                      <PrimaryButton
                        compact
                        label={isActive ? '正在使用' : '切换为当前'}
                        onPress={() => actions.activatePlan(bundle.plan.id)}
                        variant={isActive ? 'solid' : 'outline'}
                      />
                      <PrimaryButton
                        compact
                        label="删除这套"
                        onPress={() =>
                          confirmDeletePlans([bundle.plan.id], `将删除「${bundle.plan.name}」这套计划及其训练记录。`)
                        }
                        variant="ghost"
                      />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <EmptyState title="还没有已保存计划" description="导入或手动创建后，计划会自动保存在这里。" />
          )}
        </SectionCard>

        {!state.plan ? (
          <EmptyState
            title="先选择一套当前计划"
            description="你可以先导入一套计划，或者从上面的已保存计划里选择一套作为当前训练计划。"
          />
        ) : (
          <View
            onLayout={(event) => {
              setCurrentAnchorY(event.nativeEvent.layout.y);
            }}
          >
            <SectionCard
              title="当前阶段优先"
              subtitle={`当前计划：${state.plan.name} · 当前处于第 ${currentPhase} 阶段`}
            >
              <View style={styles.summaryRow}>
                <Text style={[styles.summaryTitle, { color: palette.text }]}>
                  本阶段已完成 {progress.completed}/{progress.total}
                </Text>
                <StatusBadge label={`当前 Day ${currentDay?.dayIndex || state.plan.currentDayIndex}`} tone="accent" />
              </View>
              <View style={[styles.progressTrack, { backgroundColor: palette.surfaceAlt }]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      backgroundColor: palette.primary,
                      width: `${progress.total ? (progress.completed / progress.total) * 100 : 0}%`,
                    },
                  ]}
                />
              </View>

              <View style={styles.displayRow}>
                {[
                  ['calendar', '日历总览'],
                  ['list', '卡片列表'],
                ].map(([key, label]) => (
                  <Pressable
                    key={key}
                    onPress={() => setViewMode(key as ViewMode)}
                    style={[
                      styles.displayChip,
                      {
                        backgroundColor: viewMode === key ? palette.primary : palette.surfaceAlt,
                        borderColor: viewMode === key ? palette.primary : palette.border,
                      },
                    ]}
                  >
                    <Text style={{ color: viewMode === key ? '#FFF7EF' : palette.text, fontWeight: '800' }}>{label}</Text>
                  </Pressable>
                ))}
              </View>

              {viewMode === 'list' ? (
                <View style={styles.filterRow}>
                  {[
                    ['all', '全部'],
                    ['phase1', '阶段 1'],
                    ['phase2', '阶段 2'],
                    ['rest', '恢复日'],
                  ].map(([key, label]) => (
                    <Pressable
                      key={key}
                      onPress={() => setFilter(key as FilterKey)}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: filter === key ? palette.primary : palette.surfaceAlt,
                          borderColor: filter === key ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      <Text style={{ color: filter === key ? '#FFF7EF' : palette.text, fontWeight: '800' }}>{label}</Text>
                    </Pressable>
                  ))}
                  <Pressable
                    onPress={() => setHideCompleted((current) => !current)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: hideCompleted ? `${palette.warning}18` : palette.surfaceAlt,
                        borderColor: hideCompleted ? palette.warning : palette.border,
                      },
                    ]}
                  >
                    <Text style={{ color: hideCompleted ? palette.warning : palette.text, fontWeight: '800' }}>
                      {hideCompleted ? '已隐藏已完成' : '隐藏已完成'}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Text style={[styles.viewHint, { color: palette.subtext }]}>
                  进入计划页时会默认定位到当前训练区域，日历也会自动打开到当前训练所在的月份。
                </Text>
              )}
            </SectionCard>

            {viewMode === 'calendar' ? (
              <View
                onLayout={(event) => {
                  setCalendarAnchorY(event.nativeEvent.layout.y);
                }}
              >
                <PlanCalendarOverview
                  onEditRecord={(dayIndex) => openWorkout(dayIndex)}
                  onOpenDay={(dayIndex) => openWorkout(dayIndex)}
                  onQuickCompleteCurrent={quickCompleteCurrent}
                  onStartFromHere={(dayIndex) => actions.jumpToDay(dayIndex)}
                  state={state}
                />
              </View>
            ) : days.length ? (
              days.map((day) => {
                const status = getStatusForDay(state, day);

                const card = (
                  <PlanDayCard
                    key={day.id}
                    day={day}
                    status={status}
                    onDeletePlan={() => confirmDeleteDay(day)}
                    onEditPlan={() => openEdit(day)}
                    onEditRecord={status === 'upcoming' ? undefined : () => openWorkout(day.dayIndex)}
                    onOpen={() => openWorkout(day.dayIndex)}
                    onQuickComplete={status === 'current' ? quickCompleteCurrent : undefined}
                    onStartFromHere={() => actions.jumpToDay(day.dayIndex)}
                  />
                );

                if (status === 'current') {
                  return (
                    <View
                      key={day.id}
                      onLayout={(event) => {
                        setCurrentDayCardY(event.nativeEvent.layout.y);
                      }}
                    >
                      {card}
                    </View>
                  );
                }

                return card;
              })
            ) : (
              <EmptyState
                title="当前筛选下没有可见训练"
                description={
                  hideCompleted
                    ? '已完成训练已经被隐藏，你可以关闭“隐藏已完成”查看完整计划。'
                    : '可以切换阶段筛选后再看看。'
                }
              />
            )}
          </View>
        )}

        <Modal animationType="slide" transparent visible={!!editingDay}>
          <View style={styles.modalOverlay}>
            <View
              style={[
                styles.modalCard,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
              ]}
            >
              <Text style={[styles.modalTitle, { color: palette.text }]}>编辑训练日</Text>
              <FieldLabel label="课程名" />
              <AppTextInput
                onChangeText={(text) => setEditDraft((prev) => ({ ...prev, title: text }))}
                value={editDraft.title}
              />
              <FieldLabel label="时长（分钟）" />
              <AppTextInput
                keyboardType="number-pad"
                onChangeText={(text) => setEditDraft((prev) => ({ ...prev, duration: text }))}
                value={editDraft.duration}
              />
              <FieldLabel label="备注" />
              <AppTextInput
                multiline
                onChangeText={(text) => setEditDraft((prev) => ({ ...prev, note: text }))}
                style={{ minHeight: 100, textAlignVertical: 'top' }}
                value={editDraft.note}
              />
              <FieldLabel label="视频链接" />
              <AppTextInput
                onChangeText={(text) => setEditDraft((prev) => ({ ...prev, videoUrl: text }))}
                value={editDraft.videoUrl}
              />
              <View style={styles.actionRow}>
                <PrimaryButton label="保存修改" onPress={applyEdit} />
                {editingDay ? (
                  <PrimaryButton label="删除这天" onPress={() => confirmDeleteDay(editingDay)} variant="ghost" />
                ) : null}
                <PrimaryButton label="取消" onPress={() => setEditingDay(null)} variant="outline" />
              </View>
            </View>
          </View>
        </Modal>
      </ScreenScrollView>

      {showBackToTop ? (
        <Pressable
          onPress={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
          style={[styles.backToTop, { backgroundColor: palette.primary, shadowColor: palette.shadow }]}
        >
          <Ionicons color="#FFF7EF" name="arrow-up" size={20} />
          <Text style={styles.backToTopText}>回到顶部</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  displayRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  displayChip: {
    borderRadius: 999,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  filterChip: {
    borderRadius: 999,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  viewHint: {
    fontSize: 14,
    lineHeight: 20,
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
  planLibrary: {
    gap: 12,
  },
  planLibraryCard: {
    borderRadius: 22,
    borderWidth: 1.5,
    padding: 16,
    gap: 12,
  },
  planLibraryHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  planLibraryTitle: {
    fontSize: 17,
    fontWeight: '900',
  },
  planLibraryMeta: {
    fontSize: 14,
    lineHeight: 20,
  },
  selectCircle: {
    width: 24,
    height: 24,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.28)',
    padding: 18,
  },
  modalCard: {
    borderRadius: 26,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '900',
  },
  backToTop: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 6,
  },
  backToTopText: {
    color: '#FFF7EF',
    fontWeight: '800',
    fontSize: 13,
  },
});
