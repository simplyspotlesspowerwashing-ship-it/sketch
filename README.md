# Rook & Rent

Chess, on a town that's for sale. A browser game for one player against three rivals, or two players on one screen.

- The board is 8x8 with a full chess army each. 24 squares are coloured, in eight sets of three. Grey squares and the home rows are never for sale.
- A turn is one chess move. If it lands on a coloured square nobody owns, you may buy that square. Then you may build on squares you own.
- One cottage is always allowed. Townhouses and landmarks need the full colour set, which also doubles rent.
- A deed is permanent. Losing the piece that stands on it, or having a rival piece stand on it, changes nothing.
- Landing on a rival's square costs rent, including when you capture there. Without the money you can't land. Buildings block rival rooks, bishops and queens.
- Both sides start with $1,500. There is no income per round: money comes from rent and from capturing pieces.
- Win by checkmate, by owning three full colour sets, or by being worth more at midnight (round 30). There is no castling or en passant.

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
| `src/game.ts`, `src/ui` | Turn flow, HUD, menus, saves |
| `src/audio.ts` | Synthesised effects, ambience and music |
| `e2e` | With the dev server running: `play.cjs` plays whole games by clicking, `stress.cjs` tests undo, saves, keys and screen sizes, `zoom.cjs` tests the camera, `scenes.cjs` and `frames.cjs` take pictures |

Add `?q=high`, `?q=medium` or `?q=low` to force a graphics level.
