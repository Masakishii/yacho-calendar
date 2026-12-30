'use client';

import React, { useRef, useState } from 'react';
import {
  MAMEZU_LITE_STAMPS,
  type MamezuLiteDash,
  type MamezuLitePoint,
  type MamezuLiteShape,
  type MamezuLiteTool,
} from '@/lib/types';

export const SVG_UNITS_PER_MM = 4; // 1mm = 4 SVG units (91mm -> 364, 160mm -> 640, 3mm grid -> 12)
export const GRID_SNAP_UNITS = 3 * SVG_UNITS_PER_MM; // 3mm方眼スナップ = 12 units

const COLORS = [
  { id: '#111827', name: '黒' },
  { id: '#dc2626', name: '赤' },
  { id: '#2563eb', name: '青' },
  { id: '#059669', name: '緑' },
  { id: '#ea580c', name: '橙' },
  { id: '#7c3aed', name: '紫' },
  { id: '#92400e', name: '茶' },
  { id: '#6b7280', name: '灰' },
];

const DASH_STYLES: Array<{ id: MamezuLiteDash; label: string; dash?: string }> = [
  { id: 'solid', label: '実線' },
  { id: 'dashed', label: '破線', dash: '7 4' },
  { id: 'dotted', label: '点線', dash: '1.5 4' },
  { id: 'dashdot', label: '一点鎖線', dash: '10 3 2 3' },
];

const STROKE_WIDTHS = [
  { value: 1.4, label: '細' },
  { value: 2.2, label: '中' },
  { value: 3.6, label: '太' },
];

function dashArrayOf(s: MamezuLiteShape): string | undefined {
  const style = s.dashStyle || (s.dashed ? 'dashed' : 'solid');
  return DASH_STYLES.find((d) => d.id === style)?.dash;
}

const TOOLS: Array<{ id: MamezuLiteTool; label: string }> = [
  { id: 'select', label: '移動' },
  { id: 'freehand', label: '手書' },
  { id: 'line', label: '直線' },
  { id: 'arrow', label: '矢印' },
  { id: 'rect', label: '四角' },
  { id: 'circle', label: '丸' },
  { id: 'balloon', label: '吹出' },
  { id: 'cloud', label: '雲' },
  { id: 'leader', label: '引出' },
  { id: 'hatch', label: 'ハッチ' },
  { id: 'dimension', label: '寸法' },
  { id: 'text', label: '文字' },
  { id: 'stamp', label: '印' },
];

function renderShapeSvg(s: MamezuLiteShape, selected: boolean) {
  const sw = s.strokeWidth || 2.2;
  const dash = dashArrayOf(s);
  const x2 = s.x2 ?? s.x;
  const y2 = s.y2 ?? s.y;

  const selOutline = selected ? (
    <circle cx={s.x} cy={s.y} r={5} fill="#2563eb" fillOpacity={0.35} stroke="#2563eb" strokeWidth={1.2} />
  ) : null;

  switch (s.type) {
    case 'freehand': {
      const pts = s.points || [];
      if (pts.length < 2) return null;
      const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
      return (
        <g key={s.id}>
          <path
            d={d}
            fill="none"
            stroke={s.color}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {selOutline}
        </g>
      );
    }
    case 'line':
      return (
        <g key={s.id}>
          <line
            x1={s.x}
            y1={s.y}
            x2={x2}
            y2={y2}
            stroke={s.color}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinecap="round"
          />
          {selOutline}
        </g>
      );
    case 'arrow': {
      const ang = Math.atan2(y2 - s.y, x2 - s.x);
      const len = 12;
      const a1x = x2 - len * Math.cos(ang - 0.42);
      const a1y = y2 - len * Math.sin(ang - 0.42);
      const a2x = x2 - len * Math.cos(ang + 0.42);
      const a2y = y2 - len * Math.sin(ang + 0.42);
      return (
        <g key={s.id}>
          <line
            x1={s.x}
            y1={s.y}
            x2={x2}
            y2={y2}
            stroke={s.color}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinecap="round"
          />
          <polygon points={`${x2},${y2} ${a1x},${a1y} ${a2x},${a2y}`} fill={s.color} />
          {selOutline}
        </g>
      );
    }
    case 'rect': {
      const rx = Math.min(s.x, x2);
      const ry = Math.min(s.y, y2);
      const rw = Math.abs(x2 - s.x);
      const rh = Math.abs(y2 - s.y);
      return (
        <g key={s.id}>
          <rect
            x={rx}
            y={ry}
            width={rw}
            height={rh}
            fill={s.color}
            fillOpacity={0.07}
            stroke={s.color}
            strokeWidth={sw}
            strokeDasharray={dash}
          />
          {selOutline}
        </g>
      );
    }
    case 'circle': {
      const cx = (s.x + x2) / 2;
      const cy = (s.y + y2) / 2;
      const rx = Math.abs(x2 - s.x) / 2;
      const ry = Math.abs(y2 - s.y) / 2;
      return (
        <g key={s.id}>
          <ellipse
            cx={cx}
            cy={cy}
            rx={rx}
            ry={ry}
            fill={s.color}
            fillOpacity={0.07}
            stroke={s.color}
            strokeWidth={sw}
            strokeDasharray={dash}
          />
          {selOutline}
        </g>
      );
    }
    case 'balloon': {
      const rx = Math.min(s.x, x2);
      const ry = Math.min(s.y, y2);
      const rw = Math.max(Math.abs(x2 - s.x), 36);
      const rh = Math.max(Math.abs(y2 - s.y), 22);
      const tailX = rx + rw * 0.3;
      const d = [
        `M ${rx + 8} ${ry}`,
        `L ${rx + rw - 8} ${ry} Q ${rx + rw} ${ry} ${rx + rw} ${ry + 8}`,
        `L ${rx + rw} ${ry + rh - 8} Q ${rx + rw} ${ry + rh} ${rx + rw - 8} ${ry + rh}`,
        `L ${tailX + 10} ${ry + rh} L ${tailX - 6} ${ry + rh + 14} L ${tailX - 2} ${ry + rh}`,
        `L ${rx + 8} ${ry + rh} Q ${rx} ${ry + rh} ${rx} ${ry + rh - 8}`,
        `L ${rx} ${ry + 8} Q ${rx} ${ry} ${rx + 8} ${ry} Z`,
      ].join(' ');
      return (
        <g key={s.id}>
          <path d={d} fill="#ffffff" fillOpacity={0.92} stroke={s.color} strokeWidth={sw} strokeDasharray={dash} strokeLinejoin="round" />
          <text x={rx + rw / 2} y={ry + rh / 2} textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight="600" fill={s.color} fontFamily="sans-serif">
            {s.text || 'メモ'}
          </text>
          {selOutline}
        </g>
      );
    }
    case 'cloud': {
      const rx = Math.min(s.x, x2);
      const ry = Math.min(s.y, y2);
      const rw = Math.max(Math.abs(x2 - s.x), 24);
      const rh = Math.max(Math.abs(y2 - s.y), 24);
      const arc = 11;
      const seg = (len: number) => Math.max(1, Math.round(len / arc));
      let d = `M ${rx} ${ry}`;
      const nx = seg(rw);
      const ny = seg(rh);
      for (let i = 0; i < nx; i++) d += ` a ${rw / nx / 2} ${rw / nx / 2} 0 0 1 ${rw / nx} 0`;
      for (let i = 0; i < ny; i++) d += ` a ${rh / ny / 2} ${rh / ny / 2} 0 0 1 0 ${rh / ny}`;
      for (let i = 0; i < nx; i++) d += ` a ${rw / nx / 2} ${rw / nx / 2} 0 0 1 ${-rw / nx} 0`;
      for (let i = 0; i < ny; i++) d += ` a ${rh / ny / 2} ${rh / ny / 2} 0 0 1 0 ${-rh / ny}`;
      d += ' Z';
      return (
        <g key={s.id}>
          <path d={d} fill={s.color} fillOpacity={0.05} stroke={s.color} strokeWidth={sw} strokeDasharray={dash} strokeLinejoin="round" />
          {selOutline}
        </g>
      );
    }
    case 'leader': {
      const ang = Math.atan2(y2 - s.y, x2 - s.x);
      const len = 11;
      const a1x = x2 - len * Math.cos(ang - 0.42);
      const a1y = y2 - len * Math.sin(ang - 0.42);
      const a2x = x2 - len * Math.cos(ang + 0.42);
      const a2y = y2 - len * Math.sin(ang + 0.42);
      const shelf = x2 >= s.x ? -26 : 26;
      return (
        <g key={s.id}>
          <polyline points={`${s.x + shelf},${s.y} ${s.x},${s.y} ${x2},${y2}`} fill="none" stroke={s.color} strokeWidth={sw} strokeDasharray={dash} strokeLinecap="round" strokeLinejoin="round" />
          <polygon points={`${x2},${y2} ${a1x},${a1y} ${a2x},${a2y}`} fill={s.color} />
          <text x={s.x + shelf} y={s.y - 4} textAnchor={shelf < 0 ? 'start' : 'end'} fontSize={12} fontWeight="600" fill={s.color} fontFamily="sans-serif">
            {s.text || '注記'}
          </text>
          {selOutline}
        </g>
      );
    }
    case 'hatch': {
      const rx = Math.min(s.x, x2);
      const ry = Math.min(s.y, y2);
      const rw = Math.abs(x2 - s.x);
      const rh = Math.abs(y2 - s.y);
      const gap = 9;
      const lines: string[] = [];
      for (let t = -rh; t < rw; t += gap) {
        const x1 = rx + Math.max(t, 0);
        const y1 = ry + Math.max(-t, 0);
        const x2l = rx + Math.min(t + rh, rw);
        const y2l = ry + Math.min(rh, rw - t);
        lines.push(`M ${x1} ${y1} L ${x2l} ${y2l}`);
      }
      return (
        <g key={s.id}>
          <rect x={rx} y={ry} width={rw} height={rh} fill="none" stroke={s.color} strokeWidth={sw} strokeDasharray={dash} />
          <path d={lines.join(' ')} stroke={s.color} strokeWidth={1.1} fill="none" />
          {selOutline}
        </g>
      );
    }
    case 'dimension': {
      const ang = Math.atan2(y2 - s.y, x2 - s.x);
      const nx = -Math.sin(ang) * 8;
      const ny = Math.cos(ang) * 8;
      const mx = (s.x + x2) / 2;
      const my = (s.y + y2) / 2;
      const mmLen = Math.round(Math.hypot(x2 - s.x, y2 - s.y) / SVG_UNITS_PER_MM);
      const label = s.text?.trim() || `${mmLen}mm`;
      return (
        <g key={s.id}>
          <line x1={s.x - nx} y1={s.y - ny} x2={s.x + nx} y2={s.y + ny} stroke={s.color} strokeWidth={1.6} />
          <line x1={x2 - nx} y1={y2 - ny} x2={x2 + nx} y2={y2 + ny} stroke={s.color} strokeWidth={1.6} />
          <line x1={s.x} y1={s.y} x2={x2} y2={y2} stroke={s.color} strokeWidth={1.8} />
          <rect x={mx - 24} y={my - 15} width={48} height={14} rx={2} fill="#ffffff" fillOpacity={0.92} />
          <text
            x={mx}
            y={my - 4}
            textAnchor="middle"
            fontSize={11}
            fontWeight="bold"
            fill={s.color}
            fontFamily="sans-serif"
          >
            {label}
          </text>
          {selOutline}
        </g>
      );
    }
    case 'text':
      return (
        <g key={s.id}>
          <text
            x={s.x}
            y={s.y}
            fontSize={s.size || 14}
            fontWeight="600"
            fill={s.color}
            fontFamily="sans-serif"
          >
            {s.text || 'メモ'}
          </text>
          {selOutline}
        </g>
      );
    case 'stamp': {
      const def = MAMEZU_LITE_STAMPS.find((st) => st.id === s.stampId);
      const icon = def ? def.icon : s.text || '📍';
      return (
        <g key={s.id}>
          <text
            x={s.x}
            y={s.y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={s.size || 18}
            fontWeight="bold"
            fill={s.color}
            fontFamily="sans-serif"
          >
            {icon}
          </text>
          {selOutline}
        </g>
      );
    }
    default:
      return null;
  }
}

/** 画面表示・A4実寸印刷で100%共通のSVGオーバーレイ */
export function MamezuLiteSvgOverlay({
  shapes,
  widthMm,
  heightMm,
  selectedId,
}: {
  shapes: MamezuLiteShape[];
  widthMm: number;
  heightMm: number;
  selectedId?: string | null;
}) {
  const vw = widthMm * SVG_UNITS_PER_MM;
  const vh = heightMm * SVG_UNITS_PER_MM;
  return (
    <svg
      viewBox={`0 0 ${vw} ${vh}`}
      className="w-full h-full block"
      preserveAspectRatio="none"
    >
      {shapes.map((s) => renderShapeSvg(s, selectedId === s.id))}
    </svg>
  );
}

interface MamezuLiteCanvasProps {
  widthMm: number;
  heightMm: number;
  shapes: MamezuLiteShape[];
  onChange: (next: MamezuLiteShape[]) => void;
}

export default function MamezuLiteCanvas({
  widthMm,
  heightMm,
  shapes,
  onChange,
}: MamezuLiteCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [tool, setTool] = useState<MamezuLiteTool>('freehand');
  const [color, setColor] = useState('#111827');
  const [dashStyle, setDashStyle] = useState<MamezuLiteDash>('solid');
  const [strokeWidth, setStrokeWidth] = useState(2.2);
  const [snapGrid, setSnapGrid] = useState(true);
  const [stampId, setStampId] = useState('north');
  const [labelText, setLabelText] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toolbarOpen, setToolbarOpen] = useState(true);
  const [draft, setDraft] = useState<MamezuLiteShape | null>(null);
  const [undoStack, setUndoStack] = useState<MamezuLiteShape[][]>([]);
  const [redoStack, setRedoStack] = useState<MamezuLiteShape[][]>([]);

  const dragRef = useRef<{ id: string; lastX: number; lastY: number } | null>(null);

  const vw = widthMm * SVG_UNITS_PER_MM;
  const vh = heightMm * SVG_UNITS_PER_MM;

  const commit = (next: MamezuLiteShape[]) => {
    setUndoStack((prev) => [...prev.slice(-29), shapes]);
    setRedoStack([]);
    onChange(next);
  };

  const handleUndo = () => {
    if (!undoStack.length) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, shapes]);
    setSelectedId(null);
    onChange(prev);
  };

  const handleRedo = () => {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, shapes]);
    setSelectedId(null);
    onChange(next);
  };

  const getPoint = (ev: React.PointerEvent<SVGSVGElement>): MamezuLitePoint => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const r = svg.getBoundingClientRect();
    let x = ((ev.clientX - r.left) / r.width) * vw;
    let y = ((ev.clientY - r.top) / r.height) * vh;
    if (snapGrid && tool !== 'freehand') {
      x = Math.round(x / GRID_SNAP_UNITS) * GRID_SNAP_UNITS;
      y = Math.round(y / GRID_SNAP_UNITS) * GRID_SNAP_UNITS;
    }
    return { x, y };
  };

  const hitTest = (p: MamezuLitePoint): MamezuLiteShape | null => {
    for (let i = shapes.length - 1; i >= 0; i--) {
      const s = shapes[i];
      const cx = s.x2 != null ? (s.x + s.x2) / 2 : s.x;
      const cy = s.y2 != null ? (s.y + s.y2) / 2 : s.y;
      if (Math.hypot(p.x - cx, p.y - cy) <= 28 || Math.hypot(p.x - s.x, p.y - s.y) <= 24) {
        return s;
      }
    }
    return null;
  };

  const onPointerDown = (ev: React.PointerEvent<SVGSVGElement>) => {
    ev.currentTarget.setPointerCapture(ev.pointerId);
    const p = getPoint(ev);

    if (tool === 'select') {
      const hit = hitTest(p);
      setSelectedId(hit ? hit.id : null);
      if (hit) {
        setUndoStack((prev) => [...prev.slice(-29), shapes]);
        setRedoStack([]);
        dragRef.current = { id: hit.id, lastX: p.x, lastY: p.y };
      }
      return;
    }

    const id = `ml_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    if (tool === 'text') {
      const text = labelText.trim() || window.prompt('図に入れる文字を入力してください', '') || '';
      if (!text.trim()) return;
      const created: MamezuLiteShape = { id, type: 'text', x: p.x, y: p.y, color, text: text.trim(), size: 14 };
      commit([...shapes, created]);
      setSelectedId(id);
      return;
    }

    if (tool === 'stamp') {
      const created: MamezuLiteShape = { id, type: 'stamp', x: p.x, y: p.y, color, stampId, size: 18 };
      commit([...shapes, created]);
      setSelectedId(id);
      return;
    }

    const base: MamezuLiteShape = {
      id,
      type: tool,
      x: p.x,
      y: p.y,
      x2: p.x,
      y2: p.y,
      color,
      dashStyle,
      strokeWidth,
      text:
        tool === 'dimension' || tool === 'balloon' || tool === 'leader'
          ? labelText.trim()
          : undefined,
      points: tool === 'freehand' ? [p] : undefined,
    };
    setDraft(base);
    setSelectedId(id);
  };

  const onPointerMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    const p = getPoint(ev);

    if (dragRef.current) {
      const { id, lastX, lastY } = dragRef.current;
      const dx = p.x - lastX;
      const dy = p.y - lastY;
      if (!dx && !dy) return;
      dragRef.current.lastX = p.x;
      dragRef.current.lastY = p.y;
      onChange(
        shapes.map((s) => {
          if (s.id !== id) return s;
          return {
            ...s,
            x: s.x + dx,
            y: s.y + dy,
            x2: s.x2 != null ? s.x2 + dx : undefined,
            y2: s.y2 != null ? s.y2 + dy : undefined,
            points: s.points ? s.points.map((pt) => ({ x: pt.x + dx, y: pt.y + dy })) : undefined,
          };
        })
      );
      return;
    }

    if (!draft) return;
    if (draft.type === 'freehand') {
      setDraft({ ...draft, points: [...(draft.points || []), p] });
    } else {
      setDraft({ ...draft, x2: p.x, y2: p.y });
    }
  };

  const onPointerUp = () => {
    if (dragRef.current) {
      dragRef.current = null;
      return;
    }
    if (draft) {
      const isTooTiny =
        draft.type !== 'freehand' &&
        Math.hypot((draft.x2 ?? draft.x) - draft.x, (draft.y2 ?? draft.y) - draft.y) < 4;
      if (!isTooTiny) {
        commit([...shapes, draft]);
      }
      setDraft(null);
    }
  };

  const applyToSelected = (patch: Partial<MamezuLiteShape>) => {
    if (!selectedId) return;
    commit(shapes.map((sh) => (sh.id === selectedId ? { ...sh, ...patch } : sh)));
  };

  const copySelected = () => {
    const src = shapes.find((sh) => sh.id === selectedId);
    if (!src) return;
    const id = `ml_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const copy: MamezuLiteShape = {
      ...src,
      id,
      x: src.x + 16,
      y: src.y + 16,
      x2: src.x2 != null ? src.x2 + 16 : undefined,
      y2: src.y2 != null ? src.y2 + 16 : undefined,
      points: src.points ? src.points.map((pt) => ({ x: pt.x + 16, y: pt.y + 16 })) : undefined,
    };
    commit([...shapes, copy]);
    setSelectedId(id);
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    commit(shapes.filter((s) => s.id !== selectedId));
    setSelectedId(null);
  };

  const allShapes = draft ? [...shapes, draft] : shapes;

  return (
    <div className="relative h-full w-full">
      {/* 豆図ライト ツールバー（印刷時は非表示・キャンバス上に重ねて表示し、畳むと全面に描ける） */}
      {!toolbarOpen && (
        <button
          type="button"
          onClick={() => setToolbarOpen(true)}
          className="no-print absolute top-1 right-1 z-20 px-2 py-1 rounded bg-slate-800/85 text-white text-[10px] font-bold shadow"
          title="描画ツールを表示"
        >
          ✎ ツール
        </button>
      )}
      {toolbarOpen && (
      <div className="no-print absolute top-0 left-0 right-0 z-10 bg-slate-50/92 backdrop-blur-[1px] border-b border-slate-200 p-1.5 space-y-1 text-[10px] select-none shadow-sm">
        <button
          type="button"
          onClick={() => setToolbarOpen(false)}
          className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600 font-bold"
          title="ツールを畳んで全面に描く"
        >
          ▲ 畳む
        </button>
        <div className="flex flex-wrap items-center gap-1">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTool(t.id)}
              className={`px-1.5 py-0.5 rounded font-bold border transition ${
                tool === t.id
                  ? 'bg-[#146c43] text-white border-[#146c43]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => { setColor(c.id); applyToSelected({ color: c.id }); }}
              title={c.name}
              className={`w-4 h-4 rounded-full border-2 ${
                color === c.id ? 'border-amber-400 scale-110' : 'border-white shadow'
              }`}
              style={{ backgroundColor: c.id }}
            />
          ))}
          {DASH_STYLES.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => { setDashStyle(d.id); applyToSelected({ dashStyle: d.id }); }}
              className={`px-1.5 py-0.5 rounded border font-semibold ${
                dashStyle === d.id ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {d.label}
            </button>
          ))}
          {STROKE_WIDTHS.map((w) => (
            <button
              key={w.value}
              type="button"
              onClick={() => { setStrokeWidth(w.value); applyToSelected({ strokeWidth: w.value }); }}
              className={`px-1.5 py-0.5 rounded border font-semibold ${
                strokeWidth === w.value ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200'
              }`}
              title={`線の太さ: ${w.label}`}
            >
              {w.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSnapGrid((v) => !v)}
            className={`px-1.5 py-0.5 rounded border font-semibold ${
              snapGrid ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-white text-slate-500 border-slate-200'
            }`}
            title="3mm野帳方眼にスナップ"
          >
            3mm吸着:{snapGrid ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={!undoStack.length}
            className="px-1.5 py-0.5 rounded bg-white border border-slate-200 disabled:opacity-35"
            title="戻す"
          >
            ↩
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={!redoStack.length}
            className="px-1.5 py-0.5 rounded bg-white border border-slate-200 disabled:opacity-35"
            title="やり直す"
          >
            ↪
          </button>
          {selectedId && (
            <button
              type="button"
              onClick={copySelected}
              className="px-1.5 py-0.5 rounded bg-white text-slate-700 border border-slate-200 font-bold"
            >
              複写
            </button>
          )}
          {selectedId && (
            <button
              type="button"
              onClick={deleteSelected}
              className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-bold"
            >
              削除
            </button>
          )}
          {shapes.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm('このページの豆図をすべて消去しますか？')) {
                  commit([]);
                  setSelectedId(null);
                }
              }}
              className="px-1.5 py-0.5 rounded bg-white text-slate-500 border border-slate-200 ml-auto"
            >
              全消去
            </button>
          )}
        </div>

        {(tool === 'text' || tool === 'dimension' || tool === 'balloon' || tool === 'leader') && (
          <input
            type="text"
            value={labelText}
            onChange={(e) => setLabelText(e.target.value)}
            placeholder={tool === 'dimension' ? '寸法ラベル（空ならmm自動表示）' : tool === 'balloon' ? '吹き出しの文字を入力...' : tool === 'leader' ? '引出線の注記を入力...' : '配置する文字を入力...'}
            className="w-full px-2 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
          />
        )}

        {tool === 'stamp' && (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {MAMEZU_LITE_STAMPS.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStampId(st.id)}
                title={st.label}
                className={`px-1.5 py-0.5 rounded border text-[10px] ${
                  stampId === st.id
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {st.icon}
              </button>
            ))}
          </div>
        )}
      </div>
      )}

      {/* 描画キャンバス本体（ページ全面） */}
      <div className="absolute inset-0">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vw} ${vh}`}
          preserveAspectRatio="none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          className="w-full h-full block touch-none cursor-crosshair"
        >
          {allShapes.map((s) => renderShapeSvg(s, selectedId === s.id))}
        </svg>
      </div>
    </div>
  );
}
