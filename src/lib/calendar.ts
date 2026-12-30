import { formatYmd, getHolidayName, getIsoWeekNumber } from './holidays';
import type { CalendarEvent, WeekStart } from './types';

export interface CalendarCell {
  date: string; // YYYY-MM-DD
  day: number;
  inMonth: boolean;
  dow: number; // 0=Sun..6=Sat
  holiday: string | null;
  weekNumber: number;
}

export const DOW_LABELS_SUN = ['日', '月', '火', '水', '木', '金', '土'];
export const DOW_LABELS_MON = ['月', '火', '水', '木', '金', '土', '日'];

export function getDowLabels(weekStart: WeekStart): string[] {
  return weekStart === 'mon' ? DOW_LABELS_MON : DOW_LABELS_SUN;
}

/** 月間グリッド（5〜6週 × 7日）を生成 */
export function buildMonthGrid(year: number, month: number, weekStart: WeekStart): CalendarCell[][] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const firstDow = first.getUTCDay(); // 0=Sun..6=Sat
  const offset = weekStart === 'mon' ? (firstDow + 6) % 7 : firstDow;

  const start = new Date(Date.UTC(year, month - 1, 1 - offset));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const totalCells = offset + daysInMonth <= 35 ? 35 : 42;

  const weeks: CalendarCell[][] = [];
  for (let i = 0; i < totalCells; i++) {
    const cur = new Date(start.getTime() + i * 86400000);
    const y = cur.getUTCFullYear();
    const m = cur.getUTCMonth() + 1;
    const d = cur.getUTCDate();
    const ymd = formatYmd(y, m, d);
    const cell: CalendarCell = {
      date: ymd,
      day: d,
      inMonth: y === year && m === month,
      dow: cur.getUTCDay(),
      holiday: getHolidayName(ymd),
      weekNumber: getIsoWeekNumber(ymd),
    };
    if (i % 7 === 0) weeks.push([]);
    weeks[weeks.length - 1].push(cell);
  }
  return weeks;
}

/** 指定日を含む1週間（7日間）のセル配列を返す */
export function buildWeekDays(anchorYmd: string, weekStart: WeekStart): CalendarCell[] {
  const dt = new Date(`${anchorYmd}T00:00:00Z`);
  const dow = dt.getUTCDay();
  const diff = weekStart === 'mon' ? (dow + 6) % 7 : dow;
  const start = new Date(dt.getTime() - diff * 86400000);
  const days: CalendarCell[] = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(start.getTime() + i * 86400000);
    const y = cur.getUTCFullYear();
    const m = cur.getUTCMonth() + 1;
    const d = cur.getUTCDate();
    const ymd = formatYmd(y, m, d);
    days.push({
      date: ymd,
      day: d,
      inMonth: true,
      dow: cur.getUTCDay(),
      holiday: getHolidayName(ymd),
      weekNumber: getIsoWeekNumber(ymd),
    });
  }
  return days;
}

/** 指定月の全日付（1日〜末日）を縦型リスト用に返す */
export function buildMonthDays(year: number, month: number): CalendarCell[] {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const out: CalendarCell[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const ymd = formatYmd(year, month, d);
    const cur = new Date(`${ymd}T00:00:00Z`);
    out.push({
      date: ymd,
      day: d,
      inMonth: true,
      dow: cur.getUTCDay(),
      holiday: getHolidayName(ymd),
      weekNumber: getIsoWeekNumber(ymd),
    });
  }
  return out;
}

/** iCalendar (.ics) テキストから VEVENT を抽出して CalendarEvent[] へ変換 */
export function parseIcsEvents(icsText: string): CalendarEvent[] {
  // Folded lines (CRLF + space/tab) を結合
  const unfolded = icsText.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
  const blocks = unfolded.split(/BEGIN:VEVENT/i).slice(1);
  const events: CalendarEvent[] = [];

  blocks.forEach((blk, idx) => {
    const body = blk.split(/END:VEVENT/i)[0] || '';
    const dtMatch = body.match(/DTSTART[^:]*:(\d{4})(\d{2})(\d{2})/i);
    const sumMatch = body.match(/SUMMARY[^:]*:(.+)/i);
    const locMatch = body.match(/LOCATION[^:]*:(.+)/i);
    if (!dtMatch || !sumMatch) return;

    const date = `${dtMatch[1]}-${dtMatch[2]}-${dtMatch[3]}`;
    const title = sumMatch[1].trim().replace(/\\,/g, ',').replace(/\\n/g, ' ').slice(0, 80);
    const site = locMatch ? locMatch[1].trim().replace(/\\,/g, ',').slice(0, 40) : undefined;
    if (!title) return;

    events.push({
      id: `ics_${date}_${idx}_${Date.now().toString(36)}`,
      date,
      title,
      site,
      category: 'work',
      source: 'ics',
    });
  });

  return events;
}

/** 日付を n 日ずらす */
export function shiftYmd(ymd: string, deltaDays: number): string {
  const dt = new Date(`${ymd}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}
