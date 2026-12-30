# Weekly run: 14 new videos

Read this top to bottom, then do it. It takes roughly two to three hours, mostly rendering. Work on branch `claude/tender-keller-sqfnai` (create it from the default branch if it is gone).

## Rules
- Two a day, 14 in total, 3 or 4 per game. New games count once they are `live` in `site/games.json`.
- PG, original, no real people, no politics. Deadpan, short sentences.
- Real gameplay only. You may stage positions and cameras. You may not show anything the game does not do.
- Never edit `games/` or the site. Never post, never log in to anything, never pay for anything.
- Do not repeat a hook, a payoff or an opening shot from an earlier week.

## Steps
1. **Read** `GAMES-ON-CAMERA.md`, `PLAYBOOK.md`, last week's `BRIEF.md` and `edits.mjs`, and any `results/week-*.csv`.
2. **Plan.** Have the `social-media-master` agent (`.claude/agents/social-media-master.md`; if it cannot be started by name, give a general agent that file as its instructions) write `weeks/week-NN/BRIEF.md` in the same format as last week. `tools/package.py` reads it, so keep the headings and field names exact.
3. **Stage.** One `shots/<name>.mjs` per gameplay clip, copied from the nearest earlier shot. Kits: `tools/twister.mjs`, `rook.mjs`, `kingtide.mjs`. Check stills first: `node tools/capture.mjs shots/x.mjs /tmp/x --draft --stills 0,1,2.5`. Chess positions must be checked with python-chess (`pip install chess`).
4. **Render** in the background, one at a time: `tools/render-queue.sh <shots dir> <footage dir> <names>`. About 1.5s a frame, so a 10s clip is 7 to 8 minutes. Do not start a second render: it slows both.
   Mayor skits: `node press/skits/render.mjs <skit> --silent --clean --out <footage dir>` (`--clean` removes on-screen text). Unused finished skits come first; write new ones in `press/skits/` with the same engine when they run out.
5. **Cut.** Write `weeks/week-NN/edits.mjs`, then `node tools/edit.mjs <week dir> <footage dir> [id]`. Look at a contact sheet of every video. Run `tools/check.sh <week dir>`: the only black or frozen stretch should be the end card. Check text does not cover the action and loudness is near -14 LUFS.
6. **Review.** The `social-media-master` agent scores every finished video from its own frames. Fix what it sends back. Nothing under 10 ships; replace it if you must.
7. **Package.** `python3 tools/package.py weeks/week-NN <first Monday>`. It must print no problems.
8. **Deliver.** Google Drive folder "Badtown Skits" (`1UmjF9fBUTyqYieUUY8ldgbemgABPIark`): make "Week NN", upload the 14 `.mp4`, the covers and `POSTING.md`. Put nothing outside that folder. Upload by file reference, not by pasting bytes. The connector takes about 7 MB a file: send bigger ones to the owner in the chat, or as smaller copies if the owner has said yes to that. For images set `disableConversionToGoogleType`, or they turn into Google Docs. Results come back in the "Week NN results" sheet in that folder: copy them to `results/`.
9. **Commit and push** everything except `out/`. No pull request.
10. **Report** in a few lines: the 14 hooks, the review scores, what last week's numbers changed, and anything that failed. If Drive is not connected, say so first and send the videos in the chat instead.

If time or the machine runs out, deliver the finished ones in posting order and say how many are missing. Ten good ones beat fourteen weak ones.

## Saved for later weeks
- King Tide: a warship broadside (its crew fires on its own); an army defending against the ice crossing.
- Ride the Twister: seed 3 on autopilot lassos the same bucking shark five times in a row (`tools/find-runs.mjs`).
- Mayor: Gerald renames the town; the crab waiter (needs a closer crop); the rain cloud.
