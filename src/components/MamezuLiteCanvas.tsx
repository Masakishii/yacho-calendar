'use client';

import React, { useRef, useState } from 'react';
import {
  MAMEZU_LITE_STAMPS,
  type MamezuLiteArrowHead,
  type MamezuLiteDash,
  type MamezuLiteHatchStyle,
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
  { id: 'dashdotdot', label: '二点鎖線', dash: '10 3 2 3 2 3' },
  { id: 'longdash', label: '長破線', dash: '14 5' },
  { id: 'shortdash', label: '短破線', dash: '4 3' },
  { id: 'center', label: '中心線', dash: '16 4 3 4' },
];

const ARROW_HEADS: Array<{ id: MamezuLiteArrowHead; label: string }> = [
  { id: 'none', label: 'なし' },
  { id: 'triangle', label: '三角（塗り）' },
  { id: 'open', label: '開き' },
  { id: 'dot', label: '丸' },
  { id: 'diamond', label: '菱形' },
  { id: 'square', label: '四角' },
  { id: 'bar', label: '棒（T字）' },
  { id: 'double-triangle', label: '二重三角' },
  { id: 'feather', label: '矢羽（V字2枚）' },
  { id: 'half', label: '半三角' },
];

/** 塗りの不透明度リスト（value: '' は既定の薄い塗り） */
const FILL_OPACITIES: Array<{ value: string; label: string }> = [
  { value: '', label: '既定' },
  { value: '1', label: '不透明' },
  { value: '0.75', label: '75%' },
  { value: '0.5', label: '50%' },
  { value: '0.25', label: '25%' },
  { value: '0', label: '透明' },
];

const TEXT_SIZES: Array<{ value: number; label: string }> = [
  { value: 11, label: '小' },
  { value: 14, label: '中' },
  { value: 18, label: '大' },
  { value: 24, label: '特大' },
];

const HATCH_STYLES: Array<{ id: MamezuLiteHatchStyle; label: string }> = [
  { id: 'diagonal', label: '斜線' },
  { id: 'cross', label: '格子' },
  { id: 'horizontal', label: '横線' },
  { id: 'vertical', label: '縦線' },
  { id: 'dots', label: 'ドット' },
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

/** 始端・終端の形状を解決（旧 arrowStyle を読み替え） */
function resolveArrowHeads(s: MamezuLiteShape): { start: MamezuLiteArrowHead; end: MamezuLiteArrowHead } {
  if (s.arrowStart != null || s.arrowEnd != null) {
    return { start: s.arrowStart || 'none', end: s.arrowEnd || 'none' };
  }
  switch (s.arrowStyle) {
    case 'double':
      return { start: 'triangle', end: 'triangle' };
    case 'open':
      return { start: 'none', end: 'open' };
    case 'dot':
      return { start: 'dot', end: 'dot' };
    case 'normal':
      return { start: 'none', end: 'triangle' };
    default:
      // arrowStyle 未設定: 矢印・引出線は終端三角、直線は両端なし
      return s.type === 'line' ? { start: 'none', end: 'none' } : { start: 'none', end: 'triangle' };
  }
}

/** 端部形状を描く。ang は先端が向く方向（ラジアン） */
function renderArrowHead(
  head: MamezuLiteArrowHead,
  tx: number,
  ty: number,
  ang: number,
  color: string,
  sw: number
): React.ReactNode {
  if (head === 'none') return null;
  const len = 12;
  const ux = Math.cos(ang);
  const uy = Math.sin(ang);
  const px = -uy;
  const py = ux;
  const pt = (along: number, side: number) => `${tx - along * ux + side * px},${ty - along * uy + side * py}`;
  const tri = (tipAlong: number, l: number, half: number) =>
    `${pt(tipAlong, 0)} ${pt(tipAlong + l, half)} ${pt(tipAlong + l, -half)}`;
  switch (head) {
    case 'triangle':
      return <polygon points={tri(0, len, 5)} fill={color} />;
    case 'half':
      return <polygon points={`${pt(0, 0)} ${pt(len, 5)} ${pt(len, 0)}`} fill={color} />;
    case 'double-triangle':
      return (
        <g fill={color}>
          <polygon points={tri(0, 9, 4.5)} />
          <polygon points={tri(9, 9, 4.5)} />
        </g>
      );
    case 'open':
      return (
        <polyline
          points={`${pt(len, 5)} ${pt(0, 0)} ${pt(len, -5)}`}
          fill="none"
          stroke={color}
          strokeWidth={sw}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case 'feather':
      return (
        <g fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <polyline points={`${pt(8, 5)} ${pt(0, 0)} ${pt(8, -5)}`} />
          <polyline points={`${pt(15, 5)} ${pt(7, 0)} ${pt(15, -5)}`} />
        </g>
      );
    case 'dot':
      return <circle cx={tx} cy={ty} r={4} fill={color} />;
    case 'diamond':
      return <polygon points={`${pt(0, 0)} ${pt(6, 5)} ${pt(12, 0)} ${pt(6, -5)}`} fill={color} />;
    case 'square':
      return <polygon points={`${pt(0, 4.5)} ${pt(0, -4.5)} ${pt(9, -4.5)} ${pt(9, 4.5)}`} fill={color} />;
    case 'bar':
      return (
        <line
          x1={tx + 7 * px}
          y1={ty + 7 * py}
          x2={tx - 7 * px}
          y2={ty - 7 * py}
          stroke={color}
          strokeWidth={Math.max(sw, 2)}
          strokeLinecap="round"
        />
      );
    default:
      return null;
  }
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
  { id: 'datestamp', label: '日時印' },
  { id: 'image', label: '画像' },
  { id: 'table', label: '表' },
];

const TYPE_LABELS: Record<string, string> = {
  freehand: '手書き',
  line: '直線',
  arrow: '矢印',
  rect: '四角',
  circle: '丸',
  balloon: '吹き出し',
  cloud: '雲マーク',
  leader: '引出線',
  hatch: 'ハッチ',
  dimension: '寸法線',
  text: '文字',
  stamp: 'スタンプ',
  datestamp: '日時スタンプ',
  image: '画像',
  table: '表',
};

/** 図形の中心（回転・拡大縮小の基準） */
export function shapeCenter(s: MamezuLiteShape): MamezuLitePoint {
  if (s.points && s.points.length) {
    const xs = s.points.map((pt) => pt.x);
    const ys = s.points.map((pt) => pt.y);
    return {
      x: (Math.min(...xs) + Math.max(...xs)) / 2,
      y: (Math.min(...ys) + Math.max(...ys)) / 2,
    };
  }
  if (s.type === 'image' && s.w != null && s.h != null) {
    return { x: s.x + s.w / 2, y: s.y + s.h / 2 };
  }
  if (s.x2 != null && s.y2 != null) {
    return { x: (s.x + s.x2) / 2, y: (s.y + s.y2) / 2 };
  }
  return { x: s.x, y: s.y };
}

/** 棒人間ポーズ定義（ローカル座標: 中心原点・高さ約36units、頭中心＋線分群） */
const STICK_POSES: Record<
  string,
  { head: [number, number]; segs: Array<[number, number, number, number]>; extra?: 'box' | 'ladder' | 'flag' }
> = {
  'stick-stand': { head: [0, -13], segs: [[0, -8.5, 0, 2], [0, -6, -7, 2], [0, -6, 7, 2], [0, 2, -6, 17], [0, 2, 6, 17]] },
  'stick-walk': { head: [1, -13], segs: [[1, -8.5, 0, 2], [1, -6, -6, 1], [1, -6, 8, -1], [0, 2, -8, 15], [0, 2, 7, 10], [7, 10, 9, 17]] },
  'stick-run': { head: [4, -13], segs: [[3, -8.5, -1, 1], [3, -6, -4, -1], [-4, -1, -1, 4], [3, -6, 9, -2], [9, -2, 6, 3], [-1, 1, -11, 8], [-11, 8, -13, 15], [-1, 1, 8, 7], [8, 7, 13, 5]] },
  'stick-sit': { head: [0, -13], segs: [[0, -8.5, 0, 1], [0, -6, 6, 1], [0, -6, -5, 3], [0, 1, 10, 1], [10, 1, 10, 15], [0, 1, 8, 4], [8, 4, 6, 15]] },
  'stick-wave': { head: [0, -13], segs: [[0, -8.5, 0, 2], [0, -6, 8, -15], [0, -6, -7, 2], [0, 2, -6, 17], [0, 2, 6, 17]] },
  'stick-point': { head: [0, -13], segs: [[0, -8.5, 0, 2], [0, -6, 14, -6], [0, -6, -6, 3], [0, 2, -6, 17], [0, 2, 7, 17]] },
  'stick-carry': { head: [-2, -13], segs: [[-2, -8.5, -2, 2], [-2, -6, 7, -2], [-2, -5, 7, 3], [-2, 2, -9, 15], [-2, 2, 5, 11], [5, 11, 7, 17]], extra: 'box' },
  'stick-crouch': { head: [-4, -8], segs: [[-3, -3.5, 1, 6], [-3, -2, 5, 8], [5, 8, 7, 16], [-3, -2, -8, 6], [1, 6, 9, 9], [9, 9, 9, 17], [1, 6, -5, 12], [-5, 12, -7, 17]] },
  'stick-climb': { head: [-3, -12], segs: [[-2, -7.5, -4, 3], [-2, -6, 9, -13], [-2, -4, 9, -3], [-4, 3, 5, 7], [5, 7, 9, 5], [-4, 3, 2, 12], [2, 12, 9, 14]], extra: 'ladder' },
  'stick-signal': { head: [0, -13], segs: [[0, -8.5, 0, 2], [0, -6, 9, -15], [0, -6, -11, -4], [0, 2, -6, 17], [0, 2, 6, 17]], extra: 'flag' },
};

function renderStickFigure(s: MamezuLiteShape) {
  const pose = STICK_POSES[s.stampId || ''];
  if (!pose) return null;
  const k = (s.size || 18) / 18;
  const sw = Math.max(1.6, (s.strokeWidth || 2.2) * 0.9);
  return (
    <g transform={`translate(${s.x} ${s.y}) scale(${k})`} stroke={s.color} strokeWidth={sw / k} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <circle cx={pose.head[0]} cy={pose.head[1]} r={4.5} fill="#ffffff" fillOpacity={0.85} />
      {pose.segs.map((sg, i) => (
        <line key={i} x1={sg[0]} y1={sg[1]} x2={sg[2]} y2={sg[3]} />
      ))}
      {pose.extra === 'box' && <rect x={6} y={-5} width={11} height={11} fill={s.color} fillOpacity={0.12} />}
      {pose.extra === 'ladder' && (
        <g strokeWidth={1.4 / k}>
          <line x1={9} y1={-18} x2={9} y2={18} />
          <line x1={17} y1={-18} x2={17} y2={18} />
          {[-13, -3, 5, 14].map((yy) => (
            <line key={yy} x1={9} y1={yy} x2={17} y2={yy} />
          ))}
        </g>
      )}
      {pose.extra === 'flag' && (
        <g>
          <line x1={9} y1={-15} x2={9} y2={-24} />
          <polygon points="9,-24 19,-21 9,-18" fill={s.color} stroke="none" />
        </g>
      )}
    </g>
  );
}

function renderShapeBody(s: MamezuLiteShape, selected: boolean) {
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
    case 'line': {
      const heads = resolveArrowHeads(s);
      const ang = Math.atan2(y2 - s.y, x2 - s.x);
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
          {renderArrowHead(heads.start, s.x, s.y, ang + Math.PI, s.color, sw)}
          {renderArrowHead(heads.end, x2, y2, ang, s.color, sw)}
          {selOutline}
        </g>
      );
    }
    case 'arrow': {
      const heads = resolveArrowHeads(s);
      const ang = Math.atan2(y2 - s.y, x2 - s.x);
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
          {renderArrowHead(heads.start, s.x, s.y, ang + Math.PI, s.color, sw)}
          {renderArrowHead(heads.end, x2, y2, ang, s.color, sw)}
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
            fillOpacity={s.fillOpacity ?? 0.07}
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
            fillOpacity={s.fillOpacity ?? 0.07}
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
          <path d={d} fill={s.fillOpacity != null ? s.color : '#ffffff'} fillOpacity={s.fillOpacity ?? 0.92} stroke={s.color} strokeWidth={sw} strokeDasharray={dash} strokeLinejoin="round" />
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
          <path d={d} fill={s.color} fillOpacity={s.fillOpacity ?? 0.05} stroke={s.color} strokeWidth={sw} strokeDasharray={dash} strokeLinejoin="round" />
          {selOutline}
        </g>
      );
    }
    case 'leader': {
      const heads = resolveArrowHeads(s);
      const ang = Math.atan2(y2 - s.y, x2 - s.x);
      const shelf = x2 >= s.x ? -26 : 26;
      return (
        <g key={s.id}>
          <polyline points={`${s.x + shelf},${s.y} ${s.x},${s.y} ${x2},${y2}`} fill="none" stroke={s.color} strokeWidth={sw} strokeDasharray={dash} strokeLinecap="round" strokeLinejoin="round" />
          {renderArrowHead(heads.start, s.x + shelf, s.y, shelf < 0 ? Math.PI : 0, s.color, sw)}
          {renderArrowHead(heads.end, x2, y2, ang, s.color, sw)}
          <text x={s.x + shelf} y={s.y - 4} textAnchor={shelf < 0 ? 'start' : 'end'} fontSize={12} fontWeight="600" fill={s.color} fontFamily="sans-serif">
            {s.text || '注記'}
          </text>
          {selOutline}
        </g>
      );
    }
    case 'hatch': {
      const style = s.hatchStyle || 'diagonal';
      const rx = Math.min(s.x, x2);
      const ry = Math.min(s.y, y2);
      const rw = Math.abs(x2 - s.x);
      const rh = Math.abs(y2 - s.y);
      const gap = 9;
      const lines: string[] = [];
      const dots: Array<[number, number]> = [];
      if (style === 'diagonal' || style === 'cross') {
        for (let t = -rh; t < rw; t += gap) {
          const x1 = rx + Math.max(t, 0);
          const y1 = ry + Math.max(-t, 0);
          const x2l = rx + Math.min(t + rh, rw);
          const y2l = ry + Math.min(rh, rw - t);
          lines.push(`M ${x1} ${y1} L ${x2l} ${y2l}`);
        }
      }
      if (style === 'cross') {
        for (let t = 0; t < rw + rh; t += gap) {
          const x1 = rx + Math.min(t, rw);
          const y1 = ry + Math.max(t - rw, 0);
          const x2l = rx + Math.max(t - rh, 0);
          const y2l = ry + Math.min(t, rh);
          lines.push(`M ${x1} ${y1} L ${x2l} ${y2l}`);
        }
      }
      if (style === 'horizontal') {
        for (let yy = ry + gap; yy < ry + rh; yy += gap) lines.push(`M ${rx} ${yy} L ${rx + rw} ${yy}`);
      }
      if (style === 'vertical') {
        for (let xx = rx + gap; xx < rx + rw; xx += gap) lines.push(`M ${xx} ${ry} L ${xx} ${ry + rh}`);
      }
      if (style === 'dots') {
        for (let yy = ry + gap / 2; yy < ry + rh; yy += gap) {
          for (let xx = rx + gap / 2; xx < rx + rw; xx += gap) dots.push([xx, yy]);
        }
      }
      return (
        <g key={s.id}>
          <rect x={rx} y={ry} width={rw} height={rh} fill="none" stroke={s.color} strokeWidth={sw} strokeDasharray={dash} />
          {lines.length > 0 && <path d={lines.join(' ')} stroke={s.color} strokeWidth={1.1} fill="none" />}
          {dots.map(([dx, dy], i) => (
            <circle key={i} cx={dx} cy={dy} r={1.4} fill={s.color} />
          ))}
          {selOutline}
        </g>
      );
    }
    case 'table': {
      const rx = Math.min(s.x, x2);
      const ry = Math.min(s.y, y2);
      const rw = Math.abs(x2 - s.x);
      const rh = Math.abs(y2 - s.y);
      const rows = Math.min(12, Math.max(1, s.rows || 3));
      const cols = Math.min(12, Math.max(1, s.cols || 3));
      const lines: string[] = [];
      for (let i = 1; i < cols; i++) lines.push(`M ${rx + (rw / cols) * i} ${ry} L ${rx + (rw / cols) * i} ${ry + rh}`);
      for (let i = 1; i < rows; i++) lines.push(`M ${rx} ${ry + (rh / rows) * i} L ${rx + rw} ${ry + (rh / rows) * i}`);
      return (
        <g key={s.id}>
          <rect x={rx} y={ry} width={rw} height={rh} fill="#ffffff" fillOpacity={0.55} stroke={s.color} strokeWidth={sw} strokeDasharray={dash} />
          <path d={lines.join(' ')} stroke={s.color} strokeWidth={Math.max(1, sw * 0.7)} strokeDasharray={dash} fill="none" />
          {selOutline}
        </g>
      );
    }
    case 'image': {
      const w = s.w || 160;
      const h = s.h || 120;
      return (
        <g key={s.id}>
          {s.image ? (
            <image href={s.image} x={s.x} y={s.y} width={w} height={h} preserveAspectRatio="none" />
          ) : (
            <rect x={s.x} y={s.y} width={w} height={h} fill="none" stroke={s.color} strokeDasharray="4 3" />
          )}
          {selected && (
            <rect x={s.x} y={s.y} width={w} height={h} fill="none" stroke="#2563eb" strokeWidth={1.4} strokeDasharray="5 3" />
          )}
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
      if (s.stampId && STICK_POSES[s.stampId]) {
        return (
          <g key={s.id}>
            {renderStickFigure(s)}
            {selOutline}
          </g>
        );
      }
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
    case 'datestamp': {
      // 更新型日時スタンプ: 表示・印刷のたびに現在日時で描く
      const now = new Date();
      const dow = '日月火水木金土'[now.getDay()];
      const pad = (n: number) => String(n).padStart(2, '0');
      const dateLine = `${now.getFullYear()}/${pad(now.getMonth() + 1)}/${pad(now.getDate())}`;
      const timeLine = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
      const lines =
        s.stampLines === 1
          ? [`${dateLine}(${dow})`]
          : s.stampLines === 3
            ? [dateLine, timeLine, `${dow}曜日`]
            : [dateLine, timeLine];
      const fs = s.size || 13;
      const bw = fs * 7.2;
      const bh = fs * 1.45 * lines.length + 6;
      return (
        <g key={s.id}>
          <rect x={s.x - bw / 2} y={s.y - bh / 2} width={bw} height={bh} rx={3} fill="#ffffff" fillOpacity={0.92} stroke={s.color} strokeWidth={Math.max(sw, 1.6)} />
          {lines.map((ln, i) => (
            <text
              key={i}
              x={s.x}
              y={s.y - bh / 2 + 3 + fs * 1.45 * (i + 0.72)}
              textAnchor="middle"
              fontSize={fs}
              fontWeight="bold"
              fill={s.color}
              fontFamily="sans-serif"
            >
              {ln}
            </text>
          ))}
          {selOutline}
        </g>
      );
    }
    default:
      return null;
  }
}

function renderShapeSvg(s: MamezuLiteShape, selected: boolean) {
  const body = renderShapeBody(s, selected);
  if (!body) return null;
  const rot = s.rot || 0;
  if (!rot) return body;
  const c = shapeCenter(s);
  return (
    <g key={s.id} transform={`rotate(${rot} ${c.x} ${c.y})`}>
      {body}
    </g>
  );
}

/** 画面表示・A4実寸印刷で100%共通のSVGオーバーレイ */
export function MamezuLiteSvgOverlay({
  shapes,
  widthMm,
  heightMm,
  selectedId,
  selectedIds,
}: {
  shapes: MamezuLiteShape[];
  widthMm: number;
  heightMm: number;
  selectedId?: string | null;
  selectedIds?: string[];
}) {
  const vw = widthMm * SVG_UNITS_PER_MM;
  const vh = heightMm * SVG_UNITS_PER_MM;
  return (
    <svg
      viewBox={`0 0 ${vw} ${vh}`}
      className="w-full h-full block"
      preserveAspectRatio="none"
    >
      {shapes.map((s) => renderShapeSvg(s, selectedId === s.id || (selectedIds?.includes(s.id) ?? false)))}
    </svg>
  );
}

interface MamezuLiteCanvasProps {
  widthMm: number;
  heightMm: number;
  shapes: MamezuLiteShape[];
  onChange: (next: MamezuLiteShape[]) => void;
  touchFriendly?: boolean; // スマホモード: ボタン大きめ
  // シート側で拾ったダブルクリック（日付タップONでも効くよう親から通知）
  doubleClickRef?: React.MutableRefObject<((clientX: number, clientY: number) => void) | null>;
}

export default function MamezuLiteCanvas({
  widthMm,
  heightMm,
  shapes,
  onChange,
  touchFriendly = false,
  doubleClickRef,
}: MamezuLiteCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const [tool, setTool] = useState<MamezuLiteTool>('select');
  const [color, setColor] = useState('#111827');
  const [dashStyle, setDashStyle] = useState<MamezuLiteDash>('solid');
  const [strokeWidth, setStrokeWidth] = useState(2.2);
  const [snapGrid, setSnapGrid] = useState(true);
  const [stampId, setStampId] = useState('north');
  const [stampLines, setStampLines] = useState<1 | 2 | 3>(2);
  const [labelText, setLabelText] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]); // 範囲選択（複数）
  const [rubber, setRubber] = useState<{ x: number; y: number; x2: number; y2: number } | null>(null);
  const [fillOpacity, setFillOpacity] = useState<string>(''); // '' = 既定
  const [textSize, setTextSize] = useState(14);
  const [toolbarOpen, setToolbarOpen] = useState(true);
  const [dateTap, setDateTap] = useState(false); // 手動切替のみ。ONの間だけキャンバス無効化して日付タップ専用。OFFでも移動ツールの空きクリックで日付選択可
  const [arrowStart, setArrowStart] = useState<MamezuLiteArrowHead>('none');
  const [arrowEnd, setArrowEnd] = useState<MamezuLiteArrowHead>('triangle');
  const [hatchStyle, setHatchStyle] = useState<MamezuLiteHatchStyle>('diagonal');
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [scalePct, setScalePct] = useState(100); // プロパティパネルの拡縮%入力
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<MamezuLiteShape | null>(null);
  const [undoStack, setUndoStack] = useState<MamezuLiteShape[][]>([]);
  const [redoStack, setRedoStack] = useState<MamezuLiteShape[][]>([]);

  const dragRef = useRef<{ ids: string[]; lastX: number; lastY: number } | null>(null);
  const rubberRef = useRef<{ x: number; y: number } | null>(null);

  const vw = widthMm * SVG_UNITS_PER_MM;
  const vh = heightMm * SVG_UNITS_PER_MM;

  const commit = (next: MamezuLiteShape[]) => {
    setUndoStack((prev) => [...prev.slice(-29), shapes]);
    setRedoStack([]);
    onChange(next);
  };

  const clearSelection = () => {
    setSelectedId(null);
    setSelectedIds([]);
  };
  const selectSingle = (id: string) => {
    setSelectedId(id);
    setSelectedIds([]);
    // プロパティ表示用に、選択オブジェクトの現在値をコントロールへ同期
    const sh = shapes.find((x) => x.id === id);
    if (sh) {
      setColor(sh.color);
      setDashStyle(sh.dashStyle || (sh.dashed ? 'dashed' : 'solid'));
      if (sh.strokeWidth != null) setStrokeWidth(sh.strokeWidth);
      setFillOpacity(sh.fillOpacity != null ? String(sh.fillOpacity) : '');
      if (sh.size != null) setTextSize(sh.size);
      const heads = resolveArrowHeads(sh);
      setArrowStart(heads.start);
      setArrowEnd(heads.end);
      if (sh.stampLines != null) setStampLines(sh.stampLines);
      if (sh.rows != null) setTableRows(sh.rows);
      if (sh.cols != null) setTableCols(sh.cols);
      if (sh.hatchStyle != null) setHatchStyle(sh.hatchStyle);
    }
  };
  /** 選択中ID一覧（単一＋複数） */
  const selectionIds = (): string[] =>
    selectedIds.length ? selectedIds : selectedId ? [selectedId] : [];

  const handleUndo = () => {
    if (!undoStack.length) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, shapes]);
    clearSelection();
    onChange(prev);
  };

  const handleRedo = () => {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, shapes]);
    clearSelection();
    onChange(next);
  };

  const pointFromClient = (clientX: number, clientY: number): MamezuLitePoint => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const r = svg.getBoundingClientRect();
    let x = ((clientX - r.left) / r.width) * vw;
    let y = ((clientY - r.top) / r.height) * vh;
    if (snapGrid && tool !== 'freehand') {
      x = Math.round(x / GRID_SNAP_UNITS) * GRID_SNAP_UNITS;
      y = Math.round(y / GRID_SNAP_UNITS) * GRID_SNAP_UNITS;
    }
    return { x, y };
  };

  const getPoint = (ev: React.PointerEvent<SVGSVGElement>): MamezuLitePoint =>
    pointFromClient(ev.clientX, ev.clientY);

  // ダブルクリック文字入力（シート側から通知される。日付タップONでも有効）
  if (doubleClickRef) {
    doubleClickRef.current = (clientX: number, clientY: number) => {
      const p = pointFromClient(clientX, clientY);
      const text = window.prompt('文字を入力してください', labelText.trim()) || '';
      if (!text.trim()) return;
      const id = `ml_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      commit([...shapes, { id, type: 'text', x: p.x, y: p.y, color, text: text.trim(), size: textSize }]);
      selectSingle(id);
    };
  }

  const hitTest = (p: MamezuLitePoint): MamezuLiteShape | null => {
    for (let i = shapes.length - 1; i >= 0; i--) {
      const s = shapes[i];
      if (s.type === 'image' && s.w != null && s.h != null) {
        if (p.x >= s.x && p.x <= s.x + s.w && p.y >= s.y && p.y <= s.y + s.h) return s;
        continue;
      }
      if ((s.type === 'table' || s.type === 'rect' || s.type === 'hatch' || s.type === 'cloud' || s.type === 'balloon') && s.x2 != null && s.y2 != null) {
        const rx = Math.min(s.x, s.x2);
        const ry = Math.min(s.y, s.y2);
        if (p.x >= rx && p.x <= Math.max(s.x, s.x2) && p.y >= ry && p.y <= Math.max(s.y, s.y2)) return s;
      }
      const cx = s.x2 != null ? (s.x + s.x2) / 2 : s.x;
      const cy = s.y2 != null ? (s.y + s.y2) / 2 : s.y;
      if (Math.hypot(p.x - cx, p.y - cy) <= 28 || Math.hypot(p.x - s.x, p.y - s.y) <= 24) {
        return s;
      }
    }
    return null;
  };

  const shapeBBox = (sh: MamezuLiteShape) => {
    if (sh.points && sh.points.length) {
      const xs = sh.points.map((pt) => pt.x);
      const ys = sh.points.map((pt) => pt.y);
      return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
    }
    if (sh.type === 'image' && sh.w != null && sh.h != null) {
      return { x1: sh.x, y1: sh.y, x2: sh.x + sh.w, y2: sh.y + sh.h };
    }
    const ex = sh.x2 ?? sh.x;
    const ey = sh.y2 ?? sh.y;
    return {
      x1: Math.min(sh.x, ex),
      y1: Math.min(sh.y, ey),
      x2: Math.max(sh.x, ex),
      y2: Math.max(sh.y, ey),
    };
  };

  const onPointerDown = (ev: React.PointerEvent<SVGSVGElement>) => {
    ev.currentTarget.setPointerCapture(ev.pointerId);
    const p = getPoint(ev);

    if (tool === 'select') {
      const hit = hitTest(p);
      if (hit) {
        const ids = selectedIds.includes(hit.id) ? selectedIds : [hit.id];
        if (ids.length === 1) selectSingle(hit.id);
        setUndoStack((prev) => [...prev.slice(-29), shapes]);
        setRedoStack([]);
        dragRef.current = { ids, lastX: p.x, lastY: p.y };
      } else {
        // 何もない所からドラッグで範囲選択
        rubberRef.current = { x: p.x, y: p.y };
        setRubber({ x: p.x, y: p.y, x2: p.x, y2: p.y });
      }
      return;
    }

    const id = `ml_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    if (tool === 'text') {
      const text = labelText.trim() || window.prompt('図に入れる文字を入力してください', '') || '';
      if (!text.trim()) return;
      const created: MamezuLiteShape = { id, type: 'text', x: p.x, y: p.y, color, text: text.trim(), size: textSize };
      commit([...shapes, created]);
      selectSingle(id);
      return;
    }

    if (tool === 'datestamp') {
      const created: MamezuLiteShape = { id, type: 'datestamp', x: p.x, y: p.y, color, stampLines, size: 13 };
      commit([...shapes, created]);
      selectSingle(id);
      return;
    }

    if (tool === 'stamp') {
      const created: MamezuLiteShape = { id, type: 'stamp', x: p.x, y: p.y, color, stampId, size: 18 };
      commit([...shapes, created]);
      selectSingle(id);
      return;
    }

    if (tool === 'image') return; // 画像はファイル選択で配置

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
      arrowStart: tool === 'arrow' || tool === 'line' || tool === 'leader' ? arrowStart : undefined,
      arrowEnd: tool === 'arrow' || tool === 'line' || tool === 'leader' ? arrowEnd : undefined,
      fillOpacity:
        (tool === 'rect' || tool === 'circle' || tool === 'cloud' || tool === 'balloon') && fillOpacity !== ''
          ? Number(fillOpacity)
          : undefined,
      hatchStyle: tool === 'hatch' ? hatchStyle : undefined,
      rows: tool === 'table' ? tableRows : undefined,
      cols: tool === 'table' ? tableCols : undefined,
    };
    setDraft(base);
    selectSingle(id);
  };

  const onPointerMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    const p = getPoint(ev);

    if (rubberRef.current) {
      setRubber({ x: rubberRef.current.x, y: rubberRef.current.y, x2: p.x, y2: p.y });
      return;
    }

    if (dragRef.current) {
      const { ids, lastX, lastY } = dragRef.current;
      const dx = p.x - lastX;
      const dy = p.y - lastY;
      if (!dx && !dy) return;
      dragRef.current.lastX = p.x;
      dragRef.current.lastY = p.y;
      onChange(
        shapes.map((s) => {
          if (!ids.includes(s.id)) return s;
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

  // 移動ツールで何もない所をクリックしたとき、下の日付セルへクリックを転送して日付選択を効かせる
  const forwardClickBelow = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    const wrap = canvasWrapRef.current;
    if (!svg) return;
    // SVGだけでなく、シート全面を覆うキャンバスコンテナdivも一時的に無効化しないと
    // elementFromPoint がコンテナdivを返して日付セルに届かない
    const targets: HTMLElement[] = [svg as unknown as HTMLElement];
    if (wrap) targets.push(wrap);
    const prevs = targets.map((t) => t.style.pointerEvents);
    targets.forEach((t) => {
      t.style.pointerEvents = 'none';
    });
    const el = document.elementFromPoint(clientX, clientY);
    targets.forEach((t, i) => {
      t.style.pointerEvents = prevs[i];
    });
    if (el && el !== svg && !svg.contains(el) && !(wrap && wrap.contains(el))) {
      // 日付セルの子要素（日付数字span等）に当たっても bubbles でセルのonClickへ届く
      el.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true, clientX, clientY })
      );
    }
  };

  const onPointerUp = (ev: React.PointerEvent<SVGSVGElement>) => {
    if (rubberRef.current) {
      const r = rubber;
      rubberRef.current = null;
      setRubber(null);
      if (r && Math.abs(r.x2 - r.x) >= 6 && Math.abs(r.y2 - r.y) >= 6) {
        const rx1 = Math.min(r.x, r.x2);
        const ry1 = Math.min(r.y, r.y2);
        const rx2 = Math.max(r.x, r.x2);
        const ry2 = Math.max(r.y, r.y2);
        const ids = shapes
          .filter((sh) => {
            const b = shapeBBox(sh);
            return b.x1 <= rx2 && b.x2 >= rx1 && b.y1 <= ry2 && b.y2 >= ry1;
          })
          .map((sh) => sh.id);
        if (ids.length === 1) selectSingle(ids[0]);
        else {
          setSelectedId(null);
          setSelectedIds(ids);
        }
      } else {
        // ドラッグなしの空きクリック: 選択解除＋下の日付セルへクリック転送
        clearSelection();
        if (!r || (Math.abs(r.x2 - r.x) < 6 && Math.abs(r.y2 - r.y) < 6)) {
          forwardClickBelow(ev.clientX, ev.clientY);
        }
      }
      return;
    }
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
    const ids = selectionIds();
    if (!ids.length) return;
    commit(shapes.map((sh) => (ids.includes(sh.id) ? { ...sh, ...patch } : sh)));
  };

  const copySelected = () => {
    const ids = selectionIds();
    const srcs = shapes.filter((sh) => ids.includes(sh.id));
    if (!srcs.length) return;
    const copies = srcs.map((src) => ({
      ...src,
      id: `ml_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      x: src.x + 16,
      y: src.y + 16,
      x2: src.x2 != null ? src.x2 + 16 : undefined,
      y2: src.y2 != null ? src.y2 + 16 : undefined,
      points: src.points ? src.points.map((pt) => ({ x: pt.x + 16, y: pt.y + 16 })) : undefined,
    }));
    commit([...shapes, ...copies]);
    if (copies.length === 1) selectSingle(copies[0].id);
    else {
      setSelectedId(null);
      setSelectedIds(copies.map((c) => c.id));
    }
  };

  const scaleSelected = (factor: number) => {
    const ids = selectionIds();
    if (!ids.length) return;
    commit(
      shapes.map((src) => {
        if (!ids.includes(src.id)) return src;
        const c = shapeCenter(src);
        const mapPt = (pt: MamezuLitePoint): MamezuLitePoint => ({
          x: c.x + (pt.x - c.x) * factor,
          y: c.y + (pt.y - c.y) * factor,
        });
        const anchorOnly = src.type === 'text' || src.type === 'stamp' || src.type === 'datestamp';
        return {
          ...src,
          x: anchorOnly ? src.x : mapPt({ x: src.x, y: src.y }).x,
          y: anchorOnly ? src.y : mapPt({ x: src.x, y: src.y }).y,
          x2: src.x2 != null ? mapPt({ x: src.x2, y: src.y2 ?? src.y }).x : undefined,
          y2: src.y2 != null ? mapPt({ x: src.x2 ?? src.x, y: src.y2 }).y : undefined,
          points: src.points ? src.points.map(mapPt) : undefined,
          w: src.w != null ? src.w * factor : undefined,
          h: src.h != null ? src.h * factor : undefined,
          size: src.size != null ? Math.max(6, src.size * factor) : undefined,
        };
      })
    );
  };

  const rotateSelected = (delta: number) => {
    const ids = selectionIds();
    if (!ids.length) return;
    commit(
      shapes.map((sh) =>
        ids.includes(sh.id)
          ? { ...sh, rot: (((sh.rot || 0) + delta) % 360 + 360) % 360 }
          : sh
      )
    );
  };

  /** 位置の微調整（1mm = 4units） */
  const moveSelected = (dx: number, dy: number) => {
    const ids = selectionIds();
    if (!ids.length) return;
    commit(
      shapes.map((sh) =>
        ids.includes(sh.id)
          ? {
              ...sh,
              x: sh.x + dx,
              y: sh.y + dy,
              x2: sh.x2 != null ? sh.x2 + dx : undefined,
              y2: sh.y2 != null ? sh.y2 + dy : undefined,
              points: sh.points ? sh.points.map((pt) => ({ x: pt.x + dx, y: pt.y + dy })) : undefined,
            }
          : sh
      )
    );
  };

  /** 回転角度を絶対値で設定（度、-180〜180に正規化して保持） */
  const setRotationSelected = (deg: number) => {
    const ids = selectionIds();
    if (!ids.length || Number.isNaN(deg)) return;
    const norm = ((deg % 360) + 360) % 360;
    commit(shapes.map((sh) => (ids.includes(sh.id) ? { ...sh, rot: norm } : sh)));
  };

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (imageInputRef.current) imageInputRef.current.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        const w = 160; // 約40mm
        const h = img.naturalWidth > 0 ? Math.round((w * img.naturalHeight) / img.naturalWidth) : 120;
        const id = `ml_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        const created: MamezuLiteShape = {
          id,
          type: 'image',
          x: Math.max(0, vw / 2 - w / 2),
          y: Math.max(0, vh / 3 - h / 2),
          color,
          image: dataUrl,
          w,
          h,
        };
        commit([...shapes, created]);
        selectSingle(id);
        setTool('select');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const deleteSelected = () => {
    const ids = selectionIds();
    if (!ids.length) return;
    commit(shapes.filter((s) => !ids.includes(s.id)));
    clearSelection();
  };

  const allShapes = draft ? [...shapes, draft] : shapes;
  const selIds = selectionIds();
  const hasSelection = selIds.length > 0;
  const selectedShapes = shapes.filter((sh) => selIds.includes(sh.id));
  const showArrowHeads =
    tool === 'arrow' ||
    tool === 'line' ||
    tool === 'leader' ||
    selectedShapes.some((sh) => sh.type === 'arrow' || sh.type === 'line' || sh.type === 'leader');

  const single = selectedShapes.length === 1 ? selectedShapes[0] : null;
  const singleHeads = single ? resolveArrowHeads(single) : null;
  const singleRotDisplay = single
    ? Math.round((((single.rot || 0) + 180) % 360 + 360) % 360 - 180)
    : 0;
  const panelColor = single ? single.color : color;
  const panelDash = single ? single.dashStyle || (single.dashed ? 'dashed' : 'solid') : dashStyle;
  const panelFill = single
    ? single.fillOpacity != null
      ? String(single.fillOpacity)
      : ''
    : fillOpacity;
  const panelStroke = single?.strokeWidth ?? strokeWidth;
  const panelTextSize = single?.size ?? textSize;

  return (
    <div className={`relative h-full w-full pointer-events-none ${touchFriendly ? 'yacho-touch' : ''}`}>
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageFile}
        className="hidden"
      />
      {/* 豆図ライト ツールバー（印刷時は非表示・キャンバス上に重ねて表示し、畳むと全面に描ける） */}
      {!toolbarOpen && (
        <button
          type="button"
          onClick={() => setToolbarOpen(true)}
          className="no-print pointer-events-auto absolute top-1 right-1 z-20 px-2 py-1 rounded bg-slate-800/85 text-white text-[10px] font-bold shadow"
          title="描画ツールを表示"
        >
          ✎ ツール
        </button>
      )}
      {toolbarOpen && (
      <div className="no-print pointer-events-auto absolute top-0 left-0 right-0 z-10 bg-slate-50/92 backdrop-blur-[1px] border-b border-slate-200 p-1.5 space-y-1 text-[10px] select-none shadow-sm">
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
              onClick={() => {
                setTool(t.id);
                if (t.id === 'arrow' || t.id === 'leader') {
                  setArrowStart('none');
                  setArrowEnd('triangle');
                }
                if (t.id === 'line') {
                  setArrowStart('none');
                  setArrowEnd('none');
                }
                if (t.id === 'image') imageInputRef.current?.click();
              }}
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
          <label className="flex items-center gap-0.5 font-semibold text-slate-600">
            色
            <select
              value={color}
              onChange={(e) => { setColor(e.target.value); applyToSelected({ color: e.target.value }); }}
              className="px-1 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
            >
              {COLORS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-0.5 font-semibold text-slate-600">
            線種
            <select
              value={dashStyle}
              onChange={(e) => {
                const v = e.target.value as MamezuLiteDash;
                setDashStyle(v);
                applyToSelected({ dashStyle: v });
              }}
              className="px-1 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
            >
              {DASH_STYLES.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-0.5 font-semibold text-slate-600" title="四角・丸・雲・吹き出しの塗りの透明度">
            塗り
            <select
              value={fillOpacity}
              onChange={(e) => {
                setFillOpacity(e.target.value);
                if (e.target.value !== '') applyToSelected({ fillOpacity: Number(e.target.value) });
              }}
              className="px-1 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
            >
              {FILL_OPACITIES.map((o) => (
                <option key={o.label} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-0.5 font-semibold text-slate-600" title="文字の大きさ（文字ツール・ダブルクリック入力・選択中の文字）">
            文字
            <select
              value={textSize}
              onChange={(e) => {
                const v = Number(e.target.value);
                setTextSize(v);
                const ids = selIds.filter(
                  (id) => shapes.find((sh) => sh.id === id)?.type === 'text'
                );
                if (ids.length) {
                  commit(shapes.map((sh) => (ids.includes(sh.id) ? { ...sh, size: v } : sh)));
                }
              }}
              className="px-1 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
            >
              {TEXT_SIZES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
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
            onClick={() => setDateTap((v) => !v)}
            className={`px-1.5 py-0.5 rounded border font-bold ${
              dateTap ? 'bg-amber-400 text-slate-900 border-amber-500' : 'bg-white text-slate-600 border-slate-200'
            }`}
            title="ONの間は描画・オブジェクト選択を止めて日付タップ専用。OFFでも移動ツールで何もない所をクリックすれば日付を選択できます"
          >
            日付タップ:{dateTap ? 'ON' : 'OFF'}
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
          {hasSelection && (
            <>
              <button type="button" onClick={() => scaleSelected(1.2)} className="px-1.5 py-0.5 rounded bg-white text-slate-700 border border-slate-200 font-bold" title="選択中を拡大">
                大＋
              </button>
              <button type="button" onClick={() => scaleSelected(1 / 1.2)} className="px-1.5 py-0.5 rounded bg-white text-slate-700 border border-slate-200 font-bold" title="選択中を縮小">
                小－
              </button>
              <button type="button" onClick={() => rotateSelected(15)} className="px-1.5 py-0.5 rounded bg-white text-slate-700 border border-slate-200 font-bold" title="選択中を右回転15度">
                回転↻
              </button>
              <button type="button" onClick={() => rotateSelected(-15)} className="px-1.5 py-0.5 rounded bg-white text-slate-700 border border-slate-200 font-bold" title="選択中を左回転15度">
                回転↺
              </button>
            </>
          )}
          {hasSelection && (
            <button
              type="button"
              onClick={copySelected}
              className="px-1.5 py-0.5 rounded bg-white text-slate-700 border border-slate-200 font-bold"
            >
              複写
            </button>
          )}
          {hasSelection && (
            <button
              type="button"
              onClick={deleteSelected}
              className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-bold"
            >
              削除
            </button>
          )}
          {selIds.length > 1 && (
            <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-bold">
              {selIds.length}件選択中
            </span>
          )}
          {shapes.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm('このページの豆図をすべて消去しますか？')) {
                  commit([]);
                  clearSelection();
                }
              }}
              className="px-1.5 py-0.5 rounded bg-white text-slate-500 border border-slate-200 ml-auto"
            >
              全消去
            </button>
          )}
        </div>

        {showArrowHeads && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="font-bold text-slate-500">端部:</span>
            <label className="flex items-center gap-0.5 font-semibold text-slate-600">
              始端
              <select
                value={arrowStart}
                onChange={(e) => {
                  const v = e.target.value as MamezuLiteArrowHead;
                  setArrowStart(v);
                  applyToSelected({ arrowStart: v });
                }}
                className="px-1 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
              >
                {ARROW_HEADS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-0.5 font-semibold text-slate-600">
              終端
              <select
                value={arrowEnd}
                onChange={(e) => {
                  const v = e.target.value as MamezuLiteArrowHead;
                  setArrowEnd(v);
                  applyToSelected({ arrowEnd: v });
                }}
                className="px-1 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
              >
                {ARROW_HEADS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        {tool === 'hatch' && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="font-bold text-slate-500">ハッチ:</span>
            {HATCH_STYLES.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => { setHatchStyle(h.id); applyToSelected({ hatchStyle: h.id }); }}
                className={`px-1.5 py-0.5 rounded border font-semibold ${
                  hatchStyle === h.id ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {h.label}
              </button>
            ))}
          </div>
        )}
        {tool === 'table' && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="font-bold text-slate-500">表:</span>
            <label className="flex items-center gap-0.5">
              行
              <input
                type="number"
                min={1}
                max={12}
                value={tableRows}
                onChange={(e) => {
                  const v = Math.min(12, Math.max(1, Number(e.target.value) || 1));
                  setTableRows(v);
                  applyToSelected({ rows: v });
                }}
                className="w-12 px-1 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
              />
            </label>
            <label className="flex items-center gap-0.5">
              列
              <input
                type="number"
                min={1}
                max={12}
                value={tableCols}
                onChange={(e) => {
                  const v = Math.min(12, Math.max(1, Number(e.target.value) || 1));
                  setTableCols(v);
                  applyToSelected({ cols: v });
                }}
                className="w-12 px-1 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
              />
            </label>
            <span className="text-slate-400">ドラッグで範囲指定</span>
          </div>
        )}
        {(tool === 'text' || tool === 'dimension' || tool === 'balloon' || tool === 'leader') && (
          <input
            type="text"
            value={labelText}
            onChange={(e) => setLabelText(e.target.value)}
            placeholder={tool === 'dimension' ? '寸法ラベル（空ならmm自動表示）' : tool === 'balloon' ? '吹き出しの文字を入力...' : tool === 'leader' ? '引出線の注記を入力...' : '配置する文字を入力...'}
            className="w-full px-2 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
          />
        )}

        {(tool === 'datestamp' || shapes.find((sh) => sh.id === selectedId)?.type === 'datestamp') && (
          <div className="flex items-center gap-1 pt-0.5">
            <span className="text-slate-500 font-semibold">日時印:</span>
            {([1, 2, 3] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => { setStampLines(n); applyToSelected({ stampLines: n }); }}
                className={`px-1.5 py-0.5 rounded border font-semibold ${
                  stampLines === n ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {n}段
              </button>
            ))}
            <span className="text-slate-400">更新型（表示・印刷時に現在日時）</span>
          </div>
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

        {hasSelection && (
          <div className="border-t border-slate-200 pt-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1">
              <span className="font-bold text-slate-700">
                プロパティ: {single ? TYPE_LABELS[single.type] || single.type : `${selIds.length}件選択中`}
              </span>
              <label className="flex items-center gap-0.5 font-semibold text-slate-600">
                色
                <select
                  value={panelColor}
                  onChange={(e) => { setColor(e.target.value); applyToSelected({ color: e.target.value }); }}
                  className="px-1 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
                >
                  {!COLORS.some((c) => c.id === panelColor) && <option value={panelColor}>現在色</option>}
                  {COLORS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-0.5 font-semibold text-slate-600">
                線種
                <select
                  value={panelDash}
                  onChange={(e) => {
                    const v = e.target.value as MamezuLiteDash;
                    setDashStyle(v);
                    applyToSelected({ dashStyle: v });
                  }}
                  className="px-1 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
                >
                  {DASH_STYLES.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>
              <span className="flex items-center gap-0.5 font-semibold text-slate-600">
                太さ
                {STROKE_WIDTHS.map((w) => (
                  <button
                    key={w.value}
                    type="button"
                    onClick={() => { setStrokeWidth(w.value); applyToSelected({ strokeWidth: w.value }); }}
                    className={`px-1.5 py-0.5 rounded border font-semibold ${
                      panelStroke === w.value ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </span>
              <label className="flex items-center gap-0.5 font-semibold text-slate-600" title="四角・丸・雲・吹き出しの塗りの透明度">
                塗り
                <select
                  value={panelFill}
                  onChange={(e) => {
                    setFillOpacity(e.target.value);
                    applyToSelected({
                      fillOpacity: e.target.value === '' ? undefined : Number(e.target.value),
                    });
                  }}
                  className="px-1 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
                >
                  {FILL_OPACITIES.map((o) => (
                    <option key={o.label} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {single && (single.type === 'text' || single.type === 'balloon' || single.type === 'leader' || single.type === 'dimension') && (
              <div className="flex items-center gap-1">
                <span className="font-semibold text-slate-600 shrink-0">文字</span>
                <input
                  key={single.id}
                  type="text"
                  defaultValue={single.text || ''}
                  placeholder={single.type === 'dimension' ? '寸法ラベル（空ならmm自動表示）' : '文字内容'}
                  onBlur={(e) => {
                    if ((single.text || '') !== e.target.value) applyToSelected({ text: e.target.value });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                  }}
                  className="flex-1 min-w-0 px-2 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1">
              {single && (single.type === 'text' || single.type === 'balloon' || single.type === 'stamp' || single.type === 'datestamp') && (
                <label className="flex items-center gap-0.5 font-semibold text-slate-600">
                  文字サイズ
                  <select
                    value={panelTextSize}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setTextSize(v);
                      applyToSelected({ size: v });
                    }}
                    className="px-1 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
                  >
                    {!TEXT_SIZES.some((t) => t.value === panelTextSize) && (
                      <option value={panelTextSize}>現在（{Math.round(panelTextSize * 10) / 10}）</option>
                    )}
                    {TEXT_SIZES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="flex items-center gap-0.5 font-semibold text-slate-600">
                回転
                <input
                  key={single ? `${single.id}-${singleRotDisplay}` : 'multi'}
                  type="number"
                  min={-180}
                  max={180}
                  step={1}
                  defaultValue={single ? singleRotDisplay : ''}
                  placeholder="度"
                  onBlur={(e) => {
                    if (e.target.value !== '') setRotationSelected(Number(e.target.value));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                  }}
                  className="w-16 px-1 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
                />
                度
              </label>
              <label className="flex items-center gap-0.5 font-semibold text-slate-600">
                拡縮
                <input
                  type="number"
                  min={10}
                  max={500}
                  step={10}
                  value={scalePct}
                  onChange={(e) => setScalePct(Number(e.target.value) || 100)}
                  className="w-16 px-1 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
                />
                %
              </label>
              <button
                type="button"
                onClick={() => scaleSelected(Math.min(5, Math.max(0.1, scalePct / 100)))}
                className="px-1.5 py-0.5 rounded bg-white text-slate-700 border border-slate-200 font-bold"
                title="入力した%で拡大縮小を適用"
              >
                適用
              </button>
              <span className="flex items-center gap-0.5 font-semibold text-slate-600" title="位置の微調整（1mmずつ）">
                位置
                <button type="button" onClick={() => moveSelected(-SVG_UNITS_PER_MM, 0)} className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-bold">←</button>
                <button type="button" onClick={() => moveSelected(SVG_UNITS_PER_MM, 0)} className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-bold">→</button>
                <button type="button" onClick={() => moveSelected(0, -SVG_UNITS_PER_MM)} className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-bold">↑</button>
                <button type="button" onClick={() => moveSelected(0, SVG_UNITS_PER_MM)} className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-bold">↓</button>
              </span>
            </div>

            {single && singleHeads && (single.type === 'arrow' || single.type === 'line' || single.type === 'leader') && (
              <div className="flex flex-wrap items-center gap-1">
                <span className="font-bold text-slate-500">端部:</span>
                <label className="flex items-center gap-0.5 font-semibold text-slate-600">
                  始端
                  <select
                    value={singleHeads.start}
                    onChange={(e) => {
                      const v = e.target.value as MamezuLiteArrowHead;
                      setArrowStart(v);
                      applyToSelected({ arrowStart: v });
                    }}
                    className="px-1 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
                  >
                    {ARROW_HEADS.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-0.5 font-semibold text-slate-600">
                  終端
                  <select
                    value={singleHeads.end}
                    onChange={(e) => {
                      const v = e.target.value as MamezuLiteArrowHead;
                      setArrowEnd(v);
                      applyToSelected({ arrowEnd: v });
                    }}
                    className="px-1 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
                  >
                    {ARROW_HEADS.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            {single && single.type === 'table' && (
              <div className="flex flex-wrap items-center gap-1">
                <span className="font-bold text-slate-500">表:</span>
                <label className="flex items-center gap-0.5">
                  行
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={single.rows ?? 3}
                    onChange={(e) => {
                      const v = Math.min(12, Math.max(1, Number(e.target.value) || 1));
                      setTableRows(v);
                      applyToSelected({ rows: v });
                    }}
                    className="w-12 px-1 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
                  />
                </label>
                <label className="flex items-center gap-0.5">
                  列
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={single.cols ?? 3}
                    onChange={(e) => {
                      const v = Math.min(12, Math.max(1, Number(e.target.value) || 1));
                      setTableCols(v);
                      applyToSelected({ cols: v });
                    }}
                    className="w-12 px-1 py-0.5 rounded border border-slate-300 bg-white text-[11px]"
                  />
                </label>
              </div>
            )}

            {single && single.type === 'datestamp' && (
              <div className="flex items-center gap-1">
                <span className="font-bold text-slate-500">日時印:</span>
                {([1, 2, 3] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => { setStampLines(n); applyToSelected({ stampLines: n }); }}
                    className={`px-1.5 py-0.5 rounded border font-semibold ${
                      (single.stampLines ?? 2) === n ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {n}段
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* 描画キャンバス本体（シート全面。日付タップON時は下の日付セルへ通す） */}
      <div ref={canvasWrapRef} className={`absolute inset-0 ${dateTap ? 'pointer-events-none' : 'pointer-events-auto'}`}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vw} ${vh}`}
          preserveAspectRatio="none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          className="w-full h-full block touch-none cursor-crosshair"
        >
          {allShapes.map((s) => renderShapeSvg(s, selIds.includes(s.id)))}
          {rubber && (
            <rect
              x={Math.min(rubber.x, rubber.x2)}
              y={Math.min(rubber.y, rubber.y2)}
              width={Math.abs(rubber.x2 - rubber.x)}
              height={Math.abs(rubber.y2 - rubber.y)}
              fill="#2563eb"
              fillOpacity={0.08}
              stroke="#2563eb"
              strokeWidth={1.2}
              strokeDasharray="5 3"
            />
          )}
        </svg>
      </div>
    </div>
  );
}
