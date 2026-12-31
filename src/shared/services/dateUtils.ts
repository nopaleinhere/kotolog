import { getActiveLocale } from '../locales';
import type { AppLocale } from '../types/settings';

export const SHORT_WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

const WEEKDAYS_BY_LOCALE: Record<AppLocale, readonly string[]> = {
  id: SHORT_WEEKDAYS,
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ja: ['日', '月', '火', '水', '木', '金', '土'],
};

const SHORT_MONTHS_BY_LOCALE: Record<AppLocale, readonly string[]> = {
  id: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ja: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
};

const RELATIVE_DAY_BY_LOCALE: Record<AppLocale, { today: string; yesterday: string }> = {
  id: { today: 'Hari Ini', yesterday: 'Kemarin' },
  en: { today: 'Today', yesterday: 'Yesterday' },
  ja: { today: '今日', yesterday: '昨日' },
};

const DURATION_UNITS_BY_LOCALE: Record<AppLocale, { h: string; m: string }> = {
  id: { h: 'j', m: 'm' },
  en: { h: 'h', m: 'm' },
  ja: { h: '時間', m: '分' },
};

export function getLocalDateKey(date: Date = new Date(), endOfDayHour = 0): string {
  const effective =
    endOfDayHour > 0 ? new Date(date.getTime() - endOfDayHour * 60 * 60 * 1000) : date;
  const year = effective.getFullYear();
  const month = String(effective.getMonth() + 1).padStart(2, '0');
  const day = String(effective.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateKey(dt);
}

export function formatReadableDate(dateKey: string, todayKey?: string): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return dateKey;
  }
  const locale = getActiveLocale();
  const [y, m, d] = parts;
  const monthName = SHORT_MONTHS_BY_LOCALE[locale][(m ?? 1) - 1] ?? String(m);
  const formatted = locale === 'ja' ? `${y}年${monthName}${d}日` : `${d} ${monthName} ${y}`;

  if (todayKey) {
    const rel = RELATIVE_DAY_BY_LOCALE[locale];
    if (dateKey === todayKey) {
      return `${rel.today} • ${formatted}`;
    }
    if (dateKey === shiftDateKey(todayKey, -1)) {
      return `${rel.yesterday} • ${formatted}`;
    }
  }
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  const weekday = WEEKDAYS_BY_LOCALE[locale][dt.getDay()];
  return locale === 'ja' ? `${formatted} (${weekday})` : `${weekday}, ${formatted}`;
}

export function formatLogClockTime(isoString: string): string {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '--:--';
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getShortMonthName(monthIndex0To11: number): string {
  const safeIdx = Math.max(0, Math.min(11, monthIndex0To11));
  return SHORT_MONTHS_BY_LOCALE[getActiveLocale()][safeIdx];
}

export function getShortWeekdayName(weekdayIndex0To6: number): string {
  const safeIdx = Math.max(0, Math.min(6, weekdayIndex0To6));
  return WEEKDAYS_BY_LOCALE[getActiveLocale()][safeIdx];
}

export function getRelativeDayLabel(kind: 'today' | 'yesterday'): string {
  return RELATIVE_DAY_BY_LOCALE[getActiveLocale()][kind];
}

export function formatCompactHours(totalMinutes: number): string {
  if (totalMinutes <= 0) return '';
  const units = DURATION_UNITS_BY_LOCALE[getActiveLocale()];
  if (totalMinutes >= 60) {
    return `${Math.round((totalMinutes / 60) * 10) / 10}${units.h}`;
  }
  return `${totalMinutes}${units.m}`;
}

export function formatDuration(totalMinutes: number): string {
  const units = DURATION_UNITS_BY_LOCALE[getActiveLocale()];
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}${units.m}`;
  if (mins === 0) return `${hours}${units.h}`;
  return `${hours}${units.h} ${mins}${units.m}`;
}

export function formatLongDuration(totalMinutes: number): string {
  const locale = getActiveLocale();
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (locale === 'ja') {
    if (hours === 0) return `${mins}分`;
    if (mins === 0) return `${hours}時間`;
    return `${hours}時間${mins}分`;
  }
  if (locale === 'en') {
    if (hours === 0) {
      return mins === 1 ? '1 minute' : `${mins} minutes`;
    }
    if (mins === 0) {
      return hours === 1 ? '1 hour' : `${hours} hours`;
    }
    const hUnit = hours === 1 ? 'hr' : 'hrs';
    const mUnit = mins === 1 ? 'min' : 'mins';
    return `${hours} ${hUnit} ${mins} ${mUnit}`;
  }
  if (hours === 0) return `${mins} menit`;
  if (mins === 0) return `${hours} jam`;
  return `${hours} jam ${mins} menit`;
}

export function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
