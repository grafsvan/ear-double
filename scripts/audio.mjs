// Reading, writing and measuring sound. 48 kHz stereo floats inside: [left, right].
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const SR = 48000;
export const FFMPEG = process.env.FFMPEG || 'ffmpeg', FFPROBE = process.env.FFPROBE || 'ffprobe';
export const fail = (m) => { console.error('ERROR: ' + m); process.exit(1); };
export const db = (x) => 20 * Math.log10(Math.max(1e-9, x)), amp = (d) => Math.pow(10, d / 20);

export function run(bin, args, input) {
  const r = spawnSync(bin, args, { maxBuffer: 1 << 30, input });
  if (r.error) fail(`${bin} was not found. Install ffmpeg, or set FFMPEG and FFPROBE to their paths.`);
  if (r.status !== 0) fail(`${path.basename(bin)}: ${r.stderr.toString().split('\n').slice(-8).join('\n')}`);
  return r;
}
export function readSound(file, seconds) {
  if (!fs.existsSync(file)) fail(`file not found: ${file}`);
  const out = run(FFMPEG, ['-v', 'error', '-nostdin', '-i', file, '-vn', ...(seconds ? ['-t', String(seconds)] : []), '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-']).stdout;
  const all = new Float32Array(out.buffer.slice(out.byteOffset, out.byteOffset + out.length - (out.length % 8))), n = all.length / 2;
  const L = new Float32Array(n), R = new Float32Array(n); for (let i = 0; i < n; i++) { L[i] = all[i * 2]; R[i] = all[i * 2 + 1]; }
  return [L, R];
}
export function writeSound(file, [L, R]) {
  const inter = new Float32Array(L.length * 2); for (let i = 0; i < L.length; i++) { inter[i * 2] = L[i]; inter[i * 2 + 1] = R[i]; }
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const ext = path.extname(file).toLowerCase(), codec = ext === '.wav' ? ['-c:a', 'pcm_s16le'] : ext === '.mp3' ? ['-b:a', '192k'] : ext === '.ogg' ? ['-c:a', 'libvorbis', '-q:a', '6'] : [];
  run(FFMPEG, ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', '-', ...codec, file], Buffer.from(inter.buffer));
}
export const peakOf = (s) => { let p = 0, at = 0; for (const c of s) for (let i = 0; i < c.length; i++) { const v = Math.abs(c[i]); if (v > p) { p = v; at = i; } } return { peak: p, at: at / SR }; };
export const gain = (s, g) => { for (const c of s) for (let i = 0; i < c.length; i++) c[i] *= g; return s; };

// Loudest 50 ms, used to balance short sounds that are too short for LUFS.
export function shortLevel([L, R]) {
  const w = Math.min(L.length, Math.round(0.05 * SR)); let sum = 0, best = 0;
  for (let i = 0; i < L.length; i++) { sum += (L[i] ** 2 + R[i] ** 2) / 2; if (i >= w) sum -= (L[i - w] ** 2 + R[i - w] ** 2) / 2; if (sum > best) best = sum; }
  return db(Math.sqrt(best / w));
}
export function lufs(file) {
  const r = run(FFMPEG, ['-hide_banner', '-nostdin', '-i', file, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr.toString(), tail = r.slice(r.lastIndexOf('Summary:'));
  const n = (re) => { const m = tail.match(re); return m && m[1] !== '-inf' && Number(m[1]) > -69.9 ? Number(m[1]) : -Infinity; };
  return { lufs: n(/I:\s+(-?[\d.]+|-inf) LUFS/), range: n(/LRA:\s+(-?[\d.]+|-inf) LU/), truePeak: n(/Peak:\s+(-?[\d.]+|-inf) dBFS/) };
}
// What an ear would tell you: where it starts, where it hits, dull or bright, clean or not.
export function measure(file) {
  const s = readSound(file), [L, R] = s, n = L.length; if (!n) fail(`${file} has no sound`);
  const { peak, at } = peakOf(s), mono = L.map((v, i) => (v + R[i]) / 2); let start = 0; while (start < n && Math.max(Math.abs(L[start]), Math.abs(R[start])) < peak * 0.05) start++;
  let end = n - 1; while (end > 0 && Math.max(Math.abs(L[end]), Math.abs(R[end])) < peak * 0.01) end--;
  let flat = 0, clipped = 0, dc = 0, zc = 0; for (let i = 1; i < n; i++) { if (Math.abs(L[i]) > 0.997 && L[i] === L[i - 1]) { if (++flat >= 2) clipped++; } else flat = 0; dc += L[i]; if (mono[i] * mono[i - 1] < 0) zc++; }
  // Events: a 10 ms level that jumps well above the 60 ms before it.
  const hop = SR / 100, env = []; for (let i = 0; i + hop <= n; i += hop) { let e = 0; for (let j = 0; j < hop; j++) e += mono[i + j] ** 2; env.push(Math.sqrt(e / hop)); }
  const events = [], top = Math.max(...env.slice(0, 200000).length ? env : [0]); env.forEach((e, i) => { const before = env.slice(Math.max(0, i - 6), i), avg = before.length ? before.reduce((x, y) => x + y) / before.length : 0; if (e > top * 0.12 && e > avg * 2.2 && (!events.length || i / 100 - events.at(-1) > 0.09)) events.push(i / 100); });
  const bright = (zc / 2 / (n / SR)), loud = lufs(file), problems = [];
  if (clipped > 2) problems.push('clipped'); if (loud.truePeak > -0.5) problems.push('too close to 0 dB'); if (Math.abs(dc / n) > 0.01) problems.push('off centre (DC)');
  if (Math.max(Math.abs(L[n - 1]), Math.abs(R[n - 1])) > peak * 0.08 && peak > 0.01) problems.push('the end is cut'); if (Math.abs(L[0]) > peak * 0.2) problems.push('clicks at the start'); if (peak < 0.001) problems.push('silent');
  return { file, seconds: +(n / SR).toFixed(3), starts: +(start / SR).toFixed(3), hit: +at.toFixed(3), ends: +(end / SR).toFixed(3), peakDb: +db(peak).toFixed(1), truePeakDb: loud.truePeak, lufs: loud.lufs, tone: bright < 400 ? 'dark' : bright < 1800 ? 'middle' : 'bright', events: events.slice(0, 200), problems };
}
