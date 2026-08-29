import { Plan, PlanDay } from '../types';
import { localDateKey } from '../utils/date';
import { createId } from '../utils/id';

type WeekTemplate = Array<{
  title: string;
  type: PlanDay['type'];
  duration: number;
  isRest: boolean;
  note: string;
}>;

const PHASE_ONE_WEEK_A: WeekTemplate = [
  {
    title: 'Cardio Challenge',
    type: 'cardio',
    duration: 30,
    isRest: false,
    note: '挑战有氧，适合作为阶段开局日。',
  },
  {
    title: 'Tabata Power',
    type: 'power',
    duration: 30,
    isRest: false,
    note: '塔巴塔爆发力训练，专注速度与爆发。',
  },
  {
    title: 'Sweat Intervals',
    type: 'sweat',
    duration: 30,
    isRest: false,
    note: '流汗间歇，控制节奏并保证动作完整。',
  },
  {
    title: 'Tabata Power',
    type: 'power',
    duration: 30,
    isRest: false,
    note: '重复爆发力课，建议记录低冲击替代情况。',
  },
  {
    title: 'Friday Fight Round 1',
    type: 'fight',
    duration: 45,
    isRest: false,
    note: '星期五搏击第一轮，强度较高，建议训练前补水。',
  },
  {
    title: 'Rest or Pulse',
    type: 'recovery',
    duration: 20,
    isRest: true,
    note: '休息或跳动恢复，可替换为 Pulse、快走或跑步机。',
  },
  {
    title: '休息',
    type: 'rest',
    duration: 0,
    isRest: true,
    note: '完全休息日。',
  },
];

const PHASE_ONE_WEEK_B: WeekTemplate = [
  PHASE_ONE_WEEK_A[0],
  {
    title: 'Tabata Strength',
    type: 'strength',
    duration: 30,
    isRest: false,
    note: '塔巴塔力量，关注动作控制和核心稳定。',
  },
  PHASE_ONE_WEEK_A[2],
  {
    title: 'Tabata Strength',
    type: 'strength',
    duration: 30,
    isRest: false,
    note: '第二次力量日，可记录主观疲劳。',
  },
  PHASE_ONE_WEEK_A[4],
  PHASE_ONE_WEEK_A[5],
  PHASE_ONE_WEEK_A[6],
];

const PHASE_TWO_WEEK: WeekTemplate = [
  {
    title: 'MAX OUT Cardio',
    type: 'cardio',
    duration: 32,
    isRest: false,
    note: '火力全开有氧，建议记录 MAX OUT 出现时间。',
  },
  {
    title: 'MAX OUT Power',
    type: 'power',
    duration: 32,
    isRest: false,
    note: '火力全开爆发力训练。',
  },
  {
    title: 'MAX OUT Sweat',
    type: 'sweat',
    duration: 32,
    isRest: false,
    note: '火力全开流汗训练，强度高于阶段一。',
  },
  {
    title: 'MAX OUT Strength',
    type: 'strength',
    duration: 32,
    isRest: false,
    note: '火力全开力量训练。',
  },
  {
    title: 'Friday Fight Round 2',
    type: 'fight',
    duration: 47,
    isRest: false,
    note: '星期五搏击第二轮，全阶段高压挑战日。',
  },
  {
    title: 'Rest or Pulse',
    type: 'recovery',
    duration: 20,
    isRest: true,
    note: '休息或做 Pulse / 跑步机恢复。',
  },
  {
    title: '休息',
    type: 'rest',
    duration: 0,
    isRest: true,
    note: '完全休息日。',
  },
];

const FINAL_WEEK: WeekTemplate = [
  PHASE_TWO_WEEK[0],
  PHASE_TWO_WEEK[1],
  PHASE_TWO_WEEK[2],
  PHASE_TWO_WEEK[3],
  PHASE_TWO_WEEK[4],
  {
    title: 'Cardio Challenge',
    type: 'challenge',
    duration: 30,
    isRest: false,
    note: '最终挑战有氧，用来对比第 1 天状态。',
  },
  {
    title: '完成挑战',
    type: 'challenge',
    duration: 0,
    isRest: true,
    note: '计划完成日，建议记录总结与体重变化。',
  },
];

function buildWeek(
  planId: string,
  phase: number,
  dayOffset: number,
  template: WeekTemplate,
): PlanDay[] {
  return template.map((item, index) => ({
    id: createId('day'),
    planId,
    dayIndex: dayOffset + index + 1,
    phase,
    title: item.title,
    type: item.type,
    duration: item.duration,
    isRest: item.isRest,
    note: item.note,
    videoUrl: '',
  }));
}

export function createMax30Template(startDate = localDateKey()) {
  const planId = createId('plan');
  const plan: Plan = {
    id: planId,
    name: 'Max30 八周训练计划',
    phaseCount: 2,
    startDate,
    sourceType: 'builtin',
    createdAt: new Date().toISOString(),
    currentDayIndex: 1,
    availableOnDate: startDate,
    templateKey: 'max30-v1',
  };

  const days = [
    ...buildWeek(planId, 1, 0, PHASE_ONE_WEEK_A),
    ...buildWeek(planId, 1, 7, PHASE_ONE_WEEK_A),
    ...buildWeek(planId, 1, 14, PHASE_ONE_WEEK_B),
    ...buildWeek(planId, 1, 21, PHASE_ONE_WEEK_B),
    ...buildWeek(planId, 2, 28, PHASE_TWO_WEEK),
    ...buildWeek(planId, 2, 35, PHASE_TWO_WEEK),
    ...buildWeek(planId, 2, 42, PHASE_TWO_WEEK),
    ...buildWeek(planId, 2, 49, FINAL_WEEK),
  ];

  return { plan, days };
}
