# Word Koi

A koi pond made only of text. Water, fish and lily pads are one grid of characters, and everything moves by the characters changing.

- **Tap** the water to drop food. Space or Enter does the same.
- **Move** across it to make ripples.
- **Drag** fast and the fish scatter.

There are two versions:

- `index.html` is the pond by itself.
- `footer.html` is the pond as the footer of a made-up tea room's website. The page lifts off the water, the name lies half under it, and the nearest fish come to look at whichever link you point at.

## Run it

```
npm install
npm run dev          # http://localhost:5510, with a Record button that only exists here
npm test
npm run build        # relative paths, runs from any folder
npm run build:site   # for mariashowalter.com/word-koi/
```

`scripts/check.mjs` pokes at a production build (`npm run preview`) and `scripts/look.mjs` takes stills. Both need Playwright.

## Where things are

| File | What it does |
|---|---|
| `src/koi.ts` | How a koi swims, turns, eats and gets scared |
| `src/pond.ts` | The fish, food and lily pads together |
| `src/hands.ts` | Tapping, moving and dragging |
| `src/footer.ts` | The tea room page |
| `src/water.ts` | Ripples |
| `src/ascii.ts` | The characters, and where each one has ink |
| `src/render.ts` | Paints the pond small, then picks a character for every cell |

See [DESIGN.md](DESIGN.md) for decisions and [CREDITS.md](CREDITS.md) for sources.
