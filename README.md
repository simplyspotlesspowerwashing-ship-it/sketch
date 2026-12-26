# Rook & Rent

Chess, on a town that's for sale. A browser game for one player against three rivals, or two players on one screen.

- The board is 8x8 with a full chess army each. The two end rows are home; the other 48 squares are lots, in eight districts of six.
- A turn is one chess move, then deals: buy one lot that a piece of yours stands on, build as much as you can pay for (cottage, townhouses, landmark), hire a piece, end turn. There is no castling or en passant.
- A deed is permanent. Losing the piece that stands on it, or having a rival piece stand on it, changes nothing.
- Landing on a rival's lot costs rent, including when you capture there. Their buildings block your rooks, bishops and queens.
- Owning 4 of the 6 lots in a district controls it: double income, double rent, and landmarks are allowed.
- Win by checkmate, by controlling three districts, or by being worth more at midnight (round 24).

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
