#!/usr/bin/env python3
"""Turns a finished week into a posting sheet: python3 package.py <week dir> <first day YYYY-MM-DD>
Reads BRIEF.md and out/*.mp4. Writes posts.json (for a machine) and POSTING.md (for a person)."""
import datetime as dt, hashlib, json, re, subprocess, sys
from pathlib import Path
from zoneinfo import ZoneInfo
week, first = Path(sys.argv[1]).resolve(), dt.date.fromisoformat(sys.argv[2]); ET = ZoneInfo('America/New_York')
games = {'Ride the Twister': 'https://badtowngame.com/ride-the-twister/', 'Mayor of Bad Town': 'https://badtowngame.com/mayor/', 'Rook & Rent': 'https://badtowngame.com/rook-and-rent/', 'King Tide': 'https://badtowngame.com/king-tide/'}
posts, bad = [], []
for sec in re.split(r'\n(?=## \d+\. )', (week / 'BRIEF.md').read_text())[1:]:
    m = re.match(r'## (\d+)\. (.+?) · (.+?) · Day (\d+) (AM|PM)', sec); n = int(m[1])
    def f(k):
        x = re.search(rf'^- \*\*{re.escape(k)}:\*\* (.+)$', sec, re.M)
        if not x: bad.append(f'{n}: no {k}'); return ''
        return x[1].strip().strip('`')
    vid = next(iter(sorted((week / 'out').glob(f'{n:02d}-*.mp4'))), None)
    if not vid: bad.append(f'{n}: no video'); continue
    when = dt.datetime.combine(first + dt.timedelta(int(m[4]) - 1), dt.time(7 if m[5] == 'AM' else 19, 30), ET)
    pr = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', vid])); v = next(s for s in pr['streams'] if s['codec_type'] == 'video')
    if (v['width'], v['height']) != (1080, 1920): bad.append(f'{n}: {v["width"]}x{v["height"]}')
    if not any(s['codec_type'] == 'audio' for s in pr['streams']): bad.append(f'{n}: silent')
    tags, cap, pin = f('Hashtags').split(), f('Caption'), f('Pinned comment')
    if len(tags) > 5: bad.append(f'{n}: more than 5 hashtags')
    if len(f('YouTube title')) > 100: bad.append(f'{n}: title too long')
    if m[3] not in games: bad.append(f'{n}: unknown game {m[3]}')
    posts.append(dict(n=n, name=m[2], game=m[3], url=games.get(m[3]), when=when.isoformat(), file=f'out/{vid.name}', cover=f'out/{vid.stem}.jpg', seconds=round(float(pr['format']['duration']), 1), sha256=hashlib.sha256(vid.read_bytes()).hexdigest(), caption=f'{cap}\nPlay free: badtowngame.com\n\n{" ".join(tags)}', youtube_title=f('YouTube title'), youtube_description=f'{cap}\n\nPlay {m[3]} free: {games.get(m[3])}\n\n{" ".join(tags)}', pinned=pin, pinned_youtube=pin + ' Link on our channel page.'))
posts.sort(key=lambda p: p['when'])
if bad: print('PROBLEMS\n' + '\n'.join(bad))
(week / 'posts.json').write_text(json.dumps(posts, indent=1, ensure_ascii=False) + '\n')
o = [f'# {week.name}: posting sheet', '', f'{len(posts)} videos, two a day. Times are New York. The rules for posting are in `press/social/POSTING-GUIDE.md`.', '']
for p in posts:
    t = dt.datetime.fromisoformat(p['when'])
    o += [f'## {t:%a %b} {t.day}, {t.hour % 12 or 12}:{t:%M}{t:%p}'.replace('AM', 'am').replace('PM', 'pm') + f' · {p["game"]} · {p["name"]}', '', f'**File:** `{Path(p["file"]).name}` ({p["seconds"]}s) · **Cover:** `{Path(p["cover"]).name}`', '', 'TikTok and Instagram caption:', '```', p['caption'], '```', 'YouTube title:', '```', p['youtube_title'], '```', 'YouTube description:', '```', p['youtube_description'], '```', f'Pin this comment: `{p["pinned"]}`', '']
(week / 'POSTING.md').write_text('\n'.join(o)); print(len(posts), 'packaged'); sys.exit(bool(bad))
