const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function localDateKey(source = new Date()) {
  const date = new Date(source);
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(dateKey: string, amount: number) {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + amount);
  return localDateKey(date);
}

export function parseDateKey(dateKey: string) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function formatDateLabel(dateKey: string) {
  const date = parseDateKey(dateKey);
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${month}/${day} ${WEEKDAY_LABELS[date.getDay()]}`;
}

export function formatDateTimeLabel(isoString: string) {
  const date = new Date(isoString);
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  const hour = `${date.getHours()}`.padStart(2, '0');
  const minute = `${date.getMinutes()}`.padStart(2, '0');
  return `${month}/${day} ${hour}:${minute}`;
}

export function diffDays(fromDateKey: string, toDateKey = localDateKey()) {
  const from = parseDateKey(fromDateKey);
  const to = parseDateKey(toDateKey);
  const diff = to.getTime() - from.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

export function startOfWeek(dateKey = localDateKey()) {
  const date = parseDateKey(dateKey);
  const current = date.getDay();
  date.setDate(date.getDate() - current);
  return localDateKey(date);
}
