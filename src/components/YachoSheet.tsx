'use client';

import React, { useRef } from 'react';
import {
  buildMonthDays,
  buildMonthGrid,
  buildWeekDays,
  DOW_LABELS_SUN,
  getDowLabels,
} from '@/lib/calendar';
import { formatWareki, getHolidayName } from '@/lib/holidays';
import {
  EVENT_CATEGORY_META,
  PAPER_DIMENSIONS_MM,
  type CalendarEvent,
  type LayoutKind,
  type MamezuLiteShape,
  type PrintSettings,
} from '@/lib/types';
import MamezuLiteCanvas, { MamezuLiteSvgOverlay } from './MamezuLiteCanvas';

interface YachoSheetProps {
  layout: LayoutKind;
  year: number;
  month: number;
  selectedDate: string;
  events: CalendarEvent[];
  shapes: MamezuLiteShape[];
  pageNote: string;
  printSettings: PrintSettings;
  forPrint?: boolean;
  mobile?: boolean;
  onSelectDate?: (ymd: string) => void;
  onChangeShapes?: (next: MamezuLiteShape[]) => void;
  onChangePageNote?: (text: string) => void;
}

function CropMarksSvg() {
  return (
    <svg
      className="pointer-events-none absolute -inset-[5mm] w-[calc(100%+10mm)] h-[calc(100%+10mm)] overflow-visible"
      aria-hidden="true"
    >
      {/* 左上 */}
      <line x1="0" y1="5mm" x2="3.5mm" y2="5mm" stroke="#334155" strokeWidth="0.35" />
      <line x1="5mm" y1="0" x2="5mm" y2="3.5mm" stroke="#334155" strokeWidth="0.35" />
      {/* 右上 */}
      <line x1="100%" y1="5mm" x2="calc(100% - 3.5mm)" y2="5mm" stroke="#334155" strokeWidth="0.35" />
      <line x1="calc(100% - 5mm)" y1="0" x2="calc(100% - 5mm)" y2="3.5mm" stroke="#334155" strokeWidth="0.35" />
      {/* 左下 */}
      <line x1="0" y1="calc(100% - 5mm)" x2="3.5mm" y2="calc(100% - 5mm)" stroke="#334155" strokeWidth="0.35" />
      <line x1="5mm" y1="100%" x2="5mm" y2="calc(100% - 3.5mm)" stroke="#334155" strokeWidth="0.35" />
      {/* 右下 */}
      <line x1="100%" y1="calc(100% - 5mm)" x2="calc(100% - 3.5mm)" y2="calc(100% - 5mm)" stroke="#334155" strokeWidth="0.35" />
      <line x1="calc(100% - 5mm)" y1="100%" x2="calc(100% - 5mm)" y2="calc(100% - 3.5mm)" stroke="#334155" strokeWidth="0.35" />
    </svg>
  );
}

export default function YachoSheet({
  layout,
  year,
  month,
  selectedDate,
  events,
  shapes,
  pageNote,
  printSettings,
  forPrint = false,
  mobile = false,
  onSelectDate,
  onChangeShapes,
  onChangePageNote,
}: YachoSheetProps) {
  const dim = PAPER_DIMENSIONS_MM[printSettings.paperSize];
  const isSpread = !(
    layout === 'monthly-single' ||
    layout === 'monthly-list' ||
    layout === 'daily'
  );
  const totalWidthMm = isSpread ? dim.w * 2 : dim.w;

  const eventsByDate = new Map<string, CalendarEvent[]>();
  if (!printSettings.blankPrint) {
    for (const ev of events) {
      const arr = eventsByDate.get(ev.date) || [];
      arr.push(ev);
      eventsByDate.set(ev.date, arr);
    }
  }

  const warekiLabel = printSettings.showWareki ? ` (${formatWareki(year)})` : '';
  const gridBgClass = printSettings.showGrid ? 'yacho-grid-3mm' : 'bg-white';

  const sheetStyle: React.CSSProperties = forPrint
    ? { width: `${totalWidthMm}mm`, height: `${dim.h}mm` }
    : mobile
      ? { width: '100%', aspectRatio: `${totalWidthMm} / ${dim.h}` }
      : {
          width: `${totalWidthMm * 3.2}px`,
          maxWidth: '100%',
          aspectRatio: `${totalWidthMm} / ${dim.h}`,
        };

  const renderRightMamezuPage = (title: string) => (
    <div
      className={`relative flex flex-col h-full overflow-hidden ${gridBgClass}`}
      style={{ width: '50%' }}
    >
      <div className="px-2 py-1 border-b border-emerald-700/30 flex items-center justify-between text-[9px] text-emerald-900 bg-white/75 shrink-0">
        <span className="font-bold">{title}</span>
        <span className="text-[8px] text-emerald-700/80">3mm方眼（全面描画可）</span>
      </div>

      {!forPrint && onChangePageNote && (
        <textarea
          value={pageNote}
          onChange={(e) => onChangePageNote(e.target.value)}
          placeholder="右ページ上部のメモ（現場名・留意事項など）..."
          rows={2}
          className="no-print relative z-20 w-full px-2 py-1 text-[10px] bg-white/80 border-b border-emerald-700/15 resize-none outline-none"
        />
      )}
      {forPrint && pageNote.trim() && !printSettings.blankPrint && (
        <div className="px-2 py-1 text-[8px] whitespace-pre-wrap border-b border-emerald-700/20 bg-white/60 text-slate-800 shrink-0">
          {pageNote}
        </div>
      )}

      {/* 描画はシート全面レイヤー（下部で重ねる）。ここは方眼の下地のみ */}
      <div className="relative flex-1 min-h-0" />
    </div>
  );

  const renderMonthlySingle = () => {
    const weeks = buildMonthGrid(year, month, printSettings.weekStart);
    const dows = getDowLabels(printSettings.weekStart);
    return (
      <div className={`flex flex-col h-full w-full ${gridBgClass}`}>
        <div className="px-2 py-1 border-b border-emerald-800/40 flex items-baseline justify-between bg-white/85 shrink-0">
          <div className="font-bold text-[12px] text-emerald-950">
            {year}年 {month}月
            <span className="text-[9px] font-normal text-emerald-800">{warekiLabel}</span>
          </div>
          <div className="text-[8px] text-slate-500 truncate max-w-[45%]">{printSettings.headerTitle}</div>
        </div>
        <div className="grid grid-cols-7 border-b border-emerald-800/30 bg-emerald-50/70 text-center text-[8px] font-bold shrink-0">
          {dows.map((d) => (
            <div
              key={d}
              className={`py-0.5 ${d === '日' ? 'text-rose-600' : d === '土' ? 'text-blue-600' : 'text-slate-700'}`}
            >
              {d}
            </div>
          ))}
        </div>
        <div className="flex-1 grid" style={{ gridTemplateRows: `repeat(${weeks.length}, minmax(0, 1fr))` }}>
          {weeks.map((wk, wi) => (
            <div key={wi} className="grid grid-cols-7 border-b border-emerald-800/20 last:border-b-0">
              {wk.map((cell) => {
                const evs = eventsByDate.get(cell.date) || [];
                const isSelected = !forPrint && cell.date === selectedDate;
                const isRed = cell.dow === 0 || (printSettings.showHolidays && Boolean(cell.holiday));
                return (
                  <div
                    key={cell.date}
                    onClick={() => !forPrint && onSelectDate && onSelectDate(cell.date)}
                    className={`border-r border-emerald-800/15 last:border-r-0 p-0.5 overflow-hidden ${
                      !cell.inMonth ? 'opacity-35 bg-slate-50/50' : ''
                    } ${isSelected ? 'ring-1 ring-inset ring-[#537cf4] bg-blue-50/40' : ''} ${
                      !forPrint ? 'cursor-pointer hover:bg-blue-50/25' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between leading-none">
                      <span
                        className={`text-[8px] font-bold ${
                          isRed ? 'text-rose-600' : cell.dow === 6 ? 'text-blue-600' : 'text-slate-800'
                        }`}
                      >
                        {cell.day}
                      </span>
                      {printSettings.showWeekNumber && cell.dow === 1 && (
                        <span className="text-[6px] text-slate-400">W{cell.weekNumber}</span>
                      )}
                    </div>
                    {printSettings.showHolidays && cell.holiday && (
                      <div className="text-[6px] text-rose-600 truncate leading-tight">{cell.holiday}</div>
                    )}
                    {evs.slice(0, 2).map((ev) => (
                      <div
                        key={ev.id}
                        className="text-[6.5px] leading-tight truncate rounded px-0.5 mt-0.5 text-white"
                        style={{
                          backgroundColor: EVENT_CATEGORY_META[ev.category || 'work'].color,
                        }}
                      >
                        {ev.title}
                      </div>
                    ))}
                    {evs.length > 2 && <div className="text-[6px] text-slate-400">+{evs.length - 2}</div>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderMonthlySpread = () => (
    <div className="flex h-full w-full">
      <div className="h-full border-r border-dashed border-slate-400" style={{ width: '50%' }}>
        {renderMonthlySingle()}
      </div>
      {renderRightMamezuPage(`${month}月 豆図・現場メモ`)}
    </div>
  );

  const renderWeeklyLeft = () => {
    const days = buildWeekDays(selectedDate, printSettings.weekStart);
    const first = days[0];
    const last = days[6];
    return (
      <div className="flex h-full w-full">
        {/* 左ページ：週間予定（7行） */}
        <div
          className={`flex flex-col h-full border-r border-dashed border-slate-400 ${gridBgClass}`}
          style={{ width: '50%' }}
        >
          <div className="px-2 py-1 border-b border-emerald-800/40 flex items-baseline justify-between bg-white/85 shrink-0">
            <div className="font-bold text-[10px] text-emerald-950">
              {first.date.slice(0, 7).replace('-', '/')} W{first.weekNumber}
              <span className="text-[8px] font-normal text-emerald-800">{warekiLabel}</span>
            </div>
            <div className="text-[8px] text-slate-500">
              {first.date.slice(5)}〜{last.date.slice(5)}
            </div>
          </div>
          <div className="flex-1 grid grid-rows-7">
            {days.map((cell) => {
              const evs = eventsByDate.get(cell.date) || [];
              const isSelected = !forPrint && cell.date === selectedDate;
              const isRed = cell.dow === 0 || (printSettings.showHolidays && Boolean(cell.holiday));
              return (
                <div
                  key={cell.date}
                  onClick={() => !forPrint && onSelectDate && onSelectDate(cell.date)}
                  className={`border-b border-emerald-800/25 last:border-b-0 px-1.5 py-1 flex gap-1.5 overflow-hidden ${
                    isSelected ? 'bg-blue-50/45 ring-1 ring-inset ring-[#537cf4]' : ''
                  } ${!forPrint ? 'cursor-pointer hover:bg-blue-50/20' : ''}`}
                >
                  <div className="w-8 shrink-0 text-center leading-tight">
                    <div
                      className={`text-[11px] font-bold ${
                        isRed ? 'text-rose-600' : cell.dow === 6 ? 'text-blue-600' : 'text-slate-800'
                      }`}
                    >
                      {cell.day}
                    </div>
                    <div
                      className={`text-[7.5px] font-bold ${
                        isRed ? 'text-rose-500' : cell.dow === 6 ? 'text-blue-500' : 'text-slate-500'
                      }`}
                    >
                      {DOW_LABELS_SUN[cell.dow]}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0 space-y-0.5 overflow-hidden">
                    {printSettings.showHolidays && cell.holiday && (
                      <div className="text-[7px] font-bold text-rose-600 truncate">{cell.holiday}</div>
                    )}
                    {evs.slice(0, 3).map((ev) => (
                      <div key={ev.id} className="text-[8px] leading-tight truncate text-slate-800 flex items-center gap-1">
                        <span
                          className="inline-block w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: EVENT_CATEGORY_META[ev.category || 'work'].color }}
                        />
                        <span className={ev.done ? 'line-through opacity-50' : 'font-medium'}>
                          {ev.site ? `[${ev.site}] ` : ''}
                          {ev.title}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 右ページ：3mm方眼 ＋ 豆図ライト */}
        {renderRightMamezuPage(`W${first.weekNumber} 豆図・略図スペース`)}
      </div>
    );
  };

  const renderMonthlyList = () => {
    const days = buildMonthDays(year, month);
    return (
      <div className={`flex flex-col h-full w-full ${gridBgClass}`}>
        <div className="px-2 py-1 border-b border-emerald-800/40 flex items-baseline justify-between bg-white/85 shrink-0">
          <div className="font-bold text-[11px] text-emerald-950">
            {year}年 {month}月 工程・予定表{warekiLabel}
          </div>
          <div className="text-[8px] text-slate-500">{printSettings.headerTitle}</div>
        </div>
        <div className="flex-1 flex flex-col">
          {days.map((cell) => {
            const evs = eventsByDate.get(cell.date) || [];
            const isSelected = !forPrint && cell.date === selectedDate;
            const isRed = cell.dow === 0 || (printSettings.showHolidays && Boolean(cell.holiday));
            return (
              <div
                key={cell.date}
                onClick={() => !forPrint && onSelectDate && onSelectDate(cell.date)}
                className={`flex-1 min-h-0 flex items-center gap-1 px-1.5 border-b border-emerald-800/15 last:border-b-0 text-[7.5px] leading-none ${
                  isSelected ? 'bg-blue-50/50' : cell.dow === 0 ? 'bg-rose-50/30' : cell.dow === 6 ? 'bg-blue-50/20' : ''
                } ${!forPrint ? 'cursor-pointer' : ''}`}
              >
                <span
                  className={`w-7 shrink-0 font-mono font-bold ${
                    isRed ? 'text-rose-600' : cell.dow === 6 ? 'text-blue-600' : 'text-slate-700'
                  }`}
                >
                  {String(cell.day).padStart(2, '0')}({DOW_LABELS_SUN[cell.dow]})
                </span>
                <span className="flex-1 truncate text-slate-800">
                  {printSettings.showHolidays && cell.holiday ? `【${cell.holiday}】` : ''}
                  {evs.map((e) => `${e.site ? `[${e.site}]` : ''}${e.title}`).join(' / ')}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderYearly = () => {
    const halves = [
      [1, 2, 3, 4, 5, 6],
      [7, 8, 9, 10, 11, 12],
    ];
    return (
      <div className="flex h-full w-full">
        {halves.map((months, hi) => (
          <div
            key={hi}
            className={`flex flex-col h-full ${hi === 0 ? 'border-r border-dashed border-slate-400' : ''} ${gridBgClass}`}
            style={{ width: '50%' }}
          >
            <div className="px-2 py-1 border-b border-emerald-800/40 flex items-baseline justify-between bg-white/85 shrink-0">
              <span className="font-bold text-[10px] text-emerald-950">
                {year}年 {hi === 0 ? '上半期 (1〜6月)' : '下半期 (7〜12月)'}
                {warekiLabel}
              </span>
            </div>
            <div className="flex-1 grid grid-cols-2 grid-rows-3 gap-1 p-1.5">
              {months.map((m) => {
                const wks = buildMonthGrid(year, m, printSettings.weekStart);
                return (
                  <div key={m} className="border border-emerald-800/20 rounded bg-white/80 p-1 overflow-hidden">
                    <div className="text-[8px] font-bold text-emerald-900 mb-0.5">{m}月</div>
                    <div className="grid grid-cols-7 text-center text-[6px] leading-tight">
                      {getDowLabels(printSettings.weekStart).map((d) => (
                        <span key={d} className="text-slate-400 font-bold">
                          {d}
                        </span>
                      ))}
                      {wks.flat().map((c) => {
                        const red = c.dow === 0 || (printSettings.showHolidays && Boolean(c.holiday));
                        const hasEv = (eventsByDate.get(c.date) || []).length > 0;
                        return (
                          <span
                            key={c.date}
                            className={`${!c.inMonth ? 'opacity-20' : ''} ${
                              red ? 'text-rose-600 font-bold' : c.dow === 6 ? 'text-blue-600' : 'text-slate-700'
                            } ${hasEv ? 'underline decoration-emerald-600 font-bold' : ''}`}
                          >
                            {c.day}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  };


  const visibleEvents = printSettings.blankPrint ? [] : events;

  const groupProcessRows = (evs: CalendarEvent[]) => {
    const map = new Map<string, { label: string; dates: Set<string>; category: CalendarEvent['category'] }>();
    for (const ev of evs) {
      const label = `${ev.site ? `[${ev.site}] ` : ''}${ev.title}`;
      const row = map.get(label) || { label, dates: new Set<string>(), category: ev.category };
      row.dates.add(ev.date);
      map.set(label, row);
    }
    return [...map.values()];
  };

  const memoBlock = (rows = 3) => (
    <>
      {!forPrint && onChangePageNote && (
        <textarea
          value={pageNote}
          onChange={(e) => onChangePageNote(e.target.value)}
          placeholder="メモ..."
          rows={rows}
          className="no-print relative z-20 w-full h-full px-2 py-1 text-[10px] bg-white/80 resize-none outline-none"
        />
      )}
      {forPrint && pageNote.trim() && !printSettings.blankPrint && (
        <div className="px-2 py-1 text-[8px] whitespace-pre-wrap bg-white/60 text-slate-800">{pageNote}</div>
      )}
    </>
  );

  const renderDaily = () => {
    const y = Number(selectedDate.slice(0, 4));
    const m = Number(selectedDate.slice(5, 7));
    const d = Number(selectedDate.slice(8, 10));
    const dow = new Date(`${selectedDate}T00:00:00Z`).getUTCDay();
    const holiday = printSettings.showHolidays ? getHolidayName(selectedDate) : null;
    const evs = eventsByDate.get(selectedDate) || [];
    const hours = Array.from({ length: 16 }, (_, i) => 6 + i); // 6:00〜21:00
    return (
      <div className={`flex flex-col h-full w-full ${gridBgClass}`}>
        <div className="px-2 py-1.5 border-b-2 border-emerald-800/50 bg-white/90 shrink-0">
          <div className="flex items-baseline gap-2">
            <span className="font-bold text-[20px] leading-none text-emerald-950">{d}</span>
            <div className="leading-tight">
              <div className="font-bold text-[10px] text-emerald-950">
                {y}年{m}月（{DOW_LABELS_SUN[dow]}）{warekiLabel}
              </div>
              {holiday && <div className="text-[8px] font-bold text-rose-600">{holiday}</div>}
            </div>
            <div className="ml-auto text-right text-[8px] text-slate-500 truncate max-w-[40%]">
              {printSettings.headerTitle}
            </div>
          </div>
          {evs.length > 0 && (
            <div className="mt-1 space-y-0.5">
              {evs.slice(0, 4).map((ev) => (
                <div key={ev.id} className="text-[8px] leading-tight truncate text-slate-800 flex items-center gap-1">
                  <span
                    className="inline-block w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: EVENT_CATEGORY_META[ev.category || 'work'].color }}
                  />
                  <span className={ev.done ? 'line-through opacity-50' : 'font-medium'}>
                    {ev.site ? `[${ev.site}] ` : ''}{ev.title}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="flex-1 flex min-h-0">
          <div className="flex flex-col" style={{ width: '64%' }}>
            {hours.map((h) => (
              <div key={h} className="flex-1 min-h-0 flex border-b border-emerald-800/15 last:border-b-0">
                <div className="w-9 shrink-0 text-right pr-1.5 pt-0.5 text-[8px] font-mono font-bold text-slate-500 border-r border-emerald-800/20 bg-white/60">
                  {h}:00
                </div>
                <div className="flex-1" />
              </div>
            ))}
          </div>
          <div className="border-l border-dashed border-slate-400 flex flex-col" style={{ width: '36%' }}>
            <div className="px-1.5 py-0.5 text-[8px] font-bold text-emerald-900 bg-white/75 border-b border-emerald-700/20 shrink-0">
              メモ
            </div>
            <div className="flex-1 min-h-0">{memoBlock(10)}</div>
          </div>
        </div>
      </div>
    );
  };

  const renderWeeklyTop = () => {
    const days = buildWeekDays(selectedDate, printSettings.weekStart);
    return (
      <div className={`flex flex-col h-full w-full ${gridBgClass}`}>
        <div className="px-2 py-1 border-b border-emerald-800/40 flex items-baseline justify-between bg-white/85 shrink-0">
          <span className="font-bold text-[10px] text-emerald-950">
            {days[0].date.slice(0, 7).replace('-', '/')} W{days[0].weekNumber}
            <span className="text-[8px] font-normal text-emerald-800">{warekiLabel}</span>
          </span>
          <span className="text-[8px] text-slate-500">
            {days[0].date.slice(5)}〜{days[6].date.slice(5)}
          </span>
        </div>
        <div className="grid grid-cols-7 border-b-2 border-emerald-800/40 bg-white/80 shrink-0" style={{ height: '20%' }}>
          {days.map((cell) => {
            const evs = eventsByDate.get(cell.date) || [];
            const isSelected = !forPrint && cell.date === selectedDate;
            const isRed = cell.dow === 0 || (printSettings.showHolidays && Boolean(cell.holiday));
            return (
              <div
                key={cell.date}
                onClick={() => !forPrint && onSelectDate && onSelectDate(cell.date)}
                className={`border-r border-emerald-800/20 last:border-r-0 px-1 py-0.5 overflow-hidden ${
                  isSelected ? 'bg-blue-50/60 ring-1 ring-inset ring-[#537cf4]' : ''
                } ${!forPrint ? 'cursor-pointer hover:bg-blue-50/25' : ''}`}
              >
                <div className={`text-[11px] font-bold leading-tight ${isRed ? 'text-rose-600' : cell.dow === 6 ? 'text-blue-600' : 'text-slate-800'}`}>
                  {cell.day}
                  <span className="text-[8px] ml-0.5">({DOW_LABELS_SUN[cell.dow]})</span>
                </div>
                {printSettings.showHolidays && cell.holiday && (
                  <div className="text-[6.5px] font-bold text-rose-600 truncate">{cell.holiday}</div>
                )}
                {evs.slice(0, 2).map((ev) => (
                  <div key={ev.id} className="text-[7px] leading-tight truncate text-slate-800">
                    {ev.site ? `[${ev.site}] ` : ''}{ev.title}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
        <div className="flex-1 relative">
          <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 border-l border-dashed border-slate-400" />
        </div>
      </div>
    );
  };

  const renderWeeklySpread = () => {
    const days = buildWeekDays(selectedDate, printSettings.weekStart);
    const daySection = (cell: (typeof days)[number]) => {
      const evs = eventsByDate.get(cell.date) || [];
      const isSelected = !forPrint && cell.date === selectedDate;
      const isRed = cell.dow === 0 || (printSettings.showHolidays && Boolean(cell.holiday));
      return (
        <div
          key={cell.date}
          onClick={() => !forPrint && onSelectDate && onSelectDate(cell.date)}
          className={`flex-1 min-h-0 border-b border-emerald-800/25 last:border-b-0 px-1.5 py-1 overflow-hidden ${
            isSelected ? 'bg-blue-50/45 ring-1 ring-inset ring-[#537cf4]' : ''
          } ${!forPrint ? 'cursor-pointer hover:bg-blue-50/20' : ''}`}
        >
          <div className={`text-[10px] font-bold leading-tight ${isRed ? 'text-rose-600' : cell.dow === 6 ? 'text-blue-600' : 'text-slate-800'}`}>
            {cell.day} <span className="text-[8px]">({DOW_LABELS_SUN[cell.dow]})</span>
            {printSettings.showHolidays && cell.holiday && (
              <span className="text-[7px] text-rose-600 ml-1">{cell.holiday}</span>
            )}
          </div>
          {evs.slice(0, 3).map((ev) => (
            <div key={ev.id} className="text-[8px] leading-tight truncate text-slate-800 flex items-center gap-1 mt-0.5">
              <span
                className="inline-block w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: EVENT_CATEGORY_META[ev.category || 'work'].color }}
              />
              <span className={ev.done ? 'line-through opacity-50' : 'font-medium'}>
                {ev.site ? `[${ev.site}] ` : ''}{ev.title}
              </span>
            </div>
          ))}
        </div>
      );
    };
    return (
      <div className="flex h-full w-full">
        <div className={`flex flex-col h-full border-r border-dashed border-slate-400 ${gridBgClass}`} style={{ width: '50%' }}>
          <div className="px-2 py-1 border-b border-emerald-800/40 bg-white/85 shrink-0">
            <span className="font-bold text-[10px] text-emerald-950">
              {days[0].date.slice(0, 7).replace('-', '/')} W{days[0].weekNumber}
              <span className="text-[8px] font-normal text-emerald-800">{warekiLabel}</span>
            </span>
          </div>
          <div className="flex-1 flex flex-col min-h-0">{days.slice(0, 4).map(daySection)}</div>
        </div>
        <div className={`flex flex-col h-full ${gridBgClass}`} style={{ width: '50%' }}>
          <div className="px-2 py-1 border-b border-emerald-800/40 bg-white/85 shrink-0 text-right">
            <span className="text-[8px] text-slate-500">
              {days[0].date.slice(5)}〜{days[6].date.slice(5)}
            </span>
          </div>
          <div className="flex flex-col" style={{ height: '72%' }}>{days.slice(4).map(daySection)}</div>
          <div className="border-t border-emerald-700/25 flex flex-col min-h-0" style={{ height: '28%' }}>
            <div className="px-1.5 py-0.5 text-[8px] font-bold text-emerald-900 bg-white/75 shrink-0">メモ</div>
            <div className="flex-1 min-h-0">{memoBlock(4)}</div>
          </div>
        </div>
      </div>
    );
  };

  const processGrid = (
    title: string,
    cols: Array<{ key: string; label: string; sub?: string; red?: boolean; blue?: boolean; date?: string }>,
    rows: Array<{ label: string; dates: Set<string>; category?: CalendarEvent['category'] }>,
    emptyRows: number,
    labelWidth: string
  ) => {
    const displayRows: Array<{ label: string; dates: Set<string>; category?: CalendarEvent['category'] }> =
      rows.length ? rows : Array.from({ length: emptyRows }, () => ({ label: '', dates: new Set<string>() }));
    return (
      <div className={`flex flex-col h-full w-full ${gridBgClass}`}>
        <div className="px-2 py-1 border-b border-emerald-800/40 flex items-baseline justify-between bg-white/85 shrink-0">
          <span className="font-bold text-[10px] text-emerald-950">{title}{warekiLabel}</span>
          <span className="text-[8px] text-slate-500 truncate max-w-[40%]">{printSettings.headerTitle}</span>
        </div>
        <div className="flex border-b-2 border-emerald-800/40 bg-emerald-50/70 shrink-0">
          <div className="shrink-0 px-1 py-0.5 text-[7.5px] font-bold text-slate-600 border-r border-emerald-800/30" style={{ width: labelWidth }}>
            作業項目
          </div>
          <div className="flex-1 grid" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}>
            {cols.map((c) => (
              <div
                key={c.key}
                onClick={() => c.date && !forPrint && onSelectDate && onSelectDate(c.date)}
                className={`text-center border-r border-emerald-800/15 last:border-r-0 py-0.5 leading-tight ${
                  c.red ? 'text-rose-600 bg-rose-50/60' : c.blue ? 'text-blue-600 bg-blue-50/50' : 'text-slate-700'
                } ${c.date && !forPrint ? 'cursor-pointer' : ''}`}
              >
                <div className="text-[7.5px] font-bold">{c.label}</div>
                {c.sub && <div className="text-[6px]">{c.sub}</div>}
              </div>
            ))}
          </div>
        </div>
        <div className="flex-1 flex flex-col min-h-0">
          {displayRows.map((row, ri) => (
            <div key={ri} className="flex-1 min-h-0 flex border-b border-emerald-800/20 last:border-b-0">
              <div
                className="shrink-0 px-1 flex items-center text-[7.5px] font-medium text-slate-800 border-r border-emerald-800/30 bg-white/70 overflow-hidden"
                style={{ width: labelWidth }}
              >
                <span className="truncate">{row.label}</span>
              </div>
              <div className="flex-1 grid" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}>
                {cols.map((c) => {
                  const active = c.date ? row.dates.has(c.date) : false;
                  return (
                    <div
                      key={c.key}
                      className={`border-r border-emerald-800/12 last:border-r-0 ${
                        c.red ? 'bg-rose-50/40' : c.blue ? 'bg-blue-50/30' : ''
                      }`}
                    >
                      {active && (
                        <div
                          className="h-full w-full opacity-80"
                          style={{ backgroundColor: EVENT_CATEGORY_META[row.category || 'work'].color }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderWeeklyProcess = () => {
    const days = buildWeekDays(selectedDate, printSettings.weekStart);
    const dateSet = new Set(days.map((d) => d.date));
    const rows = groupProcessRows(visibleEvents.filter((ev) => dateSet.has(ev.date)));
    return processGrid(
      `${days[0].date.slice(0, 7).replace('-', '/')} W${days[0].weekNumber} 週間工程`,
      days.map((c) => ({
        key: c.date,
        label: String(c.day),
        sub: DOW_LABELS_SUN[c.dow],
        red: c.dow === 0 || (printSettings.showHolidays && Boolean(c.holiday)),
        blue: c.dow === 6,
        date: c.date,
      })),
      rows,
      8,
      '28%'
    );
  };

  const renderProcessFree = () =>
    processGrid(
      '工程表',
      Array.from({ length: 30 }, (_, i) => ({ key: String(i + 1), label: String(i + 1) })),
      [],
      12,
      '24%'
    );

  const renderMonthlyProcess = () => {
    const days = buildMonthDays(year, month);
    const prefix = `${year}-${String(month).padStart(2, '0')}`;
    const rows = groupProcessRows(visibleEvents.filter((ev) => ev.date.startsWith(prefix)));
    return processGrid(
      `${year}年 ${month}月 月間工程表`,
      days.map((c) => ({
        key: c.date,
        label: String(c.day),
        sub: DOW_LABELS_SUN[c.dow],
        red: c.dow === 0 || (printSettings.showHolidays && Boolean(c.holiday)),
        blue: c.dow === 6,
        date: c.date,
      })),
      rows,
      10,
      '24%'
    );
  };

  // ダブルクリック文字入力: シート側で拾って豆図ライトへ通知（日付タップONでも効く）
  const doubleClickRef = useRef<((clientX: number, clientY: number) => void) | null>(null);
  const handleSheetDoubleClick = (e: React.MouseEvent) => {
    if (forPrint) return;
    const target = e.target as HTMLElement;
    if (target.closest('.no-print, input, textarea, select, button')) return;
    doubleClickRef.current?.(e.clientX, e.clientY);
  };

  return (
    <div
      className={`relative bg-white border border-slate-300 shadow-sm ${forPrint ? 'shadow-none border-slate-400' : 'rounded-sm'}`}
      style={{ ...sheetStyle, touchAction: 'manipulation' }}
      onDoubleClick={handleSheetDoubleClick}
    >
      {printSettings.showCropMarks && <CropMarksSvg />}

      {/* のりしろガイド（左端8mm） */}
      {printSettings.showGlueTab && (
        <div
          className="pointer-events-none absolute top-0 bottom-0 -left-[8mm] w-[8mm] border border-dashed border-slate-400 bg-slate-100/40 flex items-center justify-center text-[7px] text-slate-400"
          style={{ writingMode: 'vertical-rl' }}
        >
          のりしろ 8mm
        </div>
      )}

      {layout === 'monthly-single' && renderMonthlySingle()}
      {layout === 'monthly-spread' && renderMonthlySpread()}
      {layout === 'weekly-left' && renderWeeklyLeft()}
      {layout === 'monthly-list' && renderMonthlyList()}
      {layout === 'yearly' && renderYearly()}
      {layout === 'daily' && renderDaily()}
      {layout === 'weekly-top' && renderWeeklyTop()}
      {layout === 'weekly-spread' && renderWeeklySpread()}
      {layout === 'weekly-process' && renderWeeklyProcess()}
      {layout === 'process-free' && renderProcessFree()}
      {layout === 'monthly-process' && renderMonthlyProcess()}

      {/* 豆図ライト描画レイヤー: シート全面（日付セル上も描画可） */}
      {forPrint ? (
        !printSettings.blankPrint && (
          <div className="pointer-events-none absolute inset-0">
            <MamezuLiteSvgOverlay shapes={shapes} widthMm={totalWidthMm} heightMm={dim.h} />
          </div>
        )
      ) : (
        <div className="absolute inset-0 z-10 pointer-events-none">
          <MamezuLiteCanvas
            widthMm={totalWidthMm}
            heightMm={dim.h}
            shapes={shapes}
            onChange={(next) => onChangeShapes && onChangeShapes(next)}
            touchFriendly={mobile}
            doubleClickRef={doubleClickRef}
          />
        </div>
      )}
    </div>
  );
}
