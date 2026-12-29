#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { FFMPEG, FFPROBE, SR, amp, db, fail, gain, lufs, measure, peakOf, readSound, run, shortLevel, writeSound } from './audio.mjs';
import { SOUNDS, make } from './catalog.mjs';

const HELP = `ear-double: make sounds, listen to sounds, and put sounds on a picture.

  list                               the groups; list GROUP shows one; list all shows every sound
  list "WORDS"                       the sounds that fit some words (ka, ru, en)
  make "WORDS" --out x.wav           [--seed 1] [--pitch -3] [--length 2] [--events 4] [--gap 0.4] [--takes 3]
  hear FILE...                       length, where it starts and hits, loudness, problems [--json]
  picture FILE --out x.png           a spectrogram to look at
  score cues.json --out mix.wav      put sounds, music and voice on a timeline
        [--video film.mp4]           also writes the video with the new sound (--out film-sound.mp4)
        [--music m.mp3] [--voice v.wav] [--bed sea-pebbles] [--mine DIR] [--lufs -14] [--max 1.2]`;

const args = { _: [] }; { const v = process.argv.slice(2); for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) { const n = v[i + 1]; if (n === undefined || n.startsWith('--')) args[v[i].slice(2)] = true; else { args[v[i].slice(2)] = n; i++; } } else args._.push(v[i]); }
const num = (k, d) => { if (args[k] === undefined) return d; const n = Number(args[k]); if (!Number.isFinite(n)) fail(`--${k} needs a number`); return n; };

function find(text) { // the best sounds for some words, whole word first, then the start of a word (Georgian and Russian endings)
  if (SOUNDS[text]) return [[text, 99]];
  const words = text.toLowerCase().split(/[^\p{L}\p{N}-]+/u).filter((w) => w.length > 1);
  const fits = (w, s, name) => { const own = [name, ...s.words.toLowerCase().split(' ')]; if (own.includes(w)) return 3; return w.length > 3 && own.some((o) => o.length > 3 && (o.startsWith(w.slice(0, Math.max(4, w.length - 3))) || w.startsWith(o.slice(0, Math.max(4, o.length - 2))))) ? 2.5 : 0; };
  const all = Object.entries(SOUNDS), score = Object.fromEntries(all.map(([n]) => [n, 0]));
  for (const w of words) { const got = all.map(([n, s]) => [n, fits(w, s, n)]).filter((x) => x[1]); for (const [n, v] of got) score[n] += v / got.length; } // a word many sounds share says less
  for (const [n, s] of all) if (score[n] && s.group === 'basic') score[n] += 0.05; // the plain choice first when equal
  return Object.entries(score).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
}
// Every single sound leaves here with the level its kind has in a mix.
const leveled = (name, opt) => { const s = make(name, opt); gain(s, amp(SOUNDS[name].level - shortLevel(s))); const { peak } = peakOf(s); if (peak > 0.89) gain(s, 0.89 / peak); return s; };
const line = (m) => `${path.basename(m.file)}: ${m.seconds} s, starts ${m.starts} s, hits ${m.hit} s, peak ${m.peakDb} dB, ${Number.isFinite(m.lufs) ? m.lufs + ' LUFS' : 'too short for LUFS'}, ${m.tone}, ${m.problems.length ? 'PROBLEMS: ' + m.problems.join(', ') : 'clean'}`;

const cmd = args._[0], rest = args._.slice(1);
if (cmd === 'list') {
  const groups = {}, text = rest.join(' '); for (const [n, s] of Object.entries(SOUNDS)) (groups[s.group] ||= []).push(n);
  if (!text) { Object.entries(groups).forEach(([g, n]) => console.log(`${g.padEnd(10)} ${String(n.length).padStart(3)}  ${n.slice(0, 7).join(', ')} ...`)); console.log(`${Object.keys(SOUNDS).length} sounds. list GROUP, or list "words"`); }
  else { const pick = text === 'all' ? Object.keys(SOUNDS) : groups[text] || find(text).slice(0, 12).map((x) => x[0]); if (!pick.length) console.log('nothing fits these words'); pick.forEach((n) => console.log(`${n.padEnd(18)} ${SOUNDS[n].about}${SOUNDS[n].bed ? ' [repeats]' : ''}`)); }
} else if (cmd === 'make') {
  const text = rest.join(' '); if (!text || typeof args.out !== 'string') fail('usage: make "WORDS" --out x.wav'); const found = find(text);
  if (!found.length) fail(`there is no sound for "${text}". See "list". Record it, or use your own file with score --mine DIR.`);
  const name = found[0][0], takes = num('takes', 1);
  for (let i = 0; i < takes; i++) { const out = takes > 1 ? args.out.replace(/(\.\w+)$/, `-${i + 1}$1`) : args.out; writeSound(out, leveled(name, { seed: num('seed', 0) + i, pitch: num('pitch', 0), length: num('length'), events: num('events', 1), gap: num('gap') })); const m = measure(out); if (SOUNDS[name].bed) m.problems = m.problems.filter((p) => p !== "the end is cut"); console.log(`[${name}] ` + line(m) + (SOUNDS[name].bed ? ", repeats without a seam" : "")); }
  if (found.length > 1) console.log('also possible: ' + found.slice(1, 4).map((x) => x[0]).join(', '));
} else if (cmd === 'hear') {
  if (!rest.length) fail('usage: hear FILE...'); const all = rest.map(measure); if (args.json) console.log(JSON.stringify(all, null, 1)); else all.forEach((m) => { console.log(line(m)); if (m.events.length > 1) console.log(`  ${m.events.length} events at ${m.events.slice(0, 16).join(', ')}${m.events.length > 16 ? ' ...' : ''} s`); });
} else if (cmd === 'picture') {
  if (!rest[0] || typeof args.out !== 'string') fail('usage: picture FILE --out x.png'); run(FFMPEG, ['-v', 'error', '-y', '-nostdin', '-i', rest[0], '-lavfi', 'showspectrumpic=s=1200x500:scale=log:fscale=log', '-frames:v', '1', args.out]); console.log('wrote ' + args.out);
} else if (cmd === 'score') score();
else { console.log(HELP); if (cmd && cmd !== 'help') process.exitCode = 1; }

function score() {
  if (!rest[0] || typeof args.out !== 'string') fail('usage: score cues.json --out mix.wav [--video film.mp4]');
  const base = path.dirname(path.resolve(rest[0])); let sheet; try { sheet = JSON.parse(fs.readFileSync(rest[0], 'utf8').replace(/^\uFEFF/, '')); } catch (e) { fail(`cannot read ${rest[0]}: ${e.message}`); }
  const rel = (f, fromSheet) => f && path.resolve(fromSheet ? base : process.cwd(), f), pickFile = (k) => (args[k] ? rel(args[k]) : rel(sheet[k], true));
  const video = pickFile('video'), music = pickFile('music'), voice = pickFile('voice'), mine = pickFile('mine'), bed = args.bed || sheet.bed, target = num('lufs', sheet.lufs ?? -14);
  let info; if (video) { info = JSON.parse(run(FFPROBE, ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', video]).stdout); }
  const total = video ? Number(info.format.duration) : sheet.duration || Math.max(...(sheet.cues || []).map((c) => c.t)) + 2; if (!(total > 0)) fail('no length: give --video, or "duration" in the cue sheet');
  const n = Math.round(total * SR), mix = [new Float32Array(n), new Float32Array(n)], duck = new Float32Array(n).fill(1), report = [];
  const put = (s, at, g = 1) => { const o = Math.round(at * SR); s.forEach((c, ch) => { for (let i = Math.max(0, -o); i < c.length && i + o < n; i++) mix[ch][i + o] += c[i] * g; }); };
  const level = (s, to) => { const file = path.join(path.dirname(path.resolve(args.out)), `.level-${process.pid}.wav`); writeSound(file, s); const now = lufs(file).lufs; fs.rmSync(file); return Number.isFinite(now) ? gain(s, amp(to - now)) : s; };
  fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });

  // 1. effects. Busy moments are thinned: fewer sounds are better than a rattle.
  const own = mine && fs.existsSync(mine) ? Object.fromEntries(fs.readdirSync(mine).filter((f) => /\.(wav|mp3|ogg|flac|m4a)$/i.test(f)).map((f) => [path.parse(f).name.toLowerCase(), path.join(mine, f)])) : {};
  const RANK = { logo: 9, hit: 8, thump: 7, whoosh: 6, pop: 5, tick: 2, scribble: 1 }, gapMin = num('gap', sheet.gap ?? 0.12), used = {};
  let cues = (sheet.cues || []).map((c, i) => ({ ...c, i, kind: c.kind || c.sound })).filter((c) => c.t >= 0 && c.t < total).sort((a, b) => a.t - b.t);
  const kept = []; for (const c of cues) { const last = kept.at(-1); if (last && c.t - last.t < gapMin && !c.keep) { if ((RANK[c.kind] ?? 6) > (RANK[last.kind] ?? 6) && !last.keep) kept[kept.length - 1] = c; continue; } kept.push(c); }
  const perSecond = num('max', sheet.max ?? 0); let keptFinal = kept;
  if (perSecond) { const limit = Math.max(1, Math.round(total * perSecond)); keptFinal = [...kept].sort((a, b) => !!b.keep - !!a.keep || (RANK[b.kind] ?? 6) - (RANK[a.kind] ?? 6)).slice(0, limit).sort((a, b) => a.t - b.t); }
  for (const c of keptFinal) {
    const take = (used[c.kind] = (used[c.kind] ?? -1) + 1); let s, from;
    if (c.file) { s = readSound(path.resolve(base, c.file)); from = 'file'; } else if (own[String(c.kind).toLowerCase()]) { s = readSound(own[String(c.kind).toLowerCase()]); from = 'own recording'; } else { const f = find(String(c.kind)); if (!f.length) fail(`cue at ${c.t} s: no sound for "${c.kind}"`); s = leveled(f[0][0], { seed: c.seed ?? take, pitch: c.pitch, length: c.length, events: c.events }); from = f[0][0]; }
    if (from === 'file' || from === 'own recording') { gain(s, amp(-20 - shortLevel(s))); const { peak } = peakOf(s); if (peak > 0.89) gain(s, 0.89 / peak); }
    // The loudest moment of the sound lands on the frame, unless the cue says "start".
    const hit = c.align === 'start' || c.kind === 'scribble' ? 0 : peakOf(s).at; put(s, c.t - hit, amp(c.gain || 0)); report.push(`${c.t.toFixed(2)} s  ${from}${hit ? `, starts ${(c.t - hit).toFixed(2)} s so that it hits on the frame` : ''}`);
  }
  // 2. voice: music steps back while someone speaks.
  const speech = [];
  const listen = (s, at) => { const hop = SR / 50, first = Math.round(at * SR); for (let i = 0; i < s[0].length; i += hop) { let e = 0; const m = Math.min(hop, s[0].length - i); for (let j = 0; j < m; j++) e += s[0][i + j] ** 2; if (Math.sqrt(e / m) > 0.012) speech.push([first + i - 0.12 * SR, first + i + 0.35 * SR]); } };
  if (voice) { const s = level(readSound(voice), -16); const at = sheet.voiceAt || 0; put(s, at); listen(s, at); }
  const hasOld = video && info.streams.some((x) => x.codec_type === 'audio'); if (hasOld && !args.replace) { const s = level(readSound(video), voice ? -26 : -18); put(s, 0); if (!voice) listen(s, 0); }
  if (speech.length) { for (const [a, b] of speech) for (let i = Math.max(0, a | 0); i < Math.min(n, b | 0); i++) duck[i] = 0; let g = 1; const low = amp(-(sheet.duck ?? 10)); for (let i = 0; i < n; i++) { const to = duck[i] ? 1 : low; g += (to - g) * (to < g ? 0.00035 : 0.00006); duck[i] = g; } }
  // 3. music and background, repeated to the end and faded out.
  const under = (s, isLoop) => { const len = s[0].length; mix.forEach((m, ch) => { for (let i = 0; i < n; i++) { if (!isLoop && i >= len) break; const out = Math.min(1, i / (0.3 * SR), (n - i) / (1.2 * SR)); m[i] += s[ch][i % len] * duck[i] * out; } }); };
  if (music) { let s = level(readSound(music, total + 1), voice || hasOld ? -22 : -18); under(s, true); report.push('music: ' + path.basename(music)); }
  if (bed) { const f = find(bed); if (!f.length || !SOUNDS[f[0][0]].bed) fail(`"${bed}" is not a background. See: list place, list bed.`); under(level(make(f[0][0], {}), music ? -36 : voice || hasOld ? -30 : -24), true); report.push('background: ' + f[0][0]); }
  if (!report.length && !voice && !hasOld) fail('nothing to mix: no cues, music, voice or background');

  // 4. final loudness, with a limiter for the peaks.
  const isVideo = video && /\.(mp4|mov|mkv|webm)$/i.test(args.out), wav = isVideo ? args.out.replace(/\.\w+$/, '.mix.wav') : args.out.replace(/\.\w+$/, '.wav'), raw = path.join(path.dirname(path.resolve(args.out)), `.raw-${process.pid}.wav`);
  const pk = peakOf(mix).peak; if (pk > 0.98) gain(mix, 0.98 / pk); writeSound(raw, mix); const before = lufs(raw).lufs, effectsOnly = !music && !voice && !hasOld && !bed;
  let push = Number.isFinite(before) ? target - before : 0; if (effectsOnly) push = Math.min(push, -1.5 - db(peakOf(mix).peak));
  const to = (p, f) => run(FFMPEG, ['-v', 'error', '-y', '-nostdin', '-i', raw, '-af', `highpass=f=25,volume=${p.toFixed(2)}dB,aresample=192000,alimiter=limit=0.79:attack=3:release=80:level=false,aresample=${SR}`, '-c:a', 'pcm_s16le', f]);
  to(push, wav); if (!effectsOnly && Number.isFinite(before)) { const got = lufs(wav).lufs; if (Math.abs(got - target) > 0.5) to(push + clampTo(target - got, 4), wav); } fs.rmSync(raw);
  report.forEach((r) => console.log(r)); if (cues.length > keptFinal.length) console.log(`${cues.length - keptFinal.length} of ${cues.length} cues left out: too close together`);
  console.log(line(measure(wav)));
  if (isVideo) { run(FFMPEG, ['-v', 'error', '-y', '-nostdin', '-i', video, '-i', wav, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', /webm$/i.test(args.out) ? 'libopus' : 'aac', '-b:a', '192k', '-shortest', args.out]); fs.rmSync(wav); console.log('wrote ' + args.out); } else if (/\.(mp3|ogg|flac|m4a)$/i.test(args.out)) { writeSound(args.out, readSound(wav)); fs.rmSync(wav); console.log('wrote ' + args.out); } else console.log('wrote ' + wav);
}
function clampTo(v, m) { return Math.max(-m, Math.min(m, v)); }
