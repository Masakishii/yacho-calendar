'use client';

import React, { useRef, useState } from 'react';
import {
  MAMEZU_LITE_STAMPS,
  type MamezuLiteArrowStyle,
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

const ARROW_STYLES: Array<{ id: MamezuLiteArrowStyle; label: string }> = [
  { id: 'normal', label: '通常' },
  { id: 'double', label: '両端' },
  { id: 'open', label: '開き' },
  { id: 'dot', label: '丸端' },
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
      const style = s.arrowStyle || 'normal';
      const ang = Math.atan2(y2 - s.y, x2 - s.x);
      const len = 12;
      const head = (tx: number, ty: number, a: number) => {
        const p1x = tx - len * Math.cos(a - 0.42);
        const p1y = ty - len * Math.sin(a - 0.42);
        const p2x = tx - len * Math.cos(a + 0.42);
        const p2y = ty - len * Math.sin(a + 0.42);
        if (style === 'open') {
          return (
            <polyline
              points={`${p1x},${p1y} ${tx},${ty} ${p2x},${p2y}`}
              fill="none"
              stroke={s.color}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        }
        return <polygon points={`${tx},${ty} ${p1x},${p1y} ${p2x},${p2y}`} fill={s.color} />;
      };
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
          {style === 'dot' ? (
            <>
              <circle cx={s.x} cy={s.y} r={4} fill={s.color} />
              <circle cx={x2} cy={y2} r={4} fill={s.color} />
            </>
          ) : (
            <>
              {head(x2, y2, ang)}
              {style === 'double' && head(s.x, s.y, ang + Math.PI)}
            </>
          )}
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
  touchFriendly?: boolean; // スマホモード: ボタン大きめ
}

export default function MamezuLiteCanvas({
  widthMm,
  heightMm,
  shapes,
  onChange,
  touchFriendly = false,
}: MamezuLiteCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [tool, setTool] = useState<MamezuLiteTool>('select');
  const [color, setColor] = useState('#111827');
  const [dashStyle, setDashStyle] = useState<MamezuLiteDash>('solid');
  const [strokeWidth, setStrokeWidth] = useState(2.2);
  const [snapGrid, setSnapGrid] = useState(true);
  const [stampId, setStampId] = useState('north');
  const [stampLines, setStampLines] = useState<1 | 2 | 3>(2);
  const [labelText, setLabelText] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toolbarOpen, setToolbarOpen] = useState(true);
  const [dateTap, setDateTap] = useState(true); // ON: 日付タップ優先（描画不可）。描画ツールを選ぶと自動OFF、移動で自動ON
  const [arrowStyle, setArrowStyle] = useState<MamezuLiteArrowStyle>('normal');
  const [hatchStyle, setHatchStyle] = useState<MamezuLiteHatchStyle>('diagonal');
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const imageInputRef = useRef<HTMLInputElement>(null);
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

    if (tool === 'datestamp') {
      const created: MamezuLiteShape = { id, type: 'datestamp', x: p.x, y: p.y, color, stampLines, size: 13 };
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
      arrowStyle: tool === 'arrow' ? arrowStyle : undefined,
      hatchStyle: tool === 'hatch' ? hatchStyle : undefined,
      rows: tool === 'table' ? tableRows : undefined,
      cols: tool === 'table' ? tableCols : undefined,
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

  const scaleSelected = (factor: number) => {
    const src = shapes.find((sh) => sh.id === selectedId);
    if (!src) return;
    const c = shapeCenter(src);
    const mapPt = (pt: MamezuLitePoint): MamezuLitePoint => ({
      x: c.x + (pt.x - c.x) * factor,
      y: c.y + (pt.y - c.y) * factor,
    });
    const anchorOnly = src.type === 'text' || src.type === 'stamp';
    const next: MamezuLiteShape = {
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
    commit(shapes.map((sh) => (sh.id === src.id ? next : sh)));
  };

  const rotateSelected = (delta: number) => {
    const src = shapes.find((sh) => sh.id === selectedId);
    if (!src) return;
    const rot = (((src.rot || 0) + delta) % 360 + 360) % 360;
    applyToSelected({ rot });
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
        setSelectedId(id);
        setTool('select');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    commit(shapes.filter((s) => s.id !== selectedId));
    setSelectedId(null);
  };

  const allShapes = draft ? [...shapes, draft] : shapes;

  return (
    <div className={`relative h-full w-full ${touchFriendly ? 'yacho-touch' : ''}`}>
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
              onClick={() => {
                setTool(t.id);
                setDateTap(t.id === 'select');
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
            onClick={() => setDateTap((v) => !v)}
            className={`px-1.5 py-0.5 rounded border font-bold ${
              dateTap ? 'bg-amber-400 text-slate-900 border-amber-500' : 'bg-white text-slate-600 border-slate-200'
            }`}
            title="ONの間は描画せず、日付セルをタップして選択できます"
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
          {selectedId && (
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

        {tool === 'arrow' && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="font-bold text-slate-500">矢印:</span>
            {ARROW_STYLES.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => { setArrowStyle(a.id); applyToSelected({ arrowStyle: a.id }); }}
                className={`px-1.5 py-0.5 rounded border font-semibold ${
                  arrowStyle === a.id ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {a.label}
              </button>
            ))}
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
      </div>
      )}

      {/* 描画キャンバス本体（シート全面。日付タップON時は下の日付セルへ通す） */}
      <div className={`absolute inset-0 ${dateTap ? 'pointer-events-none' : ''}`}>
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
