# Word Koi

A koi pond made only of text. Water, fish and lily pads are one grid of characters, and everything moves by the characters changing.

- **Tap** the water to drop food. Space or Enter does the same.
- **Move** across it to make ripples.
- **Drag** fast and the fish scatter.

There are five pages:

- `index.html` is the pond by itself.
- `site.html` is a website for a made-up koi farm, with the pond running behind all of it. The water goes quiet under the words and comes back at the footer. The fish for sale are drawn by the same grid.
- `paper.html` is the farm again, with the dark pond set into a white page. Anything that crosses the bank flips: light characters on ink become ink on paper, and so does the name.
- `shore.html` is the same farm as a bright white page. The name is cut out of the paper so the pond shows through it, and the waterline breaks up one character at a time.
- `under.html` has a line to drag. Left of it is the painting the characters are picked from.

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
| `src/site.ts` | The koi farm page |
| `src/paper.ts` | The white page with the dark pond |
| `src/stock.ts` | The list of fish, shared by both farm pages |
| `src/shore.ts` | The white page |
| `src/under.ts` | The page with the line |
| `src/water.ts` | Ripples |
| `src/ascii.ts` | The characters, and where each one has ink |
| `src/render.ts` | Paints the pond small, then picks a character for every cell |

See [DESIGN.md](DESIGN.md) for decisions and [CREDITS.md](CREDITS.md) for sources.
