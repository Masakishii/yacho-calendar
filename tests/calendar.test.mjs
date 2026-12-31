import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yacho-calendar-test-'));
for (const f of ['types.ts', 'holidays.ts', 'calendar.ts']) {
  const source = fs.readFileSync(path.join(repoRoot, 'src/lib', f), 'utf8');
  const result = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const code = result.replace(/from\s+(["'])(\.\/[^"']+?)\1/g, (_match, quote, specifier) => {
    const withExtension = specifier.endsWith('.mjs') ? specifier : `${specifier}.mjs`;
    return `from ${quote}${withExtension}${quote}`;
  });
  fs.writeFileSync(path.join(tmpDir, f.replace(/\.ts$/, '.mjs')), code);
}

const { getJapaneseHolidays, formatWareki, getIsoWeekNumber } = await import(
  path.join(tmpDir, 'holidays.mjs')
);
const { buildMonthGrid, buildWeekDays, parseIcsEvents } = await import(
  path.join(tmpDir, 'calendar.mjs')
);

test('Japanese holidays 2026 include Citizen Holiday (Sep 22) and substitute holidays', () => {
  const h2026 = getJapaneseHolidays(2026);
  assert.equal(h2026.get('2026-01-01'), '元日');
  assert.equal(h2026.get('2026-09-21'), '敬老の日');
  assert.equal(h2026.get('2026-09-22'), '国民の休日');
  assert.equal(h2026.get('2026-09-23'), '秋分の日');
  assert.equal(formatWareki(2026), 'R8');
  assert.equal(getIsoWeekNumber('2026-01-01'), 1);
});

test('buildMonthGrid and buildWeekDays respect Monday/Sunday week start', () => {
  const monGrid = buildMonthGrid(2026, 12, 'mon');
  assert.equal(monGrid[0][0].dow, 1); // Monday
  const sunGrid = buildMonthGrid(2026, 12, 'sun');
  assert.equal(sunGrid[0][0].dow, 0); // Sunday

  const week = buildWeekDays('2026-12-31', 'mon');
  assert.equal(week.length, 7);
  assert.equal(week[0].date, '2026-12-28');
  assert.equal(week[6].date, '2027-01-03');
});

test('parseIcsEvents extracts VEVENT dates, summaries, and locations', () => {
  const sample = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'DTSTART;VALUE=DATE:20270110',
    'SUMMARY:コンクリート打設',
    'LOCATION:入江崎現場',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const evs = parseIcsEvents(sample);
  assert.equal(evs.length, 1);
  assert.equal(evs[0].date, '2027-01-10');
  assert.equal(evs[0].title, 'コンクリート打設');
  assert.equal(evs[0].site, '入江崎現場');
});
