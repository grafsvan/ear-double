# ear-double

501 ხმა ჩანაწერის გარეშე (ეფექტები, მასალები, სახელოსნო, ინტერფეისი, ბუნება, თამაში, ინსტრუმენტები, ფონური მუსიკა), ხმის გაზომვა და ვიდეოზე ზუსტად კადრში დადება. ძებნა ქართულადაც მუშაობს.

501 sounds without recordings (effects, materials, workshop, interface, nature, games, instruments, music beds), sound measuring, and a mixer that puts each hit exactly on its frame. Search in Georgian, Russian and English.

ხმების სრული სია / The full list: [references/sounds.md](references/sounds.md)

## დაყენება / Install

Node.js 22+ და ffmpeg. სხვა არაფერი. / Node.js 22+ and ffmpeg. Nothing else.

```
git clone https://github.com/grafsvan/ear-double ~/.claude/skills/ear-double
```

Windows PowerShell: `git clone https://github.com/grafsvan/ear-double "$HOME\.claude\skills\ear-double"`

მერე Claude Code-ში უბრალოდ დაწერე, რა გინდა. / Then just say what you want in Claude Code.

## გამოყენება ხელით / Use by hand

```
node scripts/ear.mjs list
node scripts/ear.mjs make "ბეჭედი" --out ring.wav
node scripts/ear.mjs hear ring.wav
node scripts/ear.mjs score examples/cues.json --out mix.wav
```



## საზღვრები / Limits

- 501 გამოთვლილი ხმა. ნამდვილ ჩანაწერს ბოლომდე ვერ ცვლის. / 501 computed sounds. They do not fully replace real recordings.
- პროგრამა ზომავს, მაგრამ ვერ „ისმენს“: გამოქვეყნებამდე ადამიანმა მოუსმინოს. / It measures but does not hear: a person should listen before publishing.
- შემოწმებულია მხოლოდ Windows-ზე. / Tested on Windows only; macOS and Linux are untested.

## წარმოშობა და ლიცენზია / Origin and licence

The idea of giving an agent sounds and "ears" is known from [earshot](https://github.com/Leonxlnx/earshot) (922 designs, many learned from recordings). The code and the sounds here are new and separate.

MIT, see `LICENSE`.
