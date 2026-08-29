import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react';

import { createMax30Template } from '../data/max30Template';
import {
  AppState,
  BackupPayload,
  BodyMetric,
  CompleteWorkoutInput,
  PlanDay,
  PlanImportPayload,
  RescheduleInput,
  SavedPlanBundle,
  Settings,
  WorkoutLog,
} from '../types';
import { addDays, localDateKey } from '../utils/date';
import { createId } from '../utils/id';
import { parseManualPlan, parsePlanCsv, parsePlanJson, pickTextFile, readPickedFile } from '../utils/importExport';
import { getCurrentPlanDay } from '../utils/selectors';

const STORAGE_KEY = 'MAX30_APP_STATE_V1';

const DEFAULT_SETTINGS: Settings = {
  reminderEnabled: false,
  reminderTime: '19:00',
  defaultReplacement: 'pulse',
  theme: 'system',
};

const DEFAULT_STATE: AppState = {
  plan: null,
  planDays: [],
  logs: [],
  savedPlans: [],
  bodyMetrics: [],
  settings: DEFAULT_SETTINGS,
};

type AppContextValue = {
  state: AppState;
  hydrated: boolean;
  actions: {
    initializeBuiltInPlan: (startDate?: string) => void;
    activatePlan: (planId: string) => void;
    deleteCurrentPlan: () => void;
    deletePlans: (planIds: string[]) => void;
    deletePlanDay: (dayId: string) => void;
    importPlanFromFile: () => Promise<string>;
    createManualPlan: (planName: string, startDate: string, text: string) => void;
    restoreFromBackup: (payload: Partial<BackupPayload>) => void;
    completeWorkout: (input: CompleteWorkoutInput) => void;
    skipWorkout: (note?: string) => void;
    rescheduleWorkout: (input: RescheduleInput) => void;
    continueToday: () => void;
    jumpToDay: (dayIndex: number) => void;
    insertRestDayAfterCurrent: () => void;
    updatePlanDay: (dayId: string, patch: Partial<PlanDay>) => void;
    updateWorkoutLog: (logId: string, patch: Partial<WorkoutLog>) => void;
    removeWorkoutLog: (logId: string) => void;
    addMetric: (input: Omit<BodyMetric, 'id'>) => void;
    deleteMetric: (id: string) => void;
    updateSettings: (patch: Partial<Settings>) => void;
  };
};

const AppContext = createContext<AppContextValue | undefined>(undefined);

function createBundle(plan: SavedPlanBundle['plan'], days: PlanDay[], logs: WorkoutLog[]): SavedPlanBundle {
  return {
    plan,
    days,
    logs,
  };
}

function upsertSavedPlan(savedPlans: SavedPlanBundle[], bundle: SavedPlanBundle) {
  return [bundle, ...savedPlans.filter((item) => item.plan.id !== bundle.plan.id)];
}

function sortSavedPlans(savedPlans: SavedPlanBundle[], activePlanId?: string | null) {
  return [...savedPlans].sort((left, right) => {
    if (activePlanId) {
      if (left.plan.id === activePlanId && right.plan.id !== activePlanId) {
        return -1;
      }
      if (right.plan.id === activePlanId && left.plan.id !== activePlanId) {
        return 1;
      }
    }

    return right.plan.createdAt.localeCompare(left.plan.createdAt);
  });
}

function deriveCurrentDayIndex(planDays: PlanDay[], logs: WorkoutLog[]) {
  const trackedDayIds = new Set(logs.map((item) => item.planDayId));
  const firstOpenDay = [...planDays]
    .sort((left, right) => left.dayIndex - right.dayIndex)
    .find((day) => !trackedDayIds.has(day.id));

  return firstOpenDay ? firstOpenDay.dayIndex : planDays.length + 1;
}

function getCurrentBundle(state: AppState) {
  if (!state.plan) {
    return null;
  }

  return createBundle(state.plan, state.planDays, state.logs);
}

function buildStateWithActiveBundle(
  current: AppState,
  bundle: SavedPlanBundle | null,
  savedPlans = current.savedPlans,
): AppState {
  const mergedSavedPlans = bundle ? upsertSavedPlan(savedPlans, bundle) : savedPlans;
  const sortedSavedPlans = sortSavedPlans(mergedSavedPlans, bundle?.plan.id);

  return {
    ...current,
    plan: bundle?.plan ?? null,
    planDays: bundle?.days ?? [],
    logs: bundle?.logs ?? [],
    savedPlans: sortedSavedPlans,
  };
}

function normalizeState(raw: Partial<AppState> | null): AppState {
  if (!raw) {
    return DEFAULT_STATE;
  }

  const incomingSavedPlans = Array.isArray(raw.savedPlans)
    ? raw.savedPlans.map((bundle) =>
        createBundle(bundle.plan, bundle.days ?? [], bundle.logs ?? []),
      )
    : [];

  let savedPlans = incomingSavedPlans;
  if (raw.plan) {
    savedPlans = upsertSavedPlan(savedPlans, createBundle(raw.plan, raw.planDays ?? [], raw.logs ?? []));
  }

  const activeBundle =
    (raw.plan ? savedPlans.find((item) => item.plan.id === raw.plan?.id) : null) ||
    savedPlans[0] ||
    null;

  return {
    plan: activeBundle?.plan ?? null,
    planDays: activeBundle?.days ?? [],
    logs: activeBundle?.logs ?? [],
    savedPlans: sortSavedPlans(savedPlans, activeBundle?.plan.id),
    bodyMetrics: raw.bodyMetrics ?? [],
    settings: {
      ...DEFAULT_SETTINGS,
      ...(raw.settings || {}),
    },
  };
}

export function AppProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<AppState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((value) => {
        if (!value) {
          setHydrated(true);
          return;
        }

        const parsed = JSON.parse(value) as AppState;
        setState(normalizeState(parsed));
        setHydrated(true);
      })
      .catch(() => {
        setHydrated(true);
      });
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => undefined);
  }, [hydrated, state]);

  const actions = useMemo<AppContextValue['actions']>(
    () => ({
      initializeBuiltInPlan(startDate = localDateKey()) {
        const template = createMax30Template(startDate);
        const bundle = createBundle(template.plan, template.days, []);

        setState((current) => buildStateWithActiveBundle(current, bundle));
      },
      activatePlan(planId) {
        setState((current) => {
          const bundle = current.savedPlans.find((item) => item.plan.id === planId) || null;
          if (!bundle) {
            return current;
          }

          return buildStateWithActiveBundle(current, bundle, current.savedPlans);
        });
      },
      deleteCurrentPlan() {
        setState((current) => {
          if (!current.plan) {
            return current;
          }

          const removeIds = new Set([current.plan.id]);
          const nextSavedPlans = current.savedPlans.filter((item) => !removeIds.has(item.plan.id));
          const nextBundle = nextSavedPlans[0] || null;

          return buildStateWithActiveBundle(current, nextBundle, nextSavedPlans);
        });
      },
      deletePlans(planIds) {
        setState((current) => {
          if (!planIds.length) {
            return current;
          }

          const removeIds = new Set(planIds);
          const nextSavedPlans = current.savedPlans.filter((item) => !removeIds.has(item.plan.id));
          const activeBundle =
            current.plan && !removeIds.has(current.plan.id)
              ? nextSavedPlans.find((item) => item.plan.id === current.plan?.id) || null
              : nextSavedPlans[0] || null;

          return buildStateWithActiveBundle(current, activeBundle, nextSavedPlans);
        });
      },
      deletePlanDay(dayId) {
        setState((current) => {
          if (!current.plan) {
            return current;
          }

          const targetDay = current.planDays.find((day) => day.id === dayId);
          if (!targetDay) {
            return current;
          }

          const nextDays = current.planDays
            .filter((day) => day.id !== dayId)
            .map((day) => (day.dayIndex > targetDay.dayIndex ? { ...day, dayIndex: day.dayIndex - 1 } : day))
            .sort((left, right) => left.dayIndex - right.dayIndex);

          const nextLogs = current.logs.filter((log) => log.planDayId !== dayId);
          const nextCurrentDayIndex = nextDays.length ? deriveCurrentDayIndex(nextDays, nextLogs) : 1;

          return buildStateWithActiveBundle(
            current,
            createBundle(
              {
                ...current.plan,
                currentDayIndex: nextCurrentDayIndex,
              },
              nextDays,
              nextLogs,
            ),
          );
        });
      },
      async importPlanFromFile() {
        const picked = await pickTextFile();
        if (!picked) {
          return '已取消导入。';
        }

        const content = await readPickedFile(picked.uri);
        const name = picked.name.toLowerCase();

        if (name.endsWith('.csv')) {
          const payload = parsePlanCsv(content, picked.name.replace(/\.csv$/i, ''));
          const bundle = createBundle(payload.plan, payload.days, []);
          setState((current) => buildStateWithActiveBundle(current, bundle));
          return `已导入 CSV 计划：${payload.plan.name}`;
        }

        const parsed = parsePlanJson(content);
        if ('planDays' in parsed && parsed.planDays) {
          setState(normalizeState(parsed as Partial<AppState>));
          return '已从备份恢复训练数据。';
        }

        const payload = parsed as PlanImportPayload;
        const bundle = createBundle(payload.plan, payload.days, []);
        setState((current) => buildStateWithActiveBundle(current, bundle));
        return `已导入 JSON 计划：${payload.plan.name}`;
      },
      createManualPlan(planName, startDate, text) {
        const payload = parseManualPlan(planName, startDate, text);
        const bundle = createBundle(payload.plan, payload.days, []);

        setState((current) => buildStateWithActiveBundle(current, bundle));
      },
      restoreFromBackup(payload) {
        setState(normalizeState(payload));
      },
      completeWorkout(input) {
        setState((current) => {
          if (!current.plan) {
            return current;
          }

          const currentDay = getCurrentPlanDay(current);
          if (!currentDay) {
            return current;
          }

          const log: WorkoutLog = {
            id: createId('log'),
            planDayId: currentDay.id,
            date: new Date().toISOString(),
            status: 'completed',
            rpe: input.rpe,
            lowImpact: input.lowImpact,
            followedVideo: input.followedVideo,
            replacementType: input.replacementType,
            note: input.note,
          };

          const bundle = createBundle(
            {
              ...current.plan,
              currentDayIndex: Math.min(current.plan.currentDayIndex + 1, current.planDays.length + 1),
              availableOnDate: addDays(localDateKey(), 1),
            },
            current.planDays,
            [...current.logs, log],
          );

          return buildStateWithActiveBundle(current, bundle);
        });
      },
      skipWorkout(note) {
        setState((current) => {
          if (!current.plan) {
            return current;
          }

          const currentDay = getCurrentPlanDay(current);
          if (!currentDay) {
            return current;
          }

          const log: WorkoutLog = {
            id: createId('log'),
            planDayId: currentDay.id,
            date: new Date().toISOString(),
            status: 'skipped',
            lowImpact: false,
            followedVideo: false,
            replacementType: 'none',
            note,
          };

          const bundle = createBundle(
            {
              ...current.plan,
              currentDayIndex: Math.min(current.plan.currentDayIndex + 1, current.planDays.length + 1),
              availableOnDate: addDays(localDateKey(), 1),
            },
            current.planDays,
            [...current.logs, log],
          );

          return buildStateWithActiveBundle(current, bundle);
        });
      },
      rescheduleWorkout(input) {
        setState((current) => {
          if (!current.plan) {
            return current;
          }

          const currentDay = getCurrentPlanDay(current);
          if (!currentDay) {
            return current;
          }

          const log: WorkoutLog = {
            id: createId('log'),
            planDayId: currentDay.id,
            date: new Date().toISOString(),
            status: 'rescheduled',
            lowImpact: false,
            followedVideo: false,
            replacementType: 'none',
            note: input.note,
            rescheduleDays: input.days,
          };

          const bundle = createBundle(
            {
              ...current.plan,
              availableOnDate: addDays(localDateKey(), input.days),
            },
            current.planDays,
            [...current.logs, log],
          );

          return buildStateWithActiveBundle(current, bundle);
        });
      },
      continueToday() {
        setState((current) => {
          if (!current.plan) {
            return current;
          }

          return buildStateWithActiveBundle(
            current,
            createBundle(
              {
                ...current.plan,
                availableOnDate: localDateKey(),
              },
              current.planDays,
              current.logs,
            ),
          );
        });
      },
      jumpToDay(dayIndex) {
        setState((current) => {
          if (!current.plan) {
            return current;
          }

          const rewindDayIds = new Set(
            current.planDays.filter((day) => day.dayIndex >= dayIndex).map((day) => day.id),
          );
          const nextLogs = current.logs.filter((log) => !rewindDayIds.has(log.planDayId));

          return buildStateWithActiveBundle(
            current,
            createBundle(
              {
                ...current.plan,
                currentDayIndex: dayIndex,
                availableOnDate: localDateKey(),
              },
              current.planDays,
              nextLogs,
            ),
          );
        });
      },
      insertRestDayAfterCurrent() {
        setState((current) => {
          if (!current.plan) {
            return current;
          }

          const currentDayIndex = current.plan.currentDayIndex;
          const currentDay = current.planDays.find((day) => day.dayIndex === currentDayIndex);
          const days = current.planDays
            .map((day) => (day.dayIndex >= currentDayIndex ? { ...day, dayIndex: day.dayIndex + 1 } : day))
            .sort((left, right) => left.dayIndex - right.dayIndex);

          const phase = currentDay?.phase || days[days.length - 1]?.phase || 1;
          days.push({
            id: createId('day'),
            planId: current.plan.id,
            dayIndex: currentDayIndex,
            phase,
            title: 'Rest / 自定义恢复',
            type: 'recovery',
            duration: 20,
            isRest: true,
            note: '手动插入的恢复日。',
            videoUrl: '',
          });

          return buildStateWithActiveBundle(
            current,
            createBundle(
              {
                ...current.plan,
                currentDayIndex,
                availableOnDate: localDateKey(),
              },
              days.sort((left, right) => left.dayIndex - right.dayIndex),
              current.logs,
            ),
          );
        });
      },
      updatePlanDay(dayId, patch) {
        setState((current) => {
          if (!current.plan) {
            return current;
          }

          return buildStateWithActiveBundle(
            current,
            createBundle(
              current.plan,
              current.planDays.map((day) => (day.id === dayId ? { ...day, ...patch } : day)),
              current.logs,
            ),
          );
        });
      },
      updateWorkoutLog(logId, patch) {
        setState((current) => {
          if (!current.plan) {
            return current;
          }

          return buildStateWithActiveBundle(
            current,
            createBundle(
              current.plan,
              current.planDays,
              current.logs.map((log) => (log.id === logId ? { ...log, ...patch } : log)),
            ),
          );
        });
      },
      removeWorkoutLog(logId) {
        setState((current) => {
          if (!current.plan) {
            return current;
          }

          const nextLogs = current.logs.filter((log) => log.id !== logId);
          return buildStateWithActiveBundle(
            current,
            createBundle(
              {
                ...current.plan,
                currentDayIndex: deriveCurrentDayIndex(current.planDays, nextLogs),
                availableOnDate: localDateKey(),
              },
              current.planDays,
              nextLogs,
            ),
          );
        });
      },
      addMetric(input) {
        setState((current) => ({
          ...current,
          bodyMetrics: [...current.bodyMetrics, { ...input, id: createId('metric') }].sort((left, right) =>
            right.date.localeCompare(left.date),
          ),
        }));
      },
      deleteMetric(id) {
        setState((current) => ({
          ...current,
          bodyMetrics: current.bodyMetrics.filter((item) => item.id !== id),
        }));
      },
      updateSettings(patch) {
        setState((current) => ({
          ...current,
          settings: {
            ...current.settings,
            ...patch,
          },
        }));
      },
    }),
    [],
  );

  const value = useMemo(
    () => ({
      state,
      hydrated,
      actions,
    }),
    [actions, hydrated, state],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppData() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppData must be used inside AppProvider.');
  }
  return context;
}
