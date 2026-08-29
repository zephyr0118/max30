import { AppState, PlanDay, WorkoutLog } from '../types';
import { addDays, diffDays, formatDateTimeLabel, localDateKey, startOfWeek } from './date';

export type DayVisualStatus = 'current' | 'completed' | 'skipped' | 'rescheduled' | 'upcoming';

export function getCurrentPlanDay(state: AppState) {
  const plan = state.plan;
  if (!plan) {
    return null;
  }

  return state.planDays.find((item) => item.dayIndex === plan.currentDayIndex) || null;
}

function getLogDateKey(log: WorkoutLog) {
  return localDateKey(new Date(log.date));
}

export function getCurrentPlanDateKey(state: AppState) {
  if (!state.plan || !getCurrentPlanDay(state)) {
    return null;
  }

  // When the user misses a day without checking in, keep the current day anchored to today
  // so the rest of the plan shifts forward automatically.
  return state.plan.availableOnDate > localDateKey() ? state.plan.availableOnDate : localDateKey();
}

export function getScheduledDateForDay(state: AppState, day: PlanDay) {
  const plan = state.plan;
  if (!plan) {
    return null;
  }

  const currentDay = getCurrentPlanDay(state);
  const latest = getLatestLogForDay(state, day.id);

  if (!currentDay) {
    return latest ? getLogDateKey(latest) : addDays(plan.startDate, day.dayIndex - 1);
  }

  if (day.dayIndex < currentDay.dayIndex) {
    return latest ? getLogDateKey(latest) : addDays(plan.startDate, day.dayIndex - 1);
  }

  const currentDateKey = getCurrentPlanDateKey(state);
  if (!currentDateKey) {
    return addDays(plan.startDate, day.dayIndex - 1);
  }

  return addDays(currentDateKey, day.dayIndex - currentDay.dayIndex);
}

export function getCurrentPhase(state: AppState) {
  const currentDay = getCurrentPlanDay(state);
  if (currentDay) {
    return currentDay.phase;
  }

  return state.planDays[state.planDays.length - 1]?.phase || 1;
}

export function getCurrentPhaseDays(state: AppState) {
  const phase = getCurrentPhase(state);
  return state.planDays.filter((item) => item.phase === phase);
}

export function getPhaseProgress(state: AppState, phase: number) {
  const phaseDays = state.planDays.filter((item) => item.phase === phase);
  const completedIds = new Set(
    state.logs.filter((item) => item.status === 'completed').map((item) => item.planDayId),
  );

  const completed = phaseDays.filter((item) => completedIds.has(item.id)).length;
  return {
    total: phaseDays.length,
    completed,
    remaining: Math.max(phaseDays.length - completed, 0),
  };
}

export function getPlanCompletionRatio(state: AppState) {
  if (!state.planDays.length) {
    return 0;
  }

  const completed = state.logs.filter((item) => item.status === 'completed').length;
  return completed / state.planDays.length;
}

export function getCompletedDays(state: AppState) {
  return state.logs.filter((item) => item.status === 'completed').length;
}

export function getSkippedDays(state: AppState) {
  return state.logs.filter((item) => item.status === 'skipped').length;
}

export function getThisWeekSessions(state: AppState) {
  const weekStart = startOfWeek();
  return state.logs.filter((item) => item.status === 'completed' && item.date.slice(0, 10) >= weekStart)
    .length;
}

export function getLastLog(state: AppState) {
  return [...state.logs].sort((left, right) => right.date.localeCompare(left.date))[0] || null;
}

export function getLatestLogForDay(state: AppState, planDayId: string) {
  return [...state.logs]
    .filter((item) => item.planDayId === planDayId)
    .sort((left, right) => right.date.localeCompare(left.date))[0] || null;
}

export function getLastProgress(state: AppState) {
  const latest = getLastLog(state);
  if (!latest) {
    return null;
  }

  const day = state.planDays.find((item) => item.id === latest.planDayId);
  if (!day) {
    return null;
  }

  return {
    dayIndex: day.dayIndex,
    title: day.title,
    status: latest.status,
    dateLabel: formatDateTimeLabel(latest.date),
  };
}

function uniqueCompletedDates(logs: WorkoutLog[]) {
  return Array.from(
    new Set(logs.filter((item) => item.status === 'completed').map((item) => item.date.slice(0, 10))),
  ).sort((left, right) => right.localeCompare(left));
}

export function getCurrentStreak(state: AppState) {
  const dates = uniqueCompletedDates(state.logs);
  if (!dates.length) {
    return 0;
  }

  let streak = 1;
  for (let index = 0; index < dates.length - 1; index += 1) {
    const gap = diffDays(dates[index + 1], dates[index]);
    if (gap === 1) {
      streak += 1;
      continue;
    }
    break;
  }

  if (diffDays(dates[0], localDateKey()) > 1) {
    return 0;
  }

  return streak;
}

export function getRemainingDays(state: AppState) {
  if (!state.plan) {
    return 0;
  }

  return Math.max(state.planDays.length - state.plan.currentDayIndex + 1, 0);
}

export function getInterruptionDays(state: AppState) {
  if (!state.logs.length) {
    return 0;
  }

  const lastLog = getLastLog(state);
  if (!lastLog) {
    return 0;
  }

  return diffDays(lastLog.date.slice(0, 10), localDateKey());
}

export function getCourseCounts(state: AppState) {
  const counter = new Map<string, number>();

  state.logs
    .filter((item) => item.status === 'completed')
    .forEach((log) => {
      const day = state.planDays.find((item) => item.id === log.planDayId);
      if (!day) {
        return;
      }
      counter.set(day.title, (counter.get(day.title) || 0) + 1);
    });

  return Array.from(counter.entries())
    .map(([title, count]) => ({ title, count }))
    .sort((left, right) => right.count - left.count);
}

export function getLatestMetric(state: AppState) {
  return [...state.bodyMetrics].sort((left, right) => right.date.localeCompare(left.date))[0] || null;
}

export function getMetricTrend(state: AppState) {
  return [...state.bodyMetrics].sort((left, right) => left.date.localeCompare(right.date)).slice(-8);
}

export function getStatusForDay(state: AppState, day: PlanDay): DayVisualStatus {
  if (state.plan?.currentDayIndex === day.dayIndex) {
    return 'current';
  }

  const latest = getLatestLogForDay(state, day.id);
  if (!latest) {
    return 'upcoming';
  }

  return latest.status;
}
