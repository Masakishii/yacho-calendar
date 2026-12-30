/**
 * 日本の国民の祝日・振替休日・国民の休日・和暦・ISO週番号ユーティリティ（依存なし）
 */

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/** 第n月曜日の日（1..31）を返す */
function nthMonday(year: number, month: number, nth: number): number {
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(); // 0=Sun..6=Sat
  const firstMon = 1 + ((8 - firstDow) % 7);
  return firstMon + (nth - 1) * 7;
}

/** 春分の日（1980〜2099年近似式） */
function vernalEquinoxDay(year: number): number {
  return Math.floor(20.8431 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
}

/** 秋分の日（1980〜2099年近似式） */
function autumnalEquinoxDay(year: number): number {
  return Math.floor(23.2488 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
}

const yearCache = new Map<number, Map<string, string>>();

/** 指定年の日本の祝日マップ (YYYY-MM-DD -> 祝日名) を返す */
export function getJapaneseHolidays(year: number): Map<string, string> {
  const cached = yearCache.get(year);
  if (cached) return cached;

  const base = new Map<string, string>();
  const add = (m: number, d: number, name: string) => base.set(formatYmd(year, m, d), name);

  add(1, 1, '元日');
  add(1, nthMonday(year, 1, 2), '成人の日');
  add(2, 11, '建国記念の日');
  if (year >= 2020) add(2, 23, '天皇誕生日');
  add(3, vernalEquinoxDay(year), '春分の日');
  add(4, 29, '昭和の日');
  add(5, 3, '憲法記念日');
  add(5, 4, 'みどりの日');
  add(5, 5, 'こどもの日');
  add(7, nthMonday(year, 7, 3), '海の日');
  if (year >= 2016) add(8, 11, '山の日');
  add(9, nthMonday(year, 9, 3), '敬老の日');
  add(9, autumnalEquinoxDay(year), '秋分の日');
  add(10, nthMonday(year, 10, 2), 'スポーツの日');
  add(11, 3, '文化の日');
  add(11, 23, '勤労感謝の日');

  const result = new Map<string, string>(base);

  // 振替休日: 祝日が日曜日のとき、その後の最も近い平日
  for (const [ymd] of base) {
    const dt = new Date(`${ymd}T00:00:00Z`);
    if (dt.getUTCDay() === 0) {
      const next = new Date(dt.getTime());
      do {
        next.setUTCDate(next.getUTCDate() + 1);
      } while (result.has(next.toISOString().slice(0, 10)));
      result.set(next.toISOString().slice(0, 10), '振替休日');
    }
  }

  // 国民の休日: 祝日と祝日に挟まれた平日（例: 2026年9月22日）
  const sorted = [...base.keys()].sort();
  for (let i = 0; i < sorted.length - 1; i++) {
    const d1 = new Date(`${sorted[i]}T00:00:00Z`);
    const d2 = new Date(`${sorted[i + 1]}T00:00:00Z`);
    if ((d2.getTime() - d1.getTime()) / 86400000 === 2) {
      const mid = new Date(d1.getTime() + 86400000);
      const midKey = mid.toISOString().slice(0, 10);
      if (!result.has(midKey) && mid.getUTCDay() !== 0) {
        result.set(midKey, '国民の休日');
      }
    }
  }

  yearCache.set(year, result);
  return result;
}

export function getHolidayName(ymd: string): string | null {
  const y = Number(ymd.slice(0, 4));
  if (!Number.isFinite(y)) return null;
  return getJapaneseHolidays(y).get(ymd) || null;
}

/** 令和の和暦表記（例: 2026 -> R8） */
export function formatWareki(year: number): string {
  if (year >= 2019) {
    const r = year - 2018;
    return r === 1 ? 'R元' : `R${r}`;
  }
  return `H${year - 1988}`;
}

/** ISO-8601 週番号 */
export function getIsoWeekNumber(ymd: string): number {
  const dt = new Date(`${ymd}T00:00:00Z`);
  const day = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  return Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}
