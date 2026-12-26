# Rook & Rent

Chess, on a town that's for sale. A browser game for one player against three rivals, or two players on one screen.

- The board is 7x7. The two end rows are home; every other square is a lot you can own.
- A turn is one chess move, then one optional deal: buy the lot a piece stands on, build, take over a rival's lot, or hire a piece.
- Landing on a rival's lot costs rent. Their buildings block your rooks, bishops and queens. Standing on their lot stops its income.
- Owning a whole district doubles its income and unlocks its landmark.
- Win by checkmate, by holding two whole districts through your rival's next turn, or by being worth more at midnight (round 24).

## Run

```
npm install
npm run dev        # http://localhost:5173
npm test           # rules, balance invariants, boat courses
npm run build      # static site in dist/
npm run sim -- 20 baron madame 60   # rivals play each other: games, side A, side B, ms per move
```

## Layout

| Path | What |
| --- | --- |
| `src/engine` | Rules, balance numbers (`board.ts`), rivals. No DOM, no rendering. |
| `src/scene` | Three.js scene. All geometry and textures are generated; there are no art files. |
| `src/game.ts`, `src/ui` | Turn flow, HUD, menus, saves |
| `src/audio.ts` | Synthesised effects, ambience and music |
| `e2e` | With the dev server running: `play.cjs` plays whole games by clicking, `stress.cjs` tests undo, saves, keys and screen sizes, `scenes.cjs` and `frames.cjs` take pictures |

Add `?q=high`, `?q=medium` or `?q=low` to force a graphics level.
