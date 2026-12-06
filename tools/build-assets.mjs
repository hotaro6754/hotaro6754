// EARTH-6754 · profile asset press
// Generates every SVG in ../assets from code. All lettering is converted to outlines
// (Anton, IBM Plex Mono, Bangers: SIL Open Font License, see ./fonts) so the artwork
// renders identically on GitHub, in any browser, with no external fonts or scripts.
// usage: cd tools && npm install && npm run build
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = (p) => path.join(here, '..', 'assets', p);
const buf = (f) => { const b = fs.readFileSync(path.join(here, 'fonts', f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const F = { anton: opentype.parse(buf('anton.woff')), mono: opentype.parse(buf('plex-mono-500.woff')), monoB: opentype.parse(buf('plex-mono-700.woff')), sfx: opentype.parse(buf('bangers.woff')) };

/* ───────────── palette ───────────── */
const C = { ink: '#09090D', violet: '#17101E', red: '#F3294D', cyan: '#54E7F2', chrome: '#C8D0DA', paper: '#F3EFE6', lime: '#D5FF43', mute: '#8A8F9C', deep: '#2A1F38' };

/* ───────────── type → outlines ───────────── */
function layout(font, str, size, track = 0) {
  const gs = font.stringToGlyphs(str), s = size / font.unitsPerEm, items = [];
  let x = 0;
  gs.forEach((g, i) => { items.push({ g, x }); x += g.advanceWidth * s + track; if (i < gs.length - 1) x += font.getKerningValue(g, gs[i + 1]) * s; });
  return { items, w: Math.max(0, x - track) };
}
const width = (f, str, size, track = 0) => layout(F[f], str, size, track).w;
const capH = (f, size) => ((F[f].tables.os2.sCapHeight || F[f].unitsPerEm * 0.7) / F[f].unitsPerEm) * size;
function d(f, str, x, y, size, { anchor = 'start', track = 0 } = {}) {
  const L = layout(F[f], str, size, track);
  const x0 = anchor === 'middle' ? x - L.w / 2 : anchor === 'end' ? x - L.w : x;
  return L.items.map(({ g, x: gx }) => g.getPath(x0 + gx, y, size).toPathData(1)).join('');
}
const T = (f, str, x, y, size, attrs = '', o = {}) => `<path d="${d(f, str, x, y, size, o)}" ${attrs}/>`;
const fit = (f, str, w, track = 0) => (w / width(f, str, 100, track)) * 100;

/* ───────────── print furniture ───────────── */
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const reg = (x, y, r = 11, c = C.chrome) => `<g stroke="${c}" stroke-width="1.4" fill="none"><circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${x}" cy="${y}" r="${r * 0.45}"/><path d="M${x - r * 1.6} ${y}H${x + r * 1.6}M${x} ${y - r * 1.6}V${y + r * 1.6}"/></g>`;
function crops(w, h, m = 18, L = 22, c = C.chrome) {
  const p = [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]];
  return `<g stroke="${c}" stroke-width="1.2" opacity=".7">${p.map(([x, y, sx, sy]) => `<path d="M${x} ${y + sy * 8}V${y + sy * (8 + L)}M${x + sx * 8} ${y}H${x + sx * (8 + L)}"/>`).join('')}</g>`;
}
function barcode(x, y, w, h, seed = 7, c = C.chrome) {
  const r = rng(seed); let s = '', cx = x;
  while (cx < x + w) { const bw = 1 + Math.floor(r() * 4); if (r() > 0.35) s += `M${cx.toFixed(1)} ${y}h${bw}v${h}h${-bw}z`; cx += bw + 1 + Math.floor(r() * 2); }
  return `<path d="${s}" fill="${c}"/>`;
}
const colorBar = (x, y, s = 14, cols = [C.cyan, '#E0368C', C.lime, C.ink, C.red, C.chrome]) => cols.map((c, i) => `<rect x="${x + i * (s + 3)}" y="${y}" width="${s}" height="${s}" fill="${c}" stroke="${C.chrome}" stroke-width=".8"/>`).join('');
function burst(cx, cy, r1, r2, n = 14, rot = 0) {
  let p = '';
  for (let i = 0; i < n * 2; i++) { const a = rot + (i / (n * 2)) * Math.PI * 2, r = i % 2 ? r2 : r1; p += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`; }
  return p + 'Z';
}
function web(cx, cy, R, { spokes = 14, rings = 8, seed = 3, sag = 0.86 } = {}) {
  const r = rng(seed), A = Array.from({ length: spokes }, (_, i) => (i / spokes) * Math.PI * 2 + (r() - 0.5) * 0.1);
  let s = '';
  A.forEach((a) => (s += `M${cx} ${cy}L${(cx + Math.cos(a) * R).toFixed(1)} ${(cy + Math.sin(a) * R).toFixed(1)}`));
  for (let k = 1; k <= rings; k++) {
    const rr = (k / rings) * R;
    A.forEach((a, i) => {
      const b = i === spokes - 1 ? A[0] + Math.PI * 2 : A[i + 1], m = (a + b) / 2;
      s += `M${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}Q${(cx + Math.cos(m) * rr * sag).toFixed(1)} ${(cy + Math.sin(m) * rr * sag).toFixed(1)} ${(cx + Math.cos(b) * rr).toFixed(1)} ${(cy + Math.sin(b) * rr).toFixed(1)}`;
    });
  }
  return s;
}
// variable-dot halftone (real dot sizes, not a flat pattern), 45° screen
function halftone(x, y, w, h, step, rf, color, op = 1) {
  let s = '';
  const cos = Math.SQRT1_2;
  const M = w + h;
  for (let j = -M; j < M * 2; j += step) for (let i = -M; i < M * 2; i += step) {
    const px = x + (i - j) * cos, py = y + (i + j) * cos;
    if (px < x - step || px > x + w + step || py < y - step || py > y + h + step) continue;
    const r = rf((px - x) / w, (py - y) / h);
    if (r > 0.7) s += `M${(px - r).toFixed(0)} ${py.toFixed(0)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0`;
  }
  return `<path d="${s}" fill="${color}" opacity="${op}"/>`;
}
// the Earth-6754 mark: an original spider, legs as eight angular traces (same geometry as the portfolio emblem)
function mark(cx, cy, size, fill, stroke = C.ink, sw = 0) {
  const k = size / 100, t = (x, y) => `${(cx + (x - 50) * k).toFixed(1)} ${(cy + (y - 50) * k).toFixed(1)}`;
  const legs = [[[44, 36], [31, 22], [26, 5]], [[56, 36], [69, 22], [74, 5]], [[42, 44], [22, 39], [7, 30]], [[58, 44], [78, 39], [93, 30]], [[42, 52], [22, 59], [9, 72]], [[58, 52], [78, 59], [91, 72]], [[44, 60], [32, 75], [27, 95]], [[56, 60], [68, 75], [73, 95]]];
  const L = legs.map((l) => `M${l.map(([x, y]) => t(x, y)).join('L')}`).join('');
  const body = `M${t(50, 32)}C${t(59, 32)} ${t(62, 42)} ${t(60.5, 53)}C${t(59, 66)} ${t(54.5, 76)} ${t(50, 81)}C${t(45.5, 76)} ${t(41, 66)} ${t(39.5, 53)}C${t(38, 42)} ${t(41, 32)} ${t(50, 32)}Z`;
  const head = `M${t(42.5, 24)}a${7.5 * k} ${7.5 * k} 0 1 0 ${15 * k} 0a${7.5 * k} ${7.5 * k} 0 1 0 ${-15 * k} 0`;
  return `${sw ? `<path d="${L}" stroke="${stroke}" stroke-width="${5 * k + sw * 2}" fill="none" stroke-linecap="square"/><path d="${body}${head}" fill="${stroke}" stroke="${stroke}" stroke-width="${sw * 2}"/>` : ''}<path d="${L}" stroke="${fill}" stroke-width="${5 * k}" fill="none" stroke-linecap="square"/><path d="${body}${head}" fill="${fill}"/>`;
}

// A spider dropping on its own silk: the thread leaves the abdomen tip, so the mark hangs head-down
// and the thread always ends exactly on the body. With anim, thread and spider sway together
// (the thread starts above the frame, so its top end never shows).
function hang(x, top, anchorY, size, { fill, stroke = C.ink, sw = 0, ghost = '', thread = C.chrome, tw = 2.4, anim = false }) {
  const k = size / 100, cy = anchorY + 31 * k;
  const g = (dx, dy, f, st, w) => `<g transform="rotate(180 ${x + dx} ${cy + dy})">${mark(x + dx, cy + dy, size, f, st, w)}</g>`;
  const body = `<path d="M${x} ${top}V${(anchorY + 2).toFixed(1)}" stroke="${thread}" stroke-width="${tw}"/>${ghost ? g(-6, 4, ghost) : ''}${g(0, 0, fill, stroke, sw)}`;
  return anim
    ? `<g>${body}<animateTransform attributeName="transform" type="translate" values="0 -6;0 8;0 -6" dur="5.5s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/></g>`
    : body;
}
const chromeGrad = (id, dir = 'v') => `<linearGradient id="${id}" x1="0" y1="0" x2="${dir === 'v' ? 0 : 1}" y2="${dir === 'v' ? 1 : 0}">
<stop offset="0" stop-color="#FFFFFF"/><stop offset=".22" stop-color="#E9EEF4"/><stop offset=".44" stop-color="#9BA5B3"/><stop offset=".5" stop-color="#1B1E26"/><stop offset=".53" stop-color="#3B4352"/><stop offset=".7" stop-color="#A9B3C1"/><stop offset=".86" stop-color="#F4F7FA"/><stop offset="1" stop-color="#7E8796"/></linearGradient>`;
const iri = (id) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#54E7F2" stop-opacity=".0"/><stop offset=".45" stop-color="#54E7F2" stop-opacity=".35"/><stop offset=".55" stop-color="#E0368C" stop-opacity=".3"/><stop offset="1" stop-color="#D5FF43" stop-opacity="0"/></linearGradient>`;
const svg = (w, h, body, title, desc = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-labelledby="t d"><title id="t">${title}</title><desc id="d">${desc}</desc>${body}</svg>\n`;
const write = (p, s) => { fs.mkdirSync(path.dirname(out(p)), { recursive: true }); fs.writeFileSync(out(p), s); console.log(p.padEnd(34), (s.length / 1024).toFixed(1) + ' KB'); };
const mono = (str, x, y, size, fill, o = {}) => T('mono', str, x, y, size, `fill="${fill}"`, { track: size * 0.08, ...o });
const stamp = (x, y, label, color, rot = -6) => {
  const s = 15, w = width('monoB', label, s, 1.6) + 28;
  return `<g transform="rotate(${rot} ${x} ${y})"><rect x="${x - w / 2}" y="${y - 20}" width="${w}" height="40" fill="none" stroke="${color}" stroke-width="3"/>${T('monoB', label, x, y + 5.5, s, `fill="${color}"`, { anchor: 'middle', track: 1.6 })}</g>`;
};

/* ═════════════ 00 · HERO ═════════════ */
function hero() {
  const W = 1280, H = 720, X = 64;
  const s2 = fit('anton', 'GANGARAJU', 1010, -2), s1 = s2;
  const ch = capH('anton', s2);
  const b1 = 104 + ch, b2 = b1 + ch + 24;
  // each line of the wordmark is outlined once and reused for every print layer
  const wid = { HARSHITH: 'w1', GANGARAJU: 'w2' };
  const line = (str, b, attrs, dx = 0, dy = 0) => `<use href="#${wid[str]}" transform="translate(${dx} ${dy})" ${attrs}/>`;
  const wordDefs = `<path id="w1" d="${d('anton', 'HARSHITH', X, b1, s1, { track: -2 })}"/><path id="w2" d="${d('anton', 'GANGARAJU', X, b2, s1, { track: -2 })}"/>`;
  // tear: a ragged diagonal strip through the lower line
  const r = rng(61); let top = '', bot = '';
  const ty = (x) => b2 - ch * 0.66 - x * 0.045, th = 50;
  for (let x = -20, i = 0; x <= W + 20; x += 18, i++) { top += `${i ? 'L' : 'M'}${x} ${(ty(x) + (r() - 0.5) * 16).toFixed(1)}`; }
  for (let x = W + 20; x >= -20; x -= 18) { bot += `L${x} ${(ty(x) + th + (r() - 0.5) * 16).toFixed(1)}`; }
  const tear = top + bot + 'Z';
  const spX = 1150, spY = b1 - ch * 0.02;
  const body = `<defs>${wordDefs}${chromeGrad('chr')}${iri('iri')}
  <radialGradient id="glow" cx=".78" cy=".22" r=".7"><stop offset="0" stop-color="${C.deep}"/><stop offset="1" stop-color="${C.ink}"/></radialGradient>
  <clipPath id="tear"><path d="${tear}"/></clipPath>
  <pattern id="ht" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="4.5" cy="4.5" r="2.6" fill="${C.red}"/></pattern></defs>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  ${halftone(560, 0, 720, 520, 17, (u, v) => Math.max(0, 5.8 * (1 - Math.hypot(u - 0.8, v - 0.25) * 1.5)), C.red, 0.55)}
  <path d="${(() => { let s = ''; for (let i = 0; i < 34; i++) { const a = Math.PI * (0.55 + i * 0.018); s += `M${spX} -40L${(spX + Math.cos(a) * 1900).toFixed(0)} ${(-40 + Math.sin(a) * 1900).toFixed(0)}`; } return s; })()}" stroke="${C.chrome}" stroke-width="1" opacity=".07"/>
  <path d="${web(1280, 0, 560, { spokes: 13, rings: 9, seed: 6754 })}" stroke="${C.chrome}" stroke-width="1.3" fill="none" opacity=".32"/>
  ${crops(W, H)}${reg(40, H / 2)}${reg(W - 40, H / 2)}
  ${mono('EARTH-6754', X, 62, 17, C.chrome)}${mono('/ ISSUE 001 / DEC 2026', X + 128, 62, 17, C.mute)}
  ${mono('CTO @ QYVERIX', W - X, 62, 17, C.chrome, { anchor: 'end' })}
  <g>${line('HARSHITH', b1, `fill="${C.cyan}" opacity=".9"`, -9, 5)}${line('HARSHITH', b1, `fill="${C.red}" opacity=".9"`, 7, -4)}${line('HARSHITH', b1, `fill="url(#chr)" stroke="${C.ink}" stroke-width="2.5"`)}${line('HARSHITH', b1, `fill="url(#iri)" opacity=".45"`)}</g>
  <g>${line('GANGARAJU', b2, `fill="none" stroke="${C.cyan}" stroke-width="3" opacity=".9"`, -9, 6)}${line('GANGARAJU', b2, `fill="url(#ht)" stroke="${C.red}" stroke-width="3"`)}${line('GANGARAJU', b2, `fill="none" stroke="url(#chr)" stroke-width="3"`, 0, 0)}</g>
  <g clip-path="url(#tear)"><rect width="${W}" height="${H}" fill="${C.paper}"/>${halftone(0, b2 - ch, W, ch + 40, 10, (u, v) => 1.2 + 1.4 * u, C.red, 0.28)}${line('GANGARAJU', b2, `fill="none" stroke="${C.ink}" stroke-width="2.2"`, 14, -10)}${line('GANGARAJU', b2, `fill="none" stroke="${C.cyan}" stroke-width="1.6" opacity=".9"`, 8, -6)}</g>
  <path d="${top}" stroke="${C.ink}" stroke-width="3" fill="none"/><path d="M${bot.slice(1)}" stroke="${C.ink}" stroke-width="3" fill="none"/>
  ${hang(spX, -40, spY - 52, 168, { fill: C.red, sw: 3, ghost: C.cyan, anim: true })}
  <path d="M${X} ${H - 112}H${W - X}" stroke="${C.chrome}" stroke-width="1.2" opacity=".5"/>
  ${mono('CYBERSECURITY-FOCUSED SOFTWARE BUILDER', X, H - 78, 18, C.paper)}
  ${mono('APPSEC · DETECTION · AI · SYSTEMS · CREATIVE FRONTEND', X, H - 50, 15, C.mute)}
  ${colorBar(X, H - 36, 11)}
  ${barcode(W - X - 300, H - 92, 150, 48, 6754)}${mono('NO. 001', W - X, H - 50, 15, C.chrome, { anchor: 'end' })}
  ${mono('BUILD / BREAK / UNDERSTAND / REBUILD', W - X, H - 26, 13, C.red, { anchor: 'end' })}`;
  write('profile/earth-6754-hero.svg', svg(W, H, body, 'Earth-6754, issue 001: Harshith Gangaraju', 'Chrome wordmark HARSHITH GANGARAJU printed off-register in red and cyan, torn open across the second line to a paper layer, with the original Earth-6754 spider mark hanging on a strand. CTO at Qyverix, cybersecurity-focused software builder.'));
}

/* ═════════════ section markers ═════════════ */
function marker(n, label, note, tone) {
  const W = 1280, H = 168, dark = tone === 'ink';
  const bg = dark ? C.ink : C.paper, fg = dark ? C.paper : C.ink, sub = dark ? C.mute : '#6E6A62';
  const num = String(n).padStart(2, '0'), ns = 112, nb = 132, left = n % 2 === 1;
  const nx = left ? 48 : W - 48, lx = left ? 48 + width('anton', num, ns) + 34 : W - 48 - width('anton', num, ns) - 34;
  const anchor = left ? 'start' : 'end';
  const body = `<rect width="${W}" height="${H}" fill="${bg}"/>
  ${dark ? halftone(left ? 860 : 0, 0, 420, H, 12, (u) => (left ? u : 1 - u) * 3.2, C.red, 0.5) : halftone(left ? 860 : 0, 0, 420, H, 12, (u) => (left ? u : 1 - u) * 3, C.ink, 0.12)}
  ${T('anton', num, nx - (left ? 7 : -7), nb + 4, ns, `fill="${C.cyan}" opacity=".85"`, { anchor })}
  ${T('anton', num, nx, nb, ns, `fill="${dark ? C.ink : C.paper}" stroke="${C.red}" stroke-width="3"`, { anchor })}
  ${T('anton', label, lx, 104, 64, `fill="${fg}"`, { anchor, track: 1 })}
  ${mono(note, lx, 136, 15, sub, { anchor })}
  ${mono(`SECTION ${num} / 07`, left ? W - 48 : 48, 34, 13, sub, { anchor: left ? 'end' : 'start' })}
  ${reg(left ? W - 64 : 64, H - 40, 9, dark ? C.chrome : '#9B958A')}
  <path d="M${left ? lx : 48} 150H${left ? W - 48 : lx}" stroke="${dark ? C.chrome : C.ink}" stroke-width="1" opacity=".25"/>`;
  write(`profile/section-${num}.svg`, svg(W, H, body, `${num} · ${label}`, note));
}

/* ═════════════ project plates ═════════════ */
function plateFrame(W, H, bg, no, kicker, light = false) {
  const c = light ? '#6E6A62' : C.mute;
  return `<rect width="${W}" height="${H}" fill="${bg}"/>${crops(W, H, 14, 18, light ? '#9B958A' : C.chrome)}${mono(`PLATE ${no}`, 40, 46, 14, c)}${mono(kicker, W - 40, 46, 14, c, { anchor: 'end' })}`;
}
function prsnl() {
  const W = 1280, H = 460;
  const dets = ['PORT SCAN / DDOS', 'C2 BEACON', 'DNS TUNNEL', 'DGA', 'TLS · JA3', 'BRUTE FORCE'];
  const r = rng(26145); let flows = '';
  for (let i = 0; i < 26; i++) {
    const y0 = 110 + r() * 260, di = Math.floor(r() * 6), gy = 118 + di * 50, hot = r() < 0.22;
    flows += `<path d="M560 ${y0.toFixed(0)}C700 ${y0.toFixed(0)} 720 ${gy} 860 ${gy}" stroke="${hot ? C.red : C.cyan}" stroke-width="${hot ? 2.2 : 1.2}" fill="none" opacity="${hot ? 0.95 : 0.45}"/>`;
  }
  const gates = dets.map((t, i) => `<rect x="860" y="${100 + i * 50}" width="170" height="36" fill="${C.ink}" stroke="${C.cyan}" stroke-width="1.6"/>${mono(t, 945, 124 + i * 50, 13, C.cyan, { anchor: 'middle' })}<path d="M1030 ${118 + i * 50}C1080 ${118 + i * 50} 1080 248 1120 248" stroke="${C.cyan}" stroke-width="1.2" fill="none" opacity=".6"/>`).join('');
  const body = `${plateFrame(W, H, C.ink, '01', 'SIH 2026 · PS26145 · PASSIVE NDR')}
  ${halftone(0, 0, 560, H, 14, (u, v) => 3.4 * (1 - u) * (0.6 + 0.4 * v), C.cyan, 0.18)}
  <defs>${chromeGrad('chr')}</defs>
  ${T('anton', 'PRSNL', 40, 236, 168, `fill="url(#chr)" stroke="${C.ink}" stroke-width="2"`)}
  ${mono('NETWORK DETECTION & RESPONSE', 44, 280, 18, C.paper)}
  ${mono('ZEEK / REDPANDA / FASTAPI / CASES / NEXT.JS', 44, 310, 14, C.mute)}
  ${stamp(190, 380, 'PROTOTYPE · VALIDATED', C.cyan, -4)}
  ${flows}${gates}
  <rect x="1120" y="212" width="124" height="72" fill="${C.red}" stroke="${C.paper}" stroke-width="2"/>${T('anton', 'CASE', 1182, 262, 38, `fill="${C.ink}"`, { anchor: 'middle' })}
  ${mono('EVIDENCE FUSION', 1182, 306, 12, C.red, { anchor: 'middle' })}
  ${mono('6 THREAT CLASSES · DETERMINISTIC · STATEFUL', 860, 428, 13, C.mute)}
  ${mono('PCAP / FLOWS', 560, 86, 13, C.mute)}`;
  write('projects/prsnl.svg', svg(W, H, body, 'PRSNL: network detection and response', 'Flows stream into deterministic detectors (port scans and DDoS, C2 beaconing, DNS tunnelling, DGA, TLS JA3, brute force) and fuse into a single security case.'));
}
function zeroslop() {
  const W = 640, H = 640;
  const steps = ['LOAD', 'GROUND', 'GATE', 'SCORE'];
  const rej = ['FORM TO NOWHERE', 'LOCALHOST HARDCODED', 'FAKE NUMBERS', 'KEYS IN FRONTEND', 'NO ERROR STATES'];
  const body = `${plateFrame(W, H, C.ink, '02', 'METHODOLOGY · MIT')}
  ${T('anton', 'ZERO', 40, 170, 120, `fill="${C.lime}"`)}${T('anton', 'SLOP', 40 + width('anton', 'ZERO', 120) + 10, 170, 120, `fill="none" stroke="${C.lime}" stroke-width="2.5"`)}
  ${mono('WRITTEN IS NOT WORKING', 44, 204, 16, C.paper)}
  <path d="M48 272H592" stroke="${C.lime}" stroke-width="3"/>
  ${steps.map((s, i) => { const x = 48 + i * 168; return `<rect x="${x}" y="254" width="36" height="36" fill="${C.ink}" stroke="${C.lime}" stroke-width="3" transform="rotate(45 ${x + 18} 272)"/>${mono(s, x + 18, 326, 13, C.lime, { anchor: 'middle' })}`; }).join('')}
  ${rej.map((t, i) => `${mono(t, 52, 389 + i * 40, 15, C.chrome)}<path d="M48 ${384 + i * 40}H${56 + width('mono', t, 15, 1.2) + 8}" stroke="${C.red}" stroke-width="2"/><path d="M556 ${376 + i * 40}l18 18M574 ${376 + i * 40}l-18 18" stroke="${C.red}" stroke-width="3.5"/>`).join('')}
  <rect x="44" y="580" width="552" height="34" fill="${C.lime}"/>${mono('WIRED END TO END', 56, 603, 15, C.ink)}<path d="M556 590l9 10 18-20" stroke="${C.ink}" stroke-width="4" fill="none"/>`;
  write('projects/zeroslop.svg', svg(W, H, body, 'ZeroSlop: a development methodology', 'A four-gate pipeline (load, ground, gate, score) that rejects unwired AI-built work, such as forms that submit nowhere, hardcoded localhost, fake numbers, keys in the frontend and missing error states.'));
}
function aegis() {
  const W = 640, H = 640, r = rng(111);
  const cols = 9, rows = 13, nodes = [];
  for (let c = 0; c < cols; c++) for (let k = 0; k < rows; k++) if (nodes.length < 111 && r() > 0.03) nodes.push([70 + c * 64 + (k % 2) * 8, 248 + k * 26]);
  let edges = '';
  nodes.forEach(([x, y], i) => { if (i + rows < nodes.length && r() > 0.45) { const [x2, y2] = nodes[i + rows - Math.floor(r() * 3)] || nodes[i]; edges += `M${x} ${y}C${x + 30} ${y} ${x2 - 30} ${y2} ${x2} ${y2}`; } });
  const hot = [3, 17, 31, 45, 58, 72, 86, 100].map((i) => nodes[Math.min(i, nodes.length - 1)]);
  const body = `${plateFrame(W, H, C.violet, '03', 'n8n · CLAUDE AGENTS')}
  ${T('anton', 'AEGIS', 40, 186, 140, `fill="${C.paper}"`)}${T('anton', 'AEGIS', 46, 190, 140, `fill="none" stroke="${C.red}" stroke-width="2"`)}
  ${mono('SECURITY AUTOMATION WORKFLOW', 44, 220, 15, C.chrome)}
  <path d="${edges}" stroke="${C.chrome}" stroke-width=".8" fill="none" opacity=".35"/>
  <path d="M${hot.map(([x, y]) => `${x} ${y}`).join('L')}" stroke="${C.red}" stroke-width="2.5" fill="none"/>
  ${nodes.map(([x, y]) => `<rect x="${x - 4}" y="${y - 4}" width="8" height="8" fill="${C.chrome}" opacity=".7"/>`).join('')}
  ${hot.map(([x, y]) => `<rect x="${x - 7}" y="${y - 7}" width="14" height="14" fill="${C.red}" stroke="${C.paper}" stroke-width="1.5"/>`).join('')}
  ${mono('111 NODES · INTEL · RED · BLUE · COMPLIANCE · REPORTS', 40, 612, 12.5, C.mute)}`;
  write('projects/aegis.svg', svg(W, H, body, 'AEGIS: security automation workflow', 'A 111-node workflow graph with one highlighted path through intelligence, red-team, blue-team, compliance and reporting stages.'));
}
function earth() {
  const W = 1280, H = 460;
  const body = `${plateFrame(W, H, C.paper, '04', 'ASTRO · GSAP · MOTION · LENIS · THREE.JS · WEBAUDIO', true)}
  <g stroke="${C.ink}" stroke-width="5" fill="none">
    <path d="M700 70H1240V250H930L900 220H700Z" fill="${C.red}"/>
    <path d="M700 270H880V420H700Z" fill="${C.ink}"/>
    <path d="M900 270H1240V420H920Z" fill="${C.cyan}"/>
  </g>
  <clipPath id="pnl"><path d="M700 70H1240V250H930L900 220H700Z"/></clipPath><g clip-path="url(#pnl)">${halftone(700, 70, 540, 180, 12, (u, v) => 1 + 3.4 * v * (1 - u * 0.5), C.ink, 0.35)}</g>
  <path d="${web(700, 420, 170, { spokes: 9, rings: 6, seed: 4 })}" stroke="${C.paper}" stroke-width="1.4" fill="none" opacity=".85"/>
  ${hang(1100, 70, 104, 150, { fill: C.paper, sw: 3, thread: C.ink, tw: 3 })}
  ${T('sfx', 'SNAP!', 1076, 380, 76, `fill="${C.lime}" stroke="${C.ink}" stroke-width="3" paint-order="stroke"`, { anchor: 'middle' })}
  ${T('anton', 'EARTH', 40, 214, 150, `fill="${C.ink}"`)}${T('anton', '-6754', 40, 360, 150, `fill="${C.red}" stroke="${C.ink}" stroke-width="3"`)}
  ${mono('A COMIC-UNIVERSE PORTFOLIO · 8 ISSUES', 44, 402, 16, C.ink)}
  ${stamp(545, 300, 'LIVE SITE', C.red, -7)}`;
  write('projects/earth-6754.svg', svg(W, H, body, 'Earth-6754: comic-universe portfolio', 'Comic panels in red, ink and cyan with halftone, a web and the Earth-6754 spider mark beside the wordmark EARTH-6754.'));
}
function offsec() {
  const W = 640, H = 640;
  const steps = ['ASSESS', 'FIND GAPS', 'ROADMAP', 'READY'];
  const body = `${plateFrame(W, H, '#120E19', '05', 'GROQ · LLAMA 3.3')}<defs>${chromeGrad('chr')}</defs>
  ${T('anton', 'OFFSEC', 40, 160, 110, `fill="url(#chr)" stroke="${C.ink}" stroke-width="2"`)}
  ${T('anton', 'AI MENTOR', 40, 236, 64, `fill="${C.paper}"`)}
  ${mono('CERTIFICATION READINESS', 44, 268, 15, C.chrome)}
  ${steps.map((s, i) => { const x = 56 + i * 136, h = 70 + i * 62, y = 560 - h; return `<rect x="${x}" y="${y}" width="112" height="${h}" fill="${i === 3 ? C.red : 'none'}" stroke="${C.chrome}" stroke-width="2"/>${halftone(x, y, 112, h, 10, (u, v) => 1 + i * 0.7 * v, C.chrome, i === 3 ? 0 : 0.25)}${mono(s, x + 56, 590, 12.5, i === 3 ? C.red : C.chrome, { anchor: 'middle' })}`; }).join('')}
  <path d="M60 470L196 410L332 350L468 290" stroke="${C.cyan}" stroke-width="2.5" fill="none" stroke-dasharray="7 6"/>
  ${stamp(500, 196, 'LIVE DEMO', C.cyan, 8)}`;
  write('projects/offsec-ai-mentor.svg', svg(W, H, body, 'OffSec AI Mentor: certification readiness', 'Four rising steps: assess, find gaps, roadmap, ready.'));
}
function biobloomberg() {
  const W = 640, H = 640;
  const n = [['GENE', 120, 330], ['PROTEIN', 300, 300], ['COMPOUND', 480, 360], ['TRIAL', 420, 500], ['PAPER', 200, 500], ['FUNDING', 330, 420]];
  const e = [[0, 1], [1, 2], [2, 3], [3, 5], [5, 4], [4, 0], [1, 5], [0, 5]];
  const body = `<rect width="${W}" height="${H}" fill="#0B1624"/>
  <path d="${(() => { let s = ''; for (let x = 0; x <= W; x += 32) s += `M${x} 0V${H}`; for (let y = 0; y <= H; y += 32) s += `M0 ${y}H${W}`; return s; })()}" stroke="${C.cyan}" stroke-width=".6" opacity=".12"/>
  ${crops(W, H, 14, 18)}${mono('PLATE 06', 40, 46, 14, C.mute)}${mono('KNOWLEDGE GRAPH · RAG', W - 40, 46, 14, C.mute, { anchor: 'end' })}
  ${T('anton', 'BIO', 40, 170, 120, `fill="${C.cyan}"`)}${T('anton', 'BLOOMBERG', 40 + width('anton', 'BIO', 120) + 8, 170, 120, `fill="none" stroke="${C.cyan}" stroke-width="2"`)}
  ${mono('OPEN INTELLIGENCE FOR LIFE SCIENCES', 44, 206, 15, C.paper)}
  ${e.map(([a, b]) => `<path d="M${n[a][1]} ${n[a][2]}L${n[b][1]} ${n[b][2]}" stroke="${C.cyan}" stroke-width="1.6" stroke-dasharray="6 6" opacity=".8"/>`).join('')}
  ${n.map(([t, x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#0B1624" stroke="${C.cyan}" stroke-width="2.5"/>${mono(t, x + 16, y - 12, 12.5, C.paper)}`).join('')}
  ${stamp(470, 590, 'IN DESIGN · PRD STAGE', C.lime, -4)}`;
  write('projects/biobloomberg.svg', svg(W, H, body, 'BioBloomberg: design-stage knowledge graph', 'A dashed blueprint graph linking genes, proteins, compounds, trials, papers and funding. Design and architecture stage.'));
}

/* ═════════════ principles · priority bar ═════════════ */
function principles() {
  const W = 1280, H = 560;
  const vals = ['CORRECTNESS', 'SECURITY', 'SIMPLICITY', 'MAINTAINABILITY', 'UX', 'PERFORMANCE', 'EXPERIMENTATION'];
  const words = [['DON’T JUST USE IT.', C.mute], ['UNDERSTAND IT.', C.paper], ['BREAK IT.', C.red], ['THEN BUILD IT BETTER.', C.paper]];
  const sw = 168, gap = 8, x0 = (W - (sw * 7 + gap * 6)) / 2;
  const body = `<rect width="${W}" height="${H}" fill="${C.ink}"/>${crops(W, H)}
  ${halftone(760, 0, 520, 300, 13, (u, v) => 3.6 * u * (1 - v), C.red, 0.35)}
  ${words.map(([t, c], i) => T('anton', t, 56, 96 + i * 72, 66, `fill="${c}"`, { track: 1 })).join('')}
  ${T('anton', 'BREAK IT.', 50, 96 + 2 * 72 + 4, 66, `fill="none" stroke="${C.cyan}" stroke-width="1.6"`, { track: 1 })}
  ${mono('PRIORITY ORDER · WHEN TWO GOALS CONFLICT, THE LEFT ONE WINS', x0, 388, 14, C.mute)}
  ${vals.map((v, i) => { const x = x0 + i * (sw + gap), op = 1 - i * 0.06; return `<rect x="${x}" y="404" width="${sw}" height="96" fill="${i === 0 ? C.red : i === 1 ? C.paper : C.chrome}" opacity="${op.toFixed(2)}"/>${T('anton', String(i + 1).padStart(2, '0'), x + 12, 446, 34, `fill="${C.ink}"`)}${T('monoB', v, x + 12, 484, v.length > 12 ? 11.5 : 13, `fill="${C.ink}"`, { track: 0.6 })}`; }).join('')}
  ${reg(W - 60, 60, 10)}`;
  write('profile/principles.svg', svg(W, H, body, 'Principles', 'Don’t just use it. Understand it. Break it. Then build it better. Priority order: correctness, security, simplicity, maintainability, UX, performance, experimentation.'));
}

/* ═════════════ divider + colophon ═════════════ */
function divider() {
  const W = 1280, H = 56;
  const body = `<path d="M0 28Q640 52 1280 28" stroke="${C.mute}" stroke-width="1.4" fill="none"/>${mark(640, 37, 36, C.red, C.ink, 1.5)}${reg(40, 28, 7, C.mute)}${reg(1240, 28, 7, C.mute)}`;
  write('profile/divider.svg', svg(W, H, body, 'Divider', 'A web strand with the Earth-6754 spider mark at its centre.'));
}
function colophon() {
  const W = 1280, H = 300;
  const body = `<rect width="${W}" height="${H}" fill="${C.red}"/>${halftone(0, 0, W, H, 16, (u, v) => 1.4 + 3.2 * v, C.ink, 0.22)}
  ${crops(W, H, 18, 22, C.ink)}
  ${T('sfx', 'TO BE CONTINUED…', 56, 150, 104, `fill="${C.paper}" stroke="${C.ink}" stroke-width="5" paint-order="stroke"`, { track: 2 })}
  ${mono('END OF ISSUE 001 · EARTH-6754', 60, 206, 17, C.ink)}
  ${mono('HARSHITH.QYVERIX.IN', 60, 238, 17, C.ink)}
  ${hang(1040, -10, 104, 150, { fill: C.ink, stroke: C.paper, sw: 2.5, thread: C.ink, tw: 3 })}
  ${barcode(60, H - 50, 180, 26, 2026, C.ink)}`;
  write('profile/colophon.svg', svg(W, H, body, 'To be continued', 'End of issue 001, Earth-6754. harshith.qyverix.in'));
}

/* ═════════════ LinkedIn banner (1584 × 396) ═════════════ */
// The profile photo covers roughly x 0–470 at the bottom on desktop; key content lives right of it.
function linkedin() {
  const W = 1584, H = 396, R = W - 72;
  const size = fit('anton', 'HARSHITH GANGARAJU', 940, -1), ch = capH('anton', size), base = 86 + ch;
  const r = rng(396); let top = '', bot = '';
  const ty = (x) => base - ch * 0.3 + (x - 600) * 0.012, th = 15;
  for (let x = 560, i = 0; x <= W + 20; x += 16, i++) top += `${i ? 'L' : 'M'}${x} ${(ty(x) + (r() - 0.5) * 6).toFixed(1)}`;
  for (let x = W + 20; x >= 560; x -= 16) bot += `L${x} ${(ty(x) + th + (r() - 0.5) * 6).toFixed(1)}`;
  const body = `<defs><path id="nm" d="${d('anton', 'HARSHITH GANGARAJU', R, base, size, { anchor: 'end', track: -1 })}"/>${chromeGrad('chr')}
  <radialGradient id="glow" cx=".72" cy=".3" r=".8"><stop offset="0" stop-color="${C.deep}"/><stop offset="1" stop-color="${C.ink}"/></radialGradient>
  <clipPath id="tr"><path d="${top}${bot}Z"/></clipPath></defs>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  ${halftone(0, 0, 620, H, 15, (u, v) => 4.6 * (1 - u) * (0.35 + 0.65 * v), C.red, 0.5)}
  <path d="${web(0, 0, 520, { spokes: 12, rings: 8, seed: 1584 })}" stroke="${C.chrome}" stroke-width="1.2" fill="none" opacity=".28"/>
  <path d="${(() => { let s = ''; for (let i = 0; i < 26; i++) { const y = 40 + i * 13; s += `M${560 + (i % 3) * 30} ${y}H${R}`; } return s; })()}" stroke="${C.chrome}" stroke-width=".6" opacity=".05"/>
  ${crops(W, H, 16, 20)}
  ${mono('EARTH-6754 / ISSUE 001', R, 52, 15, C.mute, { anchor: 'end' })}
  <use href="#nm" transform="translate(-8 5)" fill="${C.cyan}" opacity=".9"/><use href="#nm" transform="translate(6 -4)" fill="${C.red}" opacity=".9"/>
  <use href="#nm" fill="url(#chr)" stroke="${C.ink}" stroke-width="2"/>
  <g clip-path="url(#tr)"><rect width="${W}" height="${H}" fill="${C.paper}"/>${halftone(560, base - ch, W - 560, ch, 9, (u) => 0.9 + 1.2 * u, C.red, 0.3)}<use href="#nm" transform="translate(10 -7)" fill="none" stroke="${C.ink}" stroke-width="1.8"/></g>
  <path d="${top}" stroke="${C.ink}" stroke-width="2.4" fill="none"/><path d="M${bot.slice(1)}" stroke="${C.ink}" stroke-width="2.4" fill="none"/>
  ${mono('CTO @ QYVERIX  ·  CYBERSECURITY-FOCUSED SOFTWARE BUILDER', R, base + 50, 19, C.paper, { anchor: 'end' })}
  ${mono('APPSEC · DETECTION ENGINEERING · AI · SYSTEMS · CREATIVE FRONTEND', R, base + 82, 15, C.mute, { anchor: 'end' })}
  ${mono('BUILD / BREAK / UNDERSTAND / REBUILD', R, base + 116, 15, C.red, { anchor: 'end' })}
  ${mono('HARSHITH.QYVERIX.IN', 600, base + 116, 15, C.chrome)}
  ${colorBar(600, base + 64, 12)}
  ${hang(484, -10, base - ch + 8, 104, { fill: C.red, sw: 2.5, ghost: C.cyan, tw: 2 })}
  ${reg(W - 40, H / 2, 9)}`;
  write('linkedin/linkedin-banner.svg', svg(W, H, body, 'Harshith Gangaraju · LinkedIn banner', 'Chrome wordmark HARSHITH GANGARAJU, printed off-register and torn across, with the Earth-6754 spider mark. CTO at Qyverix, cybersecurity-focused software builder.'));
}

hero();
[[1, 'THE MAKER', 'WHO BUILDS IN THIS UNIVERSE', 'ink'], [2, 'CURRENT ORBIT', 'WHAT I AM GOING DEEP ON', 'paper'], [3, 'SELECTED BUILDS', 'SIX PLATES · STATUS STATED HONESTLY', 'ink'], [4, 'ARSENAL', 'TOOLS I HAVE SHIPPED WITH', 'paper'], [5, 'EXPERIMENTS', 'SMALLER ISSUES · HACKATHONS · LAB WORK', 'ink'], [6, 'PRINCIPLES', 'HOW DECISIONS GET MADE', 'paper'], [7, 'CHANNEL', 'SEND A SIGNAL', 'ink']].forEach((a) => marker(...a));
prsnl(); zeroslop(); aegis(); earth(); offsec(); biobloomberg(); principles(); colophon(); linkedin();
