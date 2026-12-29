// Renders the catalogue and looks for faults and for twins.
// node tests/check.mjs part 0 3 out0.json   (one of three parts, so they can run side by side)
// node tests/check.mjs twins out0.json out1.json out2.json
import fs from 'node:fs';
import { SOUNDS, make } from '../scripts/catalog.mjs';
import { SR, amp, db, gain, peakOf, shortLevel } from '../scripts/audio.mjs';
const N = 1024, SEG = 8, BANDS = 20;
function spectrum(x, o) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) { let j = 0; for (let b = 0; b < 10; b++) j |= ((i >> b) & 1) << (9 - b); re[j] = (x[o + i] || 0) * (0.5 - 0.5 * Math.cos((6.28318 * i) / N)); } for (let s = 2; s <= N; s *= 2) for (let k = 0; k < s / 2; k++) { const c = Math.cos((-6.28318530718 * k) / s), d = Math.sin((-6.28318530718 * k) / s); for (let i = k; i < N; i += s) { const j = i + s / 2, a = re[j] * c - im[j] * d, e = re[j] * d + im[j] * c; re[j] = re[i] - a; im[j] = im[i] - e; re[i] += a; im[i] += e; } } return re.slice(0, N / 2).map((v, i) => v * v + im[i] * im[i]); }
function print(x) { const out = []; for (let s = 0; s < SEG; s++) { const e = new Float64Array(BANDS), from = Math.floor((x.length * s) / SEG), to = Math.floor((x.length * (s + 1)) / SEG), hops = Math.min(6, Math.max(1, Math.floor((to - from) / 512))); for (let h = 0; h < hops; h++) spectrum(x, from + Math.floor(((to - from) * h) / hops)).forEach((v, i) => { const f = (i * SR) / N; if (f > 40) e[Math.min(BANDS - 1, Math.floor((Math.log2(f / 40) / 9) * BANDS))] += v / hops; }); out.push(...e); } const top = Math.max(...out); return out.map((v) => Math.max(-45, 10 * Math.log10(v / top + 1e-9))); }
const [mode, ...a] = process.argv.slice(2);
if (mode === 'part') {
  const [i, n, file] = [Number(a[0]), Number(a[1]), a[2]], res = [];
  Object.entries(SOUNDS).filter((_, k) => k % n === i).forEach(([name, s]) => {
    const t0 = Date.now(), x = make(name, {}), ms = Date.now() - t0, bad = []; gain(x, amp(s.level - shortLevel(x))); const { peak } = peakOf(x), len = x[0].length; let nan = false, dc = 0, quiet = 0;
    for (const v of x[0]) { if (!(v === v)) nan = true; dc += v; if (Math.abs(v) < peak * 0.003) quiet++; } if (nan) bad.push('not a number'); if (!(peak > 0.002)) bad.push('silent'); if (Math.abs(dc / len) > 0.01) bad.push('off centre');
    if (db(peak) > 3) bad.push(`peak ${db(peak).toFixed(1)} dB at its level: too spiky`); if (x[0].length !== x[1].length) bad.push('sides differ in length');
    const jump = (c) => { let m = 0; for (let k = 1; k < c.length; k++) m = Math.max(m, Math.abs(c[k] - c[k - 1])); return m; };
    if (s.bed) { const d = Math.abs(x[0][0] - x[0][len - 1]), w = Math.round(0.4 * SR), rms = (o) => { let e = 0; for (let k = 0; k < w; k++) e += x[0][o + k] ** 2; return Math.sqrt(e / w); }; if (d > jump(x[0]) * 1.2) bad.push('the seam clicks'); const q = db(rms(0) / rms(len - w)); if (Math.abs(q) > 9 && s.group === 'place' && !/storm|pebbles|birds|crickets/.test(name)) bad.push(`the seam jumps ${q.toFixed(0)} dB`); } else if (Math.abs(x[0][len - 1]) > peak * 0.05) bad.push('the end is cut');
    if (!s.bed && !/tick|countdown/.test(name) && quiet / len > 0.75) bad.push(`${Math.round((100 * quiet) / len)}% silence`); if (ms > 15000) bad.push(`slow: ${ms} ms`);
    for (const k of ['about', 'words', 'level', 'group']) if (!s[k]) bad.push('no ' + k); if (!/[\u10D0-\u10FF]/.test(s.words)) bad.push('no Georgian words'); if (!/[\u0400-\u04FF]/.test(s.words)) bad.push('no Russian words'); if (/[\u0400-\u04FF][\u10D0-\u10FF]|[\u10D0-\u10FF][\u0400-\u04FF]/.test(s.words)) bad.push('letters of two alphabets in one word');
    res.push({ name, sec: len / SR, bad, print: print(x[0]).map((v) => +v.toFixed(1)) });
  });
  fs.writeFileSync(file, JSON.stringify(res)); const b = res.filter((r) => r.bad.length); b.forEach((r) => console.log(`${r.name}: ${r.bad.join('; ')}`)); console.log(`part ${i}: ${res.length} sounds, ${b.length} with faults`);
} else {
  const all = a.flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8'))), near = []; for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const p = all[i], q = all[j]; let d = 0; for (let k = 0; k < p.print.length; k++) d += Math.abs(p.print[k] - q.print[k]); d = d / p.print.length + 6 * Math.abs(Math.log2(p.sec / q.sec)); near.push([d, p.name, q.name]); }
  near.sort((x, y) => x[0] - y[0]); near.slice(0, 25).forEach(([d, x, y]) => console.log(d.toFixed(2), x, y)); console.log(`${all.length} sounds, ${near.filter((x) => x[0] < 1.5).length} pairs of twins (closer than 1.5)`);
}
