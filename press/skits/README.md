# Bad Town skits: short-form video

Vertical 1080×1920, 30fps, H.264 + AAC, loudness-normalised. Captions are burned in, so they work with the sound off. Every sound is synthesised (no samples, nothing to license).

| File | Length | Hook (first second) | Payoff |
|---|---|---|---|
| `out/01-button.mp4` | 24s | "Rule #1 of Bad Town: Never let the raccoon press the button." | The pocket cousin presses it. "Technically, I didn't press it." |
| `out/02-reginald.mp4` | 26s | "Reginald has been crossing this road since 1987." | He forgot his lettuce. "See you in 2065." |
| `out/03-finn.mp4` | 10.9s | "Finn has pitched this 47 times today." | "…Who are you?" Seamless loop: it replays into the opening. |

### Round 2: original skits (pose-to-pose animation, face rig, shot/reverse-shot)
| File | Length | Format | Payoff |
|---|---|---|---|
| `out/04-pov-9am.mp4` | 27.6s | POV, first person at the desk | The stamp gets arrested, then 400 cousins. "It is now 9:04am." |
| `out/05-goose-union.mp4` | 31.2s | Negotiation, shot/reverse-shot | "That was 'thank you'. He's still taking the car." |
| `out/06-cloudia.mp4` | 26.5s | Split-screen news broadcast | "It's complicated." Thunderstorm in the studio. |
| `out/07-fire-safety.mp4` | 30.1s | Classroom | Pip passes, the certificate catches fire. "Can I get a laminated one?" |

## Posting copy (suggested)
- **01:** "Never. Let. The raccoon. Press the button. 🦝🔴" Pin a comment: "Who's your deputy in Bad Town?"
- **02:** "39 years. 4 metres. 1 lettuce. 🐢🥬" Pin a comment: "Should the town build him a bridge? Yes or no."
- **03:** "Big idea! 🐟 (watch it twice)". Post it with no end card. The loop is what drives rewatches.
- Tags: #indiegame #cozygame #browsergame #animation #mayorofbadtown

Order: post 03 first (cheapest to watch, loop-friendly), then 01, then 02 (the longest).

## Rebuilding / making more
```
node press/skits/render.mjs 01-button                # → press/skits/out/01-button.mp4
node press/skits/render.mjs 01-button --stills 3,9.5 # PNG frames for checking
```
- `engine/engine.js`: timeline maths, rigged full-body actors (walk, plod, hop, roll, blink, mouth sync), portrait cut-ins, captions, titles, end card
- `engine/town.js`: the vector town street, redrawn from the game's Town scene, with a day/night sky
- `audio.py`: character babble voices, sound effects and the music bed, built from each skit's cue list
- A skit is a folder with `index.html` and `skit.js`: build the set, load the cast, write `say()` lines and `cue()` sounds, then animate everything in `render(t)`.
