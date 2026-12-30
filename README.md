# Rook & Rent

Chess, on a town that's for sale. A browser game for one player against three rivals, or two players on one screen.

- The board is 8x8 with a full chess army each. The four middle ranks are the town: 30 coloured squares in ten sets of three, and two Chance squares (c4, f5). The ranks where the pieces start are never for sale.
- A turn is one chess move. If it lands on a coloured square nobody owns, you may buy that square. Then you may build on squares you own.
- Four buildings: cottage, townhouses, mansion, castle. Building needs all three squares of the colour, and a set is built up evenly. There is no limit on how many sets you own.
- Landing on a rival's square costs rent, including when you capture there. Rent runs from about a seventh of the land price (bare) to five times it (castle). Buildings never get in a piece's way.
- Landing on Chance draws one of 16 cards (`src/engine/cards.ts`): windfalls, taxes, repairs per building, bills for the rival, a free building, a storm. Amounts double after round 24, triple after round 48, and so on. The order is fixed when the game starts, the rivals plan on the average card, and a drawn card can't be taken back.
- A bill you can't cover in cash has to be raised by selling at half price: buildings and squares first, then pieces.
- Both sides start with $1,500 and there is no income per round. Capturing a piece pays what it is worth in full.
- Win by checkmate, or by bankrupting your rival. All the rules of chess apply: castling, en passant, a choice of promotion, and draws by stalemate, threefold repetition or fifty rounds in which nothing changes (neither pieces, pawns nor money).

Two ways to look at the same game: the 3D town, or a plain 2D board seen from above. Switch on the title page, in the menu, or with the cube/board button during play. The 2D board needs no WebGL and takes over by itself where the town can't be drawn.

## Run

```
npm install
npm run dev        # http://localhost:5173
npm test           # rules, rivals, boat courses
npm run build      # static site in dist/
npm run sim -- 20 baron madame 60   # rivals play each other: games, side A, side B, ms per move
```

## Layout

| Path | What |
| --- | --- |
| `src/engine` | Rules, balance numbers (`board.ts`), rivals. No DOM, no rendering. |
| `src/scene` | Three.js scene. All geometry and textures are generated; there are no art files. |
| `src/flat` | The 2D board: ordinary page elements, no WebGL. Both boards provide `src/view.ts`. |
| `src/game.ts`, `src/ui` | Turn flow, HUD, menus, saves |
| `src/audio.ts` | Synthesised effects, ambience and music |
| `e2e` | With the dev server running: `play.cjs` plays whole games by clicking, `stress.cjs` tests undo, saves, keys and screen sizes, `zoom.cjs` tests the camera, `flat.cjs` tests the 2D board, `rival.cjs` checks that the rival always finishes its turn, `pace.cjs` times those turns, `slow.cjs` runs the rival’s turns on a struggling phone (few frames, none, a slow or missing AI worker), `soak.cjs` plays whole games fast looking for errors and stalls, `smooth.cjs` measures how evenly the 2D board draws, `rival.cjs` checks the rival always finishes its turn, `scenes.cjs`, `flatshots.cjs` and `frames.cjs` take pictures |

Add `?q=high`, `?q=medium` or `?q=low` to force a graphics level, `?view=2d` or `?view=3d` to force a board.
