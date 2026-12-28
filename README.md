# Word Koi

Type anything and your letters turn into koi. Every fish is made only of the words you typed.

- **Type** and the letters gather on the water to spell it, then swim off. One koi per word, more if you only wrote a few.
- **Tap** to feed them. They eat punctuation, and what they eat shows up in the text on their backs.
- **Drag** to stir. Letters come loose from the fish and find their way back.
- **Call back** and they spell your words again.
- **Picture** makes a card of your pond. The link carries your words, so `#happy-new-year` opens that pond.

The same word always gets the same markings.

## Run it

```
npm install
npm run dev          # http://localhost:5510, with a Record button that only exists here
npm test
npm run build        # relative paths, runs from any folder
npm run build:site   # for mariashowalter.com/word-koi/
```

`scripts/film.mjs` films the demo frame by frame while `npm run dev` is running. It needs Playwright and ffmpeg.

## Where things are

| File | What it does |
|---|---|
| `src/koi.ts` | Setting the type on the body, swimming, eating, fins |
| `src/varieties.ts` | Coats for seven real koi varieties |
| `src/pond.ts` | Spelling words, stirring, feeding, putting a frame together |
| `src/water.ts` | Ripples |
| `src/pads.ts` | Lily pads and lotus |
| `src/render.ts` | WebGL 2, no libraries |

See [DESIGN.md](DESIGN.md) for decisions and [CREDITS.md](CREDITS.md) for sources.
