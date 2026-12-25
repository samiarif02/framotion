#!/usr/bin/env python3
"""Makes the sound of the Remotion films from nothing: python3 sounds.py (needs numpy and ffmpeg).
Every sound sits on a frame of its film. No recordings, no music from anyone else: these files are Apache-2.0 like the rest."""
import pathlib, subprocess
import numpy as np
R, FPS = 48000, 30
rng = np.random.default_rng(7)
pub = pathlib.Path(__file__).parent / "project/public"
T = lambda s: np.arange(int(s * R)) / R
decay = lambda t, k: np.exp(-t * k)
def low(x, hz):
    f = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / R); return np.fft.irfft(f / (1 + (q / hz) ** 4), len(x))
def high(x, hz):
    return x - low(x, hz)
class Film:
    def __init__(s, frames): s.n = int(frames / FPS * R); s.a = np.zeros((s.n + R * 4, 2))
    def put(s, frame, x, vol=1.0, pan=0.0):
        i = max(0, int(frame / FPS * R)); x = x[: len(s.a) - i]
        s.a[i:i + len(x), 0] += x * vol * min(1, 1 - pan); s.a[i:i + len(x), 1] += x * vol * min(1, 1 + pan)
    def save(s, name, lufs=-14, limit=0.66):
        a = s.a[: s.n].copy(); f = int(.25 * R); a[-f:] *= np.linspace(1, .12, f)[:, None]
        a = np.tanh(a / np.abs(a).max() * 3.4)
        p = subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f64le", "-ar", str(R), "-ac", "2", "-i", "-", "-af",
            f"loudnorm=I={lufs}:TP=-2:LRA=9,aresample=192000,alimiter=limit={limit}:level=0,aresample={R},lowpass=f=15000", "-c:a", "aac", "-b:a", "160k", str(pub / name)], input=a.astype("<f8").tobytes())
        assert p.returncode == 0
def thock(deep=1.0, bright=1.0):
    t = T(.22); body = np.sin(2 * np.pi * (165 * deep * t + 9 * (1 - decay(t, 60)))) * decay(t, 34)
    return body + .55 * np.sin(2 * np.pi * 410 * deep * t) * decay(t, 60) + bright * .5 * high(rng.normal(size=len(t)), 1800) * decay(t, 190)
def boom(hz=52, k=5):
    t = T(1.0); return np.sin(2 * np.pi * (hz * t + 2.6 * (1 - decay(t, 28)))) * decay(t, k) + .35 * low(rng.normal(size=len(t)), 900) * decay(t, 32)
def whoosh(sec, lo=300, hi=3800, peak=.75):
    t = T(sec); u = t / sec; n = rng.normal(size=len(t)); m = u ** 1.6
    x = low(n, lo) * (1 - m) * 2.2 + (low(n, hi) - low(n, lo)) * m
    return x * np.where(u < peak, (u / peak) ** 2.2, ((1 - u) / (1 - peak)) ** 1.4)
def bell(hz, k=5, sec=1.4):
    t = T(sec); return sum(v * np.sin(2 * np.pi * hz * h * t) * decay(t, k * d) for h, v, d in [(1, 1, 1), (2.0, .42, 1.6), (3.01, .2, 2.6), (5.4, .1, 5)]) * np.minimum(1, t * 500)
def pop(hz=520): t = T(.13); return np.sin(2 * np.pi * (hz * t + 14 * t * t * 60 * .5)) * decay(t, 32) * np.minimum(1, t * 900)
def tick(): t = T(.04); return high(rng.normal(size=len(t)), 2500) * decay(t, 170) + .5 * np.sin(2 * np.pi * 1900 * t) * decay(t, 130)
def hat(k=70): t = T(.09); return high(rng.normal(size=len(t)), 7000) * decay(t, k)
def kick(): t = T(.34); return np.sin(2 * np.pi * (48 * t + 3.4 * (1 - decay(t, 32)))) * decay(t, 11) + .25 * tick_pad(len(t))
def tick_pad(n): x = np.zeros(n); k = tick(); x[: len(k)] = k; return x
def bass(hz, sec=.22): t = T(sec); return np.tanh(2 * np.sin(2 * np.pi * hz * t) + .5 * np.sin(4 * np.pi * hz * t)) * decay(t, 7) * np.minimum(1, t * 300) * np.minimum(1, (sec - t) * 80)
def room(frames, vol=.012):
    n = rng.normal(size=int(frames / FPS * R)); return low(n, 700) * 2.2 * vol + n * vol * .12
def pad(notes, sec, vol=.1):
    t = T(sec); return vol * sum(np.sin(2 * np.pi * h * t + i) + .5 * np.sin(2 * np.pi * h * 1.003 * t) + .3 * np.sin(4 * np.pi * h * t) for i, h in enumerate(notes)) * np.minimum(1, t / .6) * np.minimum(1, (sec - t) / .5)

def keyboard():
    f = Film(280); f.put(0, room(280), 1.6)
    for i in range(5):
        f.put(13.4 + i * 11, thock(1 - .05 * (i % 3)), 1.0, (i - 2) * .16); f.put(18 + i * 11, tick(), .16, (i - 2) * .16)
    f.put(80, whoosh(1.0, peak=.7), .16)
    t = T(.9); f.put(92, np.sin(2 * np.pi * (300 * t + 5 * np.sin(2 * np.pi * 17 * t) * decay(t, 5))) * decay(t, 6), .34, .1)
    for i in range(4): f.put(100 + i * 4, bell(520 + i * 130, 11, .6), .24, .25); f.put(121 + i * 13, tick(), .1, -.3 + i * .2)
    f.put(158, whoosh(.75, peak=.94), .3); f.put(179, thock(.8), 1.3); f.put(179, boom(50, 8), .75)
    # The wave runs outwards, so the keys sound in the order in which they move.
    for r in range(4):
        for c in range(12):
            far = np.hypot(c + [0, .32, .55, .95][r] - 7.55, (r - 2) * 1.02); f.put(182 + far * 2.9 + rng.uniform(0, .8), thock(rng.uniform(.85, 1.45), .7), .34 * np.exp(-far * .07), np.clip((c - 7) / 9, -.6, .6))
    f.put(213, thock(.62), 1.0); f.put(213, boom(44, 4), .8)
    for h in (196, 294, 392): f.put(214, bell(h, 3, 2.2), .2)
    f.save("keyboard.m4a")

def launch():
    f = Film(330); f.put(0, room(330), 1.4); f.put(0, pad([98, 146.8, 196], 4.0, .035)); f.put(0, whoosh(.44, peak=.95), .3, .3)
    f.put(13, boom(58, 7), 1.1, .15); f.put(13, thock(.7), .6, .15); f.put(29, boom(66, 13), .5, .15)
    for i in range(4): f.put(18 + i * 3, tick(), .12, -.4)
    for i, h in enumerate((294, 247, 220)): f.put(64 + i * 5, bell(h, 4), .26, -.3)
    f.put(52, whoosh(1.0, peak=.6), .16); f.put(86, whoosh(.95, 300, 5200, .9), .62); f.put(112, boom(62, 7), .7)
    notes = [392, 494, 587, 784, 587, 494, 440, 587]
    for b in range(17): f.put(114 + b * 7.5, bell(notes[b % 8], 7, .7), .17, -.35 + .1 * (b % 8)); (b % 2 == 0) and f.put(114 + b * 7.5, bass([98, 98, 73.4, 82.4][(b // 4) % 4], .3), .24)
    for i in range(12): f.put(112 + i * 1.5, pop(420 + i * 38), .1, -.5 + i * .05)
    for i in range(3): f.put(138 + i * 6, bell(880 + i * 110, 7, .8), .17, -.2 + i * .2)
    f.put(168, tick(), .7, .3); f.put(168, thock(1.3), .4, .3)
    for i, h in enumerate((784, 988, 1175)): f.put(177 + i * 3, bell(h, 4, 1.6), .28, .25)
    f.put(218, whoosh(.8, 250, 4200, .86), .55); f.put(240, boom(55, 6), .7); f.put(243, whoosh(.8, 300, 2500, .4), .16); f.put(254, whoosh(.7, 900, 7000, .5), .13)
    for i, h in enumerate((196, 294, 392, 494, 784)): f.put(264 + i * 1.6, bell(h, 2.2, 2.6), .3, -.3 + i * .15)
    f.put(262, pad([98, 146.8, 196, 247], 2.4, .06)); f.put(266, boom(49, 5), .6); f.save("launch.m4a")

def reel():
    f = Film(360); f.put(0, room(360), 1.6)
    line = [55, 55, 65.4, 55, 73.4, 55, 82.4, 49]
    for h in range(48):
        at = h * 7.5; hush = 77 <= at < 117
        if hush: continue
        if h % 2 == 0: f.put(at, kick(), .8)
        f.put(at, hat(48 if h % 4 == 3 else 80), .11 if h % 2 else .06, .2); f.put(at + (3.75 if h % 4 == 1 else 0), bass(line[h % 8]), .34)
        if h % 8 == 4: t = T(.2); f.put(at, high(rng.normal(size=len(t)), 1200) * decay(t, 26), .22)
    for a in (0, 5, 15): f.put(a, boom(70, 14), .4)
    f.put(46, whoosh(.65, 400, 6000, .92), .5); f.put(124, whoosh(.65, 300, 4000, .6), .42)
    for i in range(6): f.put(200 + i * 1.8, tick(), .5, -.5 + i * .2); f.put(200 + i * 1.8, pop(300 + i * 70), .16, -.5 + i * .2)
    f.put(77, pop(160), .5); f.put(116, boom(80, 12), .5)
    for i in range(10): f.put(133 + 41 * (1 - (1 - i / 10) ** 2) ** .9, tick(), .26, .35)
    f.put(172, bell(784, 5), .34, .3); f.put(178, bell(1175, 5), .26, .3)
    for i in range(6): f.put(221 + i * 2, tick(), .16)
    f.put(250, whoosh(.42, 400, 5000, .95), .4); f.put(262, thock(.7), 1.0); f.put(262, boom(60, 9), .7); f.put(279, whoosh(.62, 400, 6000, .92), .5)
    f.put(291, pop(300), .4); f.put(313, thock(1.1), .9)
    for i, h in enumerate((587, 880, 1175)): f.put(314 + i * 2, bell(h, 4, 1.5), .26, -.2 + i * .2)
    f.save("reel.m4a")

def balloon():
    f = Film(165); f.put(0, room(165), 1.7)
    # Five breaths, each one higher because the balloon gets tighter, and rubber that squeaks at every loop.
    for i, at in enumerate((0, 15, 30, 45, 59)):
        t = T(.5); n = rng.normal(size=len(t)); u = t / .5
        f.put(at, (low(n, 700 + 260 * i) - low(n, 180)) * np.sin(np.pi * u ** .6) ** 1.5, 1.0, -.4 + .2 * i)
        f.put(at, np.sin(2 * np.pi * np.cumsum(70 + 22 * i + 60 * u) / R) * np.sin(np.pi * u) ** 1.2, .42, -.4 + .2 * i)
    for i, at in enumerate((18, 34, 52, 66)):
        t = T(.2); hz = 520 + 130 * i + 260 * np.sin(2 * np.pi * 3.2 * t) + 30 * np.sin(2 * np.pi * 61 * t)
        f.put(at, np.tanh(2.4 * np.sin(2 * np.pi * np.cumsum(hz) / R)) * np.sin(np.pi * t / .2) ** 2, .13, -.3 + .2 * i)
    t = T(1.1); f.put(74, np.sin(2 * np.pi * (118 * t + 3.4 * np.sin(2 * np.pi * 3.1 * t) * decay(t, 3.2))) * decay(t, 4), .95); f.put(74, boom(58, 6), .7); f.put(74, pop(330), .5)
    for i, h in enumerate((349, 440, 523, 698, 880)): f.put(75 + i * 2, bell(h, 2.4, 2.4), .27, -.3 + i * .15)
    f.put(76, pad([87.3, 174.6, 220, 261.6], 2.95, .07))
    for i in range(6): f.put(90 + i * 4, pop(420 + 50 * (i % 3)), .13, -.3 + i * .1)
    for i, h in enumerate((523, 587, 698, 587, 523, 440)): f.put(100 + i * 9, bell(h, 5, .9), .13, .3 - i * .1)
    f.save("balloon.m4a")

def phone():
    f = Film(300); f.put(0, room(300), 1.5); scale = [392, 440, 523, 587, 659, 784, 880, 1047]
    for i in range(46):
        at = max(0, round(i * 2.6) - 14); pan = rng.uniform(-.6, .6)
        f.put(at, pop(rng.uniform(300, 620)), .42, pan); f.put(at, bell(scale[int(rng.integers(8))], 13, .4), .13, pan)
        f.put(at + rng.uniform(17, 26), thock(rng.uniform(1.0, 1.7), .5), .26, pan)
    # The phone hums while it is loud.
    t = T(146 / 30); f.put(0, np.tanh(3 * np.sin(2 * np.pi * 92 * t)) * (np.sin(2 * np.pi * 2.1 * t) > -.2) * np.minimum(1, t * 3), .05)
    for b in range(19): f.put(b * 7.5, kick(), .5) if b % 2 == 0 else f.put(b * 7.5, hat(60), .12, .2)
    f.put(145, tick(), .35); f.put(145, boom(70, 10), .7)
    f.put(148, whoosh(1.3, 300, 5200, .9), .62)
    for i in range(40): f.put(158 + 27 * (i / 40) ** .8, pop(300 + 14 * i), .16, .5 - i * .025)
    f.put(188, thock(.7), .9); f.put(188, boom(48, 4), .7)
    f.put(190, pad([98, 146.8, 185, 220], 3.6, .055))
    for i, h in enumerate((587, 740, 880, 1175)): f.put(206 + i * 4, bell(h, 2.2, 2.4), .22, -.3 + i * .2)
    for i, h in enumerate((880, 740, 587, 740)): f.put(236 + i * 15, bell(h, 3, 1.6), .13, .3 - i * .2)
    f.save("phone.m4a", -14.5, 0.42)

def can():
    f = Film(306); f.put(0, room(306), 1.6)
    def fizz(at, sec, vol):
        n = int(sec * R); x = high(rng.normal(size=n), 5200) * (rng.random(n) > .965) * 2.6; f.put(at, low(x, 13000) * decay(T(sec)[:n], 1.6 / sec), vol)
    # The can opens: a click, a crack and the gas.
    f.put(1, tick(), .8); f.put(3, thock(1.6, 1.6), .7); t = T(.7); f.put(4, high(rng.normal(size=len(t)), 2600) * decay(t, 7), .34); fizz(8, 2.2, .5)
    roots = [98, 116.5, 130.8]
    for n, at0 in enumerate((0, 78, 156)):
        end = (78, 156, 232)[n]; r = roots[n]
        for b in range(0, end - at0, 15):
            at = at0 + b
            if at < 14: continue
            f.put(at, kick(), .7); f.put(at + 7.5, hat(60), .13, .2); f.put(at + 11.2, bass(r, .16), .3); f.put(at, bass(r / 2, .2), .34); f.put(at + 5.6, bass(r * 1.5, .12), .22)
            if (b // 15) % 2: t = T(.2); f.put(at, high(rng.normal(size=len(t)), 1300) * decay(t, 24), .26)
        for i, m in enumerate((1, 1.26, 1.5, 2, 1.5, 1.26, 2.52, 2)): f.put(at0 + 20 + i * 7.5, bell(r * 4 * m, 9, .5), .15, -.35 + .1 * i)
        for i in range(8): f.put(at0 + 3 + i * 1.7, pop(380 + 55 * i), .22, -.5 + i * .14)
        if n: f.put(at0 - 9, whoosh(.62, 300, 6000, .55), .5); f.put(at0 + 17, thock(.8), .8); f.put(at0 + 17, boom(64, 10), .7); fizz(at0 + 2, 1.4, .42)
    f.put(224, whoosh(.7, 300, 6000, .5), .45)
    for i in range(2): f.put(249 + i * 5, thock(1.0 - .15 * i), .9, -.5 + i); f.put(249 + i * 5, boom(70, 11), .55, -.4 + .8 * i)
    for i, h in enumerate((262, 330, 392, 523, 784)): f.put(248 + i * 1.6, bell(h, 2.3, 2.3), .27, -.3 + i * .15)
    f.put(246, boom(52, 5), .8); fizz(252, 1.7, .34); f.put(248, pad([130.8, 196, 262, 330], 1.95, .05)); f.save("can.m4a", -14.5, .5)

def liftoff():
    f = Film(312); f.put(0, room(312), 1.5)
    for n, at in enumerate((7, 68, 126)):
        f.put(at - 14, whoosh(.52, 300, 4200, .97), .34 + .06 * n); f.put(at, boom(56 - 4 * n, 6), 1.1); f.put(at, thock(.6), .9); f.put(at, low(rng.normal(size=int(.4 * R)), 1200) * decay(T(.4), 13), .6)
        if n:
            t = T(.3); f.put(at, high(rng.normal(size=len(t)), 1500) * decay(t, 18), .34)
            for i in range(16): f.put(at + 2 + i * 1.5, pop(rng.uniform(340, 900)), .2, rng.uniform(-.7, .7))
        f.put(at + 2, bell((392, 440, 523)[n], 4, 1.2), .3); f.put(at + 2, bell((392, 440, 523)[n] / 2, 4, 1.2), .22)
        for b in range(7 if n < 2 else 2):
            f.put(at + 10 + b * 7.5, tick(), .22, .2 if b % 2 else -.2); f.put(at + 10 + b * 7.5, bass((98, 110, 130.8)[n] / (1 if b % 2 else 2), .18), .3)
    for i, at in enumerate((146, 150, 154)): f.put(at, pop(420 + 140 * i), .5, -.3 + .3 * i); f.put(at, thock(1.4), .3)
    # Fire: first a rumble, then it roars away and leaves the air quiet.
    t = T(3.3); n = rng.normal(size=len(t)); e = np.minimum(1, t / .5) ** 2 * np.where(t < 1.5, 1, np.exp(-(t - 1.5) * 1.5))
    f.put(168, (low(n, 320) * 2.6 + .5 * (low(n, 2400) - low(n, 320))) * e, .92); f.put(180, boom(40, 2.6), 1.0); f.put(180, whoosh(1.5, 200, 5200, .35), .5)
    k = T(1.55); f.put(180, np.sin(2 * np.pi * np.cumsum(180 + 620 * (k / 1.55) ** 1.6) / R) * np.sin(np.pi * k / 1.55) ** 1.5, .1)
    for i, h in enumerate((392, 494, 587, 784, 988, 1175)): f.put(226 + i * 2, bell(h, 2, 2.6), .27, -.4 + i * .16)
    f.put(225, boom(50, 4.4), .6); f.put(224, pad([98, 196, 246.9, 293.7], 2.9, .07))
    for i, h in enumerate((784, 988, 1175, 1568)): f.put(252 + i * 11, bell(h, 4, 1.2), .1, .4 - i * .25)
    f.save("liftoff.m4a", -14.5, .5)

def tiles():
    """Open, drawn by the other engine: wood on wood, on every beat of the turning tiles."""
    f = Film(300); f.put(0, room(300), 1.5); done = 6.1 * 30
    wood = lambda h: thock(h, .7) * .8 + thock(h * 1.9, .2) * .3
    for n in range(11):
        at = 18 + n * 15
        for i in range(5 + n // 2): f.put(at + 3 + i * (1.1 if n % 7 in (2, 3, 4, 6) else .5), wood(.85 + .09 * i), .3, -.5 + i * .13)
        f.put(at, kick(), .75)
        if n % 2: t = T(.18); f.put(at, high(rng.normal(size=len(t)), 1400) * decay(t, 28), .24)
        if n > 1: f.put(at + 7.5, hat(64), .13, .2)
        f.put(at, bass((82.4, 82.4, 98, 73.4)[(n // 2) % 4], .22), .32); f.put(at + 11.2, bass((82.4, 82.4, 98, 73.4)[(n // 2) % 4] * 1.5, .12), .22)
        f.put(at + 3, bell((330, 392, 494, 440, 587, 494, 659, 587, 740, 659, 784)[n], 8, .7), .2, (-1) ** n * .3)
    for at in (18, 48, 78): f.put(at - 7, whoosh(.4, 300, 4000, .8), .24)
    f.put(done - 4, whoosh(.5, 300, 5200, .75), .34); f.put(done + 2, boom(52, 5), 1.0); f.put(done + 2, thock(.6), .9)
    for i, h in enumerate((165, 330, 415, 494, 659, 988)): f.put(done + 3 + i * 1.5, bell(h, 2.4, 2.2), .24, -.4 + i * .16)
    for k in (1.2, 2.1):
        for c in range(8): f.put(done + k * 30 + c * 2.1 + 3, wood(.8 + .11 * c), .5, -.6 + c * .17); f.put(done + k * 30 + c * 2.1 + 3, bell(330 * (1, 1.125, 1.25, 1.5, 1.667, 2, 2.25, 2.5)[c], 8, .6), .15, -.6 + c * .17)
        f.put(done + k * 30, kick(), .7)
    f.put(done + 2, pad([82.4, 165, 207.7, 247], 3.6, .045)); f.save("../../../open/open.m4a", -14.5, .55)

def trailer():
    f = Film(348); f.put(0, room(348), 1.5)
    # A low tone all the way, the wheels on the rails, and one hit on every cut.
    t = T(11.6); f.put(0, (np.sin(2 * np.pi * 41.2 * t) + .6 * np.sin(2 * np.pi * 61.7 * t + np.sin(t * .7)) + .3 * np.sin(2 * np.pi * 82.4 * t)) * np.minimum(1, t / 2) * np.minimum(1, (11.6 - t) / .6), .13)
    def rails(a, b, loud, near):
        x = a
        while x < b:
            for k, v in ((0, 1), (2.6, .7), (9, .9), (11.6, .6)):
                if x + k < b: f.put(x + k, low(thock(.55, near), 700 + 2600 * near), loud * v, rng.uniform(-.2, .2))
            x += 18
    def horn(at, vol):
        t = T(1.7); e = np.minimum(1, t / .12) * np.minimum(1, (1.7 - t) / .7); v = 1 + .004 * np.sin(2 * np.pi * 5 * t)
        x = sum(np.tanh(1.6 * np.sin(2 * np.pi * h * v * t)) for h in (277.2, 329.6, 415.3, 554.4)) * e
        y = low(x, 1500); f.put(at, y, vol, -.2); f.put(at + 9, low(y, 700), vol * .45, .4); f.put(at + 19, low(y, 500), vol * .25, -.4)
    def hit(at, vol=1.0):
        t = T(2.2); f.put(at, np.sin(2 * np.pi * (38 * t + 3 * (1 - decay(t, 16)))) * decay(t, 2.2), vol); f.put(at, low(rng.normal(size=len(t)), 420) * decay(t, 5), vol * 1.1)
    hit(0, .8); rails(8, 84, .16, .1); horn(26, .05)
    f.put(66, whoosh(.62, 200, 2600, .96), .34); hit(84); rails(86, 138, .62, .8); f.put(84, low(rng.normal(size=int(1.8 * R)), 420) * np.minimum(1, T(1.8) * 6), .3)
    f.put(120, whoosh(.62, 200, 2600, .96), .34); hit(138); rails(140, 186, .4, .5); horn(142, .13)
    t = T(1.6); f.put(138, low(rng.normal(size=len(t)), 900) * (t / 1.6) ** 2.4, 1.0)
    hit(186, 1.2); rails(190, 246, .14, .1); f.put(190, pad([82.4, 123.5, 164.8], 1.9, .06))
    f.put(222, whoosh(.84, 200, 4200, .97), .5)
    hit(246, .9)
    for i, h in enumerate((82.4, 98, 123.5)): hit(256 + i * 9, .95); f.put(256 + i * 9, pad([h, h * 1.5, h * 2, h * 3], 3.1 - i * .3, .055))
    for i, h in enumerate((329.6, 392, 493.9, 659.3)): f.put(276 + i * 9, bell(h, 1.8, 2.4), .12, -.3 + i * .2)
    rails(262, 340, .16, .1); f.save("trailer.m4a", -14.5, .55)

def dominoes():
    f = Film(330); f.put(0, room(330), 1.6)
    # A dry little waiting tune, then every invoice is a note of a rising scale.
    wait = [294, 0, 294, 0, 277, 0, 294, 0, 330, 0, 294, 0, 277, 0]
    for i, h in enumerate(wait):
        f.put(i * 7.5, thock(1.5, .5), .16, -.2)
        if h: f.put(i * 7.5, bell(h, 9, .6), .22, .1)
    f.put(0, boom(66, 12), .5); f.put(40, whoosh(1.2, 250, 2400, .5), .2); f.put(76, pop(260), .24)
    f.put(112, tick(), .9); f.put(112, thock(1.2), .7); f.put(116, whoosh(.7, 300, 3000, .8), .22)
    scale = [294, 330, 370, 440, 494, 587, 659, 740, 880, 988, 1175, 1319]
    for i in range(24):
        at = 117 + i * 3.3 + 12; pan = -.35 + .7 * (i / 23)
        f.put(at, thock(1.15 - .012 * i, .9), .62, pan); f.put(at, bell(scale[i // 2] * (1 if i % 2 else .5), 6, .9), .2 + .006 * i, pan)
    for b in range(12): f.put(129 + b * 7.5, kick(), .42); f.put(132.75 + b * 7.5, hat(70), .08, .2)
    f.put(206, whoosh(1.5, 250, 3600, .72), .34)
    for i, h in enumerate((294, 440, 587, 740, 880)): f.put(251 + i * 1.6, bell(h, 2.2, 2.6), .32, -.3 + i * .15)
    f.put(250, boom(49, 5), .85); f.put(251, pad([147, 220, 294, 370], 2.5, .055)); f.put(262, thock(.7), .7)
    f.save("dominoes.m4a")

def lull():
    f = Film(500)
    def air(a, b, dark, vol, slow, deep=.5):
        t = T((b - a) / FPS); n = rng.normal(size=len(t)); swell = 1 - deep + deep * np.sin(2 * np.pi * slow * t - 1.2) ** 2
        for side in (-.5, .5): f.put(a, low(np.roll(n, int(side * 900)), dark) * swell * np.minimum(1, t / .5) * np.minimum(1, (t[-1] - t) / .5), vol, side)
    air(0, 226, 420, 1.0, .17); f.put(0, pad([55, 82.4, 110], 7.0, .06))
    # Every slab near the road lands on its own frame; the far ones are only a rumble.
    for row in range(3, 14):
        for c in (0, 1):
            at = 4 + (row - 3) * 7.5 + c * 4
            if at < 98: d = np.exp(-(row - 3) * .16); f.put(at, boom(58 - row, 6), .9 * d + .1, (c - .5) * .8); f.put(at, thock(.62, .5), .7 * d, (c - .5) * .8)
    for i in range(26): f.put(rng.uniform(4, 96), low(boom(46, 7), 260), .22, rng.uniform(-.8, .8))
    f.put(100, boom(41, 3), .9); f.put(100, pad([55, 58.3, 82.4, 116.5], 2.5, .07)); f.put(140, whoosh(1.0, 200, 1500, .97), .4)
    f.put(170, thock(.7), .5); f.put(200, tick(), 1.1); f.put(200, thock(1.25), 1.0); f.put(203, bell(659, 5), .3)
    f.put(212, boom(44, 4), .8); f.put(214, whoosh(1.85, 200, 5200, .93), 1.0)
    for i in range(24): f.put(219 + 34 * (i / 24) ** .8, low(thock(.7 + .03 * i, .4), 1600), .34 * np.exp(-i * .05), rng.uniform(-.7, .7))
    # The sea: two waves, and the first warm chord of the film.
    air(262, 392, 1500, .5, .23, .8); air(262, 392, 380, .7, .23, .6); f.put(268, pad([146.8, 220, 293.7, 370], 4.6, .075))
    for i, h in enumerate((587, 740, 880)): f.put(290 + i * 7, bell(h, 2.6, 2.4), .26, -.4 + i * .4)
    f.put(346, bell(1175, 2.4, 2.4), .16, .2); air(380, 500, 520, .5, .2)
    f.put(384, pad([98, 146.8, 196, 293.7], 4.2, .07)); f.put(394, low(whoosh(1.1, 200, 1400, .8), 1100), .5)
    f.put(428, thock(.72), .8, -.2); f.put(428, boom(52, 7), .5); f.put(438, thock(.6), .7); f.put(445, boom(49, 4), .7)
    for i, h in enumerate((294, 392, 494, 587, 784)): f.put(445 + i * 2, bell(h, 1.8, 2.6), .26, -.4 + i * .2)
    f.save("lull.m4a")

def linger():
    f = Film(550)
    def air(a, b, dark, vol, slow, deep=.5):
        t = T((b - a) / FPS); n = rng.normal(size=len(t)); swell = 1 - deep + deep * np.sin(2 * np.pi * slow * t - 1.2) ** 2
        for side in (-.5, .5): f.put(a, low(np.roll(n, int(side * 900)), dark) * swell * np.minimum(1, t / .3) * np.minimum(1, (t[-1] - t) / .3), vol, side)
    def crickets(a, b, vol):
        t = T((b - a) / FPS)
        for hz, beat, side in ((4100, 2.3, -.6), (4480, 1.9, .55), (3850, 2.7, .1)): f.put(a, np.sin(2 * np.pi * hz * t) * np.maximum(0, np.sin(2 * np.pi * 31 * t)) * (np.sin(2 * np.pi * beat * t + side) > .35) * np.minimum(1, t / .6) * np.minimum(1, (t[-1] - t) / .3), vol, side)
    def glow(at, notes, vol=.2, k=2.2):
        for i, h in enumerate(notes): f.put(at + i * 1.4, bell(h, k, 2.6), vol, -.3 + .6 * i / max(1, len(notes) - 1))
    air(0, 120, 700, .5, .3); f.put(0, pad([110, 164.8, 220, 277.2], 4.2, .07))
    f.put(62, whoosh(1.15, 200, 2200, .9), .4)
    # The day goes out, and the ball does not.
    f.put(96, boom(47, 3), .9); f.put(97, pad([82.4, 123.5, 164.8, 246.9], 3.7, .09)); glow(98, (329.6, 493.9, 659.3, 987.8), .28); crickets(122, 262, .035); air(110, 268, 380, .5, .2)
    # The dial: one tick for every few teeth, quicker while the hand is quick.
    ease = lambda u: u * u * (3 - 2 * u)
    for a, b, up in ((204, 228, 1), (238, 260, 0)):
        for i in range(22):
            u = np.interp(i / 22, ease(np.linspace(0, 1, 99)), np.linspace(0, 1, 99)); f.put(a + (b - a) * u, tick(), .3 + .1 * (i % 3 == 0)); f.put(a + (b - a) * u, bell((523 + 24 * i) if up else (1050 - 24 * i), 14, .3), .07)
    f.put(204, pad([110, 164.8, 220], 2.1, .08))
    for i, (at, dark, notes) in enumerate(((268, 300, (440, 659.3)), (298, 1300, (493.9, 740)), (328, 2400, (554.4, 830.6)))):
        f.put(at, thock(.7 + .1 * i), .8); f.put(at, boom(54 + 4 * i, 7), .6); glow(at, notes, .24, 3); air(at, at + 30, dark, .5, .5, .2)
    # The valley: every lamp is a note, near to far.
    f.put(354, boom(44, 3), .7); f.put(356, pad([110, 164.8, 220, 277.2, 329.6], 3.4, .08)); crickets(358, 448, .025); scale = [440, 493.9, 554.4, 659.3, 740, 880, 987.8, 1108.7, 1318.5, 1480]
    for i in range(46): f.put(363 + 56 * (i / 46) ** .8, bell(scale[(i * 3) % 10] * (1 if i < 30 else 2), 6, .8), .17 * np.exp(-i * .035), rng.uniform(-.7, .7))
    f.put(424, whoosh(.85, 200, 2600, .93), .45); f.put(448, boom(46, 3), .8); f.put(448, pad([82.4, 123.5, 164.8, 207.7], 3.4, .08)); f.put(456, low(whoosh(1.7, 200, 900, .6), 900), .3)
    glow(500, (329.6, 415.3, 493.9, 659.3, 987.8), .28, 1.8); f.put(500, boom(41, 3), .6); air(448, 550, 380, .4, .2)
    f.save("linger.m4a")

def knock():
    f = Film(510)
    def air(a, b, dark, vol, slow, deep=.5):
        t = T((b - a) / FPS); n = rng.normal(size=len(t)); swell = 1 - deep + deep * np.sin(2 * np.pi * slow * t - 1.2) ** 2
        for side in (-.5, .5): f.put(a, low(np.roll(n, int(side * 900)), dark) * swell * np.minimum(1, t / .12) * np.minimum(1, (t[-1] - t) / .12), vol, side)
    def wood(at, vol=1.0, hall=.0):
        t = T(.4); x = np.sin(2 * np.pi * (112 * t + 2.2 * (1 - decay(t, 70)))) * decay(t, 20) + .7 * np.sin(2 * np.pi * 231 * t) * decay(t, 34) + .4 * np.sin(2 * np.pi * 397 * t) * decay(t, 50) + .5 * low(rng.normal(size=len(t)), 2600) * decay(t, 110)
        f.put(at, x, vol)
        for i in range(1, 9): f.put(at + i * 3.1, low(x, 1500 / i ** .5), vol * hall * .72 ** i, (-1) ** i * .5)
    def creak(a, b, vol):
        t = T((b - a) / FPS); u = t / t[-1]; hz = 170 + 130 * np.sin(2.6 * u * np.pi) * (1 - u) + 60 * u; ph = np.cumsum(hz) / R
        x = np.tanh(3 * np.sin(2 * np.pi * ph) * np.maximum(0, np.sin(2 * np.pi * ph * .125)) ** 3); f.put(a, high(low(x, 2600), 260) * np.sin(np.pi * u) ** .7, vol, -.15)
    def drone(a, sec, notes, vol): f.put(a, pad(notes, sec, vol))
    air(0, 116, 1500, .4, .23, .8); air(0, 116, 380, .55, .23, .6); drone(0, 3.9, [55, 82.4, 110], .05)
    wood(24, 1.1, .16); wood(36, 1.1, .16); creak(46, 80, .28)
    # Through each door the sound of the next place is there at once.
    f.put(82, whoosh(1.2, 200, 3200, .94), .75); f.put(116, boom(50, 5), 1.0); air(116, 204, 620, .75, .31, .7); drone(116, 2.95, [61.7, 92.5, 123.5], .06)
    wood(130, 1.15, .2); wood(140, 1.15, .2); creak(150, 175, .26); f.put(172, whoosh(1.12, 200, 3600, .94), .85); f.put(204, boom(52, 5), 1.1)
    air(204, 286, 2600, .24, .4, .4); drone(204, 2.8, [69.3, 103.8, 138.6], .07)
    for i in range(16):
        at = 208 + rng.uniform(0, 74); hz = rng.uniform(2300, 3900); t = T(.09); f.put(at, np.sin(2 * np.pi * (hz * t + 900 * t * t * rng.choice([-6, 6]))) * np.sin(np.pi * t / t[-1]) ** 2, .07, rng.uniform(-.8, .8))
    wood(218, 1.2, .22); wood(228, 1.2, .22); creak(237, 259, .24); f.put(255, whoosh(1.08, 200, 4200, .95), .95); f.put(286, boom(44, 3), 1.2)
    # The night: two knocks for all the doors, and then every one of them opens.
    air(286, 398, 300, .7, .2); drone(286, 3.8, [36.7, 55, 73.4, 77.8], .1); wood(318, 1.7, .55); wood(328, 1.7, .55); f.put(318, boom(40, 4), .8); f.put(328, boom(40, 4), .9)
    for i in range(34): f.put(337 + 24 * (i / 34) ** .7, low(thock(.6 + .02 * i, .6), 2200), .4 * np.exp(-i * .03), rng.uniform(-.8, .8))
    for i in range(6): creak(338 + i * 4, 362 + i * 4, .1)
    drone(342, 1.9, [110, 164.8, 220, 277.2, 329.6, 440], .1); f.put(350, whoosh(1.6, 200, 5200, .985), 1.0)
    f.put(398, boom(34, 2.4), 2.0); f.put(398, thock(.42, 1.2), 1.6)
    for i in range(9): f.put(398 + i * .55, thock(.5 + .04 * i, 1), .9 * np.exp(-i * .3), (-1) ** i * .4)
    x = boom(40, 3)
    for i in range(1, 7): f.put(398 + i * 6, low(x, 500), .5 * .6 ** i, (-1) ** i * .5)
    air(410, 500, 260, .3, .2); drone(410, 2.95, [55, 82.4, 110, 164.8], .05); f.put(412, bell(220, 1.2, 3.0), .25); f.put(414, bell(329.6, 1.4, 2.8), .16, .2)
    wood(476, 1.5, .3); wood(488, 1.7, .3)
    f.save("knock.m4a")

def showreel():
    """The film on the website. Its cuts are in project/showreel/index.tsx."""
    f = Film(648); f.put(0, room(648), 1.6); line = [55, 55, 65.4, 55, 73.4, 55, 82.4, 49]
    for i in range(4): f.put(9.4 + i * 11, thock(1 - .05 * (i % 3)), .85, (i - 2) * .16)
    for h in range(70):
        at = 45 + h * 7.5
        if at > 552: break
        if h % 2 == 0: f.put(at, kick(), .72)
        f.put(at, hat(48 if h % 4 == 3 else 80), .11 if h % 2 else .06, .2); f.put(at + (3.75 if h % 4 == 1 else 0), bass(line[h % 8]), .3)
        if h % 8 == 4: t = T(.2); f.put(at, high(rng.normal(size=len(t)), 1200) * decay(t, 26), .2)
    # Every new film comes with air, and brings one sound of its own.
    for a in (42, 135, 182, 248, 298, 382, 438, 500): f.put(a, whoosh(.66, 300, 5200, .62), .4)
    scale = [294, 330, 370, 440, 494, 587, 659, 740, 880, 988, 1175, 1319]
    for i in range(22): f.put(59 + i * 3.3, thock(1.15 - .012 * i, .9), .4, -.35 + .7 * i / 23); f.put(59 + i * 3.3, bell(scale[i // 2] * (1 if i % 2 else .5), 7, .7), .14, -.35 + .7 * i / 23)
    for k in range(5): f.put(146 + k * 9, low(thock(.55, .6), 2200), .5)
    f.put(178, boom(42, 4), .8)
    f.put(208, thock(.8), .7); f.put(208 + 17, boom(64, 10), .6)
    for i in range(8): f.put(210 + i * 1.7, pop(380 + 55 * i), .22, -.5 + i * .14)
    t = T(1.1); f.put(290, np.sin(2 * np.pi * (118 * t + 3.4 * np.sin(2 * np.pi * 3.1 * t) * decay(t, 3.2))) * decay(t, 4), .8); f.put(290, pop(330), .5)
    f.put(318, boom(50, 6), 1.0); f.put(318, thock(.6), .8)
    for i in range(12): f.put(320 + i * 1.5, pop(rng.uniform(340, 900)), .2, rng.uniform(-.7, .7))
    t = T(1.7); n = rng.normal(size=len(t)); f.put(360, (low(n, 320) * 2.4 + .4 * low(n, 2400)) * np.minimum(1, t / .4) ** 2 * np.minimum(1, (1.7 - t) / .5), .6)
    for k in range(4):
        for i in range(7): f.put(392 + k * 15 + i * .9, thock(.85 + .09 * i, .7), .28, -.5 + i * .16)
    f.put(468, tick(), .3); f.put(468, boom(70, 10), .6); f.put(472, whoosh(1.2, 300, 5200, .9), .36)
    for i in range(10): f.put(533 + i * 2.4, pop(520 + i * 46), .3, -.6 + i * .13); f.put(533 + i * 2.4, bell(587 * 2 ** (i / 10), 9, .5), .16, -.6 + i * .13)
    f.put(562, boom(50, 4), .9); f.put(562, pad([98, 146.8, 196, 247], 2.85, .06))
    for i, h in enumerate((196, 294, 392, 494, 784)): f.put(564 + i * 1.6, bell(h, 2, 2.8), .3, -.3 + i * .15)
    f.save("../showreel/showreel.m4a", -14.2, .5)

keyboard(); launch(); reel(); dominoes(); balloon(); phone(); trailer(); can(); liftoff(); tiles(); lull(); linger(); knock(); showreel()
