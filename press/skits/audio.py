"""Synthesise a skit soundtrack from its cue list. Everything is generated: no samples, no licences.

usage: python3 audio.py cues.json out.wav
cues.json: {"duration": s, "offset": s, "sfx": [{"t": s, "name": ..., ...}], "music": [{"t0","t1","style"}]}
"""
import json, sys, wave
import numpy as np

SR = 44100
rng = np.random.default_rng(7)


def tvec(d):
    return np.arange(int(d * SR)) / SR


def env(n, a=0.005, r=0.05, sus=None):
    e = np.ones(n)
    na, nr = max(1, int(a * SR)), max(1, int(r * SR))
    e[:na] = np.linspace(0, 1, na)
    e[-nr:] *= np.linspace(1, 0, nr)
    return e


def expdecay(n, tau):
    return np.exp(-np.arange(n) / SR / tau)


def fftfilter(x, shape):
    """shape(freqs) -> gain"""
    n = len(x)
    N = 1 << (n - 1).bit_length()
    X = np.fft.rfft(x, N)
    f = np.fft.rfftfreq(N, 1 / SR)
    return np.fft.irfft(X * shape(f), N)[:n]


def lowpass(x, fc):
    return fftfilter(x, lambda f: 1 / np.sqrt(1 + (f / fc) ** 4))


def highpass(x, fc):
    return fftfilter(x, lambda f: 1 - 1 / np.sqrt(1 + (f / fc) ** 4))


def bandpass(x, fc, q=2):
    return fftfilter(x, lambda f: np.exp(-((np.log2(np.maximum(f, 1) / fc)) ** 2) * q * 2))


def noise(d):
    return rng.standard_normal(int(d * SR))


def osc(freq, d, kind="sine", phase=0):
    """freq: scalar or array (per sample)"""
    n = int(d * SR)
    f = np.full(n, freq) if np.isscalar(freq) else freq[:n]
    ph = 2 * np.pi * np.cumsum(f) / SR + phase
    if kind == "sine":
        return np.sin(ph)
    if kind == "saw":
        return 2 * ((ph / (2 * np.pi)) % 1) - 1
    if kind == "square":
        return np.sign(np.sin(ph))
    if kind == "tri":
        return 2 * np.abs(2 * ((ph / (2 * np.pi)) % 1) - 1) - 1


# ---------------- voices ----------------
VOICES = {
    # base pitch, pitch spread, waveform mix (saw share), brightness, vibrato (Hz, depth), gain
    "randy": dict(f0=170, spread=0.28, saw=0.65, bright=2400, vib=(5, 0.02), gain=0.5),
    "doug": dict(f0=205, spread=0.22, saw=0.5, bright=2000, vib=(9, 0.05), gain=0.45),
    "chad": dict(f0=135, spread=0.18, saw=0.75, bright=2600, vib=(4, 0.01), gain=0.5),
    "pip": dict(f0=380, spread=0.3, saw=0.4, bright=3200, vib=(6, 0.02), gain=0.42),
    "bounce": dict(f0=290, spread=0.35, saw=0.85, bright=3600, vib=(7, 0.02), gain=0.55),
    "finn": dict(f0=430, spread=0.32, saw=0.35, bright=3000, vib=(14, 0.06), gain=0.42),
    "mayor": dict(f0=150, spread=0.2, saw=0.6, bright=2200, vib=(4, 0.01), gain=0.45),
    "barb": dict(f0=195, spread=0.15, saw=0.7, bright=2600, vib=(3, 0.005), gain=0.5),
    "whiskers": dict(f0=150, spread=0.14, saw=0.6, bright=2000, vib=(4.5, 0.012), gain=0.5),
    "cloudia": dict(f0=245, spread=0.3, saw=0.45, bright=2600, vib=(5.5, 0.03), gain=0.46),
    "pinchy": dict(f0=320, spread=0.35, saw=0.8, bright=3400, vib=(10, 0.02), gain=0.5),
    "marge": dict(f0=230, spread=0.25, saw=0.55, bright=2800, vib=(5, 0.02), gain=0.45),
}
VOWELS = [(730, 1090), (530, 1840), (270, 2290), (570, 840), (300, 870), (660, 1700)]


def syllable(v, d, pitch, seed):
    r = np.random.default_rng(seed)
    n = int(d * SR)
    tt = np.arange(n) / SR
    glide = 1 + (r.uniform(-1, 1) * 0.08) * (tt / d)
    vib = 1 + v["vib"][1] * np.sin(2 * np.pi * v["vib"][0] * tt)
    f = pitch * glide * vib
    src = v["saw"] * osc(f, d, "saw") + (1 - v["saw"]) * osc(f, d, "square") * 0.6
    F1, F2 = VOWELS[r.integers(len(VOWELS))]
    y = fftfilter(src, lambda fr: 0.25 + 1.6 * np.exp(-((fr - F1) / 160) ** 2) + 1.1 * np.exp(-((fr - F2) / 260) ** 2))
    y = lowpass(y, v["bright"])
    # consonant tick
    tick = highpass(r.standard_normal(min(n, int(0.012 * SR))), 3000) * 0.25
    y[: len(tick)] += tick
    return y * env(n, 0.006, min(0.03, d * 0.4))


def babble(cue):
    if cue["voice"] == "gerald":  # Gerald only honks
        syl = cue["syll"]
        out = np.zeros(int((syl[-1][0] + 0.6) * SR))
        for i, (st, d) in enumerate(syl):
            y = honk({"f": 330 + 40 * (i % 3), "d": max(0.22, d * 1.4)}) * (1.6 if cue.get("text", "").isupper() else 0.9)
            a = int(st * SR)
            out[a : a + len(y)] += y[: len(out) - a]
        return out * cue.get("gain", 1) * 1.6
    v = VOICES.get(cue["voice"], VOICES["mayor"])
    syl = cue["syll"]
    total = syl[-1][0] + syl[-1][1] + 0.1
    out = np.zeros(int(total * SR) + 1)
    seed = sum(map(ord, cue.get("text", ""))) + int(cue["t"] * 100)
    shout = cue.get("text", "").isupper()
    q = cue.get("question", cue.get("text", "").rstrip().endswith("?"))
    for i, (st, d) in enumerate(syl):
        r = np.random.default_rng(seed + i)
        contour = 1 + v["spread"] * r.uniform(-0.6, 1)
        if q and i >= len(syl) - 2:
            contour *= 1.25
        if not q and i == len(syl) - 1:
            contour *= 0.85
        p = v["f0"] * contour * (1.15 if shout else 1)
        y = syllable(v, d * 0.92, p, seed + i)
        a = int(st * SR)
        out[a : a + len(y)] += y[: len(out) - a]
    if cue["voice"] == "finn":  # bubbly
        for i in range(0, len(syl), 3):
            b = bubble(0.05, 900 + 300 * (i % 4))
            a = int(syl[i][0] * SR)
            out[a : a + len(b)] += b[: len(out) - a] * 0.3
    return out * v["gain"] * 2.6 * cue.get("gain", 1)


# ---------------- sound effects ----------------
def bubble(d=0.08, f=700):
    tt = tvec(d)
    return np.sin(2 * np.pi * (f + 2400 * tt / d) * tt) * expdecay(len(tt), d / 3)


def pop(c):
    d = 0.09
    tt = tvec(d)
    f = c.get("f", 520)
    return np.sin(2 * np.pi * f * tt * (1 + 3 * tt / d)) * expdecay(len(tt), 0.025) * 0.6


def whoosh(c):
    d = c.get("d", 0.35)
    n = noise(d)
    tt = tvec(d)
    centre = 400 + 2600 * np.sin(np.pi * tt / d)
    out = np.zeros_like(n)
    # sweep with a few band slices
    for k, fc in enumerate([500, 900, 1600, 2800]):
        b = bandpass(n, fc, 3)
        w = np.exp(-(((centre - fc) / 700) ** 2))
        out += b * w
    return out * np.sin(np.pi * tt / d) ** 2 * 0.5 * c.get("gain", 1)


def click(c):
    # chunky big-button click: two transients + low thump
    d = 0.25
    tt = tvec(d)
    thump = np.sin(2 * np.pi * 90 * tt) * expdecay(len(tt), 0.05)
    t1 = highpass(noise(0.01), 1500) * env(int(0.01 * SR), 0.0005, 0.008)
    out = thump * 0.8
    out[: len(t1)] += t1 * 0.9
    a = int(0.06 * SR)
    out[a : a + len(t1)] += t1 * 0.6
    return out * 0.7 * c.get("gain", 1)


def thud(c):
    d = 0.4
    tt = tvec(d)
    f = 70 * np.exp(-tt * 3)
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * expdecay(len(tt), 0.12) + lowpass(noise(d), 400) * expdecay(len(tt), 0.05) * 0.5) * c.get("gain", 0.9)


def slam(c):
    d = 0.7
    tt = tvec(d)
    body = lowpass(noise(d), 900) * expdecay(len(tt), 0.08) * 1.2
    low = np.sin(2 * np.pi * 60 * tt) * expdecay(len(tt), 0.2)
    rattle = bandpass(noise(d), 2500, 2) * expdecay(len(tt), 0.15) * 0.25 * (1 + np.sin(2 * np.pi * 30 * tt))
    return (body + low + rattle) * 0.45


def tick(c):
    d = 0.04
    return highpass(noise(d), 2500) * expdecay(int(d * SR), 0.006) * 0.5 * c.get("gain", 1)


def ding(c):
    d = c.get("d", 1.2)
    tt = tvec(d)
    f = c.get("f", 1320)
    return sum(np.sin(2 * np.pi * f * m * tt) * a for m, a in [(1, 1), (2.76, 0.4), (5.4, 0.2)]) * expdecay(len(tt), 0.35) * 0.35


def sting(c):
    # dun dun DUN: brass-ish stabs
    out = np.zeros(int(1.8 * SR))
    for i, (st, f, d) in enumerate([(0, 220, 0.22), (0.3, 207.65, 0.22), (0.6, 196, 1.1)]):
        tt = tvec(d)
        y = sum(osc(f * m, d, "saw") / m for m in (1, 1.5, 2)) + osc(f / 2, d, "saw")
        y = lowpass(y, 1800) * env(len(tt), 0.01, 0.15) * (1.3 if i == 2 else 1)
        a = int(st * SR)
        out[a : a + len(y)] += y
    tt = tvec(1.8)
    out += lowpass(noise(1.8), 200) * expdecay(len(tt), 0.5) * 0.3 * (tt > 0.6)
    return out * 0.32 * c.get("gain", 1)


def choir(c):
    # heavenly "aaah": stacked detuned saws through an "ah" formant, slow attack
    d = c.get("d", 2.4)
    tt = tvec(d)
    out = np.zeros(len(tt))
    for f in (261.6, 329.6, 392.0, 523.3, 659.3):
        for det in (-0.004, 0, 0.005):
            out += osc(f * (1 + det) * (1 + 0.006 * np.sin(2 * np.pi * 5.2 * tt)), d, "saw")
    out = fftfilter(out, lambda fr: 0.1 + np.exp(-((fr - 800) / 220) ** 2) + 0.6 * np.exp(-((fr - 1150) / 300) ** 2) + 0.3 * np.exp(-((fr - 2900) / 400) ** 2))
    return out * env(len(tt), 0.35, 0.8) * 0.06


def rumble(c):
    d = c.get("d", 1.2)
    tt = tvec(d)
    return lowpass(noise(d), 160) * np.sin(np.pi * tt / d) * 1.6 * c.get("gain", 1)


def creak(c):
    d = c.get("d", 0.9)
    tt = tvec(d)
    f = 120 + 60 * np.sin(2 * np.pi * 1.3 * tt)
    pulses = (np.sin(2 * np.pi * np.cumsum(f) / SR) > 0.97).astype(float)
    return bandpass(pulses, 900, 1.5) * env(len(tt), 0.05, 0.2) * 1.2


def alarm(c):
    d = c.get("d", 1.6)
    tt = tvec(d)
    f = 700 + 250 * (np.sin(2 * np.pi * 2.5 * tt) > 0)
    return lowpass(osc(f, d, "square"), 2500) * env(len(tt), 0.01, 0.1) * 0.06


def sparkle(c):
    d = 0.8
    out = np.zeros(int(d * SR))
    for i in range(7):
        y = ding({"f": 1800 + 300 * i, "d": 0.4}) * 0.4
        a = int(i * 0.06 * SR)
        out[a : a + len(y)] += y[: len(out) - a]
    return out


def sneeze(c):
    # "ah-" (rising breath) then "CHOO" (noise burst)
    ah = bandpass(noise(0.45), 900, 1.2) * np.linspace(0, 1, int(0.45 * SR)) ** 2 * 0.25
    ch = highpass(noise(0.25), 1800) * expdecay(int(0.25 * SR), 0.07) * 1.1
    tone = osc(np.linspace(520, 300, int(0.25 * SR)), 0.25, "saw") * expdecay(int(0.25 * SR), 0.08) * 0.25
    return np.concatenate([ah, ch + lowpass(tone, 2000)])


def fwoosh(c):
    d = 0.8
    tt = tvec(d)
    y = lowpass(noise(d), 1400) * expdecay(len(tt), 0.25) * 1.2
    return y + whoosh({"d": d, "gain": 0.6})


def crackle(c):
    d = c.get("d", 1.0)
    n = int(d * SR)
    out = np.zeros(n)
    for _ in range(int(d * 40)):
        a = rng.integers(0, n - 400)
        out[a : a + 300] += highpass(rng.standard_normal(300), 2000) * expdecay(300, 0.0015) * rng.uniform(0.2, 0.8)
    return out * np.linspace(1, 0.3, n) * 0.7


def crowd(c, mood="cheer"):
    d = c.get("d", 1.8)
    tt = tvec(d)
    out = np.zeros(len(tt))
    for i in range(14):
        f0 = rng.uniform(160, 420)
        if mood == "cheer":
            f = f0 * (1 + 0.25 * np.sin(np.pi * tt / d)) * (1 + 0.03 * np.sin(2 * np.pi * rng.uniform(4, 7) * tt))
        else:  # aww: falling
            f = f0 * (1.15 - 0.35 * tt / d)
        y = osc(f, d, "saw")
        F1 = 750 if mood == "cheer" else 600
        y = fftfilter(y, lambda fr: 0.15 + np.exp(-((fr - F1) / 200) ** 2) + 0.5 * np.exp(-((fr - 1200) / 300) ** 2))
        out += y * rng.uniform(0.5, 1)
    out += bandpass(noise(d), 1500, 0.8) * 2.5
    shape = np.sin(np.pi * np.minimum(1, tt / d * 1.1)) ** 0.7
    return lowpass(out, 3500) * shape * 0.05 * c.get("gain", 1)


def clap(c):
    d = c.get("d", 1.6)
    n = int(d * SR)
    out = np.zeros(n)
    for _ in range(int(d * 45)):
        a = rng.integers(0, n - 2000)
        out[a : a + 1500] += bandpass(rng.standard_normal(1500), 1600, 1.5) * expdecay(1500, 0.006) * rng.uniform(0.3, 1)
    return out * np.sin(np.pi * np.arange(n) / n) ** 0.5 * 0.5


def hiss(c):
    d = c.get("d", 1.4)
    tt = tvec(d)
    y = highpass(noise(d), 3000) * np.linspace(1, 0.2, len(tt)) * 0.35
    squeal = osc(np.linspace(900, 300, len(tt)), d, "sine") * 0.08 * (1 + np.sin(2 * np.pi * 23 * tt)) / 2
    return y + squeal


def honk(c):
    d = c.get("d", 0.32)
    tt = tvec(d)
    f = c.get("f", 360) * (1 + 0.12 * np.sin(np.pi * tt / d))
    y = osc(f, d, "saw") + osc(f * 1.01, d, "square") * 0.5
    y = fftfilter(y, lambda fr: 0.1 + np.exp(-((fr - 1100) / 300) ** 2) + 0.8 * np.exp(-((fr - 2400) / 500) ** 2))
    return y * env(len(tt), 0.01, 0.06) * 0.35


def boing(c):
    d = 0.5
    tt = tvec(d)
    f = 180 + 120 * np.sin(2 * np.pi * 9 * tt) * np.exp(-tt * 5)
    return osc(f, d, "sine") * expdecay(len(tt), 0.18) * 0.5


def skate(c):
    d = c.get("d", 1.0)
    tt = tvec(d)
    y = bandpass(noise(d), 350, 1.5) * (1 + 0.4 * np.sin(2 * np.pi * 11 * tt))
    return y * env(len(tt), 0.08, 0.15) * 0.8 * c.get("gain", 1)


def scratch(c):
    d = 0.45
    tt = tvec(d)
    f = 600 + 500 * np.sin(2 * np.pi * 4.5 * tt)
    y = bandpass(noise(d), 1, 0) if False else highpass(noise(d), 800)
    y = y * (0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(f) / SR))
    return lowpass(y, 4000) * env(len(tt), 0.01, 0.05) * 0.4


def drumroll(c):
    d = c.get("d", 1.5)
    n = int(d * SR)
    out = np.zeros(n)
    step = int(SR / 28)
    for a in range(0, n - 3000, step):
        out[a : a + 3000] += bandpass(rng.standard_normal(3000), 1800, 1) * expdecay(3000, 0.012) * (0.4 + 0.6 * a / n)
    return out * 0.6


def snore(c):
    d = c.get("d", 1.6)
    tt = tvec(d)
    y = lowpass(noise(d), 500) * (np.sin(np.pi * tt / d) ** 2) + osc(70 + 15 * np.sin(2 * np.pi * 30 * tt), d, "saw") * 0.15 * np.sin(np.pi * tt / d) ** 2
    return y * 0.5


def timelapse(c):
    # fast ticking clock + rising whoosh
    d = c.get("d", 2.5)
    n = int(d * SR)
    out = np.zeros(n)
    t = 0.0
    k = 0
    while t < d - 0.05:
        y = tick({"gain": 0.8 if k % 2 else 0.5})
        a = int(t * SR)
        out[a : a + len(y)] += y[: n - a]
        t += max(0.035, 0.18 * (1 - t / d))
        k += 1
    tt = tvec(d)
    out += bandpass(noise(d), 1200, 0.6) * (tt / d) ** 2 * 0.25
    return out


def bloop(c):
    # memory wipe: descending sine blip
    d = 0.5
    tt = tvec(d)
    f = 900 * np.exp(-tt * 5) + 150
    return osc(f, d, "sine") * env(len(tt), 0.005, 0.2) * 0.4


def rewind(c):
    d = c.get("d", 0.6)
    tt = tvec(d)
    f = 300 + 1800 * (tt / d) ** 2
    y = osc(f, d, "saw") * 0.3 + bandpass(noise(d), 2000, 0.8) * 0.5
    return lowpass(y, 5000) * env(len(tt), 0.02, 0.05) * 0.35


def stamp(c):
    d = 0.35
    tt = tvec(d)
    y = np.sin(2 * np.pi * 75 * tt) * expdecay(len(tt), 0.06) * 1.2 + lowpass(noise(d), 1200) * expdecay(len(tt), 0.025) * 1.4
    y[: int(0.004 * SR)] += highpass(noise(0.004), 2000) * 0.8
    return y * 0.8


def horn(c):
    out = np.zeros(int(0.7 * SR))
    for st in (0, 0.3):
        d = 0.22
        y = lowpass(osc(420, d, "square") + osc(530, d, "square"), 2500) * env(int(d * SR), 0.01, 0.03) * 0.18
        a = int(st * SR)
        out[a : a + len(y)] += y
    return out


def engine(c):
    d = c.get("d", 2.0)
    tt = tvec(d)
    f = 48 + 30 * np.sin(np.pi * tt / d)
    y = lowpass(osc(f, d, "saw") + 0.5 * osc(f * 2.01, d, "saw"), 600) + lowpass(noise(d), 300) * 0.6
    pan = np.sin(np.pi * tt / d) ** 2  # drive-by swell
    return y * pan * 0.5


def thunder(c):
    d = c.get("d", 2.2)
    tt = tvec(d)
    crack = highpass(noise(0.15), 1500) * expdecay(int(0.15 * SR), 0.03) * 1.2
    roll = lowpass(noise(d), 220) * expdecay(len(tt), 0.7) * (1 + 0.6 * np.sin(2 * np.pi * 3 * tt)) * 2.2
    roll[: len(crack)] += crack
    return roll * 0.8


def rain(c):
    d = c.get("d", 3.0)
    tt = tvec(d)
    y = bandpass(noise(d), 2500, 0.5) * 0.35 + lowpass(noise(d), 700) * 0.2
    return y * env(len(tt), 0.3, 0.4) * c.get("gain", 1)


def bell(c):
    d = c.get("d", 1.4)
    n = int(d * SR)
    out = np.zeros(n)
    for k in range(0, n - 2000, int(SR / 22)):
        y = ding({"f": 2400, "d": 0.12})[:2000] * 0.6
        out[k : k + len(y)] += y
    return out * env(n, 0.01, 0.2)


def munch(c):
    d = c.get("d", 1.0)
    n = int(d * SR)
    out = np.zeros(n)
    for k in range(int(d * 6)):
        a = int((k / 6 + rng.uniform(0, 0.03)) * SR)
        y = bandpass(rng.standard_normal(3000), 1800, 1) * expdecay(3000, 0.02)
        out[a : a + 3000] += y[: n - a]
    return out * 0.8


def burst(c):
    d = 0.6
    tt = tvec(d)
    return (slam(c)[: len(tt)] * 1.6 + lowpass(noise(d), 2500) * expdecay(len(tt), 0.12) * 0.6)


def chatter(c):
    d = c.get("d", 2.0)
    n = int(d * SR)
    out = np.zeros(n)
    for k in range(int(d * 40)):
        a = rng.integers(0, max(1, n - 4000))
        f0 = rng.uniform(600, 1100)
        dd = rng.uniform(0.04, 0.09)
        tt = tvec(dd)
        y = osc(f0 * (1 + 0.3 * tt / dd), dd, "saw")
        y = lowpass(y, 3500) * env(len(tt), 0.004, 0.02) * 0.12
        out[a : a + len(y)] += y[: n - a]
    return out * env(n, 0.05, 0.3)


def jingle(c):
    out = np.zeros(int(1.6 * SR))
    for i, (st, f) in enumerate([(0, 784), (0.18, 659), (0.36, 523), (0.6, 1046)]):
        y = ding({"f": f, "d": 1.0 if i == 3 else 0.5}) * 1.2
        a = int(st * SR)
        out[a : a + len(y)] += y[: len(out) - a]
    return out


def drone(c):
    d = c.get("d", 3.0)
    tt = tvec(d)
    y = lowpass(osc(55, d, "saw") + osc(55 * 1.5, d, "saw") * 0.5 + osc(110.6, d, "saw") * 0.3, 500)
    return y * env(len(tt), 0.6, 0.3) * 0.25


def splash(c):
    d = 0.8
    tt = tvec(d)
    return lowpass(noise(d), 3000) * expdecay(len(tt), 0.15) * 0.9 + bubble(0.1, 500) * 0.3 if False else lowpass(noise(d), 3000) * expdecay(len(tt), 0.15) * 0.9


def zap(c):
    d = 0.3
    tt = tvec(d)
    return highpass(noise(d), 3000) * (np.sin(2 * np.pi * 60 * tt) > 0) * expdecay(len(tt), 0.08) * 0.7


def gasp(c):
    d = 0.35
    tt = tvec(d)
    return bandpass(noise(d), 1400, 1.2) * np.linspace(0.2, 1, len(tt)) * env(len(tt), 0.01, 0.06) * 0.6


SFX = {k: v for k, v in globals().items() if callable(v) and k in (
    "pop whoosh click thud slam tick ding sting choir rumble creak alarm sparkle sneeze fwoosh crackle hiss honk boing skate scratch drumroll snore timelapse bloop rewind clap stamp horn engine thunder rain bell munch burst chatter jingle drone splash zap gasp".split())}
SFX["cheer"] = lambda c: crowd(c, "cheer")
SFX["aww"] = lambda c: crowd(c, "aww")
SFX["bubble"] = lambda c: bubble(0.08, c.get("f", 800)) * 0.4


# ---------------- music ----------------
def pluck(f, d, bright=0.5):
    """Karplus-Strong plucked string."""
    n = int(d * SR)
    p = max(2, int(SR / f))
    buf = rng.uniform(-1, 1, p)
    out = np.empty(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = bright * (buf[i % p] + buf[(i + 1) % p]) * 0.5 + (1 - bright) * buf[i % p] * 0.996
    return out


_pl = {}


def pluck_cached(f, d):
    k = (round(f, 2), d)
    if k not in _pl:
        _pl[k] = pluck(f, d, 0.5)
    return _pl[k]


def marimba(f, d=0.5):
    tt = tvec(d)
    y = np.sin(2 * np.pi * f * tt) * expdecay(len(tt), 0.22) + 0.3 * np.sin(2 * np.pi * f * 4 * tt) * expdecay(len(tt), 0.03)
    return y * env(len(tt), 0.002, 0.05)


def note(n):
    return 440 * 2 ** ((n - 69) / 12)


STYLES = {
    # sneaky pizzicato (C minor-ish walking bass + marimba stabs), bpm
    "sneaky": dict(bpm=112, bass=[48, 51, 55, 51, 46, 50, 53, 50], mel=[None, 63, None, 67, None, 62, None, 65], swing=0.1),
    # bright bouncy major (town fanfare)
    "bouncy": dict(bpm=124, bass=[48, 55, 52, 55, 53, 57, 55, 50], mel=[72, None, 76, 79, None, 77, 76, None], swing=0.12),
    # tense: single repeating low note
    "tense": dict(bpm=100, bass=[43, None, 43, None, 43, None, 44, None], mel=[None] * 8, swing=0),
    # newsroom: steady pulse
    "news": dict(bpm=120, bass=[45, 45, 52, 45, 48, 48, 55, 50], mel=[None, 69, None, 72, None, 69, None, 76], swing=0),
    # jaunty startup: quick major plucks
    "startup": dict(bpm=132, bass=[50, 57, 54, 57, 55, 59, 57, 52], mel=[74, 78, None, 81, 79, None, 78, 76], swing=0.08),
}


def piano(f, d, vel=1.0):
    tt = tvec(d)
    y = sum(np.sin(2 * np.pi * f * h * tt * (1 + 0.0004 * h)) * a * np.exp(-tt * (2.2 + h * 1.1)) for h, a in [(1, 1), (2, 0.42), (3, 0.2), (4, 0.1), (5, 0.05)])
    y = y + np.sin(2 * np.pi * f * tt) * 0.25 * np.exp(-tt * 0.9)
    return y * env(len(tt), 0.003, 0.08) * vel


def jazz(seg, total):
    """soft swung piano trio vamp: rootless voicings + walking bass + brushed hats"""
    bpm = seg.get("bpm", 92)
    beat = 60 / bpm
    t0, t1 = seg["t0"], min(seg["t1"], total)
    L = int((t1 - t0) * SR)
    out = np.zeros(L + SR * 2)
    # Fmaj7 | Bb7 | Am7 D7 | Gm7 C7  (two bars each in 4/4)
    chords = [([57, 60, 64, 67], [41, 45, 48, 52]), ([56, 60, 62, 65], [46, 50, 53, 50]), ([55, 60, 64, 65], [45, 48, 50, 54]), ([53, 58, 60, 64], [43, 46, 48, 47])]
    bar = 0
    t = 0.0
    while t < t1 - t0:
        voic, walk = chords[bar % 4]
        for b in range(4):  # walking bass, quarter notes
            y = lowpass(pluck_cached(note(walk[b] - 12), 0.6), 900) * 0.7
            a = int((t + b * beat) * SR)
            if a < L:
                out[a : a + len(y)] += y[: len(out) - a]
        for st, vel in ((0.0, 0.5), (1.66, 0.38), (2.66, 0.32)):  # swung comping hits
            for n in voic:
                y = piano(note(n), 1.4, vel * 0.16)
                a = int((t + st * beat) * SR)
                if a < L:
                    out[a : a + len(y)] += y[: len(out) - a]
        for b in range(4):  # brushes on 2 and 4
            if b % 2 == 1:
                y = bandpass(rng.standard_normal(int(0.18 * SR)), 5000, 0.6) * expdecay(int(0.18 * SR), 0.06) * 0.05
                a = int((t + b * beat) * SR)
                if a < L:
                    out[a : a + len(y)] += y[: len(out) - a]
        t += 4 * beat
        bar += 1
    out = out[:L]
    fi, fo = int(seg.get("fi", 0.5) * SR), int(seg.get("fo", 1.0) * SR)
    out[:fi] *= np.linspace(0, 1, fi)
    out[-fo:] *= np.linspace(1, 0, fo)
    return out * seg.get("gain", 0.3)


def music(seg, total):
    if seg["style"] == "jazz":
        return jazz(seg, total)
    st = STYLES[seg["style"]]
    beat = 60 / st["bpm"] / 2  # eighth notes
    t0, t1 = seg["t0"], min(seg["t1"], total)
    n = int((t1 - t0) * SR) + SR
    out = np.zeros(n)
    k = 0
    t = 0.0
    while t < t1 - t0:
        sw = st["swing"] * beat if k % 2 else 0
        b = st["bass"][k % 8]
        if b:
            y = lowpass(pluck_cached(note(b - 12), 0.45), 1200) * 0.9
            a = int((t + sw) * SR)
            out[a : a + len(y)] += y[: n - a]
        m = st["mel"][k % 8]
        if m and (k // 8) % 2 == 0 or (m and k % 3 == 0):
            y = marimba(note(m), 0.5) * 0.28
            a = int((t + sw) * SR)
            out[a : a + len(y)] += y[: n - a]
        if k % 2 == 0 and seg["style"] != "tense":
            y = tick({"gain": 0.25})
            a = int(t * SR)
            out[a : a + len(y)] += y[: n - a]
        t += beat
        k += 1
    L = int((t1 - t0) * SR)
    out = out[:L]
    fade_in, fade_out = int(seg.get("fi", 0.02) * SR), int(seg.get("fo", 0.08) * SR)
    out[:fade_in] *= np.linspace(0, 1, fade_in)
    out[-fade_out:] *= np.linspace(1, 0, fade_out)
    return out * seg.get("gain", 0.22)


def main():
    cues = json.load(open(sys.argv[1]))
    total = cues["duration"]
    off = cues.get("offset", 0)
    mix = np.zeros(int((total + 3) * SR))
    for c in cues["sfx"]:
        t = c["t"] - off
        if t < -2 or t > total:
            continue
        y = babble(c) if c["name"] == "babble" else SFX[c["name"]](c)
        y = y * c.get("vol", 1)
        a = int(t * SR)
        if a < 0:
            y, a = y[-a:], 0
        mix[a : a + len(y)] += y[: len(mix) - a]
    for seg in cues.get("music") or []:
        s = dict(seg)
        s["t0"] -= off
        s["t1"] -= off
        if s["t1"] <= 0:
            continue
        y = music(s, total)
        a = int(max(0, s["t0"]) * SR)
        mix[a : a + len(y)] += y[: len(mix) - a]
    mix = mix[: int(total * SR)]
    # level: set RMS of the active parts, then soft-limit peaks (final loudness is set by ffmpeg loudnorm)
    active = mix[np.abs(mix) > 1e-4]
    rms = np.sqrt(np.mean(active ** 2)) if len(active) else 1
    mix = mix / (rms or 1) * 0.12
    mix = np.tanh(mix * 1.3) / 1.3
    with wave.open(sys.argv[2], "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes())


if __name__ == "__main__":
    main()
