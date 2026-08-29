export type SourceType = 'builtin' | 'csv' | 'json' | 'manual';

export type WorkoutStatus = 'completed' | 'skipped' | 'rescheduled';

export type ThemeMode = 'system' | 'light' | 'dark';

export type ReplacementType =
  | 'none'
  | 'pulse'
  | 'treadmill'
  | 'walk'
  | 'stretch'
  | 'low-impact'
  | 'custom';

export type DayType =
  | 'cardio'
  | 'power'
  | 'strength'
  | 'sweat'
  | 'fight'
  | 'recovery'
  | 'rest'
  | 'challenge'
  | 'custom';

export interface Plan {
  id: string;
  name: string;
  phaseCount: number;
  startDate: string;
  sourceType: SourceType;
  createdAt: string;
  currentDayIndex: number;
  availableOnDate: string;
  templateKey?: string;
}

export interface PlanDay {
  id: string;
  planId: string;
  dayIndex: number;
  phase: number;
  title: string;
  type: DayType;
  duration: number;
  isRest: boolean;
  note?: string;
  videoUrl?: string;
}

export interface WorkoutLog {
  id: string;
  planDayId: string;
  date: string;
  status: WorkoutStatus;
  rpe?: number;
  lowImpact: boolean;
  followedVideo: boolean;
  replacementType?: ReplacementType;
  note?: string;
  rescheduleDays?: number;
}

export interface BodyMetric {
  id: string;
  date: string;
  weight: number;
  waist?: number;
  bodyFat?: number;
  photoUri?: string;
  note?: string;
}

export interface Settings {
  reminderEnabled: boolean;
  reminderTime: string;
  defaultReplacement: ReplacementType;
  theme: ThemeMode;
  backupPath?: string;
}

export interface SavedPlanBundle {
  plan: Plan;
  days: PlanDay[];
  logs: WorkoutLog[];
}

export interface AppState {
  plan: Plan | null;
  planDays: PlanDay[];
  logs: WorkoutLog[];
  savedPlans: SavedPlanBundle[];
  bodyMetrics: BodyMetric[];
  settings: Settings;
}

export interface CompleteWorkoutInput {
  rpe?: number;
  lowImpact: boolean;
  followedVideo: boolean;
  replacementType?: ReplacementType;
  note?: string;
}

export interface RescheduleInput {
  days: number;
  note?: string;
}

export interface PlanImportPayload {
  plan: Plan;
  days: PlanDay[];
}

export interface BackupPayload extends AppState {
  exportedAt: string;
  version: number;
}

export interface ParsedCsvPlanDay {
  dayIndex: number;
  phase?: number;
  title: string;
  type?: DayType;
  duration?: number;
  isRest?: boolean;
  note?: string;
  videoUrl?: string;
}
