// Layout engine for the illustrated styles. It turns a scene into placed pictures, labels and
// connectors; a Skin decides what everything is made of and how it moves.
import React from 'react';
import { AbsoluteFill, Easing, Freeze, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { sceneFx, type RenderScene, type StyleId, type VideoProps } from '../../shared/types.ts';
import { Captions, TITLE_FRAMES, parseMarks, plain } from '../common.tsx';
import { SceneTrack, beat, clamp, ramp } from '../kit.tsx';
import { matchIcon, neutralIcon, splitTag, type IconName } from './icons.tsx';

export type LayoutId = 'hero' | 'cards' | 'flow' | 'compare' | 'number' | 'hub';

export interface ArtProps {
  name: IconName;
  size: number;
  /** Frame this picture arrives. */
  at: number;
  /** Position among the items, used for colours and variation. */
  i: number;
  /** True for the one large picture in a scene. */
  big?: boolean;
  /** True when the picture stands alone, outside any panel. */
  solo?: boolean;
  /** The words this picture belongs to. */
  text?: string;
}
export interface PanelProps {
  w: number;
  h: number;
  i: number;
  at: number;
  /** 'item' holds a picture and a label, 'text' holds a label only. */
  kind: 'item' | 'text';
  row: boolean;
  /** Where the panel sits in the frame, and which scene it is in. */
  x: number;
  y: number;
  index: number;
  children: React.ReactNode;
}
export interface LinkProps { x1: number; y1: number; x2: number; y2: number; at: number; arrow: boolean; i: number }
export interface BgProps { index: number; dur: number; W: number; H: number; title?: boolean }
export interface TextLook { font: string; color: string; weight?: number; upper?: boolean; spacing?: number; shadow?: string; lineHeight?: number; filter?: string; /** outline colour behind the letters */ stroke?: string; /** average glyph width / font size */ cw?: number }

export interface Skin {
  Bg: React.FC<BgProps>;
  /** Drawn over everything except captions (grain, frames, glass...). */
  Over?: React.FC<BgProps>;
  Art: React.FC<ArtProps>;
  Panel: React.FC<PanelProps>;
  Link: React.FC<LinkProps>;
  head: TextLook;
  label: TextLook;
  /** Changes to `label` for words that sit on the background with no panel. */
  loose?: Partial<TextLook>;
  number: TextLook;
  tag: React.CSSProperties;
  /** Replaces the plain heading text (ransom letters, neon tubes...). */
  Heading?: React.FC<{ text: string; size: number; center: boolean; look: TextLook }>;
  /** Style for *marked* words. */
  mark: React.CSSProperties;
  Mark?: React.FC<{ children: React.ReactNode; at: number }>;
  /** How a panel arrives: returns CSS for frames since arrival. */
  enter: (t: number, i: number) => React.CSSProperties;
  /** Whole-scene camera; t is 0..1 through the scene. */
  camera?: (t: number, index: number) => string;
  /** Covers the screen between scenes; p is 0 (clear) to 1 (covered). */
  Wipe?: React.FC<{ p: number; dir: 'in' | 'out'; index: number; W: number; H: number }>;
  /** Hold each drawing this many frames, for a stop-motion feel. */
  hold?: number;
  center?: boolean;
  /** Share of the item box the picture may use. */
  artScale?: number;
  /** Light background: plain captions are drawn dark. */
  pale?: boolean;
}

// ---------- text fitting ----------
/** Indian scripts are wider and taller than Latin. */
const isIndic = (t: string) => /[\u0900-\u0DFF]/.test(t);
export function fit(text: string, w: number, h: number, max: number, min: number, look: TextLook) {
  const t = plain(text).trim();
  if (!t) return min;
  const cw = (look.cw ?? 0.54) * (look.upper ? 1.16 : 1) * (isIndic(t) ? 1.15 : 1);
  const lh = (look.lineHeight ?? 1.15) * (isIndic(t) ? 1.2 : 1);
  const words = t.split(/\s+/);
  w *= 0.94; // widths are estimates, so leave a little room
  for (let s = max; s > min; s -= 2) {
    const g = cw * s + (look.spacing ?? 0);
    let lines = 1;
    let x = 0;
    let ok = true;
    for (const word of words) {
      const ww = [...word].length * g;
      if (ww > w) { ok = false; break; }
      if (x > 0 && x + g + ww > w) { lines++; x = ww; } else x += (x > 0 ? g : 0) + ww;
    }
    if (ok && lines * s * lh <= h) return s;
  }
  return min;
}
export const textCss = (l: TextLook, size: number): React.CSSProperties => ({
  fontFamily: l.font, color: l.color, fontWeight: l.weight ?? 700, fontSize: size, lineHeight: l.lineHeight ?? 1.15,
  textTransform: l.upper ? 'uppercase' : undefined, letterSpacing: l.spacing, textShadow: l.shadow, filter: l.filter, fontVariantNumeric: 'lining-nums',
  ...(l.stroke ? { WebkitTextStroke: `${size * 0.16}px ${l.stroke}`, paintOrder: 'stroke fill' } : null),
});

const Marked: React.FC<{ text: string; skin: Skin; at: number }> = ({ text, skin, at }) => (
  <>
    {parseMarks(text).map((p, i) =>
      !p.mark ? <span key={i}>{p.text}</span> : skin.Mark ? <skin.Mark key={i} at={at}>{p.text}</skin.Mark> : <span key={i} style={skin.mark}>{p.text}</span>,
    )}
  </>
);

/** "Label: detail" becomes two sizes; anything else is one line of text. */
const Label: React.FC<{ text: string; w: number; h: number; max: number; skin: Skin; center: boolean; at: number }> = ({ text, w, h, max, skin, center, at }) => {
  const m = text.match(/^([^:]{2,28}):\s+(.+)$/);
  const base: React.CSSProperties = { width: w, textAlign: center ? 'center' : 'left', textWrap: 'balance' as never };
  if (!m) return <div style={{ ...base, ...textCss(skin.label, fit(text, w, h, max, 20, skin.label)) }}><Marked text={text} skin={skin} at={at} /></div>;
  const s1 = fit(m[1], w, h * 0.45, max, 20, skin.label);
  const s2 = Math.min(Math.round(s1 * 0.8), fit(m[2], w, h * 0.52, max, 20, skin.label));
  return (
    <div style={base}>
      <div style={textCss(skin.label, s1)}><Marked text={m[1]} skin={skin} at={at} /></div>
      <div style={{ ...textCss(skin.label, s2), fontWeight: Math.min(600, skin.label.weight ?? 600), opacity: 0.86, marginTop: 4 }}><Marked text={m[2]} skin={skin} at={at} /></div>
    </div>
  );
};

// ---------- numbers ----------
export function parseNumber(line: string) {
  const m = plain(line).match(/^([$₹€£]?)(\d[\d,]*(?:\.\d+)?)\s*(%|x|×|k|K|M|B|°C|crore|lakh|million|billion|trillion|km|kg)?(?=\s|$|[|:–—-])\s*[|:–—-]?\s*(.*)$/);
  if (!m) return null;
  const value = Number(m[2].replace(/,/g, ''));
  if (!Number.isFinite(value)) return null;
  // years and the like are not counted up
  const plainYear = !m[1] && !m[3] && /^(1[5-9]|20)\d\d$/.test(m[2]);
  return { pre: m[1], value, dec: (m[2].split('.')[1] ?? '').length, unit: m[3] ? (m[3].length > 2 ? ` ${m[3]}` : m[3]) : '', rest: m[4], grouped: m[2].includes(','), plainYear };
}

// ---------- layout ----------
export interface Item { x: number; y: number; w: number; h: number; row: boolean; kind: 'item' | 'text'; icon: IconName; text: string; at: number; big?: boolean }
interface Plan { head: { x: number; y: number; w: number; h: number; center: boolean }; items: Item[]; links: LinkProps[]; art?: { x: number; y: number; size: number; icon: IconName }; num?: { x: number; y: number; w: number; h: number; line: string } }

function pickLayout(fx: string, lines: string[], heading: string): LayoutId {
  const num = lines.length && parseNumber(lines[0]);
  if (fx === 'number' && !num) return 'hero';
  if (fx === 'compare' && lines.length < 2) return 'hero';
  if ((fx === 'flow' || fx === 'hub' || fx === 'cards') && lines.length < 2) return 'hero';
  if (fx && fx !== 'auto') return fx as LayoutId;
  if (lines.length === 1 && num) return 'number';
  if (lines.length === 2 && /\bvs\.?\b|\bversus\b/i.test(heading)) return 'compare';
  if (lines.length <= 2) return 'hero';
  if (lines.every((l) => /^(step\b|\d+[.)])/i.test(l))) return 'flow';
  return lines.length >= 5 ? 'hub' : 'cards';
}

export function plan(scene: RenderScene, index: number, style: StyleId, title: string, W: number, H: number, skin: Skin, bigCaptions = false): Plan {
  const parsed = scene.lines.map(splitTag).filter((l) => l.text || l.icon).slice(0, 6);
  const headTag = splitTag(scene.heading);
  const heading = headTag.text;
  const layout = pickLayout(sceneFx(style, scene.fx), parsed.map((l) => l.text), heading);
  const icons = parsed.map((l, i) => l.icon ?? matchIcon(l.text) ?? neutralIcon(index + i));
  const main = headTag.icon ?? parsed.find((l) => l.icon)?.icon ?? matchIcon(heading) ?? matchIcon(parsed.map((l) => l.text).join(' ')) ?? matchIcon(title) ?? neutralIcon(index);
  const tall = H > W * 1.15;
  const phone = W < 1200;
  const mx = phone ? 64 : W < 1700 ? 90 : 120;
  const bottom = phone ? H - (bigCaptions ? 560 : 440) : H - 170; // big captions can take two lines
  const headTop = phone ? 170 : 84;
  const headH = phone ? 270 : tall ? 260 : H > 1300 ? 250 : 180;
  const center = skin.center ?? true;
  const head = { x: mx, y: headTop, w: W - mx * 2, h: headH, center };
  const top = headTop + headH + (phone ? 40 : 30);
  const cw = W - mx * 2;
  const ch = bottom - top;
  const n = parsed.length;
  const at = (i: number) => Math.max(16, beat(scene, i, n, 18));
  const items: Item[] = [];
  const links: LinkProps[] = [];
  const add = (i: number, x: number, y: number, w: number, h: number, row: boolean, kind: Item['kind'] = 'item', big = false) =>
    items.push({ x, y, w, h, row, kind, icon: icons[i], text: parsed[i].text, at: at(i), big });

  const wide = W > H * 1.15;
  if (layout === 'hero' || layout === 'number') {
    const texts = layout === 'number' ? parsed.slice(1) : parsed;
    const off = layout === 'number' ? 1 : 0;
    if (wide) {
      const aw = cw * 0.42;
      const size = Math.min(aw, ch * 0.94);
      const left = index % 2 === 1;
      const ax = left ? mx + (aw - size) / 2 : W - mx - aw + (aw - size) / 2;
      const tx = left ? mx + aw + 60 : mx;
      const tw = cw - aw - 60;
      const art = { x: ax, y: top + (ch - size) / 2, size, icon: main };
      if (layout === 'number') {
        const nh = texts.length ? ch * 0.62 : ch;
        const num = { x: tx, y: top, w: tw, h: nh, line: parsed[0].text };
        texts.slice(0, 2).forEach((_, i) => add(i + off, tx, top + nh + 10 + (i * (ch - nh)) / texts.length, tw, (ch - nh - 10) / Math.min(2, texts.length) - 14, true, 'text'));
        return { head, items, links, art, num };
      }
      if (!n) return { head, items, links, art: { ...art, x: (W - size) / 2 } };
      const gap = 28;
      const bh = Math.min(200, (ch - gap * (n - 1)) / n);
      const y0 = top + (ch - (bh * n + gap * (n - 1))) / 2;
      parsed.forEach((_, i) => add(i, tx, y0 + i * (bh + gap), tw, bh, true, 'text'));
      return { head, items, links, art };
    }
    const size = Math.min(cw * 0.8, ch * (layout === 'number' ? 0.4 : n ? (n > 2 ? 0.42 : 0.54) : 0.86));
    const art = { x: (W - size) / 2, y: n ? top : top + (ch - size) / 2, size, icon: main };
    const y1 = top + size + 36;
    const rest = bottom - y1;
    if (layout === 'number') {
      const nh = texts.length ? rest * 0.62 : rest;
      const num = { x: mx, y: y1, w: cw, h: nh, line: parsed[0].text };
      texts.slice(0, 2).forEach((_, i) => add(i + off, mx, y1 + nh + 12 + (i * (rest - nh)) / texts.length, cw, (rest - nh) / Math.min(2, texts.length) - 20, true, 'text'));
      return { head, items, links, art, num };
    }
    if (n) {
      const gap = 24;
      const bh = Math.min(210, (rest - gap * (n - 1)) / n);
      parsed.forEach((_, i) => add(i, mx, y1 + i * (bh + gap), cw, bh, true, 'text'));
    }
    return { head, items, links, art };
  }

  if (layout === 'compare') {
    const gap = wide ? 150 : 110;
    if (wide) {
      const w = (cw - gap) / 2;
      [0, 1].forEach((i) => add(i, mx + i * (w + gap), top, w, ch, false, 'item', true));
      links.push({ x1: mx + w, y1: top + ch / 2, x2: mx + w + gap, y2: top + ch / 2, at: at(1), arrow: false, i: 0 });
    } else {
      const h = (ch - gap) / 2;
      [0, 1].forEach((i) => add(i, mx, top + i * (h + gap), cw, h, true, 'item', true));
      links.push({ x1: W / 2, y1: top + h, x2: W / 2, y2: top + h + gap, at: at(1), arrow: false, i: 0 });
    }
    return { head, items, links };
  }

  if (layout === 'hub') {
    const cx = W / 2;
    const cy = top + ch / 2;
    const size = Math.min(wide ? cw * 0.26 : cw * 0.4, ch * (wide ? 0.62 : 0.24));
    const art = { x: cx - size / 2, y: cy - size / 2, size, icon: main };
    if (wide) {
      const L = Math.ceil(n / 2);
      const w = (cw - size) / 2 - 90;
      const gap = 26;
      parsed.forEach((_, i) => {
        const left = i < L;
        const k = left ? i : i - L;
        const c = left ? L : n - L;
        const h = Math.min(220, (ch - gap * (c - 1)) / c);
        const y0 = cy - (h * c + gap * (c - 1)) / 2;
        const x = left ? mx : W - mx - w;
        const y = y0 + k * (h + gap);
        add(i, x, y, w, h, true);
        links.push({ x1: cx + (left ? -1 : 1) * size * 0.52, y1: cy + (y + h / 2 - cy) * 0.35, x2: left ? x + w + 6 : x - 6, y2: y + h / 2, at: at(i) - 6, arrow: false, i });
      });
    } else {
      const up = Math.ceil(n / 2);
      const bandH = (ch - size) / 2 - 60;
      parsed.forEach((_, i) => {
        const first = i < up;
        const k = first ? i : i - up;
        const c = first ? up : n - up;
        const gap = 22;
        const w = (cw - gap * (c - 1)) / c;
        const x = mx + k * (w + gap);
        const y = first ? top : bottom - bandH;
        add(i, x, y, w, bandH, false);
        links.push({ x1: cx + (x + w / 2 - cx) * 0.3, y1: cy + (first ? -1 : 1) * size * 0.52, x2: x + w / 2, y2: first ? y + bandH + 4 : y - 4, at: at(i) - 6, arrow: false, i });
      });
    }
    return { head, items, links, art };
  }

  // cards and flow
  const flow = layout === 'flow';
  if (wide) {
    // up to 4 in a row, otherwise two rows
    const rows = n > 4 ? 2 : 1;
    const per = Math.ceil(n / rows);
    const gap = flow ? 96 : 40;
    const vgap = 40;
    const h = (ch - vgap * (rows - 1)) / rows;
    const w = Math.min(rows === 2 ? 9999 : 560, (cw - gap * (per - 1)) / per);
    parsed.forEach((_, i) => {
      const r = Math.floor(i / per);
      const c = i % per;
      const count = r === rows - 1 ? n - per * (rows - 1) : per;
      const x0 = (W - (w * count + gap * (count - 1))) / 2;
      add(i, x0 + c * (w + gap), top + r * (h + vgap), w, h, rows === 2);
      if (flow && i > 0 && c > 0) links.push({ x1: x0 + c * (w + gap) - gap + 8, y1: top + r * (h + vgap) + h / 2, x2: x0 + c * (w + gap) - 8, y2: top + r * (h + vgap) + h / 2, at: at(i) - 8, arrow: true, i });
    });
  } else {
    const gap = flow ? 74 : 28;
    const h = Math.min(330, (ch - gap * (n - 1)) / n);
    const y0 = top + (ch - (h * n + gap * (n - 1))) / 2;
    parsed.forEach((_, i) => {
      const y = y0 + i * (h + gap);
      add(i, mx, y, cw, h, true);
      if (flow && i > 0) links.push({ x1: W / 2, y1: y - gap + 6, x2: W / 2, y2: y - 6, at: at(i) - 8, arrow: true, i });
    });
  }
  return { head, items, links };
}

// ---------- drawing ----------
const ItemBox: React.FC<{ it: Item; i: number; skin: Skin; index: number }> = ({ it, i, skin, index }) => {
  const frame = useCurrentFrame();
  if (frame < it.at) return null;
  const padX = Math.min(44, it.w * 0.08);
  const padY = Math.min(36, it.h * 0.1);
  const iw = it.w - padX * 2;
  const ih = it.h - padY * 2;
  const k = skin.artScale ?? 1;
  let body: React.ReactNode;
  const labelAt = it.at + 6;
  if (it.kind === 'text') {
    body = <Label text={it.text} w={iw} h={ih} max={64} skin={skin} center={false} at={labelAt} />;
  } else if (it.row) {
    const s = Math.min(ih, iw * 0.36) * k;
    body = (
      <>
        <div style={{ width: s, height: s, flex: 'none' }}><skin.Art name={it.icon} size={s} at={it.at} i={i} big={it.big} text={it.text} /></div>
        <Label text={it.text} w={iw - s - 34} h={ih} max={60} skin={skin} center={false} at={labelAt} />
      </>
    );
  } else {
    const lh = Math.min(ih * 0.38, 210);
    const s = Math.min(iw, ih - lh - 20) * k;
    body = (
      <>
        <div style={{ width: s, height: s, flex: 'none' }}><skin.Art name={it.icon} size={s} at={it.at} i={i} big={it.big} text={it.text} /></div>
        <div style={{ height: lh, display: 'grid', placeItems: 'center' }}><Label text={it.text} w={iw} h={lh} max={it.big ? 64 : 54} skin={skin} center at={labelAt} /></div>
      </>
    );
  }
  return (
    <div style={{ position: 'absolute', left: it.x, top: it.y, width: it.w, height: it.h, ...skin.enter(frame - it.at, i) }}>
      <skin.Panel w={it.w} h={it.h} i={i} at={it.at} kind={it.kind} row={it.row} x={it.x} y={it.y} index={index}>
        <div style={{ position: 'relative', width: it.w, height: it.h, padding: `${padY}px ${padX}px`, boxSizing: 'border-box', display: 'flex', flexDirection: it.row || it.kind === 'text' ? 'row' : 'column', alignItems: 'center', justifyContent: it.row || it.kind === 'text' ? 'flex-start' : 'center', gap: it.row ? 34 : 20 }}>{body}</div>
      </skin.Panel>
    </div>
  );
};

const NumberBlock: React.FC<{ n: NonNullable<Plan['num']>; skin: Skin; center: boolean }> = ({ n, skin, center }) => {
  const frame = useCurrentFrame();
  const v = parseNumber(n.line)!;
  const at = 16;
  if (frame < at) return null;
  const c = v.plainYear ? v.value : interpolate(frame, [at, at + 40], [0, v.value], { ...clamp, easing: Easing.out(Easing.cubic) });
  // words like "crore" are set smaller so the figure stays big
  const longUnit = v.unit.length > 2;
  const txt = (x: number) => `${v.pre}${v.grouped ? x.toLocaleString('en-IN', { minimumFractionDigits: v.dec, maximumFractionDigits: v.dec }) : x.toFixed(v.dec)}${longUnit ? '' : v.unit}`;
  const h1 = v.rest ? n.h * 0.6 : n.h;
  const size = fit(txt(v.value) + (longUnit ? '0'.repeat(Math.ceil(v.unit.length * 0.45)) : ''), n.w, h1, 330, 60, { ...skin.number, cw: (skin.number.cw ?? 0.56) + 0.03 });
  return (
    <div style={{ position: 'absolute', left: n.x, top: n.y, width: n.w, height: n.h, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: center ? 'center' : 'flex-start', ...skin.enter(frame - at, 0) }}>
      <div style={{ ...textCss(skin.number, size), whiteSpace: 'nowrap', lineHeight: 1.05, fontVariantNumeric: 'tabular-nums lining-nums' }}>{txt(c)}{longUnit && <span style={{ fontSize: '0.45em', letterSpacing: 0 }}>{v.unit}</span>}</div>
      {v.rest && <Label text={v.rest} w={n.w} h={n.h - h1} max={66} skin={{ ...skin, label: { ...skin.label, color: skin.head.color, ...skin.loose } }} center={center} at={at + 10} />}
    </div>
  );
};

const HeadBlock: React.FC<{ text: string; box: Plan['head']; tag?: string; skin: Skin }> = ({ text, box, tag, skin }) => {
  const frame = useCurrentFrame();
  const tagH = tag ? 74 : 0;
  const size = fit(text, box.w * 0.96, box.h - tagH, box.w < 1000 ? 112 : 100, 36, skin.head);
  return (
    <div style={{ position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: box.center ? 'center' : 'flex-start', textAlign: box.center ? 'center' : 'left' }}>
      {tag && <div style={{ fontSize: 30, lineHeight: 1.2, marginBottom: 14, whiteSpace: 'nowrap', ...skin.tag, opacity: ramp(frame, 2, 8) }}>{tag}</div>}
      {skin.Heading ? <skin.Heading text={text} size={size} center={box.center} look={skin.head} /> : (
        <div style={{ ...textCss(skin.head, size), textWrap: 'balance' as never, ...skin.enter(frame, 0) }}><Marked text={text} skin={skin} at={10} /></div>
      )}
    </div>
  );
};

/** Runs children on held frames, so everything inside moves like stop motion. */
const Held: React.FC<{ hold?: number; children: React.ReactNode }> = ({ hold, children }) => {
  const frame = useCurrentFrame();
  return hold ? <Freeze frame={Math.floor(Math.floor(frame / hold) * hold)}>{children}</Freeze> : <>{children}</>;
};

const Wiped: React.FC<{ skin: Skin; dur: number; index: number; last: boolean; on: boolean; W: number; H: number }> = ({ skin, dur, index, last, on, W, H }) => {
  const frame = useCurrentFrame();
  if (!skin.Wipe || !on) return null;
  const a = 1 - interpolate(frame, [0, 13], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const b = last ? 0 : interpolate(frame, [dur - 11, dur - 1], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
  return (
    <>
      {a > 0 && index >= 0 && <skin.Wipe p={a} dir="in" index={index} W={W} H={H} />}
      {b > 0 && <skin.Wipe p={b} dir="out" index={index + 1} W={W} H={H} />}
    </>
  );
};

const Scene: React.FC<{ scene: RenderScene; index: number; p: VideoProps; skin: Skin }> = ({ scene, index, p, skin }) => {
  const { width: W, height: H } = useVideoConfig();
  const big = p.captions === 'bold' && W < 1200;
  const pl = plan(scene, index, p.style, p.title, W, H, skin, big);
  const dur = scene.durationInFrames;
  const bg = { index, dur, W, H };
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <Held hold={skin.hold}>
        <Stage skin={skin} bg={bg}>
          {pl.links.map((l, i) => <LinkGate key={i} l={l} skin={skin} />)}
          <HeadBlock text={splitTag(scene.heading).text} box={pl.head} tag={scene.say?.trim() || undefined} skin={skin} />
          {pl.art && <BigArt a={pl.art} skin={skin} index={index} text={pl.num?.line} />}
          {pl.num && <NumberBlock n={pl.num} skin={skin} center={W < H * 1.15} />}
          {pl.items.map((it, i) => <ItemBox key={i} it={it} i={i} skin={skin} index={index} />)}
        </Stage>
        {skin.Over && <skin.Over {...bg} />}
        <Wiped skin={skin} dur={dur} index={index} last={index === p.scenes.length - 1} on={!p.transition || p.transition === 'cut'} W={W} H={H} />
      </Held>
      <Captions scene={scene} vertical={W < 1200} pale={skin.pale} bottom={big ? 260 : undefined} />
    </AbsoluteFill>
  );
};

const Stage: React.FC<{ skin: Skin; bg: BgProps; children: React.ReactNode }> = ({ skin, bg, children }) => {
  const frame = useCurrentFrame();
  const t = Math.min(1, frame / Math.max(1, bg.dur));
  return (
    <>
      <skin.Bg {...bg} />
      <AbsoluteFill style={{ transform: skin.camera?.(t, bg.index) }}>{children}</AbsoluteFill>
    </>
  );
};
const LinkGate: React.FC<{ l: LinkProps; skin: Skin }> = ({ l, skin }) => (useCurrentFrame() < l.at ? null : <skin.Link {...l} />);
const BigArt: React.FC<{ a: NonNullable<Plan['art']>; skin: Skin; index: number; text?: string }> = ({ a, skin, index, text }) => {
  const frame = useCurrentFrame();
  const s = a.size * 0.94;
  return (
    <div style={{ position: 'absolute', left: a.x + a.size * 0.03, top: a.y + a.size * 0.03, width: s, height: s, ...skin.enter(Math.max(0, frame - 6), index) }}>
      <skin.Art name={a.icon} size={s} at={6} i={index} big solo text={text} />
    </div>
  );
};

const Title: React.FC<{ p: VideoProps; skin: Skin }> = ({ p, skin }) => {
  const { width: W, height: H } = useVideoConfig();
  const bg = { index: -1, dur: TITLE_FRAMES, W, H, title: true };
  const t = splitTag(p.title);
  const icon = t.icon ?? matchIcon(t.text) ?? p.scenes.map((s) => splitTag(s.heading).icon ?? splitTag(s.lines[0] ?? '').icon).find(Boolean) ?? 'bulb';
  const size = Math.min(W * 0.5, H * 0.4);
  const top = W < 1200 ? H * 0.2 : H * 0.1;
  return (
    <Held hold={skin.hold}>
      <Stage skin={skin} bg={bg}>
        <BigArt a={{ x: (W - size) / 2, y: top, size, icon }} skin={skin} index={0} />
        <HeadBlock text={t.text} box={{ x: W * 0.07, y: top + size + 30, w: W * 0.86, h: H * 0.32, center: true }} skin={skin} />
      </Stage>
      {skin.Over && <skin.Over {...bg} />}
      <Wiped skin={skin} dur={TITLE_FRAMES} index={-1} last={false} on={!p.transition || p.transition === 'cut'} W={W} H={H} />
    </Held>
  );
};

/** A complete video style from a skin. */
export const illustrated = (skin: Skin): React.FC<VideoProps> => {
  const Engine: React.FC<VideoProps> = (p) => (
    <SceneTrack p={p} bg="#111" title={<Title p={p} skin={skin} />} render={(s, i) => <Scene scene={s} index={i} p={p} skin={skin} />} />
  );
  return Engine;
};

// ---------- helpers for skins ----------
export const Svg: React.FC<{ size: number; children: React.ReactNode; style?: React.CSSProperties; pad?: number }> = ({ size, children, style, pad = 4 }) => (
  <svg width={size} height={size} viewBox={`${-pad} ${-pad} ${100 + pad * 2} ${100 + pad * 2}`} style={{ display: 'block', overflow: 'visible', ...style }}>{children}</svg>
);
/** Full-frame SVG in pixels. */
export const Full: React.FC<{ W: number; H: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ W, H, children, style }) => (
  <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', ...style }}>{children}</svg>
);
/** Overshooting 0 to 1 spring, cheap and predictable. */
export const bounce = (t: number, d = 16, k = 1.9) => {
  const x = Math.max(0, Math.min(1, t / d)) - 1;
  return 1 + (k + 1) * x * x * x + k * x * x;
};
export const smooth = (t: number, d = 14) => {
  const x = Math.max(0, Math.min(1, t / d));
  return 1 - Math.pow(1 - x, 3);
};
/** Ids for SVG defs must be unique per element on the page. */
export const useDefId = () => `d${React.useId().replace(/[^a-zA-Z0-9]/g, '')}`;
/** End points for an arrow head at (x2, y2). */
export function headPath(l: LinkProps, s = 20) {
  const a = Math.atan2(l.y2 - l.y1, l.x2 - l.x1);
  const q = (b: number) => `${l.x2 + Math.cos(a + b) * s} ${l.y2 + Math.sin(a + b) * s}`;
  return `M${q(2.5)}L${l.x2} ${l.y2}L${q(-2.5)}`;
}
/** Filter region around a connector; a straight line has no height of its own to measure from. */
export const linkBox = (l: LinkProps, m = 70) => ({ x: Math.min(l.x1, l.x2) - m, y: Math.min(l.y1, l.y2) - m, width: Math.abs(l.x2 - l.x1) + m * 2, height: Math.abs(l.y2 - l.y1) + m * 2 });
export const mid = (l: LinkProps) => ({ x: (l.x1 + l.x2) / 2, y: (l.y1 + l.y2) / 2 });
