// The whole catalogue in one place: name -> { group, about, words, level, make, bed, dur }.
import { SOUNDS, make } from './synth.mjs';
import { THINGS } from './sounds-things.mjs';
import { SCREEN } from './sounds-screen.mjs';
for (const s of Object.values(SOUNDS)) s.group ||= 'basic';
for (const more of [THINGS, SCREEN]) for (const [n, s] of Object.entries(more)) { if (SOUNDS[n]) throw new Error('two sounds are called ' + n); SOUNDS[n] = s; }
export { SOUNDS, make };
