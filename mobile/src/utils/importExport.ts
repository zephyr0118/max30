import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import { localDateKey } from './date';
import { createId } from './id';
import {
  AppState,
  BackupPayload,
  DayType,
  ParsedCsvPlanDay,
  Plan,
  PlanDay,
  PlanImportPayload,
} from '../types';

function parseBoolean(value: string | undefined) {
  if (!value) {
    return false;
  }
  return ['1', 'true', 'yes', 'y', '是'].includes(value.trim().toLowerCase());
}

function parseNumber(value: string | undefined, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function parseCsvLine(line: string) {
  const result: string[] = [];
  let current = '';
  let insideQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      insideQuotes = !insideQuotes;
      continue;
    }
    if (char === ',' && !insideQuotes) {
      result.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }

  result.push(current.trim());
  return result;
}

function normalizeDayType(value?: string): DayType {
  const raw = (value || '').trim().toLowerCase();
  if (
    raw === 'cardio' ||
    raw === 'power' ||
    raw === 'strength' ||
    raw === 'sweat' ||
    raw === 'fight' ||
    raw === 'recovery' ||
    raw === 'rest' ||
    raw === 'challenge'
  ) {
    return raw;
  }
  return 'custom';
}

function buildImportedPlan(
  planName: string,
  sourceType: Plan['sourceType'],
  rows: ParsedCsvPlanDay[],
  startDate = localDateKey(),
) {
  const planId = createId('plan');
  const plan: Plan = {
    id: planId,
    name: planName,
    phaseCount: Math.max(...rows.map((item) => item.phase || 1), 1),
    startDate,
    sourceType,
    createdAt: new Date().toISOString(),
    currentDayIndex: rows[0]?.dayIndex || 1,
    availableOnDate: startDate,
  };

  const days: PlanDay[] = rows
    .sort((left, right) => left.dayIndex - right.dayIndex)
    .map((row) => ({
      id: createId('day'),
      planId,
      dayIndex: row.dayIndex,
      phase: row.phase || (row.dayIndex > 28 ? 2 : 1),
      title: row.title,
      type: row.type || 'custom',
      duration: row.duration || 30,
      isRest: row.isRest || false,
      note: row.note || '',
      videoUrl: row.videoUrl || '',
    }));

  return { plan, days };
}

export function parsePlanCsv(text: string, planName = '导入训练计划'): PlanImportPayload {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error('CSV 至少需要表头和一条数据。');
  }

  const headers = parseCsvLine(lines[0]);
  const rows: ParsedCsvPlanDay[] = lines.slice(1).map((line) => {
    const cells = parseCsvLine(line);
    const row = headers.reduce<Record<string, string>>((acc, header, index) => {
      acc[header] = cells[index] || '';
      return acc;
    }, {});

    return {
      dayIndex: parseNumber(row.dayIndex, 1),
      phase: parseNumber(row.phase, 1),
      title: row.title,
      type: normalizeDayType(row.type),
      duration: parseNumber(row.duration, 30),
      isRest: parseBoolean(row.isRest),
      note: row.note,
      videoUrl: row.videoUrl,
    };
  });

  if (!rows.every((row) => row.title)) {
    throw new Error('CSV 缺少 title 列或存在空课程名。');
  }

  return buildImportedPlan(planName, 'csv', rows);
}

export function parseManualPlan(
  planName: string,
  startDate: string,
  text: string,
): PlanImportPayload {
  const rows: ParsedCsvPlanDay[] = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [dayIndex, phase, title, type, duration, isRest, note, videoUrl] = line
        .split('|')
        .map((item) => item.trim());

      return {
        dayIndex: parseNumber(dayIndex, 1),
        phase: parseNumber(phase, 1),
        title,
        type: normalizeDayType(type),
        duration: parseNumber(duration, 30),
        isRest: parseBoolean(isRest),
        note,
        videoUrl,
      };
    });

  if (!rows.length) {
    throw new Error('请至少输入一条训练日数据。');
  }

  if (!rows.every((row) => row.title)) {
    throw new Error('手动建计划失败：每一行都必须包含课程名。');
  }

  return buildImportedPlan(planName, 'manual', rows, startDate);
}

export function parsePlanJson(text: string): Partial<BackupPayload> | PlanImportPayload {
  const payload = JSON.parse(text) as Partial<BackupPayload> & {
    days?: ParsedCsvPlanDay[];
  };

  if (payload.plan && payload.planDays && Array.isArray(payload.planDays)) {
    return payload;
  }

  if (payload.plan && payload.days && Array.isArray(payload.days)) {
    const days = payload.days.map((day) => ({
      id: createId('day'),
      planId: payload.plan!.id,
      dayIndex: day.dayIndex,
      phase: day.phase || 1,
      title: day.title,
      type: day.type || 'custom',
      duration: day.duration || 30,
      isRest: day.isRest || false,
      note: day.note || '',
      videoUrl: day.videoUrl || '',
    }));

    return {
      plan: payload.plan,
      days,
    };
  }

  throw new Error('JSON 内容无法识别，请导入备份文件或标准计划文件。');
}

export async function pickTextFile() {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/comma-separated-values', 'text/csv', 'text/plain'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled) {
    return null;
  }

  return result.assets[0];
}

export async function readPickedFile(uri: string) {
  return FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.UTF8,
  });
}

export async function exportBackup(state: AppState) {
  const payload: BackupPayload = {
    ...state,
    exportedAt: new Date().toISOString(),
    version: 1,
  };

  const fileUri = `${FileSystem.cacheDirectory}max30-backup-${Date.now()}.json`;
  await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(payload, null, 2), {
    encoding: FileSystem.EncodingType.UTF8,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri);
  }

  return fileUri;
}

export async function exportLogsCsv(state: AppState) {
  const header = 'date,dayIndex,title,status,rpe,lowImpact,followedVideo,replacementType,note';
  const rows = state.logs.map((log) => {
    const day = state.planDays.find((item) => item.id === log.planDayId);
    const cells = [
      log.date,
      day?.dayIndex ?? '',
      day?.title ?? '',
      log.status,
      log.rpe ?? '',
      log.lowImpact ? 'true' : 'false',
      log.followedVideo ? 'true' : 'false',
      log.replacementType ?? 'none',
      (log.note || '').replace(/,/g, '，'),
    ];
    return cells.join(',');
  });

  const csv = [header, ...rows].join('\n');
  const fileUri = `${FileSystem.cacheDirectory}max30-logs-${Date.now()}.csv`;
  await FileSystem.writeAsStringAsync(fileUri, csv, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri);
  }

  return fileUri;
}
