---
name: ear-double
description: Make sound effects without recordings, measure sounds you cannot hear, and place sound, music and voice on a video so that every hit lands on its frame. Use for "add sound effects", "sound design", "mix the music under the voice", "is this audio OK", "ხმები დაადე", "ხმოვანი ეფექტი", "მუსიკა დაადე ვიდეოს", "ხმა შეამოწმე", "звуковые эффекты", "озвучь монтаж", "наложи музыку". Not for speech synthesis or translation (title-translate).
---

# ear-double

Three jobs: make a sound, hear a sound, put sounds on a picture. Everything is `node scripts/ear.mjs`.

## Where things are

`scripts/`, `examples/` and `references/` are inside this skill's own folder: call them by their full path (`node "<skill folder>/scripts/ear.mjs" ...`). Write specs and results in the user's project folder, never in the skill folder.


## Make

There are 501 sounds in 15 groups: `list` shows the groups, `list workshop` one group, and [references/sounds.md](references/sounds.md) all of them. `list "ტყავის ჩანთა"` finds by words in Georgian, Russian or English and gives up to 12: read what they are and make the one that fits by its exact name (`make silver-drop`), rather than trusting the first.
`make "metal ring" --out ring.wav` with `--seed 2` (another take), `--pitch -4` (bigger, lower), `--length 2`, `--events 4 --gap 0.4` (hammering), `--takes 3`. Read the answer: which sound was chosen, where it hits, and `clean` or `PROBLEMS`.

These sounds are computed, not recorded. Interface, film, game and drum sounds are convincing; materials, water, animals and voices in a cafe are only like the real thing; instruments and music beds are simple. For real craft sound ask the user to record ten seconds on a phone in the workshop, and use that.

## Hear

`hear FILE...` gives length, start, hit, loudness, peak, dark or bright, events, and problems (clipped, cut end, silent). `picture FILE --out x.png` draws the sound; open it. You measure, you do not hear: tell the user to listen once before anything goes out.

## Score a video

Write a cue sheet, or take the `.cues.json` that motion-graphic, auto-animation or montage leaves next to its video:

```json
{ "cues": [ { "t": 1.2, "kind": "whoosh" }, { "t": 4.0, "kind": "metal", "gain": -3, "keep": true }, { "t": 6, "file": "my-hammer.wav" } ] }
```

`node scripts/ear.mjs score film.cues.json --video film.mp4 --out film-sound.mp4 --music song.mp3 --voice voice.wav --mine my-sounds/`

- `t` is the moment on the picture. The loudest point of the sound is put there, so a whoosh starts earlier by itself. `"align": "start"` turns that off.
- `--mine DIR`: a file named after a kind (`metal.wav`) replaces the made one.
- `--bed NAME` puts a background under everything: a place (`sea-pebbles`, `cafe`, `workshop-bed`; `list place`), music (`bed-piano`, `bed-panduri`, `bed-luxury`; `list bed`) or a beat (`beat-calm`). These are free to use anywhere, in adverts too. `--replace` drops the old sound of the video.
- Music steps back under a voice. The result is set to -14 LUFS (`--lufs` changes it).

**Choose, do not decorate.** Watch the frames first. In 15 seconds 3 to 6 effects are enough: the turn of the story, the product, the logo. Delete the other cues, or let `--max 0.4` (a number a second) keep the strongest. Repeated events get the same kind; takes vary by themselves. No sound for something the picture does not show.

**Rights.** Music needs a licence for the place it will be used. A business account may not use most chart songs, even inside the app. Ask where a track came from.

## House rules

- Answer in the user's language. Ask at most one round of questions, only for facts you cannot decide yourself; state every other assumption in one line and go on.
- Never invent a price, a material, a date, a review or a fact about the business. Leave it out or ask.
- Nothing is published, sent or paid for without a clear yes to that exact step.
