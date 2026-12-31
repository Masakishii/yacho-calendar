export type AppMode = 'print' | 'planner' | 'integrated' | 'mobile';

export type LayoutKind =
  | 'monthly-spread' // 見開き2頁 月間ブロック（左: 日〜水 / 右: 木〜土＋メモ＆豆図）
  | 'monthly-single' // 単頁 月間ブロック（91×160/165mm）
  | 'weekly-left' // 見開き2頁 週間レフト（左: 1週間予定 / 右: 3mm方眼＋豆図ライト）
  | 'monthly-list' // 単頁 縦型工程リスト（1日1行）
  | 'yearly' // 見開き2頁 年間12ヶ月一覧
  | 'daily' // 単頁 デイリー（上部日付＋時間軸）
  | 'weekly-top' // 見開き ウィークリー（上部日付帯＋方眼）
  | 'weekly-spread' // 見開き ウィークリー（左右分割）
  | 'weekly-process' // 見開き 週間工程表
  | 'process-free' // 見開き 工程表（日付なし）
  | 'monthly-process'; // 見開き 月間工程表

export type PaperSize = '91x160' | '91x165';

export type BindingMode =
  | 'cut-spread' // A4横に見開き1組（182×160/165mm）＋トンボ＆中央折り線
  | 'cut-3up' // A4横に単頁3枚並べ（273×160/165mm）＋トンボ
  | 'booklet'; // 両面印刷・中綴じ小冊子面付け（表裏2枚セット）

export type WeekStart = 'mon' | 'sun';

export interface CalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  site?: string; // 現場名
  category?: 'work' | 'ky' | 'private' | 'deadline';
  memo?: string;
  done?: boolean;
  source?: 'manual' | 'ics' | 'logmemo';
}

export type MamezuLiteTool =
  | 'select'
  | 'freehand'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'circle'
  | 'balloon'
  | 'cloud'
  | 'leader'
  | 'hatch'
  | 'dimension'
  | 'text'
  | 'stamp'
  | 'image'
  | 'table'
  | 'datestamp';

export type MamezuLiteDash =
  | 'solid' | 'dashed' | 'dotted' | 'dashdot'
  | 'dashdotdot' | 'longdash' | 'shortdash' | 'center';

export type MamezuLiteArrowStyle = 'normal' | 'double' | 'open' | 'dot'; // 旧形式（互換読み替え用）

/** 矢印・直線・引出線の端部形状（10種） */
export type MamezuLiteArrowHead =
  | 'none' // なし
  | 'triangle' // 三角（塗り）
  | 'open' // 開き
  | 'dot' // 丸
  | 'diamond' // 菱形
  | 'square' // 四角
  | 'bar' // 棒（T字）
  | 'double-triangle' // 二重三角
  | 'feather' // 矢羽（V字2枚）
  | 'half'; // 半三角
export type MamezuLiteHatchStyle = 'diagonal' | 'cross' | 'horizontal' | 'vertical' | 'dots';

export interface MamezuLitePoint {
  x: number;
  y: number;
}

/**
 * 豆図ライト（機能限定版）のベクター図形。
 * 座標系はシート全面（単頁91mm / 見開き182mm × 高さ160/165mm）を 1mm = 4unit の
 * SVG viewBox で統一保持するため、画面表示とA4実寸印刷が100%一致する。
 * 旧版（右ページのみ）の図形はそのまま左上基準で表示される（互換維持）。
 * 画像は dataURL を保持するため localStorage 容量に注意（大きな画像は保存失敗の可能性）。
 */
export interface MamezuLiteShape {
  id: string;
  type: Exclude<MamezuLiteTool, 'select'>;
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  points?: MamezuLitePoint[];
  color: string;
  dashed?: boolean;
  dashStyle?: MamezuLiteDash;
  strokeWidth?: number;
  text?: string;
  stampId?: string;
  size?: number;
  rot?: number; // 回転角（度、図形中心まわり）
  image?: string; // 画像 dataURL（image ツール）
  w?: number; // 画像幅（units）
  h?: number; // 画像高さ（units）
  rows?: number; // 表の行数
  cols?: number; // 表の列数
  arrowStyle?: MamezuLiteArrowStyle; // 旧形式。arrowStart/arrowEnd があればそちら優先
  arrowStart?: MamezuLiteArrowHead; // 始端の形状
  arrowEnd?: MamezuLiteArrowHead; // 終端の形状
  fillOpacity?: number; // 塗りの不透明度 0〜1（未設定=既定の薄い塗り。吹き出しは白0.92）
  stampLines?: 1 | 2 | 3; // 日時スタンプの段数（更新型）
  hatchStyle?: MamezuLiteHatchStyle;
}

export interface PrintSettings {
  paperSize: PaperSize;
  bindingMode: BindingMode;
  weekStart: WeekStart;
  showGrid: boolean;
  showCropMarks: boolean;
  showFoldLine: boolean;
  showGlueTab: boolean;
  showHolidays: boolean;
  showWareki: boolean;
  showWeekNumber: boolean;
  blankPrint: boolean; // true = 予定文字を入れず白紙リフィル印刷
  offsetXmm: number;
  offsetYmm: number;
  headerTitle: string;
}

export interface YachoAppState {
  mode: AppMode;
  layout: LayoutKind;
  year: number;
  month: number; // 1..12
  selectedDate: string; // YYYY-MM-DD
  events: CalendarEvent[];
  drawings: Record<string, MamezuLiteShape[]>; // key = pageKey (e.g. "week-2026-12-28")
  pageNotes: Record<string, string>; // key = pageKey
  print: PrintSettings;
}

export const PAPER_DIMENSIONS_MM: Record<PaperSize, { w: number; h: number; label: string }> = {
  '91x160': { w: 91, h: 160, label: '測量野帳 中紙実寸 (91×160mm)' },
  '91x165': { w: 91, h: 165, label: '測量野帳 標準/表紙基準 (91×165mm)' },
};

export const EVENT_CATEGORY_META: Record<
  NonNullable<CalendarEvent['category']>,
  { label: string; color: string; badge: string }
> = {
  work: { label: '現場・作業', color: '#2563eb', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  ky: { label: 'KY・安全', color: '#d97706', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  deadline: { label: '締切・検査', color: '#dc2626', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
  private: { label: 'プライベート', color: '#059669', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

export const MAMEZU_LITE_STAMPS: Array<{ id: string; label: string; icon: string }> = [
  { id: 'north', label: '北方位(N)', icon: '🧭N' },
  { id: 'gl', label: 'GLレベル', icon: '▽GL' },
  { id: 'axis-x', label: '通り芯X', icon: '⊗X' },
  { id: 'axis-y', label: '通り芯Y', icon: '⊗Y' },
  { id: 'danger', label: '危険注意', icon: '⚠️' },
  { id: 'electric', label: '電気注意', icon: '⚡' },
  { id: 'worker', label: '作業員', icon: '🦺' },
  { id: 'heavy', label: '重機注意', icon: '🏗️' },
  { id: 'pin', label: 'ポイント', icon: '📍' },
  { id: 'ok', label: 'OK', icon: '⭕OK' },
  { id: 'ng', label: 'NG', icon: '❌NG' },
  { id: 'check', label: '要確認', icon: '【要】' },
  { id: 'done', label: '完了', icon: '【完】' },
  { id: 'n1', label: '①', icon: '①' },
  { id: 'n2', label: '②', icon: '②' },
  { id: 'n3', label: '③', icon: '③' },
  { id: 'n4', label: '④', icon: '④' },
  { id: 'n5', label: '⑤', icon: '⑤' },
  { id: 'fire', label: '火気厳禁', icon: '🔥禁' },
  { id: 'noentry', label: '立入禁止', icon: '🚫' },
  { id: 'height', label: '高所注意', icon: '🪜' },
  { id: 'opening', label: '開口部', icon: '🕳️' },
  { id: 'scaffold', label: '足場', icon: '🏢足場' },
  { id: 'crane', label: 'クレーン', icon: '🏗️吊' },
  { id: 'sling', label: '玉掛け', icon: '🪝' },
  { id: 'signal', label: '合図', icon: '🚩' },
  { id: 'ky', label: 'KY', icon: '【KY】' },
  { id: 'inspect', label: '点検', icon: '🔍点検' },
  { id: 'photo', label: '写真撮影', icon: '📷' },
  { id: 'survey', label: '測量', icon: '📐測量' },
  { id: 'benchmark', label: '基準点', icon: '⊕BM' },
  { id: 'level', label: '水準', icon: '▽EL' },
  { id: 'slope', label: '勾配', icon: '∠勾配' },
  { id: 'drain', label: '排水', icon: '💧排' },
  { id: 'water', label: '給水', icon: '🚰給' },
  { id: 'gas', label: 'ガス注意', icon: '⛽ガス' },
  { id: 'valve', label: 'バルブ', icon: '⊳◁弁' },
  { id: 'pump', label: 'ポンプ', icon: '◉P' },
  { id: 'tank', label: 'タンク', icon: '▭タンク' },
  { id: 'pipe', label: '配管', icon: '═管' },
  // 棒人間10種（キャンバス描画はSVGパス、iconは一覧ボタン表示用）
  { id: 'stick-stand', label: '棒人間・立つ', icon: '🧍立つ' },
  { id: 'stick-walk', label: '棒人間・歩く', icon: '🚶歩く' },
  { id: 'stick-run', label: '棒人間・走る', icon: '🏃走る' },
  { id: 'stick-sit', label: '棒人間・座る', icon: '🧎座る' },
  { id: 'stick-wave', label: '棒人間・手を振る', icon: '🙋振る' },
  { id: 'stick-point', label: '棒人間・指差し確認', icon: '☝️指差' },
  { id: 'stick-carry', label: '棒人間・荷物を運ぶ', icon: '📦運ぶ' },
  { id: 'stick-crouch', label: '棒人間・しゃがむ', icon: '🧎しゃがむ' },
  { id: 'stick-climb', label: '棒人間・はしごを登る', icon: '🪜登る' },
  { id: 'stick-signal', label: '棒人間・合図', icon: '🚩合図' },
];
