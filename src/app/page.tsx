'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { buildWeekDays, parseIcsEvents, shiftYmd } from '@/lib/calendar';
import { formatYmd, getHolidayName } from '@/lib/holidays';
import {
  EVENT_CATEGORY_META,
  PAPER_DIMENSIONS_MM,
  type AppMode,
  type BindingMode,
  type CalendarEvent,
  type LayoutKind,
  type MamezuLiteShape,
  type PaperSize,
  type PrintSettings,
} from '@/lib/types';
import YachoSheet from '@/components/YachoSheet';

const STORAGE_KEY = 'yacho_calendar_state_v1';

const DEFAULT_PRINT: PrintSettings = {
  paperSize: '91x160',
  bindingMode: 'cut-spread',
  weekStart: 'mon',
  showGrid: true,
  showCropMarks: true,
  showFoldLine: true,
  showGlueTab: false,
  showHolidays: true,
  showWareki: true,
  showWeekNumber: true,
  blankPrint: false,
  offsetXmm: 0,
  offsetYmm: 0,
  headerTitle: '現場野帳',
};

function todayJstYmd(): string {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
}

export default function YachoCalendarPage() {
  // 静的HTMLと初回hydrationで一致する固定値。実日付は初回effectで設定する。
  const initYmd = '2000-01-01';
  const [mode, setMode] = useState<AppMode>('planner');
  const [layout, setLayout] = useState<LayoutKind>('weekly-left');
  const [year, setYear] = useState<number>(Number(initYmd.slice(0, 4)));
  const [month, setMonth] = useState<number>(Number(initYmd.slice(5, 7)));
  const [selectedDate, setSelectedDate] = useState<string>(initYmd);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [drawings, setDrawings] = useState<Record<string, MamezuLiteShape[]>>({});
  const [pageNotes, setPageNotes] = useState<Record<string, string>>({});
  const [printSettings, setPrintSettings] = useState<PrintSettings>(DEFAULT_PRINT);
  const [loaded, setLoaded] = useState(false);

  // 予定入力フォーム
  const [evTitle, setEvTitle] = useState('');
  const [evSite, setEvSite] = useState('');
  const [evCategory, setEvCategory] = useState<NonNullable<CalendarEvent['category']>>('work');
  const [evMemo, setEvMemo] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // モードC（統合ログ連携）フィルタ＆インポート
  const [filterSite, setFilterSite] = useState('');
  const icsInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  // 初回 localStorage 復元
  useEffect(() => {
    try {
      const today = todayJstYmd();
      setYear(Number(today.slice(0, 4)));
      setMonth(Number(today.slice(5, 7)));
      setSelectedDate(today);
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.mode) setMode(parsed.mode);
        if (parsed.layout) setLayout(parsed.layout);
        if (Array.isArray(parsed.events)) setEvents(parsed.events);
        if (parsed.drawings && typeof parsed.drawings === 'object') setDrawings(parsed.drawings);
        if (parsed.pageNotes && typeof parsed.pageNotes === 'object') setPageNotes(parsed.pageNotes);
        if (parsed.print && typeof parsed.print === 'object') {
          setPrintSettings({ ...DEFAULT_PRINT, ...parsed.print });
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      setLoaded(true);
    }
  }, []);

  // 自動保存
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          mode,
          layout,
          events,
          drawings,
          pageNotes,
          print: printSettings,
        })
      );
    } catch {
      setStatusMsg('⚠️ 端末内に保存できませんでした。JSONバックアップを保存し、画像などのデータ量を減らしてください。');
    }
  }, [loaded, mode, layout, events, drawings, pageNotes, printSettings]);

  // モード切替時に最適な初期設定へ軽くガイド
  const switchMode = (next: AppMode) => {
    setMode(next);
    if (next === 'print') {
      setPrintSettings((p) => ({ ...p, showCropMarks: true }));
    }
  };

  // 現在ページのキー（豆図ライト＆メモをレイアウト・期間ごとに独立保持）
  const pageKeyFor = (lay: LayoutKind, dateYmd: string, y: number, m: number): string => {
    const mm = String(m).padStart(2, '0');
    const weekStartDate = buildWeekDays(dateYmd, printSettings.weekStart)[0].date;
    switch (lay) {
      case 'weekly-left':
        return `week-${weekStartDate}`;
      case 'weekly-top':
        return `wtop-week-${weekStartDate}`;
      case 'weekly-spread':
        return `wspread-week-${weekStartDate}`;
      case 'weekly-process':
        return `wprocess-week-${weekStartDate}`;
      case 'daily':
        return `day-${dateYmd}`;
      case 'process-free':
        return `processfree-${y}-${mm}`;
      case 'monthly-process':
        return `mprocess-${y}-${mm}`;
      default:
        return `month-${y}-${mm}`;
    }
  };
  const pageKey = useMemo(
    () => pageKeyFor(layout, selectedDate, year, month),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout, selectedDate, printSettings.weekStart, year, month]
  );

  const currentShapes = drawings[pageKey] || [];
  const currentNote = pageNotes[pageKey] || '';

  const updateShapes = (next: MamezuLiteShape[]) => {
    setDrawings((prev) => ({ ...prev, [pageKey]: next }));
  };

  const updatePageNote = (text: string) => {
    setPageNotes((prev) => ({ ...prev, [pageKey]: text }));
  };

  const handleSelectDate = (ymd: string) => {
    setSelectedDate(ymd);
    setYear(Number(ymd.slice(0, 4)));
    setMonth(Number(ymd.slice(5, 7)));
  };

  const shiftPeriod = (delta: number) => {
    if (layout === 'daily') {
      handleSelectDate(shiftYmd(selectedDate, delta));
    } else if (
      layout === 'weekly-left' ||
      layout === 'weekly-top' ||
      layout === 'weekly-spread' ||
      layout === 'weekly-process'
    ) {
      const next = shiftYmd(selectedDate, delta * 7);
      handleSelectDate(next);
    } else if (layout === 'yearly') {
      const nextY = year + delta;
      setYear(nextY);
      setSelectedDate(formatYmd(nextY, month, 1));
    } else {
      const dt = new Date(Date.UTC(year, month - 1 + delta, 1));
      const ny = dt.getUTCFullYear();
      const nm = dt.getUTCMonth() + 1;
      setYear(ny);
      setMonth(nm);
      setSelectedDate(formatYmd(ny, nm, 1));
    }
  };

  const addEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    const item: CalendarEvent = {
      id: `ev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      date: selectedDate,
      title: evTitle.trim(),
      site: evSite.trim() || undefined,
      category: evCategory,
      memo: evMemo.trim() || undefined,
      done: false,
      source: 'manual',
    };
    setEvents((prev) => [...prev, item]);
    setEvTitle('');
    setEvMemo('');
    setStatusMsg(`✅ ${selectedDate} に予定を追加しました`);
  };

  const toggleEventDone = (id: string) => {
    setEvents((prev) => prev.map((ev) => (ev.id === id ? { ...ev, done: !ev.done } : ev)));
  };

  const deleteEvent = (id: string) => {
    setEvents((prev) => prev.filter((ev) => ev.id !== id));
  };

  // .ics（Googleカレンダー等）インポート
  const handleIcsUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseIcsEvents(text);
    if (!parsed.length) {
      setStatusMsg('⚠️ .ics から予定を読み取れませんでした');
    } else {
      setEvents((prev) => [...prev, ...parsed]);
      setStatusMsg(`📅 .ics から ${parsed.length} 件の予定を取り込みました`);
    }
    if (icsInputRef.current) icsInputRef.current.value = '';
  };

  // JSON バックアップ出力／復元（LogMemo・他ツール連携用）
  const handleExportJson = () => {
    const payload = {
      app: 'yacho-calendar',
      version: '1.3.4',
      exportedAt: new Date().toISOString(),
      events,
      drawings,
      pageNotes,
      print: printSettings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `yacho-calendar_${todayJstYmd()}.json`;
    a.click();
    setStatusMsg('💾 JSON バックアップを保存しました');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (Array.isArray(data.events)) {
        setEvents(data.events);
      } else if (Array.isArray(data.memos)) {
        // LogMemo 形式の JSON 配列も取り込み可能
        const imported: CalendarEvent[] = data.memos
          .filter((m: Record<string, unknown>) => m && (m.title || m.body))
          .map((m: Record<string, unknown>, idx: number) => ({
            id: `lm_${Date.now().toString(36)}_${idx}`,
            date: String(m.createdAt || todayJstYmd()).slice(0, 10),
            title: String(m.title || String(m.body || '').slice(0, 32)),
            memo: String(m.body || ''),
            category: 'work' as const,
            source: 'logmemo' as const,
          }));
        setEvents((prev) => [...prev, ...imported]);
        setStatusMsg(`🔗 LogMemo データ ${imported.length} 件をカレンダーへ取り込みました`);
        if (jsonInputRef.current) jsonInputRef.current.value = '';
        return;
      }
      if (data.drawings && typeof data.drawings === 'object') setDrawings(data.drawings);
      if (data.pageNotes && typeof data.pageNotes === 'object') setPageNotes(data.pageNotes);
      if (data.print && typeof data.print === 'object') {
        setPrintSettings({ ...DEFAULT_PRINT, ...data.print });
      }
      setStatusMsg('📂 JSON データを復元しました');
    } catch {
      setStatusMsg('⚠️ JSON の読み込みに失敗しました');
    }
    if (jsonInputRef.current) jsonInputRef.current.value = '';
  };

  const selectedDayEvents = events.filter((ev) => ev.date === selectedDate);
  const filteredMonthEvents = events
    .filter((ev) => ev.date.startsWith(`${year}-${String(month).padStart(2, '0')}`))
    .filter((ev) =>
      filterSite.trim()
        ? (ev.site || '').toLowerCase().includes(filterSite.trim().toLowerCase()) ||
          ev.title.toLowerCase().includes(filterSite.trim().toLowerCase())
        : true
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  const isSingleLayout = layout === 'monthly-single' || layout === 'monthly-list';

  if (!loaded) {
    return (
      <main className="min-h-[100dvh] grid place-items-center bg-emerald-50 px-4 text-sm text-emerald-900" aria-busy="true">
        ブラウザ内のデータを確認しています…
      </main>
    );
  }

  return (
    <>
      {/* ================= 画面 UI（印刷時は非表示） ================= */}
      <div className={`no-print min-h-[100dvh] flex flex-col ${mode === 'mobile' ? 'yacho-touch' : ''}`}>
        {/* ヘッダー */}
        <header className="sticky top-0 z-30 bg-[#146c43] text-white shadow">
          <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">📗</span>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base sm:text-lg font-bold tracking-tight">野帳カレンダー</h1>
                  <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold">
                    v1.3.4 + 豆図ライト
                  </span>
                </div>
                <p className="text-[10px] text-emerald-100 hidden sm:block">
                  測量野帳実寸（91×160 / 165mm）トンボ印刷 ＆ モード切替（スマホ対応）
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleExportJson}
                className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold"
              >
                💾 JSON保存
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold shadow"
              >
                🖨️ A4実寸印刷 / PDF
              </button>
            </div>
          </div>

          {/* モード切替タブ */}
          <div className="bg-emerald-950/35 border-t border-white/10">
            <div className="max-w-7xl mx-auto px-3 sm:px-4 py-1.5 flex items-center gap-1.5 overflow-x-auto">
              {[
                { id: 'print' as AppMode, label: '🖨️ モードA：リフィル印刷工房' },
                { id: 'planner' as AppMode, label: '📅 モードB：Web野帳手帳＋豆図' },
                { id: 'integrated' as AppMode, label: '🔗 モードC：統合ログ＆工程連携' },
                { id: 'mobile' as AppMode, label: '📱 スマホ' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => switchMode(m.id)}
                  className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 transition ${
                    mode === m.id
                      ? 'bg-white text-emerald-900 shadow-sm'
                      : 'text-emerald-100 hover:bg-white/10'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </header>

        {statusMsg && (
          <div className="max-w-7xl w-full mx-auto px-3 sm:px-4 pt-2">
            <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between">
              <span>{statusMsg}</span>
              <button type="button" onClick={() => setStatusMsg('')} className="opacity-60 hover:opacity-100">
                ✕
              </button>
            </div>
          </div>
        )}

        {/* メイン領域 */}
        <main
          className={
            mode === 'mobile'
              ? 'w-full mx-auto px-1.5 py-2 flex-1 flex flex-col gap-3 items-stretch'
              : 'max-w-7xl w-full mx-auto px-3 sm:px-4 py-4 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start'
          }
        >
          {/* 左パネル：設定 ＆ 予定入力 / ログ連携 */}
          <aside className={mode === 'mobile' ? 'order-2 space-y-3' : 'lg:col-span-4 space-y-3'}>
            {/* レイアウト・期間ナビ */}
            <section className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => shiftPeriod(-1)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold"
                >
                  ◀ 前
                </button>
                <div className="text-center">
                  <div className="text-sm font-bold text-slate-900">
                    {year}年 {month}月
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectDate(todayJstYmd())}
                    className="text-[10px] text-emerald-700 hover:underline font-semibold"
                  >
                    今日へ戻る ({todayJstYmd()})
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => shiftPeriod(1)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold"
                >
                  次 ▶
                </button>
              </div>

              <div>
                <div className="text-[11px] font-bold text-slate-500 mb-1.5">野帳レイアウト</div>
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  {(
                    [
                      ['weekly-left', '📓 週間レフト＋豆図'],
                      ['monthly-spread', '🗓️ 月間見開き＋豆図'],
                      ['monthly-single', '📄 月間単頁'],
                      ['monthly-list', '📋 縦型工程リスト'],
                      ['yearly', '📆 年間12ヶ月見開き'],
                      ['daily', '🗒️ デイリー'],
                      ['weekly-top', '📅 ウィークリー（上部日付）'],
                      ['weekly-spread', '📖 ウィークリー（左右）'],
                      ['weekly-process', '🏗️ 週間工程'],
                      ['process-free', '📐 工程表（日付なし）'],
                      ['monthly-process', '🗓️ 月間工程表'],
                    ] as Array<[LayoutKind, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setLayout(id)}
                      className={`px-2 py-1.5 rounded-lg border text-left font-bold transition ${
                        layout === id
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* モードB / モードC：予定入力 */}
            {mode !== 'print' && (
              <section className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold text-slate-800">
                    ✏️ 予定・現場メモ入力（{selectedDate}）
                  </h2>
                  {getHolidayName(selectedDate) && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] font-bold">
                      {getHolidayName(selectedDate)}
                    </span>
                  )}
                </div>

                <form onSubmit={addEvent} className="space-y-2">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={evSite}
                      onChange={(e) => setEvSite(e.target.value)}
                      placeholder="現場名（任意）"
                      className="w-1/3 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                    />
                    <input
                      type="text"
                      value={evTitle}
                      onChange={(e) => setEvTitle(e.target.value)}
                      placeholder="予定・作業内容を入力..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={evCategory}
                      onChange={(e) =>
                        setEvCategory(e.target.value as NonNullable<CalendarEvent['category']>)
                      }
                      className="px-2 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                    >
                      {Object.entries(EVENT_CATEGORY_META).map(([k, m]) => (
                        <option key={k} value={k}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="ml-auto px-3.5 py-1.5 rounded-lg bg-[#146c43] hover:bg-emerald-800 text-white text-xs font-bold"
                    >
                      ＋ 追加
                    </button>
                  </div>
                </form>

                {/* 選択日の予定一覧 */}
                {selectedDayEvents.length > 0 && (
                  <div className="space-y-1 pt-1 border-t border-slate-100">
                    {selectedDayEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => toggleEventDone(ev.id)}
                          className={`text-left flex-1 truncate ${ev.done ? 'line-through opacity-50' : ''}`}
                        >
                          {ev.done ? '☑ ' : '☐ '}
                          {ev.site ? `[${ev.site}] ` : ''}
                          {ev.title}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteEvent(ev.id)}
                          className="text-slate-400 hover:text-rose-600 text-[11px]"
                        >
                          🗑
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* モードC：外部連携（.ics / LogMemo JSON / 月間一覧） */}
            {mode === 'integrated' && (
              <section className="bg-white rounded-2xl border border-emerald-200 p-3.5 shadow-2xs space-y-2.5">
                <h2 className="text-xs font-bold text-emerald-900">
                  🔗 外部データ取り込み ＆ 月間一覧（モードC）
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  <label className="cursor-pointer px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-xs font-bold">
                    📅 .ics 読込 (Google等)
                    <input
                      ref={icsInputRef}
                      type="file"
                      accept=".ics,text/calendar"
                      onChange={handleIcsUpload}
                      className="hidden"
                    />
                  </label>
                  <label className="cursor-pointer px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold">
                    📂 JSON / LogMemo 読込
                    <input
                      ref={jsonInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleImportJson}
                      className="hidden"
                    />
                  </label>
                </div>

                <input
                  type="text"
                  value={filterSite}
                  onChange={(e) => setFilterSite(e.target.value)}
                  placeholder="現場名・キーワードで当月予定を絞り込み..."
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                />

                <div className="max-h-44 overflow-y-auto space-y-1 text-xs">
                  {filteredMonthEvents.length === 0 ? (
                    <div className="text-slate-400 text-[11px] py-2 text-center">
                      当月の予定・ログはまだありません
                    </div>
                  ) : (
                    filteredMonthEvents.map((ev) => (
                      <div
                        key={ev.id}
                        onClick={() => handleSelectDate(ev.date)}
                        className="px-2 py-1 rounded bg-slate-50 hover:bg-emerald-50 border border-slate-100 cursor-pointer flex items-center gap-1.5"
                      >
                        <span className="font-mono text-[10px] text-slate-500 shrink-0">
                          {ev.date.slice(5)}
                        </span>
                        <span className="truncate font-medium">
                          {ev.site ? `[${ev.site}] ` : ''}
                          {ev.title}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>
            )}

            {/* 印刷・切り綴じ設定パネル（全モード共通） */}
            <section className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs space-y-2.5 text-xs">
              <h2 className="font-bold text-slate-800">🖨️ 野帳サイズ印刷 ＆ 切り綴じ設定</h2>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-500 font-bold">野帳サイズ</span>
                  <select
                    value={printSettings.paperSize}
                    onChange={(e) =>
                      setPrintSettings((p) => ({ ...p, paperSize: e.target.value as PaperSize }))
                    }
                    className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs"
                  >
                    {Object.entries(PAPER_DIMENSIONS_MM).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] text-slate-500 font-bold">A4 面付け（切り綴じ）</span>
                  <select
                    value={printSettings.bindingMode}
                    onChange={(e) =>
                      setPrintSettings((p) => ({ ...p, bindingMode: e.target.value as BindingMode }))
                    }
                    className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs"
                  >
                    <option value="cut-spread">見開き1組 (182mm / 切って貼る・折る)</option>
                    <option value="cut-3up">単頁3枚並べ (273mm / 3ヶ月一括)</option>
                    <option value="booklet">中綴じ小冊子（2枚両面セット）</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-1">
                {[
                  ['showGrid', '3mm 野帳方眼'],
                  ['showCropMarks', '切り取りトンボ'],
                  ['showGlueTab', '左のりしろ (8mm)'],
                  ['showHolidays', '日本の祝日'],
                  ['showWareki', '和暦 (R8/R9)'],
                  ['blankPrint', '白紙リフィル印刷'],
                ].map(([key, label]) => (
                  <label key={key} className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(printSettings[key as keyof PrintSettings])}
                      onChange={(e) =>
                        setPrintSettings((p) => ({ ...p, [key]: e.target.checked }))
                      }
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <span className="text-[10px] text-slate-500 font-bold shrink-0">開始曜日:</span>
                <button
                  type="button"
                  onClick={() => setPrintSettings((p) => ({ ...p, weekStart: 'mon' }))}
                  className={`px-2 py-0.5 rounded border text-[11px] font-bold ${
                    printSettings.weekStart === 'mon'
                      ? 'bg-slate-800 text-white border-slate-800'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  月曜始まり
                </button>
                <button
                  type="button"
                  onClick={() => setPrintSettings((p) => ({ ...p, weekStart: 'sun' }))}
                  className={`px-2 py-0.5 rounded border text-[11px] font-bold ${
                    printSettings.weekStart === 'sun'
                      ? 'bg-slate-800 text-white border-slate-800'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  日曜始まり
                </button>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <span className="text-[10px] text-slate-500 font-bold shrink-0">位置補正(mm):</span>
                <input
                  type="number"
                  step={0.5}
                  value={printSettings.offsetXmm}
                  onChange={(e) =>
                    setPrintSettings((p) => ({ ...p, offsetXmm: Number(e.target.value) || 0 }))
                  }
                  className="w-16 px-1.5 py-0.5 rounded border border-slate-200 text-xs"
                  title="横方向ズレ補正(mm)"
                />
                <span className="text-slate-400">×</span>
                <input
                  type="number"
                  step={0.5}
                  value={printSettings.offsetYmm}
                  onChange={(e) =>
                    setPrintSettings((p) => ({ ...p, offsetYmm: Number(e.target.value) || 0 }))
                  }
                  className="w-16 px-1.5 py-0.5 rounded border border-slate-200 text-xs"
                  title="縦方向ズレ補正(mm)"
                />
              </div>
            </section>
          </aside>

          {/* 右メイン領域：実寸プロポーション野帳プレビュー ＆ 豆図ライト直接描画 */}
          <section
            className={
              mode === 'mobile'
                ? 'order-1 w-full bg-slate-200/70 rounded-2xl border border-slate-300 p-1.5 flex flex-col items-center gap-2'
                : 'lg:col-span-8 bg-slate-200/70 rounded-2xl border border-slate-300 p-4 sm:p-6 flex flex-col items-center gap-3 min-h-[540px]'
            }
          >
            <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span className="font-bold">
                📐 プレビュー（{PAPER_DIMENSIONS_MM[printSettings.paperSize].label}）
              </span>
              <span className="text-[11px] text-slate-500">
                ※ 印刷ダイアログでは「倍率: 100%（実際のサイズ）」「余白: なし」を推奨
              </span>
            </div>

            <div className={mode === 'mobile' ? 'w-full flex justify-center py-1' : 'w-full flex justify-center overflow-x-auto py-3'}>
              <YachoSheet
                layout={layout}
                year={year}
                month={month}
                selectedDate={selectedDate}
                events={events}
                shapes={currentShapes}
                pageNote={currentNote}
                printSettings={printSettings}
                onSelectDate={handleSelectDate}
                onChangeShapes={updateShapes}
                onChangePageNote={updatePageNote}
                mobile={mode === 'mobile'}
              />
            </div>

            <p className="text-[11px] text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5">
              💡 <strong>シート全面</strong>（日付セルの上も含む）に <strong>豆図ライト</strong> で描き込めます。日付をタップして選びたいときはツールバーの「日付タップ」をONにしてください。描いた図はそのまま A4 実寸印刷に反映されます。
            </p>
          </section>
        </main>
      </div>

      {/* ================= 印刷専用 A4 横・実寸 mm 面付けシート ================= */}
      <div className="print-only-root">
        <div
          className="print-a4-page"
          style={{
            transform: `translate(${printSettings.offsetXmm}mm, ${printSettings.offsetYmm}mm)`,
          }}
        >
          {printSettings.bindingMode === 'cut-3up' && isSingleLayout ? (
            <div className="flex items-center gap-[4mm]">
              {[0, 1, 2].map((offset) => {
                const dt = new Date(Date.UTC(year, month - 1 + offset, 1));
                const py = dt.getUTCFullYear();
                const pm = dt.getUTCMonth() + 1;
                return (
                  <YachoSheet
                    key={offset}
                    layout={layout}
                    year={py}
                    month={pm}
                    selectedDate={formatYmd(py, pm, 1)}
                    events={events}
                    shapes={drawings[`month-${py}-${String(pm).padStart(2, '0')}`] || []}
                    pageNote={pageNotes[`month-${py}-${String(pm).padStart(2, '0')}`] || ''}
                    printSettings={printSettings}
                    forPrint
                  />
                );
              })}
            </div>
          ) : (
            <YachoSheet
              layout={layout}
              year={year}
              month={month}
              selectedDate={selectedDate}
              events={events}
              shapes={currentShapes}
              pageNote={currentNote}
              printSettings={printSettings}
              forPrint
            />
          )}
        </div>

        {/* 中綴じ小冊子モード時は裏面（次週／次月）を2ページ目として自動面付け */}
        {printSettings.bindingMode === 'booklet' && (
          <div
            className="print-a4-page"
            style={{
              transform: `translate(${printSettings.offsetXmm}mm, ${printSettings.offsetYmm}mm)`,
            }}
          >
            {(() => {
              const isWeeklyLayout =
                layout === 'weekly-left' ||
                layout === 'weekly-top' ||
                layout === 'weekly-spread' ||
                layout === 'weekly-process';
              const nextDate = isWeeklyLayout
                ? shiftYmd(selectedDate, 7)
                : layout === 'daily'
                  ? shiftYmd(selectedDate, 1)
                  : formatYmd(
                      new Date(Date.UTC(year, month, 1)).getUTCFullYear(),
                      new Date(Date.UTC(year, month, 1)).getUTCMonth() + 1,
                      1
                    );
              const ny = Number(nextDate.slice(0, 4));
              const nm = Number(nextDate.slice(5, 7));
              const nextKey = pageKeyFor(layout, nextDate, ny, nm);
              return (
                <YachoSheet
                  layout={layout}
                  year={ny}
                  month={nm}
                  selectedDate={nextDate}
                  events={events}
                  shapes={drawings[nextKey] || []}
                  pageNote={pageNotes[nextKey] || ''}
                  printSettings={printSettings}
                  forPrint
                />
              );
            })()}
          </div>
        )}
      </div>
    </>
  );
}
