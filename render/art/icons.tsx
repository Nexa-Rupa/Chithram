// Picture library for the illustrated styles. Every picture is a few simple shapes in a
// 100x100 box, tagged with a tone, so each style can paint it in its own material.
import React from 'react';
import type { IconName } from '../../shared/icons.ts';

/** a = main, b = second colour, c = accent, d = dark detail, w = light detail. */
export type Tone = 'a' | 'b' | 'c' | 'd' | 'w';
export type Tones = Record<Tone, string>;
/** `s` = stroke width for parts that are lines rather than filled shapes. */
export interface Part { t: Tone; d: string; s?: number }

const C = (t: Tone, x: number, y: number, r: number, ry = r): Part => ({ t, d: `M${x - r} ${y}a${r} ${ry} 0 1 0 ${2 * r} 0a${r} ${ry} 0 1 0 ${-2 * r} 0Z` });
const R = (t: Tone, x: number, y: number, w: number, h: number, r = 0): Part => ({
  t,
  d: r ? `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z` : `M${x} ${y}h${w}v${h}h${-w}Z`,
});
const P = (t: Tone, d: string): Part => ({ t, d });
const L = (t: Tone, d: string, s = 5): Part => ({ t, d, s });
const rays = (cx: number, cy: number, r1: number, r2: number, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const q = (r: number) => `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
    return `M${q(r1)}L${q(r2)}`;
  }).join('');
const star = (cx: number, cy: number, r: number, inner: number, n = 5) =>
  `M${Array.from({ length: n * 2 }, (_, i) => {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    const q = i % 2 ? inner : r;
    return `${(cx + Math.cos(a) * q).toFixed(1)} ${(cy + Math.sin(a) * q).toFixed(1)}`;
  }).join('L')}Z`;
const gear = (cx: number, cy: number, r: number, n = 8) =>
  `M${Array.from({ length: n * 4 }, (_, i) => {
    const a = ((i - 0.5) / (n * 4)) * Math.PI * 2;
    const q = i % 4 < 2 ? r : r * 0.76;
    return `${(cx + Math.cos(a) * q).toFixed(1)} ${(cy + Math.sin(a) * q).toFixed(1)}`;
  }).join('L')}Z`;
const CLOUD = 'M26 70a16 16 0 0 1 0-32a22 22 0 0 1 42-7a20 20 0 0 1 8 39Z';

export const ICONS = {
  sun: [L('b', rays(50, 50, 33, 45, 12), 5), C('a', 50, 50, 25)],
  moon: [P('a', 'M62 10a42 42 0 1 0 28 58a34 34 0 0 1-28-58Z'), C('b', 36, 52, 5), C('b', 48, 72, 4)],
  star: [P('a', star(50, 53, 44, 19))],
  cloud: [P('a', CLOUD)],
  rain: [P('a', 'M26 56a16 16 0 0 1 0-32a22 22 0 0 1 42-7a20 20 0 0 1 8 39Z'), L('b', 'M30 68L24 84M50 68L44 88M70 68L64 84', 5)],
  drop: [P('a', 'M50 6C64 30 80 46 80 64a30 30 0 0 1-60 0C20 46 36 30 50 6Z'), L('w', 'M34 66a16 16 0 0 0 14 15', 5)],
  leaf: [P('a', 'M12 86C4 40 34 10 90 10C92 62 62 92 12 86Z'), L('d', 'M14 86L66 34M36 64V42M50 50H70', 4)],
  tree: [R('b', 43, 62, 14, 32, 2), C('a', 50, 36, 28), C('a', 30, 50, 18), C('a', 70, 50, 18)],
  flower: [L('b', 'M50 50V94M50 80C36 80 30 72 28 64', 5), C('a', 50, 18, 14), C('a', 68, 32, 14), C('a', 61, 52, 14), C('a', 39, 52, 14), C('a', 32, 32, 14), C('c', 50, 37, 11)],
  sprout: [P('b', 'M18 74h64l-8 20H26Z'), L('a', 'M50 74V42', 6), P('a', 'M50 46C48 22 32 14 12 16C14 38 28 48 50 46Z'), P('a', 'M50 38C54 16 70 8 88 10C86 32 72 42 50 38Z')],
  fire: [P('a', 'M52 4C56 26 82 36 80 64a30 30 0 0 1-60 0C20 48 32 42 34 26C42 30 44 36 45 42C52 32 54 18 52 4Z'), P('c', 'M51 48C54 60 65 64 64 77a14 14 0 0 1-28 0C36 67 46 62 51 48Z')],
  bolt: [P('a', 'M60 4L18 56H46L36 96L82 40H54Z')],
  earth: [C('a', 50, 50, 42), P('b', 'M22 26C34 16 48 18 50 26C48 36 38 34 36 44C32 54 20 50 12 44C13 36 17 30 22 26Z'), P('b', 'M58 48C70 42 82 46 88 54C86 68 76 80 66 84C60 76 64 66 56 60C52 56 53 51 58 48Z')],
  mountain: [P('b', 'M44 88L70 34L98 88Z'), P('a', 'M2 88L38 16L74 88Z'), P('w', 'M38 16L52 44L43 40L37 47L30 40L25 42Z')],
  wave: [P('a', 'M4 88V60C20 60 22 30 48 26C72 23 84 40 78 54C74 44 62 42 58 52C54 66 74 72 96 70V88Z'), L('w', 'M16 74C30 74 32 50 46 42', 4)],
  rocket: [P('c', 'M40 74L50 98L60 74Z'), P('b', 'M32 50L16 72V82L34 72ZM68 50L84 72V82L66 72Z'), P('a', 'M50 4C68 20 70 46 64 76H36C30 46 32 20 50 4Z'), C('w', 50, 38, 9), C('d', 50, 38, 5)],
  planet: [C('a', 50, 50, 28), P('d', 'M27 42h46v5H25ZM24 56h52v4H27Z'), L('b', 'M22 60C-8 78 6 84 50 62C94 40 104 22 74 36', 6)],
  atom: [L('a', 'M8 50a42 16 0 1 0 84 0a42 16 0 1 0-84 0M29 13.6a16 42 -30 0 0 42 72.8a16 42 -30 0 0-42-72.8M71 13.6a16 42 30 0 1-42 72.8a16 42 30 0 1 42-72.8', 4), C('c', 50, 50, 9), C('b', 92, 50, 5), C('b', 29, 14, 5), C('b', 29, 86, 5)],
  flask: [P('w', 'M38 10H62V38L86 82a8 8 0 0 1-7 12H21a8 8 0 0 1-7-12L38 38Z'), P('a', 'M27 60H73L86 82a8 8 0 0 1-7 12H21a8 8 0 0 1-7-12Z'), R('b', 33, 5, 34, 8, 3), C('w', 42, 74, 5), C('w', 58, 82, 4)],
  magnet: [P('a', 'M14 34V54a36 36 0 0 0 72 0V34H64V54a14 14 0 0 1-28 0V34Z'), R('d', 14, 14, 22, 20), R('d', 64, 14, 22, 20)],
  microscope: [R('d', 16, 86, 68, 8, 3), L('b', 'M58 30C84 38 84 72 62 86', 8), R('b', 24, 68, 40, 7, 2), P('a', 'M30 12L48 6L62 48L44 54Z'), P('d', 'M44 54L58 49L61 60L49 64Z')],
  heart: [P('a', 'M50 92C16 66 4 48 8 30C13 10 40 6 50 28C60 6 87 10 92 30C96 48 84 66 50 92Z')],
  brain: [P('a', 'M47 14C36 4 22 14 23 24C8 26 6 44 14 50C4 60 12 78 26 76C28 92 44 94 48 84Z'), P('b', 'M53 14C64 4 78 14 77 24C92 26 94 44 86 50C96 60 88 78 74 76C72 92 56 94 52 84Z'), L('d', 'M36 28C30 34 36 42 42 40M26 56C34 54 38 60 36 68M64 28C70 34 64 42 58 40M74 56C66 54 62 60 64 68', 3.5)],
  eye: [P('w', 'M4 50C22 18 78 18 96 50C78 82 22 82 4 50Z'), C('a', 50, 50, 20), C('d', 50, 50, 10), C('w', 56, 44, 4)],
  hand: [P('a', 'M30 94C20 80 12 66 8 54C14 48 20 52 26 62V20a6 6 0 0 1 12 0V12a6 6 0 0 1 12 0V14a6 6 0 0 1 12 0V24a6 6 0 0 1 12 0V66C74 80 70 88 66 94Z')],
  person: [P('a', 'M16 94C16 68 32 58 50 58C68 58 84 68 84 94Z'), C('b', 50, 32, 21), P('d', 'M28 32C26 4 74 4 72 32C64 22 44 26 28 32Z')],
  people: [P('b', 'M2 88C2 66 14 58 28 58C42 58 50 66 50 88ZM50 88C50 66 58 58 72 58C86 58 98 66 98 88Z'), C('w', 28, 40, 14), C('w', 72, 40, 14), P('a', 'M24 96C24 70 36 60 50 60C64 60 76 70 76 96Z'), C('c', 50, 40, 17)],
  house: [R('b', 18, 46, 64, 48), P('a', 'M4 50L50 8L96 50L88 56H12Z'), R('d', 42, 66, 17, 28), R('w', 24, 62, 12, 12), R('w', 65, 62, 12, 12)],
  factory: [R('d', 70, 14, 13, 50), P('a', 'M6 94V50L30 34V50L54 34V50L78 34V50H94V94Z'), R('w', 16, 64, 14, 12), R('w', 42, 64, 14, 12), R('w', 68, 64, 14, 12), C('w', 84, 10, 6), C('w', 93, 6, 4)],
  shop: [R('w', 12, 40, 76, 54), P('a', 'M10 12H90L98 40H2Z'), P('c', 'M30 12H50V40H26ZM70 12H90L98 40H74Z'), R('d', 56, 56, 22, 38), R('b', 20, 56, 28, 22)],
  city: [R('b', 6, 40, 26, 54), R('a', 34, 10, 32, 84), R('b', 68, 30, 26, 64), P('w', 'M41 20h6v8h-6zM53 20h6v8h-6zM41 36h6v8h-6zM53 36h6v8h-6zM41 52h6v8h-6zM53 52h6v8h-6zM13 50h5v8h-5zM22 50h5v8h-5zM13 66h5v8h-5zM22 66h5v8h-5zM75 42h5v8h-5zM84 42h5v8h-5zM75 58h5v8h-5zM84 58h5v8h-5z'), R('d', 44, 76, 12, 18)],
  car: [P('a', 'M4 72V54L20 48L32 28H66L82 48L96 54V72Z'), P('w', 'M28 48L37 34H47V48ZM53 34H63L73 48H53Z'), C('d', 26, 72, 12), C('d', 74, 72, 12), C('w', 26, 72, 5), C('w', 74, 72, 5)],
  train: [R('a', 20, 8, 60, 68, 12), R('w', 28, 20, 44, 24, 4), C('c', 34, 60, 6), C('c', 66, 60, 6), L('d', 'M34 76L22 94M66 76L78 94M28 86H72', 5)],
  plane: [P('a', 'M44 8C46 2 54 2 56 8V36L96 62V72L56 60V80L68 90V96L50 91L32 96V90L44 80V60L4 72V62L44 36Z')],
  ship: [R('w', 32, 30, 36, 28), R('c', 46, 10, 12, 20), P('a', 'M6 56H94L80 86H20Z'), C('w', 34, 70, 4), C('w', 50, 70, 4), C('w', 66, 70, 4), L('b', 'M4 94C16 86 22 100 34 94C46 86 54 100 66 94C78 86 86 100 96 94', 5)],
  bicycle: [L('d', 'M6 66a18 18 0 1 0 36 0a18 18 0 1 0-36 0M58 66a18 18 0 1 0 36 0a18 18 0 1 0-36 0', 5), L('a', 'M24 66L38 36H66L50 66H24M38 36L50 66M66 36L76 66M62 24H72L66 36M30 30H44', 5)],
  phone: [R('d', 26, 4, 48, 92, 9), R('w', 31, 14, 38, 66, 2), R('a', 36, 20, 28, 20, 3), R('b', 36, 46, 28, 6, 2), R('b', 36, 57, 18, 6, 2), C('w', 50, 88, 4)],
  laptop: [R('d', 14, 16, 72, 54, 5), R('w', 20, 22, 60, 42), R('a', 26, 28, 24, 30, 2), R('b', 55, 28, 19, 6), R('b', 55, 40, 19, 6), R('b', 55, 52, 12, 6), P('a', 'M4 74H96L90 86H10Z')],
  server: [R('a', 16, 8, 68, 24, 4), R('a', 16, 38, 68, 24, 4), R('a', 16, 68, 68, 24, 4), C('c', 28, 20, 4), C('c', 28, 50, 4), C('c', 28, 80, 4), L('w', 'M44 20H74M44 50H74M44 80H74', 5)],
  database: [P('a', 'M14 20V80C14 98 86 98 86 80V20Z'), C('b', 50, 20, 36, 13), L('w', 'M14 42C14 58 86 58 86 42M14 62C14 78 86 78 86 62', 4)],
  chip: [L('b', 'M34 6V20M50 6V20M66 6V20M34 80V94M50 80V94M66 80V94M6 34H20M6 50H20M6 66H20M80 34H94M80 50H94M80 66H94', 5), R('a', 18, 18, 64, 64, 6), R('d', 34, 34, 32, 32, 3)],
  network: [L('d', 'M50 50L18 20M50 50L84 24M50 50L20 82M50 50L82 80', 5), C('a', 50, 50, 17), C('b', 18, 20, 11), C('b', 84, 24, 11), C('b', 20, 82, 11), C('b', 82, 80, 11)],
  robot: [L('d', 'M50 22V8', 5), C('c', 50, 8, 6), R('a', 16, 22, 68, 54, 12), R('w', 26, 34, 48, 26, 10), C('d', 40, 47, 6), C('d', 60, 47, 6), R('b', 4, 40, 9, 20, 3), R('b', 87, 40, 9, 20, 3), R('b', 34, 80, 32, 14, 4)],
  lock: [L('d', 'M28 46V32a22 22 0 0 1 44 0V46', 9), R('a', 16, 44, 68, 50, 8), C('d', 50, 64, 7), R('d', 47, 66, 6, 16)],
  key: [L('a', 'M42 58L88 12M72 28L86 42M60 40L70 50', 9), C('a', 28, 72, 22), C('w', 28, 72, 9)],
  shield: [P('a', 'M50 4L90 18V48C90 72 72 88 50 96C28 88 10 72 10 48V18Z'), L('w', 'M30 50L45 65L72 34', 9)],
  mail: [R('a', 6, 20, 88, 62, 6), L('w', 'M10 26L50 58L90 26', 5)],
  chat: [P('a', 'M14 10H86a8 8 0 0 1 8 8V62a8 8 0 0 1-8 8H46L26 92V70H14a8 8 0 0 1-8-8V18a8 8 0 0 1 8-8Z'), C('w', 30, 40, 6), C('w', 50, 40, 6), C('w', 70, 40, 6)],
  search: [L('d', 'M64 64L90 90', 12), C('a', 42, 42, 34), C('w', 42, 42, 23)],
  gear: [P('a', gear(50, 50, 46)), C('w', 50, 50, 15)],
  wrench: [P('a', 'M88 24L74 38L62 26L76 12C62 4 44 14 46 34L10 70a14 14 0 0 0 20 20L66 54C86 56 96 38 88 24Z'), C('w', 20, 80, 5)],
  book: [P('a', 'M50 22C36 10 18 10 4 14V82C18 78 36 78 50 90C64 78 82 78 96 82V14C82 10 64 10 50 22Z'), L('w', 'M50 24V86M16 30C26 28 34 30 40 34M16 46C26 44 34 46 40 50M84 30C74 28 66 30 60 34M84 46C74 44 66 46 60 50', 4)],
  pencil: [P('a', 'M66 12L88 34L34 88L12 66Z'), P('c', 'M66 12L74 4a8 8 0 0 1 11 0L96 15a8 8 0 0 1 0 11L88 34Z'), P('w', 'M12 66L34 88L4 96Z'), P('d', 'M8 81L19 92L4 96Z')],
  paper: [P('w', 'M18 4H62L84 26V96H18Z'), P('b', 'M62 4L84 26H62Z'), L('a', 'M30 42H72M30 56H72M30 70H72M30 84H54', 5)],
  bulb: [P('a', 'M50 4a32 32 0 0 1 18 58C64 66 64 70 64 74H36C36 70 36 66 32 62A32 32 0 0 1 50 4Z'), R('d', 36, 77, 28, 7, 2), R('d', 40, 87, 20, 7, 3), L('w', 'M36 34a15 15 0 0 1 12-14', 5)],
  clock: [C('a', 50, 50, 44), C('w', 50, 50, 34), L('d', 'M50 28V50L66 60', 6)],
  hourglass: [P('w', 'M22 12H78C78 36 58 42 58 50C58 58 78 64 78 88H22C22 64 42 58 42 50C42 42 22 36 22 12Z'), P('a', 'M31 28H69C64 38 54 42 50 48C46 42 36 38 31 28ZM28 86C32 72 44 68 50 66C56 68 68 72 72 86Z'), R('d', 16, 5, 68, 8, 3), R('d', 16, 87, 68, 8, 3)],
  calendar: [R('w', 8, 16, 84, 78, 6), P('a', 'M8 40V22a6 6 0 0 1 6-6H86a6 6 0 0 1 6 6V40Z'), L('d', 'M30 6V26M70 6V26', 7), P('b', 'M22 50h12v12h-12zM44 50h12v12h-12zM66 50h12v12h-12zM22 70h12v12h-12zM44 70h12v12h-12z')],
  coin: [C('a', 50, 50, 44), C('b', 50, 50, 33), P('w', star(50, 52, 22, 10))],
  money: [R('a', 4, 24, 92, 54, 4), R('w', 11, 31, 78, 40, 2), C('b', 50, 51, 14), C('a', 22, 51, 4), C('a', 78, 51, 4)],
  cart: [L('d', 'M2 12H18L32 66H82', 6), P('a', 'M20 24H94L84 58H30Z'), C('d', 38, 82, 8), C('d', 74, 82, 8)],
  box: [P('a', 'M50 6L92 26V74L50 96L8 74V26Z'), P('b', 'M50 6L92 26L50 47L8 26Z'), L('d', 'M50 47V96M29 16L71 37V52', 4)],
  chart: [R('b', 12, 56, 18, 34), R('a', 41, 36, 18, 54), R('c', 70, 12, 18, 78), L('d', 'M4 94H96', 5)],
  growth: [L('d', 'M8 6V92H96', 5), L('a', 'M18 76L40 52L56 64L86 24', 8), P('a', 'M92 14L90 40L68 20Z')],
  target: [C('a', 50, 50, 44), C('w', 50, 50, 31), C('a', 50, 50, 18), C('w', 50, 50, 6)],
  flag: [L('d', 'M20 4V96', 6), P('a', 'M23 10H88L74 32L88 54H23Z')],
  trophy: [L('b', 'M26 18H8C8 38 16 46 30 46M74 18H92C92 38 84 46 70 46', 6), P('a', 'M24 8H76V34C76 54 64 62 50 62C36 62 24 54 24 34Z'), R('a', 45, 60, 10, 18), R('d', 28, 78, 44, 14, 3)],
  apple: [P('a', 'M50 30C38 18 10 22 10 52C10 76 28 96 40 94C46 93 47 91 50 91C53 91 54 93 60 94C72 96 90 76 90 52C90 22 62 18 50 30Z'), L('d', 'M50 30C50 20 52 14 56 8', 5), P('b', 'M56 20C62 6 74 4 84 6C82 18 72 24 56 20Z')],
  cup: [L('b', 'M72 40H84a10 10 0 0 1 0 28H72', 7), P('a', 'M12 32H76V68a22 22 0 0 1-22 22H34a22 22 0 0 1-22-22Z'), L('d', 'M30 22C26 16 34 12 30 4M46 22C42 16 50 12 46 4M62 22C58 16 66 12 62 4', 4)],
  bread: [P('b', 'M12 90V50C0 40 4 16 28 16H72C96 16 100 40 88 50V90Z'), P('a', 'M20 82V46C10 38 14 24 28 24H72C86 24 90 38 80 46V82Z')],
  fish: [P('b', 'M66 50L96 24V76Z'), P('a', 'M4 50C20 18 58 18 76 50C58 82 20 82 4 50Z'), C('w', 24, 44, 6), C('d', 24, 44, 3), L('d', 'M40 34C48 44 48 56 40 66', 4)],
  cat: [P('a', 'M14 8L36 24H64L86 8V56C86 80 70 94 50 94C30 94 14 80 14 56Z'), C('w', 34, 52, 8), C('w', 66, 52, 8), C('d', 34, 52, 4), C('d', 66, 52, 4), P('c', 'M44 66H56L50 74Z'), L('d', 'M50 74V80M4 62L24 66M4 78L24 74M96 62L76 66M96 78L76 74', 3)],
  bird: [P('b', 'M60 50L96 40L74 70Z'), P('a', 'M8 38C10 14 40 10 48 32C56 50 76 48 82 58C76 86 36 94 22 66C18 56 18 48 18 44L4 44Z'), C('d', 28, 32, 4), P('b', 'M38 52C52 54 60 62 66 74C50 78 38 70 38 52Z')],
  bacteria: [L('b', rays(50, 50, 32, 46, 10), 5), C('a', 50, 50, 33), C('b', 38, 42, 8), C('b', 60, 58, 10), C('b', 60, 34, 5), C('w', 38, 64, 5)],
  dna: [L('a', 'M24 4C24 36 76 32 76 52C76 72 24 66 24 96', 7), L('b', 'M76 4C76 36 24 32 24 52C24 72 76 66 76 96', 7), L('d', 'M28 14H72M34 24H66M28 44H72M28 58H72M34 76H66M28 88H72', 4)],
  pill: [P('a', 'M10 90a22 22 0 0 1 0-31L34 35L65 66L41 90a22 22 0 0 1-31 0Z'), P('w', 'M34 35L59 10a22 22 0 0 1 31 31L65 66Z')],
  thermometer: [P('w', 'M38 14a12 12 0 0 1 24 0V56a22 22 0 1 1-24 0Z'), C('a', 50, 74, 14), R('a', 46, 30, 8, 38), L('d', 'M68 20H80M68 32H76M68 44H80', 4)],
  battery: [R('d', 6, 26, 80, 48, 7), R('w', 13, 33, 66, 34, 2), R('d', 86, 40, 9, 20, 2), R('a', 17, 37, 16, 26), R('a', 37, 37, 16, 26), R('b', 57, 37, 16, 26)],
  plug: [L('d', 'M36 4V28M64 4V28M50 70V98', 8), P('a', 'M20 28H80V44C80 60 68 72 50 72C32 72 20 60 20 44Z')],
  camera: [P('b', 'M32 24L40 10H60L68 24Z'), R('a', 4, 22, 92, 64, 8), C('w', 50, 54, 24), C('d', 50, 54, 15), C('c', 82, 36, 5)],
  play: [R('a', 4, 16, 92, 68, 14), P('w', 'M40 34L68 50L40 66Z')],
  music: [L('a', 'M34 76V18L84 8V66', 8), C('a', 24, 78, 14, 11), C('a', 74, 68, 14, 11)],
  megaphone: [P('a', 'M10 38H36L82 10V82L36 56H10Z'), P('b', 'M18 56H34L42 88H26Z'), L('c', 'M90 36C96 42 96 52 90 58', 5)],
  handshake: [P('b', 'M2 30L24 22L40 40L26 66L2 62Z'), P('a', 'M98 30L76 22L52 24L34 42C38 52 48 50 56 42L82 66L98 62Z'), L('d', 'M34 66L44 76M46 60L58 74M58 54L70 68', 6)],
  scales: [L('d', 'M50 8V88M28 92H72M14 24H86M14 24L4 56M14 24L26 56M86 24L74 56M86 24L96 56', 4), P('a', 'M0 56H30C30 74 0 74 0 56ZM70 56H100C100 74 70 74 70 56Z')],
  door: [R('d', 18, 4, 64, 92), R('a', 25, 11, 50, 85), C('w', 65, 55, 5)],
  map: [P('w', 'M4 20L34 8L66 20L96 8V80L66 92L34 80L4 92Z'), P('b', 'M34 8L66 20V92L34 80Z'), P('a', 'M50 18a16 16 0 0 1 16 16C66 48 50 62 50 62C50 62 34 48 34 34A16 16 0 0 1 50 18Z'), C('w', 50, 34, 6)],
  recycle: [L('a', 'M20 44a32 32 0 0 1 54-14M80 56a32 32 0 0 1-54 14', 9), P('a', 'M84 12V42H56ZM16 88V58H44Z')],
  question: [C('a', 50, 50, 44), L('w', 'M36 38a14 14 0 1 1 20 13C51 54 50 57 50 62', 8), C('w', 50, 75, 5)],
  check: [C('a', 50, 50, 44), L('w', 'M28 52L44 68L74 34', 10)],
  cross: [C('a', 50, 50, 44), L('w', 'M32 32L68 68M68 32L32 68', 10)],
} satisfies Record<IconName, Part[]>;

export type { IconName };

// ---------- natural colours ----------
export type Hue = 'r' | 'o' | 'y' | 'g' | 'b' | 'p';
export type Hues = Record<Hue, string>;
/** Colours people expect, for the main, second and accent tones: leaves are green, water is blue. */
const NATURAL: Partial<Record<IconName, string>> = {
  sun: 'yo', moon: 'yo', star: 'y', cloud: 'b', rain: 'bb', drop: 'b', leaf: 'g', tree: 'go', flower: 'pgy', sprout: 'go', fire: 'oyy', bolt: 'y',
  earth: 'bg', mountain: 'gb', wave: 'b', rocket: 'rbo', planet: 'oy', magnet: 'r', heart: 'r', person: 'bo', people: 'bgo', house: 'ry', shop: 'oby',
  car: 'r', train: 'b', plane: 'b', ship: 'rby', lock: 'y', key: 'y', shield: 'b', bulb: 'y', hourglass: 'y', coin: 'yo', money: 'gy', cart: 'o',
  box: 'oy', chart: 'bgo', growth: 'g', target: 'r', trophy: 'yo', apple: 'rg', cup: 'ro', bread: 'yo', fish: 'ob', cat: 'oyr', bird: 'by', bacteria: 'gy',
  pill: 'r', thermometer: 'r', battery: 'gg', recycle: 'g', check: 'g', cross: 'r', map: 'rg', music: 'p', brain: 'pr', eye: 'b', hand: 'o', pencil: 'yr', atom: 'bor',
};
export const mainHue = (name: IconName) => NATURAL[name]?.[0] as Hue | undefined;
/** `base` with the tones that have a natural colour replaced. */
export function natural(name: IconName, hues: Hues, base: Tones): Tones {
  const [a, b, c] = [...(NATURAL[name] ?? '')] as Hue[];
  return { ...base, a: a ? hues[a] : base.a, b: b ? hues[b] : base.b, c: c ? hues[c] : base.c };
}
/** Darkens a #rrggbb colour. */
export const shade = (hex: string, k = 0.72) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;

export const iconParts = (n: IconName): Part[] => ICONS[n];
const isIcon = (n: string): n is IconName => Object.prototype.hasOwnProperty.call(ICONS, n);

// Words that suggest a picture when the script does not name one. Earlier entries win.
const WORDS: [IconName, string][] = [
  ['sprout', 'plant plants seed seeds grow grows growing sprout crop crops farm farmer farming soil'],
  ['leaf', 'leaf leaves chlorophyll photosynthesis nature green eco'],
  ['tree', 'tree trees forest wood oxygen'],
  ['flower', 'flower flowers bee bees pollen honey garden'],
  ['sun', 'sun sunlight sunny solar daylight summer light sunrise sunset'],
  ['moon', 'moon night sleep sleeping lunar dream dreams'],
  ['rain', 'rain rains monsoon storm weather'],
  ['cloud', 'cloud clouds sky air vapour vapor evaporation steam gas fog'],
  ['wave', 'sea ocean wave waves tide tides river flood'],
  ['drop', 'water drop drops liquid blood oil sweat sugar'],
  ['fire', 'fire hot heat burn burns flame fuel cook cooking'],
  ['thermometer', 'temperature fever cold warm warming freezing ice degrees'],
  ['battery', 'battery batteries charge charging power'],
  ['plug', 'plug electric socket'],
  ['bolt', 'energy electricity lightning fast speed quick quickly instant'],
  ['earth', 'earth world global globe planet country countries india gravity'],
  ['mountain', 'mountain mountains hill rock volcano climb'],
  ['rocket', 'rocket launch space astronaut satellite startup'],
  ['planet', 'planets saturn jupiter mars orbit orbits galaxy universe'],
  ['atom', 'atom atoms molecule molecules particle particles physics nuclear quantum'],
  ['flask', 'chemistry chemical chemicals experiment lab reaction acid mix'],
  ['magnet', 'magnet magnetic attract force pull'],
  ['microscope', 'science scientist scientists research study'],
  ['bacteria', 'bacteria virus germs germ yeast microbe microbes mould mold cell cells fermentation'],
  ['dna', 'dna gene genes genetic evolution'],
  ['pill', 'medicine pill pills drug vaccine doctor health'],
  ['heart', 'heart love pulse feelings'],
  ['brain', 'brain mind memory think thinking learn learning intelligence habit habits'],
  ['eye', 'eye eyes see vision look sight'],
  ['robot', 'robot robots ai bot machine model automation'],
  ['chip', 'chip chips processor cpu computer hardware'],
  ['database', 'database data storage store stored records'],
  ['server', 'server servers hosting backend'],
  ['network', 'network internet connect connected connection wifi web links api'],
  ['laptop', 'laptop website software app apps code program screen'],
  ['phone', 'phone phones mobile call smartphone'],
  ['lock', 'lock locked password secure security private privacy encrypted'],
  ['key', 'key keys access unlock login'],
  ['shield', 'shield protect protection safe safety defence defense insurance'],
  ['mail', 'mail email letter inbox send message'],
  ['chat', 'chat talk talking speak conversation answer reply comment ask asks'],
  ['search', 'search find google discover closer details'],
  ['gear', 'gear process processing system engine works mechanism settings'],
  ['wrench', 'tool tools fix repair build maintenance'],
  ['pencil', 'write writing draw edit create design'],
  ['paper', 'paper document form rules contract file report'],
  ['book', 'book books read reading lesson school class student students history story'],
  ['hourglass', 'wait waiting slow slowly patience'],
  ['calendar', 'day days week weeks month months year years daily schedule date'],
  ['clock', 'time clock hour hours minute minutes second seconds late'],
  ['money', 'money cash salary pay payment price cost income rupees dollars budget'],
  ['coin', 'coin coins gold interest profit save savings bank tax bitcoin'],
  ['growth', 'growth increase rise rising more investment invest compound'],
  ['cart', 'cart shopping buy customer customers order'],
  ['shop', 'shop market business sell seller restaurant'],
  ['box', 'box package product delivery container'],
  ['chart', 'chart statistics results numbers compare'],
  ['target', 'target goal goals aim focus'],
  ['trophy', 'win winner trophy best success champion'],
  ['flag', 'finish start milestone'],
  ['bread', 'bread dough toast flour baking bake'],
  ['apple', 'apple fruit food eat eating nutrition diet'],
  ['cup', 'coffee tea cup drink morning milk'],
  ['fish', 'fish fishes'],
  ['cat', 'cat cats pet pets animal animals'],
  ['bird', 'bird birds fly flying'],
  ['house', 'house home room family'],
  ['door', 'door open enter exit'],
  ['factory', 'factory industry pollution carbon manufacturing'],
  ['city', 'city building buildings office company town'],
  ['car', 'car cars drive traffic road'],
  ['train', 'train railway metro'],
  ['plane', 'plane planes airplane flight travel'],
  ['ship', 'ship ships boat float'],
  ['bicycle', 'bicycle bike cycle ride exercise'],
  ['camera', 'camera photo picture'],
  ['play', 'video videos movie watch'],
  ['music', 'music song sound'],
  ['megaphone', 'news announce loud marketing'],
  ['handshake', 'deal agree trust help together partner'],
  ['scales', 'balance fair law justice equal'],
  ['map', 'map place location route path'],
  ['recycle', 'recycle repeat reuse loop again'],
  ['people', 'people team friends crowd community population users'],
  ['person', 'person someone waiter teacher body human you'],
  ['question', 'question why what how wonder'],
  ['cross', 'wrong mistake never stop problem bad fail'],
  ['check', 'right correct done yes result simple easy'],
  ['bulb', 'idea ideas remember tip smart example'],
  ['star', 'star stars'],
];
const LOOKUP = new Map<string, { name: IconName; rank: number }>();
WORDS.forEach(([name, list], rank) => list.split(' ').forEach((w) => LOOKUP.has(w) || LOOKUP.set(w, { name, rank })));
const NEUTRAL: IconName[] = ['bulb', 'star', 'target', 'flag', 'book', 'gear'];

const TAG = /^\s*\[([a-z]+)\]\s*/i;
/** "[sun] Light hits the leaf" -> { icon: 'sun', text: 'Light hits the leaf' }. No tag: null icon. */
export function splitTag(line: string): { icon: IconName | null; text: string } {
  const m = line.match(TAG);
  if (!m) return { icon: null, text: line.trim() };
  const n = m[1].toLowerCase();
  return { icon: isIcon(n) ? n : null, text: line.replace(TAG, '').trim() };
}
/** Best picture for a piece of text, or null when nothing fits. */
export function matchIcon(text: string): IconName | null {
  let best: { name: IconName; rank: number } | null = null;
  for (const w of text.toLowerCase().split(/[^a-z]+/)) {
    const hit = LOOKUP.get(w);
    if (hit && (!best || hit.rank < best.rank)) best = hit;
  }
  return best?.name ?? null;
}
export const neutralIcon = (i: number): IconName => NEUTRAL[((i % NEUTRAL.length) + NEUTRAL.length) % NEUTRAL.length];

/** The picture painted flat: each tone gets a colour. `outline` adds an ink line around every shape. */
export const Flat: React.FC<{ name: IconName; tones: Tones; outline?: { color: string; width: number } }> = ({ name, tones, outline }) => (
  <>
    {iconParts(name).map((p, i) =>
      p.s ? (
        <React.Fragment key={i}>
          {outline && <path d={p.d} fill="none" stroke={outline.color} strokeWidth={p.s + outline.width * 2} strokeLinecap="round" strokeLinejoin="round" />}
          <path d={p.d} fill="none" stroke={tones[p.t]} strokeWidth={p.s} strokeLinecap="round" strokeLinejoin="round" />
        </React.Fragment>
      ) : (
        <path key={i} d={p.d} fill={tones[p.t]} stroke={outline?.color} strokeWidth={outline ? outline.width : undefined} strokeLinejoin="round" />
      ),
    )}
  </>
);

/** The picture as drawn lines; `draw` 0..1 traces it on. `fill` hides lines behind nearer shapes. */
export const Lines: React.FC<{ name: IconName; tones: Tones; width: number; draw?: number; fill?: string }> = ({ name, tones, width, draw = 1, fill = 'none' }) => {
  const parts = iconParts(name);
  return (
    <>
      {parts.map((p, i) => {
        const t = Math.max(0, Math.min(1, draw * parts.length - i));
        if (t <= 0) return null;
        return <path key={i} d={p.d} fill={p.s ? 'none' : fill} fillOpacity={t} stroke={tones[p.t]} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={t < 1 ? '1 1' : undefined} strokeDashoffset={t < 1 ? 1 - t : undefined} />;
      })}
    </>
  );
};
