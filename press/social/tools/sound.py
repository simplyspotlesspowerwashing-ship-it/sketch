"""Mixes a video's sound: the game's own audio cut to the edit, a quiet music bed, and a few hits.
python3 sound.py mix.json out.wav
mix.json: {dur, clips:[{wav, from, to, at, speed, gain}], bed:{style, gain, from, to, stops:[[t0,t1]]}, hits:[{t, name, gain}]}"""
import json, sys, wave, os
import numpy as np
SR = 48000; rng = np.random.default_rng(4)
def T(d): return np.arange(int(d * SR)) / SR
def filt(x, f):
    n = 1 << (len(x) - 1).bit_length(); X = np.fft.rfft(x, n); q = np.fft.rfftfreq(n, 1 / SR); return np.fft.irfft(X * f(q), n)[:len(x)]
lp = lambda x, c: filt(x, lambda f: 1 / np.sqrt(1 + (f / c) ** 4)); hp = lambda x, c: filt(x, lambda f: 1 - 1 / np.sqrt(1 + (f / c) ** 4)); bp = lambda x, c, w=.5: filt(x, lambda f: np.exp(-(np.log2(np.maximum(f, 1) / c) / w) ** 2))
noise = lambda d: rng.standard_normal(int(d * SR))
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def pluck(m, d=.5, soft=.5):
    N = int(SR / hz(m)); b = lp(rng.uniform(-1, 1, N * 2), 1500 + 3500 * soft)[:N]; n = int(d * SR); y = np.zeros(n); y[:N] = b
    k = .5 * .994
    for i in range(N, n, N): j = min(N, n - i); p = y[i - N:i]; q = np.roll(p, 1); y[i:i + j] = (k * (p + q))[:j]
    y *= np.minimum(1, np.arange(n)[::-1] / (.05 * SR)); return y / (np.abs(y).max() + 1e-9)
def tom(f=70, d=.5, g=1): t = T(d); return g * (np.sin(2 * np.pi * (f * t + f * .5 * (1 - np.exp(-t * 28)) / 28 * 6)) * np.exp(-t * 7) + .25 * lp(noise(d), 900) * np.exp(-t * 40))
def boom(d=1.4): t = T(d); y = np.sin(2 * np.pi * (38 * t + 3.2 * (1 - np.exp(-t * 14)))) * np.exp(-t * 3) + .5 * lp(noise(d), 500) * np.exp(-t * 7); return np.tanh(y * 1.6)
def crunch(d=.24):
    y = np.zeros(int(d * SR))
    for k in range(9): i = int(rng.uniform(0, .13) * SR); g = bp(noise(.03), rng.uniform(1400, 4200), .6) * np.exp(-T(.03) * 130); y[i:i + len(g)] += g[:len(y) - i]
    return y / np.abs(y).max()
def stamp(): t = T(.3); return np.tanh(1.5 * (np.sin(2 * np.pi * (85 * t + 2.2 * (1 - np.exp(-t * 40)))) * np.exp(-t * 16) + .5 * bp(noise(.3), 1300, .8) * np.exp(-t * 55)))
def whoosh(d=.35): t = T(d); e = np.sin(np.pi * t / d) ** 2; return bp(noise(d), 900, .9) * e / 2
def pop(): t = T(.09); return np.sin(2 * np.pi * (420 * t + 1800 * t * t)) * np.exp(-t * 38)
def bell(m=84, d=1.0): t = T(d); return sum(a * np.sin(2 * np.pi * hz(m) * r * t) * np.exp(-t * k) for a, r, k in [(1, 1, 4), (.5, 2.76, 7), (.25, 5.4, 12)]) / 1.7
def fire(d=1.3): t = T(d); return np.tanh(1.7 * (lp(noise(d), 1100) * np.exp(-t * 2.6) * np.minimum(1, t * 30) + .9 * boom(d)))
def crash(d=.7):
    y = bp(noise(d), 2600, 1.1) * np.exp(-T(d) * 9) * .8
    for f in (523, 811, 1377, 2210): y += .22 * np.sin(2 * np.pi * f * T(d)) * np.exp(-T(d) * 8)
    b = tom(80, .4); y[:len(b)] += b; return y / np.abs(y).max()
def scratch(d=.28): t = T(d); return bp(noise(d), 1500, .5) * np.sin(np.pi * t / d) * np.sign(np.sin(2 * np.pi * 19 * t)) * .8
def sniff(d=.13): t = T(d); return bp(noise(d), 2300, .6) * np.sin(np.pi * t / d) ** 2
def siren(d=1.6): t = T(d); f = 640 + 210 * np.sign(np.sin(2 * np.pi * 1.7 * t)); y = np.sin(2 * np.pi * np.cumsum(f) / SR); return lp(y + .3 * np.sign(y), 1800) * .5 * np.minimum(1, (d - t) * 12)
def rise(d=1.0): t = T(d); return np.sin(2 * np.pi * (180 * t + 170 * t * t / d)) * (t / d) ** 2 * .6 + bp(noise(d), 2500, 1) * (t / d) ** 3 * .5
def low(d=2.2): t = T(d); return (np.sin(2 * np.pi * 46 * t) + .6 * np.sin(2 * np.pi * 69.4 * t + np.sin(3 * t))) * np.sin(np.pi * t / d) * .7
def bubble(): t = T(.18); return np.sin(2 * np.pi * (260 * t + 1500 * t * t)) * np.exp(-t * 16)
def cowbell(d=.5): t = T(d); return bp(np.sign(np.sin(2 * np.pi * 548 * t)) + np.sign(np.sin(2 * np.pi * 812 * t)), 1100, 1.1) * (np.exp(-t * 22) + .25 * np.exp(-t * 7)) * .7
def cuffs(): y = np.zeros(int(.3 * SR)); [y.__setitem__(slice(i, i + 4800), y[i:i + 4800] + bp(noise(.1), 4200, .3) * np.exp(-T(.1) * 90) + .3 * np.sin(2 * np.pi * 3100 * T(.1)) * np.exp(-T(.1) * 60)) for i in (0, 3400, 6400)]; return y / np.abs(y).max()
def puff(d=.35): t = T(d); return lp(noise(d), 1500) * np.minimum(1, t * 60) * np.exp(-t * 13) * 1.4
def sting():  # two notes under the end card
    y = np.zeros(int(1.4 * SR))
    for m, t, g in [(55, 0, .7), (67, 0, .5), (60, .17, .8), (72, .17, .6), (76, .17, .35)]: p = pluck(m, 1.2, .7); i = int(t * SR); y[i:i + len(p)] += g * p[:len(y) - i]
    return y / np.abs(y).max()
HIT = dict(cowbell=cowbell, cuffs=cuffs, puff=puff, sting=sting, boom=boom, crunch=crunch, stamp=stamp, whoosh=whoosh, pop=pop, bell=bell, fire=fire, crash=crash, scratch=scratch, sniff=sniff, siren=siren, rise=rise, low=low, bubble=bubble, tom=tom, coin=lambda: np.concatenate([bell(88, .08), bell(93, .7)]))
def bed(style, d):
    y = np.zeros(int((d + 2) * SR))
    def put(x, t, g):
        i = int(t * SR)
        if 0 <= i < len(y): n = min(len(x), len(y) - i); y[i:i + n] += g * x[:n]
    if style == 'sneak':      # plucked and suspicious: minor walk, off-beat answers
        b = 60 / 116; bass = [45, 52, 48, 52, 43, 50, 47, 50]; top = [None, 69, None, 72, None, 71, 68, None]; c = {}
        P = lambda m, l, s: c.setdefault((m, l), pluck(m, l, s))
        for n in range(int(d / b) + 1):
            put(P(bass[n % 8], .55, .25), n * b, .55); m = top[n % 8]
            if m: put(P(m, .3, .7), n * b, .22); put(P(m + (3 if n % 16 > 8 else 0), .3, .7), (n + .5) * b, .16)
            put(hp(noise(.03), 6000) * np.exp(-T(.03) * 120), (n + .5) * b, .05)
    elif style == 'oompah':   # small cheerful band that has no idea what is about to happen
        b = 60 / 138; ch = [(43, (62, 67, 71)), (43, (62, 67, 71)), (48, (64, 67, 72)), (50, (62, 66, 69))]; c = {}
        P = lambda m, l, s: c.setdefault((m, l), pluck(m, l, s)); tune = [74, 71, 74, 79, 78, 74, 76, None, 74, 72, 71, 72, 69, 71, 67, None]
        for n in range(int(d / b) + 1):
            r, t3 = ch[(n // 4) % 4]
            if n % 2 == 0: put(P(r - (5 if n % 4 else 0), .5, .2), n * b, .6)
            else: [put(P(m, .22, .6), n * b, .15) for m in t3]
            if tune[n % 16]: put(P(tune[n % 16], .4, .9), n * b, .24)
    elif style == 'war':      # drums and a low drone
        b = 60 / 96; t = T(d + 2); y += .16 * lp(np.sign(np.sin(2 * np.pi * 36.7 * t)) + np.sign(np.sin(2 * np.pi * 55.2 * t)), 170) * (1 + .3 * np.sin(2 * np.pi * .2 * t))
        for n in range(int(d / b * 4) + 1):
            k = n % 16
            if k in (0, 3, 6, 8, 11, 14): put(tom(62 if k in (0, 8) else 88, .5), n * b / 4, .75 if k in (0, 8) else .34)
    elif style == 'drone':
        t = T(d + 2); y += .3 * lp(np.sin(2 * np.pi * 55 * t) + .7 * np.sin(2 * np.pi * 82.5 * t + np.sin(.7 * t)) + .3 * np.sign(np.sin(2 * np.pi * 27.5 * t)), 260) * (1 + .4 * np.sin(2 * np.pi * .13 * t))
    return y[:int(d * SR)]
def read(p):
    w = wave.open(p); a = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(float) / 32768; return a.reshape(-1, w.getnchannels())[:, :2]
m = json.load(open(sys.argv[1])); N = int(m['dur'] * SR); out = np.zeros((N, 2))
def add(x, t, g):
    if x.ndim == 1: x = np.stack([x, x], 1)
    i = int(round(t * SR)); n = min(len(x), N - i)
    if n > 0 and i >= 0: out[i:i + n] += g * x[:n]
g = np.zeros((N, 2))
for c in m['clips']:
    if not c.get('wav') or not os.path.exists(c['wav']): continue
    a = read(c['wav'])[int(c['from'] * SR):int(c['to'] * SR)].copy()
    if c.get('speed', 1) != 1: k = np.arange(0, len(a), c['speed']); a = np.stack([np.interp(k, np.arange(len(a)), a[:, j]) for j in (0, 1)], 1)
    f = min(700, len(a) // 4); r = np.linspace(0, 1, f)[:, None]; a[:f] *= r; a[-f:] *= r[::-1]; i = int(round(c['at'] * SR)); n = min(len(a), N - i); g[i:i + n] += a[:n] * c.get('gain', 1)
rms = np.sqrt((g ** 2).mean()); 
if rms > 1e-5: out += g * min(12, .11 / rms) * m.get('game', 1)
b = m.get('bed')
if b:
    y = bed(b['style'], b.get('to', m['dur']) - b.get('from', 0)); y *= b.get('gain', .5) * .16 / (np.sqrt((y ** 2).mean()) + 1e-9); f = int(.03 * SR); y[-f:] *= np.linspace(1, 0, f)
    for a, z in b.get('stops', []): i, j = int((a - b.get('from', 0)) * SR), int((z - b.get('from', 0)) * SR); y[max(0, i):j] = 0
    add(y, b.get('from', 0), 1)
for h in m.get('hits', []): add(HIT[h['name']](*h.get('args', [])), h['t'], h.get('gain', .6))
for a, z in m.get('silence', []): out[int(a * SR):int(z * SR)] *= .02
out = np.tanh(out * 1.05); pk = np.abs(out).max(); out *= .9 / pk if pk > .9 else 1
w = wave.open(sys.argv[2], 'w'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes()); w.close()
