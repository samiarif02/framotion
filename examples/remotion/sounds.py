#!/usr/bin/env python3
"""Makes the sound of the Remotion films from nothing: python3 sounds.py (needs numpy and ffmpeg).
Every sound sits on a frame of its film. No recordings, no music from anyone else: these files are Apache-2.0 like the rest."""
import json, pathlib, re, subprocess, sys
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
    def save(s, name, lufs=-14, limit=0.66, drive=3.4):  # a voice wants little drive, else it gets rough
        a = s.a[: s.n].copy(); f = int(.25 * R); a[-f:] *= np.linspace(1, .12, f)[:, None]
        a = np.tanh(a / np.abs(a).max() * drive)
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
def shutter(k=1.0):
    # Two curtains, a spring and the body that holds them.
    x = np.zeros(int(.3 * R))
    for at, v, p in ((0, 1, 1.5), (.018, .5, 2.2), (.062, .9, 1.25), (.078, .4, 1.9)): a = thock(p * k, 1.8) * v; i = int(at * R); x[i:i + len(a)] += a[: len(x) - i]
    t = T(.3); return x + .07 * np.sin(2 * np.pi * 2900 * t) * decay(t, 26)
def room(frames, vol=.012):
    n = rng.normal(size=int(frames / FPS * R)); return low(n, 700) * 2.2 * vol + n * vol * .12
def pad(notes, sec, vol=.1):
    t = T(sec); return vol * sum(np.sin(2 * np.pi * h * t + i) + .5 * np.sin(2 * np.pi * h * 1.003 * t) + .3 * np.sin(4 * np.pi * h * t) for i, h in enumerate(notes)) * np.minimum(1, t / .6) * np.minimum(1, (sec - t) / .5)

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

def short():
    f = Film(334)
    def air(a, b, dark, vol, slow=.3, deep=.4):
        t = T((b - a) / FPS); n = rng.normal(size=len(t)); swell = 1 - deep + deep * np.sin(2 * np.pi * slow * t) ** 2
        for side in (-.5, .5): f.put(a, low(np.roll(n, int(side * 900)), dark) * swell * np.minimum(1, t / .04) * np.minimum(1, (t[-1] - t) / .04), vol, side)
    def flap(at, vol=1.0, pan=0.0):
        t = T(.16); n = rng.normal(size=len(t)); f.put(at, high(low(n, 5200), 700) * decay(t, 26) * (.6 + .4 * np.sin(2 * np.pi * 46 * t)), vol, pan)
    def stand(at, vol=1.0):
        flap(at, .8 * vol); f.put(at + 4.5, thock(.5, .9), 1.0 * vol); f.put(at + 4.5, boom(62, 8), .75 * vol)
    # One bass line for all of it, on every half second. It is cut as the film is cut.
    line = [55, 55, 82.4, 73.4]
    for i in range(23):
        at = i * 15 - 1
        f.put(at, kick(), .6); f.put(at + 7.5, hat(60), .13, .2); f.put(at + 7.5, bass(line[i // 2 % 4]), .3); f.put(at + 11.25, bass(line[i // 2 % 4] * 2, .12), .14); f.put(at + 3.75, hat(110), .05, -.3)
    air(0, 116, 900, .28); f.put(0, whoosh(.7, 300, 4200, .1), .7); stand(3); stand(10); stand(24)
    for i in range(6): flap(34 + i * 9, .16, (-1) ** i * .5)
    f.put(90, whoosh(.98, 300, 6000, .9), 1.0); f.put(116, boom(56, 6), .8)
    # Everything else one could say, and then nothing but one thing.
    air(116, 234, 1300, .3)
    for i in range(120): flap(118 + 52 * rng.random() ** .8, .1 + .12 * rng.random(), rng.uniform(-.9, .9))
    f.put(120, whoosh(1.7, 300, 3000, .8), .35); f.put(166, whoosh(.55, 400, 6500, .35), .95)
    for i in range(30): flap(168 + i * .5, .3 * np.exp(-i * .06), (-1) ** i * .8)
    stand(173, 1.1); stand(181, 1.1); stand(189, 1.1); f.put(208, whoosh(.95, 300, 6000, .9), 1.0); f.put(234, boom(56, 6), .8)
    air(234, 334, 1000, .28); stand(244); stand(258); stand(272)
    for i in range(5): flap(284 + i * 9, .16, (-1) ** i * .5)
    f.put(300, whoosh(1.13, 200, 2600, .97), .5); flap(331, .9)
    f.save("short.m4a")

def board():
    f = Film(420)
    def air(a, b, dark, vol):
        t = T((b - a) / FPS); n = rng.normal(size=len(t))
        for side in (-.5, .5): f.put(a, low(np.roll(n, int(side * 900)), dark) * np.minimum(1, t / .05) * np.minimum(1, (t[-1] - t) / .05), vol, side)
    def clack():
        t = T(.05); hz = rng.uniform(900, 2100); return high(rng.normal(size=len(t)), 1500) * decay(t, rng.uniform(120, 210)) + .55 * np.sin(2 * np.pi * hz * t) * decay(t, 130) + .5 * np.sin(2 * np.pi * rng.uniform(260, 420) * t) * decay(t, 90)
    some = [clack() for _ in range(40)]
    def turn(at, flips, vol, pan):
        for k in range(1, flips + 1):
            if at + k * 2.5 > 0: f.put(at + k * 2.5 + rng.uniform(-.4, .4), some[rng.integers(40)], vol * rng.uniform(.5, 1.2) * (1.5 if k == flips else 1), pan)
    air(0, 420, 260, .5); f.put(0, pad([55, 82.4, 110, 130.8], 5.6, .05))
    for r in range(8):
        for c in range(5): turn(-12 + r * 2.4 + c * .5, 7, .1, -.6)
        for c in range(18): turn(-11 + r * 2.4 + c * .7, 8, .09, -.4 + c * .03)
        at = 26 + r * 12 if r < 4 else 86 + (r - 4) * 11; near = 1 if r < 4 else 1.9
        for c in range(8): turn(at + c * .6, 5, .2 * near, .2 + c * .05)
        f.put(at + 17, boom(70 - 3 * r, 11), .42 * near); f.put(at + 17, thock(.8, .5), .3 * near)
    # One click, and the bell says it to everybody.
    f.put(136, whoosh(.7, 300, 2200, .7), .18); f.put(161, tick(), 1.0); f.put(162, thock(1.3, .8), .5)
    for h, v, k in ((2093, .9, 1.5), (4186, .4, 2.6), (5588, .28, 3.4), (8372, .1, 6), (2101, .5, 1.5)): t = T(3.4); f.put(162, np.sin(2 * np.pi * h * t) * decay(t, k) * np.minimum(1, t * 900), v * .5, .05)
    f.put(166, whoosh(.9, 200, 2600, .9), .4); f.put(190, boom(50, 5), .7); f.put(190, pad([98, 146.8, 196, 246.9], 3.4, .08)); scale = [392, 440, 493.9, 587.3, 659.3, 784, 880, 987.8]
    for r in range(1, 9):
        for c in range(0, 34): turn(194 + c * .75 + r * 1.9, 7 if c > 25 else 4, .15 if c > 25 else .085, -.8 + c * .047)
        f.put(194 + 30 * .75 + r * 1.9 + 17, bell(scale[r - 1], 4, 1.2), .24, .3); f.put(194 + 30 * .75 + r * 1.9 + 17, thock(1.0 + .05 * r, .5), .28, .3)
    f.put(248, whoosh(.75, 200, 3000, .93), .4)
    for c in range(34):
        for r in range(10): turn(274 + rng.random() * 9 + abs(c - 17) * .55, 6 + int(rng.random() * 5), .1, -.8 + c * .047)
    f.put(268, boom(46, 4), .7); f.put(306, boom(42, 3), 1.0); f.put(306, thock(.5, .8), .9); f.put(304, pad([98, 146.8, 196, 246.9, 293.7], 3.85, .085))
    for i, h in enumerate((392, 493.9, 587.3, 784, 987.8)): f.put(306 + i * 1.6, bell(h, 2, 2.8), .26, -.3 + i * .15)
    for c in range(21): turn(330 + c * .9, 7, .14, -.4 + c * .04)
    f.save("board.m4a")

def again():
    f = Film(500); f.put(0, room(500), 1.1)
    def key(k=1.0): t = T(.09); return high(rng.normal(size=len(t)), 1700) * decay(t, 150) + .7 * np.sin(2 * np.pi * 240 * k * t) * decay(t, 75) + .3 * np.sin(2 * np.pi * 2300 * k * t) * decay(t, 120)
    def types(text, at, speed, vol=.5):
        for i, c in enumerate(text): f.put(at + (i + 1) / speed, thock(.75, .6) if c == " " else key(rng.uniform(.88, 1.14)), vol * rng.uniform(.75, 1.1) * (.7 if c == " " else 1), -.25 + .5 * i / len(text))
    def paper(sec, n, peak=.4):
        # A crumpled page is many small snaps, close together, and a little air.
        x = np.zeros(int(sec * R)); env = lambda u: (u / peak) ** 1.5 if u < peak else ((1 - u) / (1 - peak)) ** 1.6
        for _ in range(n):
            u = rng.random(); m = int(rng.uniform(.001, .009) * R); i = int(u * (len(x) - m)); x[i:i + m] += high(rng.normal(size=m), rng.uniform(700, 3200)) * np.linspace(1, 0, m) ** 2 * env(u) * rng.uniform(.2, 1) ** 2
        return x + high(low(rng.normal(size=len(x)), 5000), 900) * np.array([env(u) for u in np.linspace(0, 1, len(x))]) * .1
    def drop(at, vol, pan, big=1.0):
        for k, (d, v) in enumerate(((0, 1), (9, .4), (16, .16))): f.put(at + d, low(thock(.8 * big, .4), 1500), vol * v, pan); f.put(at + d, paper(.09, 40, .1), vol * v * .8, pan)
    # Three drafts: typed, given up, dropped.
    for i, (text, type_, end) in enumerate((("It was a dark and stormy night.", -6, 34), ("It was a dark and stormy Tuesday.", 50, 76), ("It was dark. Also, stormy.", 87, 107))):
        types(text, type_, len(text) / (end - type_ - 9)); f.put(end - 1, paper(.42, 420), 1.0); drop(end + 18.3, .75, (-.5, .5, -.5)[i])
        if i: f.put((0, 43, 82)[i] - 2, whoosh(.36, 400, 3200, .6), .2)
    # The next twenty-eight.
    f.put(112, pad([55, 82.4, 110, 130.8], 2.6, .06)); types("The next twenty-eight were worse.", 118, 1.3, .22)
    for i in range(3, 31): drop(117 + 46 * (1 - (1 - (i - 3) / 28) ** 1.35), .75 * np.exp(-(i - 3) * .055), .55 if i % 2 else -.55, 1 - .008 * i)
    # Night. One more try, and the lights come on, each with its own note.
    f.put(178, pad([73.4, 110, 146.8], 4.4, .06)); types("The lights came on, one by one.", 188, 1.25)
    scale = [293.7, 329.6, 370, 440, 493.9, 587.3, 659.3, 740, 880, 987.8, 1174.7, 1318.5, 1480, 1760, 1975.5, 2349.3]
    for i in range(31): at = 222 + (i >> 1) * 2.1 + (i % 2) * 1.05; f.put(at, tick(), .3 * np.exp(-i * .03), (.5 if i % 2 else -.5)); f.put(at, bell(scale[i >> 1] * (1 if i % 2 else .5), 4.5, 1.2), .2 * np.exp(-i * .02), (.5 if i % 2 else -.5)); f.put(at, boom(74, 12), .22 * np.exp(-i * .08))
    # Four folds, each pressed flat with a nail.
    for at, v in ((256, .8), (264, .8), (273, .9), (281, .7)): f.put(at, paper(.2, 60, .5), v * .7); f.put(at + 6, high(low(whoosh(.13, 1500, 7000, .5), 9000), 1200), v * .8); f.put(at + 9, thock(1.5, .8), v * .4)
    types("They were the runway.", 278, 1.1, .2)
    f.put(294, whoosh(1.85, 180, 4800, .93), 1.0); f.put(296, boom(44, 4), .7); f.put(292, pad([73.4, 110, 146.8, 185], 2.2, .08))
    for i in range(16): f.put(300 + 34 * (i / 16) ** .62, low(whoosh(.2, 200, 2400, .5), 2600), .4, .6 if i % 2 else -.6)
    # The sky, and the name: one breath of air for each letter.
    f.put(346, boom(47, 3.4), .8); f.put(346, pad([146.8, 220, 293.7, 370, 440], 5.13, .085)); t = T(5.1); n = low(rng.normal(size=len(t)), 900) * np.minimum(1, t / .4)
    for s in (-.5, .5): f.put(347, np.roll(n, int(900 * s)), .28, s)
    for i, (at, sec, h) in enumerate(((361, .5, 587.3), (380, .55, 659.3), (399, .5, 740), (415, .25, 880), (422, .45, 987.8))): f.put(at, whoosh(sec, 500, 5600, .5), .3, -.6 + i * .3); f.put(at, bell(h, 2.4, 2.4), .2, -.6 + i * .3); f.put(at, bell(h / 2, 2, 2.4), .14, -.6 + i * .3)
    # The dot lands, and the typewriter rings, as at the end of every line.
    f.put(440, paper(.1, 60, .1), .7, .2); f.put(440, thock(1.1), .6, .2); f.put(440, pad([98, 146.8, 220, 293.7, 370], 2.0, .06)); types("The writing app that keeps every draft", 444, 1.4, .26)
    f.put(473, bell(2637, 3, 1.6), .42, .25); f.save("again.m4a")

def oomph():
    f = Film(420); t = T(14.0); wind = low(rng.normal(size=len(t)), 500) * (.7 + .3 * np.sin(2 * np.pi * .21 * t)); quiet = np.where(t < 4, 1, .35)
    for s in (-.5, .5): f.put(0, np.roll(wind, int(s * 1500)) * quiet, .3, s)
    f.put(76, whoosh(.3, 400, 3000, .6), .12)
    def grit(sec, n, attack=.15):
        # Thousands of grains come down: many tiny ticks, and the hiss they make together.
        x = np.zeros(int(sec * R)); env = lambda u: np.minimum(1, u / attack) * (1 - u) ** 1.7
        for _ in range(n):
            u = rng.random() ** 1.3; m = int(rng.uniform(.0008, .004) * R); i = int(u * (len(x) - m)); x[i:i + m] += np.sin(2 * np.pi * rng.uniform(2200, 7000) * np.arange(m) / R) * np.linspace(1, 0, m) ** 2 * env(u) * rng.uniform(.15, 1)
        return x + high(low(rng.normal(size=len(x)), 8000), 2200) * env(np.linspace(0, 1, len(x))) * .3
    def hit(hz, sec=.5): t = T(sec); return np.tanh(2.6 * np.sin(2 * np.pi * (hz * t + 3.0 * (1 - decay(t, 30))))) * decay(t, 4.2) * np.minimum(1, (sec - t) * 40) + .3 * tick_pad(len(t))
    # "Now with sound": four small counts, and then it starts.
    for i in range(4): f.put(90 + i * 7.5, hat(60), .16 + .05 * i, .2); f.put(90 + i * 7.5, thock(1.3, .5), .16 + .05 * i)
    line = [55, 55, 65.4, 65.4, 49, 49, 58.3, 58.3, 73.4, 82.4, 98, 98]
    for i, hz in enumerate(line):
        at = 120 + i * 15; big = i % 2 == 0 or i in (9,); f.put(at, hit(hz * (1 if hz < 80 else .5)), 1.1 if big else .7); f.put(at, bass(hz * 2, .3), .3)
        f.put(at + (9 if big else 5), grit(.5 if big else .28, 420 if big else 160), .34 if big else .2, -.15 + .3 * (i % 2)); f.put(at + 7.5, hat(55), .2, .25)
        if i % 4 == 2: n = T(.2); f.put(at + 0, high(rng.normal(size=len(n)), 1200) * decay(n, 24), .26)
        if i > 3:
            for k, m in enumerate((4, 6, 8)): f.put(at + k * 3.75, bell(hz * m * (1 if hz < 80 else .5), 7, .7), .11, -.5 + .5 * k)
    f.put(284, whoosh(.55, 300, 6000, .95), .5)
    # Everything is in the air: one long low note, almost no other sound, and then the rain.
    f.put(300, boom(36, 1.6), 1.2); f.put(300, hit(41, 1.4), 1.0); f.put(301, pad([82.4, 123.5, 164.8, 207.7, 246.9], 2.0, .07))
    for i in range(12): f.put(304 + i * 1.9, bell(1319 * 2 ** (rng.integers(0, 12) / 12), 4, 1), .05, rng.uniform(-.8, .8))
    f.put(322, grit(1.25, 2600, .55), .75); f.put(341, hit(41.2, .9), 1.0); f.put(341, boom(48, 4), .6); f.put(341, pad([82.4, 164.8, 207.7, 246.9, 329.6], 2.65, .085))
    for i, h in enumerate((329.6, 415.3, 493.9, 659.3, 830.6)): f.put(341 + i * 1.6, bell(h, 2, 2.4), .24, -.4 + i * .2)
    for at in (360, 390): f.put(at, hit(41.2, .6), .85); f.put(at + 3, grit(.25, 160), .24); f.put(at + 15, hat(50), .18, .25); f.put(at + 7.5, hat(70), .1, -.2)
    f.save("oomph.m4a")

def still():
    """120 beats a minute: a beat is 15 frames, and every cut is on one. Its cuts are in project/src/Still.tsx."""
    f = Film(480); f.put(0, room(390), 1.5)
    def hit(hz, sec=.42): t = T(sec); return np.tanh(2.8 * np.sin(2 * np.pi * (hz * t + 3.2 * (1 - decay(t, 34))))) * decay(t, 5.5) * np.minimum(1, (sec - t) * 40) + .3 * tick_pad(len(t))
    def snap(): t = T(.2); return high(rng.normal(size=len(t)), 1300) * decay(t, 30)
    def rise(sec, a, b): t = T(sec); hz = a * (b / a) ** (t / sec); return np.sin(2 * np.pi * np.cumsum(hz) / R) * (t / sec) ** 1.6 * np.minimum(1, (sec - t) * 200)
    line = [55, 55, 65.4, 55, 73.4, 55, 82.4, 49]
    # The street rushes round and round.
    for i in range(8): f.put(i * 7.1, whoosh(.5, 260, 2600, .5), .5 * (1 - i * .06), .7 if i % 2 else -.7)
    for i in range(3): f.put(i * 15, hit(55 if i < 2 else 41.2), 1.0); f.put(i * 15, snap(), .3); f.put(i * 15 + 7.5, hat(60), .16, .3)
    f.put(38, whoosh(.55, 400, 6500, .9), .7)
    for i in range(9): f.put(45 + i * 1.05, thock(.7 + .07 * i, .9), .3, -.7 + i * .17)
    # Calm: one low note, and a clock that is not in a hurry.
    f.put(54, boom(41, 3), 1.0); f.put(54, pad([82.4, 123.5, 164.8, 246.9], 1.9, .055))
    for i in range(3): f.put(60 + i * 15, tick(), .3, .35); f.put(67.5 + i * 15, thock(2.4, .4), .1, -.3)
    f.put(92, whoosh(.5, 300, 5200, .92), .4)
    # Four close looks: a flash and a shutter for each.
    for i in range(4): at = 105 + i * 15; f.put(at, shutter(.9 + .08 * i), .85); f.put(at, hit(line[i]), .85); f.put(at + 7.5, hat(55), .16, .3); f.put(at + 11.2, hat(80), .09, -.3); f.put(at + 7.5, bass(line[i] * 2, .2), .3)
    # It finds point after point.
    f.put(165, hit(55), .9); scale = [880, 988, 1175, 1319, 1480, 1760, 1976, 2349]
    for i in range(26): f.put(165 + i, pop(scale[int(rng.integers(0, 8))] * .7), .11, rng.uniform(-.7, .7)); f.put(165 + i, tick(), .1, rng.uniform(-.7, .7))
    for i in range(4): f.put(165 + i * 15, kick(), .6); f.put(172.5 + i * 15, hat(60), .13, .25); f.put(165 + i * 15 + 3.75, bass(line[i + 2], .16), .26); f.put(165 + i * 15 + 11.2, bass(line[i + 2] * 1.5, .14), .24)
    f.put(204, whoosh(.7, 300, 7000, .95), .6)
    for i in range(4): f.put(225 + i * 7.5, hit([82.4, 73.4, 65.4, 55][i], .26), 1.0); f.put(225 + i * 7.5, snap(), .42, .3 if i % 2 else -.3)
    # The cut-out: only a voice from below, until the colour comes back.
    f.put(255, boom(36, 2.2), 1.2); f.put(255, hit(41.2, .8), .9); f.put(264, thock(.5, 1), .8); f.put(264, boom(62, 8), .6); f.put(270, hat(40), .16, .2); f.put(277.5, hat(60), .12, -.2); f.put(270, bass(82.4, .3), .3); f.put(262, whoosh(.75, 300, 6000, .94), .42); f.put(284, shutter(1.1), .8); f.put(285, bell(988, 5, 1), .22); f.put(285, kick(), .7)
    for i in range(3): at = 300 + i * 15; f.put(at, hit(line[i + 2]), .95); f.put(at, snap(), .34); f.put(at + 4, pop(620 + i * 160), .4, [-.1, -.4, .4][i]); f.put(at + 7.5, hat(55), .16, .3); f.put(at + 7.5, bass(line[i + 2] * 2, .2), .28); f.put(at + 11.2, hat(80), .09, -.3)
    # The flash loads, everything else gets quiet, and then it clicks.
    f.put(345, boom(41, 3), .7); f.put(346, rise(1.45, 420, 5200), .1); f.put(346, rise(1.45, 210, 2600), .1)
    for i, at in enumerate((345, 360, 372, 379.5, 384, 387)): f.put(at, tick(), .3 + .05 * i, .2); f.put(at, thock(1.8 + .1 * i, .5), .14)
    f.put(390, shutter(.8), 1.5); f.put(390, boom(44, 4), 1.1); f.put(390, high(low(whoosh(.8, 2400, 11000, .04), 11000), 1500), .7)
    f.put(391, pad([98, 146.8, 196, 246.9, 293.7], 2.95, .085))
    for i, h in enumerate((392, 493.9, 587.3, 784, 987.8)): f.put(392 + i * 2, bell(h, 2, 2.8), .24, -.5 + i * .25)
    f.put(396, whoosh(.55, 300, 4600, .85), .4); f.put(415, thock(.6, 1), 1.0); f.put(415, boom(58, 7), .8); f.put(415, bell(1175, 3, 2), .2)
    for i in range(3): f.put(426 + i * 15, tick(), .22, .35); f.put(433.5 + i * 15, thock(2.4, .4), .08, -.3)
    f.save("still.m4a")

def showreel():
    """The film on the website. Its cuts are in project/showreel/index.tsx."""
    f = Film(648); f.put(0, room(648), 1.6); line = [55, 55, 65.4, 55, 73.4, 55, 82.4, 49]
    def hit(hz, sec=.5): t = T(sec); return np.tanh(2.6 * np.sin(2 * np.pi * (hz * t + 3.0 * (1 - decay(t, 30))))) * decay(t, 4.2) * np.minimum(1, (sec - t) * 40) + .3 * tick_pad(len(t))
    for i, hz in enumerate((55, 55, 65.4)): f.put(6 + i * 15, hit(hz), 1.0 if i % 2 == 0 else .6); f.put(14 + i * 15, high(low(whoosh(.4, 2000, 8000, .2), 9000), 2200), .5)
    for h in range(70):
        at = 45 + h * 7.5
        if at > 552: break
        if h % 2 == 0: f.put(at, kick(), .72)
        f.put(at, hat(48 if h % 4 == 3 else 80), .11 if h % 2 else .06, .2); f.put(at + (3.75 if h % 4 == 1 else 0), bass(line[h % 8]), .3)
        if h % 8 == 4: t = T(.2); f.put(at, high(rng.normal(size=len(t)), 1200) * decay(t, 26), .2)
    # Every new film comes with air, and brings one sound of its own.
    for a in (42, 135, 182, 248, 298, 382, 438, 500): f.put(a, whoosh(.66, 300, 5200, .62), .4)
    scale = [294, 330, 370, 440, 494, 587, 659, 740, 880, 988, 1175, 1319]
    # One click on the bell, and the board turns, row by row.
    f.put(53, tick(), .9)
    for h, v, k in ((2093, .9, 1.5), (4186, .4, 2.6), (5588, .28, 3.4)): t = T(2.4); f.put(54, np.sin(2 * np.pi * h * t) * decay(t, k) * np.minimum(1, t * 900), v * .4, .05)
    for i in range(80): f.put(84 + rng.uniform(0, 42), high(thock(rng.uniform(1.6, 2.6), 1), 700), .16, rng.uniform(-.7, .7))
    for i in range(8): f.put(108 + i * 2.4, bell(scale[i], 5, .9), .2, .3)
    for k in range(5): f.put(146 + k * 9, low(thock(.55, .6), 2200), .5)
    f.put(178, boom(42, 4), .8)
    # The paper plane runs between its lamps.
    f.put(209, whoosh(1.7, 180, 4800, .93), .9)
    for i in range(12): f.put(214 + 30 * (i / 12) ** .62, low(whoosh(.2, 200, 2400, .5), 2600), .4, .6 if i % 2 else -.6); f.put(196 + i * 2, bell(scale[i], 5, .8), .12, .5 if i % 2 else -.5)
    f.put(256, whoosh(1.5, 200, 5200, .93), .7)
    for i in range(14): f.put(258 + 26 * (i / 14) ** .8, low(thock(.7 + .04 * i, .5), 1800), .3 * np.exp(-i * .06), rng.uniform(-.7, .7))
    for at in (306, 317): f.put(at, thock(.5, .8), 1.2); f.put(at, boom(66, 9), .7)
    f.put(352, whoosh(1.15, 200, 4200, .94), .6); f.put(386, boom(50, 5), .9)
    # Four close looks at the camera, and a shutter for each.
    for k in range(4): f.put(392 + k * 15, shutter(.9 + .08 * k), .75, -.2 + k * .13); f.put(392 + k * 15, hit([55, 55, 65.4, 55][k]), .7); f.put(399.5 + k * 15, hat(55), .14, .3)
    f.put(458, boom(47, 4), .7)
    for i, h in enumerate((329.6, 493.9, 659.3, 987.8)): f.put(458 + i * 1.6, bell(h, 2.2, 2.4), .3, -.3 + i * .2)
    f.put(472, whoosh(1.2, 300, 5200, .9), .36)
    for i in range(10): f.put(533 + i * 2.4, pop(520 + i * 46), .3, -.6 + i * .13); f.put(533 + i * 2.4, bell(587 * 2 ** (i / 10), 9, .5), .16, -.6 + i * .13)
    f.put(562, boom(50, 4), .9); f.put(562, pad([98, 146.8, 196, 247], 2.85, .06))
    for i, h in enumerate((196, 294, 392, 494, 784)): f.put(564 + i * 1.6, bell(h, 2, 2.8), .3, -.3 + i * .15)
    f.save("../showreel/showreel.m4a", -14.2, .5)

def talk():
    """Small sounds that the edit of a talk puts under its pictures."""
    def one(name, x, peak=.5):
        x = np.asarray(x) * np.minimum(1, np.arange(len(x)) / 60) * np.minimum(1, np.arange(len(x))[::-1] / 900); x = low(x, 9000); x = x / np.abs(x).max() * peak
        (pub / "talk").mkdir(exist_ok=True)
        assert subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f64le", "-ar", str(R), "-ac", "1", "-i", "-", "-c:a", "pcm_s16le", str(pub / "talk" / f"{name}.wav")], input=x.astype("<f8").tobytes()).returncode == 0
    def mix(sec, *parts):
        a = np.zeros(int(sec * R))
        for at, x, v in parts: i = int(at * R); a[i:i + len(x)] += (np.asarray(x) * v)[: len(a) - i]
        return a
    one("tick", tick(), .3); one("pop", pop(430), .35)
    one("whoosh", low(whoosh(.42, 240, 2600, .58), 3200), .3)
    one("thump", mix(.7, (0, boom(54, 8), 1), (0, thock(.7, .25), .35)))
    one("land", mix(.5, (0, thock(.62, .5), 1), (0, boom(70, 14), .6), (.13, thock(.8, .3), .22)))
    one("grow", mix(1.5, (.27, boom(48, 5), .9), *[(.27 + .9 * (i / 34) ** .8, pop(360 + 9 * i + rng.uniform(-40, 40)), .34 * (1 - i / 42)) for i in range(34)]))
    one("snap", mix(.42, *[(i * .052, shutter(1.0 - .14 * i), v) for i, v in enumerate((1, .8, .62))], (.0, tick(), .5)), .45)

def spoken(f, name, loud=1.0):
    """Lays the voice of a film under its sounds. Gives back `hit`: the frame in which a word is said, as the film asks for it."""
    here = pathlib.Path(__file__).parent
    x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", str(here / f"voices/{name}.mp3"), "-af", "highpass=f=75,acompressor=threshold=-20dB:ratio=3:attack=5:release=90", "-ar", str(R), "-ac", "1", "-f", "f64le", "-"], capture_output=True, check=True).stdout, dtype="<f8")
    f.put(0, x / np.abs(x).max(), loud); said = json.loads((here / f"project/src/{name}.json").read_text())
    return lambda w, n=0: round([t for x, t in said if re.sub(r"\W", "", x.lower()) == w][n] * 30)
def groove(f, a, b, beat, notes, vol):
    """A quiet bass and a brush, so that the voice has something to walk on."""
    for i in range(int((b - a) / beat)):
        at = a + i * beat; h = notes[(i // 4) % len(notes)]
        if i % 2 == 0: f.put(at, kick(), vol * .9)
        else: f.put(at, hat(38), vol * .34, .2); f.put(at, thock(1.5, .5), vol * .3, -.15)
        f.put(at + beat / 2, hat(80), vol * .16, -.3)
        if i % 4 != 3: f.put(at, bass(h, .2), vol * .5)
        if i % 4 == 2: f.put(at + beat / 2, bass(h * 1.5, .15), vol * .36)

def parcel():
    """The box and its moves. Every sound sits on the frame that Parcel.tsx takes from the voice."""
    f = Film(1); said = json.loads((pathlib.Path(__file__).parent / "project/src/parcel.json").read_text()); end = round([t for w, t in said if w.startswith("twice")][1] * 30) + 59
    f = Film(end); h = spoken(f, "parcel", 1.0); q = .36
    UNVEIL, SLAM, FLIP, DIVE, TAP, WHIP, DEAL, COL, PICK, DROP, BURST, STACK, LINK, ORBIT, SAME, TWICE = h("unveil") + 5, h("slam") + 5, h("flip") + 6, h("dive") + 6, h("tap") + 4, h("whip") + 6, h("deal") + 5, h("colour") + 3, h("pick") + 5, h("drop") + 7, h("burst") + 4, h("stack") + 2, h("link") + 2, h("together") + 13, h("same") - 1, h("twice", 1) + 3
    f.put(0, room(end), .5); groove(f, UNVEIL, PICK - 4, 15, [55, 55, 65.4, 49], q * .55); groove(f, BURST, SAME, 15, [65.4, 73.4, 55, 49], q * .6)
    f.put(0, pad([82.4, 123.5, 164.8], UNVEIL / 30 + .5, .035))
    cloth = lambda sec: high(low(whoosh(sec, 900, 7000, .5), 8500), 500)
    for at in (15, 26, UNVEIL - 23): f.put(at, thock(.5, .5), q * .9); f.put(at, boom(60, 11), q * .6); f.put(at - 7, cloth(.35), q * .3)
    for i, d in enumerate((1, -1, 1)):
        for j in range(4): f.put(38 + i * 20 + j * 10, thock(1.3 + .1 * i, .7), q * .3, d * (-.6 + j * .4))
    f.put(UNVEIL - 5, cloth(.75), q * 1.7); f.put(UNVEIL + 2, boom(48, 4), q * 1.3)
    for i, n in enumerate((392, 494, 587, 784)): f.put(UNVEIL + 5 + i * 2, bell(n, 4, 1), q * .34, -.4 + i * .26)
    f.put(SLAM - 7, whoosh(.24, 400, 5000, .95), q); f.put(SLAM, thock(.55, 1.6), q * 2.2); f.put(SLAM, boom(50, 6), q * 1.8)
    f.put(FLIP - 8, whoosh(.42, 300, 5200, .6), q * 1.3); f.put(FLIP + 3, tick(), q); f.put(FLIP + 3, thock(1.7, .8), q)
    for i in range(4): f.put(FLIP + 8 + i * 4, pop(430 + i * 90), q * .9, [-.5, .5, -.5, .5][i])
    f.put(DIVE - 13, whoosh(.66, 180, 6000, .72), q * 1.8); f.put(DIVE, boom(44, 5), q * 1.2)
    f.put(TAP, tick(), q * 1.5); f.put(TAP, thock(2.1, .6), q * 1.3); f.put(TAP + 2, bell(988, 9, .5), q * .5)
    f.put(WHIP - 3, whoosh(.58, 400, 6500, .4), q * 1.6)
    for i in range(13): f.put(WHIP - 2 + 17 * (i / 13) ** 1.5, tick(), q * .7, .2)
    f.put(WHIP + 17, thock(1.1, .6), q * .9)
    f.put(DEAL - 18, whoosh(.4, 300, 5600, .5), q * 1.4)
    for i in range(6): f.put(DEAL - 12 + i * 2, pop(330 + i * 40), q * .55, -.5 + i * .2)
    for i in range(5): f.put(DEAL + i * 4 - 8, whoosh(.2, 900, 7000, .5), q * .5, -.5 + i * .25); f.put(DEAL + 2 + i * 4, thock(1.4 + .1 * i, 1.1), q * 1.1, -.5 + i * .25)
    for i, n in enumerate((523, 587, 659, 784, 1047)): f.put(COL + 1 + i * 3, bell(n, 6, .9), q * .7, -.5 + i * .25); f.put(COL + 1 + i * 3, pop(n * .7), q * .4)
    f.put(PICK - 3, low(whoosh(.6, 200, 1800, .6), 1800), q * 1.4); f.put(PICK + 10, boom(41, 3), q * 1.3); f.put(PICK + 13, pop(300), q * .9); f.put(PICK + 8, pad([82.4, 98, 123.5], (BURST - PICK) / 30, .05))
    f.put(DROP - 7, whoosh(.3, 400, 4200, .85), q); f.put(DROP, thock(1.0, .8), q * 1.3)
    for i, n in enumerate((880, 1175)): f.put(DROP + 1 + i * 4, bell(n, 6, 1), q * .8, .15)
    f.put(BURST - 5, tick(), q * 1.4); f.put(BURST - 5, thock(2.1, .6), q * 1.1)
    crack = high(rng.normal(size=int(.3 * R)), 900) * decay(T(.3), 20)
    for at, v in ((BURST, 1), (TWICE, 1.1)):
        f.put(at, crack, q * 1.1 * v); f.put(at, boom(56, 5), q * 1.9 * v)
        for i in range(16): f.put(at + 3 + i * 1.3, tick(), q * .3, rng.uniform(-.8, .8))
        for i, n in enumerate((523, 659, 784, 1047, 1319)): f.put(at + 2 + i * 1.5, bell(n, 3.4, 1.5), q * .42 * v, -.5 + i * .25)
    for i in range(7): f.put(STACK - 5 + i * .7, whoosh(.3, 600, 6500, .6), q * .5, .7 if i % 2 else -.7)
    for i in range(14): f.put(STACK + 1 + i * 1.2, thock(.8 + .05 * i, .8), q * .9, -.6 + i * .09)
    f.put(STACK + 20, bell(1047, 5, 1), q * .7)
    f.put(LINK - 9, whoosh(.5, 250, 3600, .45), q * 1.2)
    for i in range(5): f.put(LINK + 2 + i * 4, pop(400 + 60 * i), q * .8, [-.5, 0, .5, .3, -.4][i]); f.put(LINK + 17 + i * 4, thock(1.5, .7), q * .7, [0, .5, .3, -.4, -.5][i])
    f.put(ORBIT - 1, cloth(.6), q * 1.8)
    for i in range(8): f.put(ORBIT + 8 + i * 2, pop(350 + 45 * i), q * .7, np.sin(i * .8) * .6)
    f.put(SAME - 2, whoosh(.52, 300, 5000, .9), q * 1.4); f.put(SAME + 12, thock(.55, .8), q * 1.5); f.put(SAME + 12, boom(46, 4), q * 1.4)
    for i in range(4): f.put(SAME + 26 + i * 5, pop(300 + 50 * i), q * .7, [-.5, -.5, .5, .5][i])
    f.put(TWICE - 12, whoosh(.42, 300, 6000, .95), q * .9); f.put(TWICE + 1, pad([130.8, 196, 261.6, 329.6], 2, .07))
    f.save("parcel.m4a", -14, .6, 1.3)

def pawn():
    """The chess film. Wood on stone, a clock, and a room with a high ceiling. The frames are those of Pawn.tsx."""
    said = json.loads((pathlib.Path(__file__).parent / "project/src/pawn.json").read_text()); end = round([t for w, t in said if w.startswith("piece")][2] * 30) + 26
    f = Film(end); h = spoken(f, "pawn", 1.0); q = .38
    HOP, GLOW, WHIP, FLIP, PULL, STEP, FREEZE, SLAM, LAST, RISE, TOPPLE, LOOP = h("hops") - 8, h("glows"), h("whip") + 2, h("flip") + 3, h("pull") - 8, h("king") - 1, h("freeze") + 1, h("slam") + 4, h("last") + 2, h("rise") + 2, h("topple") + 4, h("loop") + 1
    def hall(x, v=.35, sec=1.3):  # the room answers
        t = T(sec); k = high(low(rng.normal(size=len(t)), 4200), 200) * decay(t, 5.5) * .02; n = len(x) + len(k); y = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(k, n), n) * v * 6; y[: len(x)] += x; return y
    def wood(p=1.0): return hall(thock(p, 1.2) + .5 * np.pad(thock(p * 1.9, .8), (0, 0)))
    def tock(p=1.0): return thock(2.2 * p, .5) + .5 * tick_pad(len(thock()))
    f.put(0, room(end), .7); f.put(0, pad([73.4, 110, 146.8, 220], GLOW / 30 + 1, .045))
    for i, n in enumerate((294, 349, 440, 587)):
        at = HOP + (i + 1) * 13; f.put(at - 10, whoosh(.3, 300, 2600, .6), q * .4); f.put(at, wood(.9 + .06 * i), q * 2.0, -.3 + i * .2); f.put(at, boom(66, 10), q * .9); f.put(at + 1, bell(n, 2.6, 1.9), q * .8, -.3 + i * .2)
    for i, n in enumerate((587, 698, 880)): f.put(GLOW + i * 2, bell(n, 2.2, 2), q * .45, -.3 + i * .3)
    def race(at, v=1.0): f.put(at - 9, whoosh(.62, 200, 7000, .58), q * 2.0 * v); f.put(at + 6, boom(48, 7), q * .8 * v)
    race(WHIP); at = WHIP + 10
    while at < FLIP - 10: f.put(at, tock(1 if int((at - WHIP) / 15) % 2 else .88), q * .95, .15); at += 15
    f.put(FLIP - 8, thock(1.4, 1), q * 1.6, .2); f.put(FLIP - 5, whoosh(.2, 900, 5200, .7), q * .7); f.put(FLIP + 1, thock(1.15, 1.7), q * 2.1); f.put(FLIP + 1, tick(), q * 1.6); f.put(h("none"), hall(bell(1568, 5, 1)), q * .8); f.put(h("none") + 7, hall(bell(1568, 5, 1)), q * .5)
    race(PULL - 1, .9); f.put(PULL + 12, pad([65.4, 98, 130.8, 155.6], (FREEZE - PULL) / 30, .06)); f.put(PULL + 20, low(whoosh(.5, 200, 1500, .6), 1500), q * .9); f.put(h("king") + 4, boom(41, 3), q * 1.5); f.put(h("king") + 4, wood(.7), q * 1.9, -.25); f.put(h("king") - 8, whoosh(.34, 300, 2600, .6), q * .6)
    f.put(STEP + 13, wood(.85), q * 1.9); f.put(STEP + 14, bell(440, 3, 1.5), q * .6)
    # Everything flies up, and the time stops: the air is sucked away, and only a thin tone stays.
    f.put(FREEZE - 12, whoosh(.44, 260, 6500, .9), q * 1.9)
    for i in range(9): f.put(FREEZE - 9 + i * .7, thock(.8 + .09 * i, 1), q * .8, -.7 + i * .17)
    f.put(FREEZE + 1, hall(high(rng.normal(size=int(.1 * R)), 3000) * decay(T(.1), 60)), q * 1.0); n = (SLAM - 8 - FREEZE) / 30; t = T(n); f.put(FREEZE, pad([220, 329.6, 493.9], n, .035)); f.put(FREEZE, np.sin(2 * np.pi * (1760 * t + 2 * np.sin(t * 3))) * .03 * np.minimum(1, t * 4) * np.minimum(1, (n - t) * 6), 1)
    for i in range(12): f.put(FREEZE + 8 + i * 8.3, bell([1319, 1760, 1976, 2637][i % 4], 5, .9), q * .16, np.sin(i * .9) * .8)
    f.put(SLAM - 9, whoosh(.32, 300, 7000, .97), q * 1.9); f.put(SLAM, hall(thock(.45, 2)), q * 2.6); f.put(SLAM, boom(40, 3.2), q * 3.0); f.put(SLAM, boom(62, 7), q * 1.4)
    for i in range(14): f.put(SLAM + 1 + i * .9 + rng.uniform(0, 1), thock(.75 + .07 * i, 1.1), q * (1.0 - .05 * i), rng.uniform(-.7, .7))
    for i in range(7): f.put(SLAM + 11 + i * 1.5, wood(.9 + .05 * i), q * .5, rng.uniform(-.6, .6))
    f.put(LAST, boom(52, 4), q * .9); f.put(RISE - 16, low(whoosh(.6, 150, 1600, .9), 1600), q * 1.1); t = T(1.0); hz = 110 * 4 ** (t / 1.0); f.put(RISE - 6, np.sin(2 * np.pi * np.cumsum(hz) / R) * t ** 1.5 * np.minimum(1, (1 - t) * 20), q * .35)
    for i, n in enumerate((294, 440, 587, 740, 880, 1175)): f.put(RISE + 4 + i * 2.6, hall(bell(n, 1.8, 2.6)), q * .62, -.5 + i * .2)
    f.put(RISE + 4, pad([146.8, 220, 293.7, 370], (TOPPLE - RISE) / 30 + .4, .075)); f.put(RISE + 22, wood(.7), q * 1.3)
    f.put(TOPPLE - 10, whoosh(.5, 250, 5200, .7), q * 1.2)
    for i, d in enumerate((.58, .58, .82, .82, 1.16, 1.3, 1.3, 1.74, 1.83, 2.2, 2.3, 2.9)): at = TOPPLE + d * 5 + 13; f.put(at, wood(.72 + .06 * (i % 5)), q * 1.25, (-.6, .6)[i % 2] * min(1, d / 2)); f.put(at + 7, thock(1.3 + .05 * i, .8), q * .4, (-.6, .6)[i % 2])
    race(LOOP + 5, 1.0); f.put(LOOP + 14, wood(1.0), q * 1.2); f.put(LOOP + 14, pad([73.4, 110, 146.8, 220], (end - LOOP - 14) / 30 + .5, .05))
    f.save("pawn.m4a", -14, .6, 1.3)

def dorly():
    """An ad for an app that looks after parcels. Doorbells, rain, a van, a street. The frames are those of Dorly.tsx."""
    said = json.loads((pathlib.Path(__file__).parent / "project/src/dorly.json").read_text()); end = round([t for w, t in said if w.startswith("home")][2] * 30) + 42
    f = Film(end); h = spoken(f, "dorly", 1.0); q = .36
    SLAM, TWO, RUN, SIX, FOUR, ALONE, RAIN, FLASH, GRAB, GONE, SO, HOME, OPEN, PICK, ROSAS, TRUST, ONE, TAP, VAN, KNOWS, WINDOW, NOTE, DOOR, GIVE, SAFE, TABLE, THANK, CAKE, NEXT, HER, STREET, ALL, SORRY, OFF, DEPOT, CUT, NAME, LAST = 9, h("two"), h("come"), h("six") + 2, h("four"), h("alone"), h("in") - 2, h("rain") + 2, h("then") + 8, h("its") + 4, h("so") - 3, h("home", 1) + 2, h("open") + 5, h("pick"), h("neighbour") + 4, h("trust") + 2, h("one"), h("tap") - 1, h("driver") - 6, h("knows") - 2, h("gets") - 3, h("message") + 1, h("opens") + 6, h("parcel", 1) + 4, h("safe") + 2, h("you", 2) - 5, h("thank"), h("cake") + 3, h("next") + 2, h("her") + 1, h("then", 1) - 4, h("joins"), h("more"), h("no", 1) - 3, h("trips"), h("depot") + 13, h("dorly", 1) + 1, h("home", 2)
    hit = lambda at, deep=.6, v=1.0: (f.put(at, thock(deep, 1.4), q * 2.0 * v), f.put(at, boom(50, 6), q * 1.6 * v))
    chime = lambda at, notes, v=.6, gap=3, k=4: [f.put(at + i * gap, bell(n, k, 1.6), q * v, -.4 + .8 * i / max(1, len(notes) - 1)) for i, n in enumerate(notes)]
    paper = lambda sec: high(low(whoosh(sec, 900, 7000, .5), 8500), 500)
    f.put(0, room(end), .5); groove(f, HOME, WINDOW - 2, 15, [58.3, 58.3, 77.8, 65.4], q * .6); groove(f, CAKE, SORRY - 4, 15, [77.8, 65.4, 58.3, 65.4], q * .62); groove(f, NAME, end - 12, 15, [58.3, 77.8], q * .6)
    f.put(0, whoosh(.3, 300, 3600, .96), q * 1.2); hit(SLAM); chime(TWO, (698, 932), .5, 2)
    for i in range(14): f.put(RUN + (SIX - RUN) * (i / 14), tick(), q * .9, .15 * (-1) ** i)
    f.put(RUN, whoosh(.8, 200, 3400, .8), q * 1.1)
    for i in range(3): f.put(SIX + i * 5, bell(466, 2.4, 1.8), q * .55); 
    hit(SIX, 1.1, .5); f.put(FOUR - 8, low(whoosh(.7, 200, 1900, .7), 1900), q * .9); f.put(FOUR + 10, pop(300), q * 1.1); f.put(FOUR + 12, thock(.9, .7), q)
    f.put(ALONE - 9, whoosh(.7, 200, 3000, .3), q * 1.3); f.put(ALONE, pad([58.3, 87.3, 116.5, 138.6], (SO - ALONE) / 30 + .2, .075))
    n = (SO + 6 - RAIN) / 30; t = T(n); wet = high(low(rng.normal(size=len(t)), 6500), 700) * np.minimum(1, t * 7) * np.minimum(1, (n - t) * 5); f.put(RAIN, wet, q * .2, -.25); f.put(RAIN, wet[::-1], q * .2, .25)
    for i in range(46): f.put(RAIN + 2 + i * 1.55, pop(900 + rng.uniform(-300, 700)), q * rng.uniform(.06, .2), rng.uniform(-.7, .7))
    for at, v in ((FLASH, 1.0), (GONE + 1, .8)): tt = T(1.5); f.put(at, low(rng.normal(size=len(tt)), 260) * decay(tt, 2.6) * (1 + .6 * np.sin(tt * 31)), q * 4.2 * v); f.put(at, high(rng.normal(size=int(.2 * R)), 1500) * decay(T(.2), 26), q * .7 * v)
    f.put(GRAB, paper(.3), q * 1.2, .4); f.put(GRAB + 4, thock(.7, .5), q * 1.2, .2); f.put(GONE - 7, whoosh(.34, 300, 6000, .8), q * 1.9, .3); f.put(GONE + 2, pop(240), q * 1.1)
    f.put(SO - 2, whoosh(.5, 250, 3600, .45), q * 1.1)
    for i, at in enumerate((SO + 4, SO + 13, SO + 22, SO + 31)): f.put(at, thock(1.1 + .12 * i, .8), q * 1.3, [-.5, 0, .5, 0][i]); f.put(at + 2, pop(210 - 14 * i), q * .8, [-.5, 0, .5, 0][i])
    hit(HOME, 1.0, .8); chime(HOME, (466, 587, 698, 932), .62, 2, 3); f.put(HOME, pad([116.5, 174.6, 233, 293.7], 1.2, .06))
    f.put(OPEN - 8, whoosh(.42, 300, 5200, .6), q * 1.4); hit(OPEN + 3, 1.2, .5); f.put(OPEN + 6, thock(1.6, .5), q); chime(OPEN + 7, (587, 880), .5)
    f.put(PICK - 14, whoosh(.66, 180, 6000, .72), q * 1.7); f.put(PICK - 1, boom(44, 5), q)
    for i in range(6): f.put(PICK - 7 + i * 2, pop(350 + 45 * i), q * .7, np.sin(i) * .6)
    for at in (ROSAS, TAP): f.put(at, tick(), q * 1.5); f.put(at, thock(2.1, .6), q * 1.3); f.put(at + 2, bell(932, 7, .7), q * .55)
    f.put(TRUST - 6, whoosh(.22, 400, 5000, .95), q); hit(TRUST, 1.0, .8); f.put(ONE - 5, low(whoosh(.35, 300, 2600, .6), 2600), q); chime(TAP + 3, (698, 932, 1175), .5, 2)
    f.put(VAN - 7, whoosh(.55, 300, 7000, .5), q * 1.9); n = (WINDOW + 4 - VAN) / 30; t = T(n); hum = np.tanh(1.6 * np.sin(2 * np.pi * (62 * t + .7 * np.sin(t * 9))) + .7 * np.sin(2 * np.pi * 124 * t)) * np.minimum(1, t * 9) * np.minimum(1, (n - t) * 8); f.put(VAN, low(hum, 420), q * .5); f.put(VAN, low(rng.normal(size=len(t)), 700) * np.minimum(1, t * 9) * np.minimum(1, (n - t) * 8), q * .35)
    chime(KNOWS, (880, 1175), .7, 3, 5); f.put(KNOWS, pop(420), q); f.put(KNOWS + 9, thock(.6, .7), q * 1.3)
    f.put(WINDOW - 5, whoosh(.3, 500, 6000, .7), q * 1.2); f.put(WINDOW + 1, thock(1.5, .8), q); f.put(WINDOW, pad([87.3, 130.8, 174.6, 220], (DOOR - WINDOW) / 30 + .3, .05))
    f.put(NOTE - 7, whoosh(.3, 400, 4200, .85), q); f.put(NOTE, thock(1.0, .8), q * 1.2); chime(NOTE + 1, (932, 1245), .75, 4, 5)
    for i in range(4): f.put(NOTE + 14 + i * 5, thock(.95 + .1 * (i % 2), .3), q * .8, .5 - i * .25)
    f.put(DOOR - 3, tick(), q * 1.4); f.put(DOOR - 2, thock(1.3, .9), q * 1.2); t = T(.5); f.put(DOOR, np.sin(2 * np.pi * np.cumsum(190 + 90 * t / .5 + 14 * np.sin(t * 90)) / R) * np.sin(np.pi * t / .5) ** 2, q * .16); f.put(DOOR, pad([116.5, 174.6, 233, 293.7, 349], (TABLE - DOOR) / 30 + .3, .07))
    f.put(GIVE - 15, whoosh(.55, 300, 4600, .8), q * 1.3); hit(GIVE, .8, .9); f.put(GIVE + 1, low(whoosh(.5, 300, 2400, .8), 2400), q * .7); hit(SAFE, 1.2, .5); chime(SAFE, (587, 698, 932, 1175), .7, 2, 3)
    f.put(TABLE - 2, whoosh(.5, 250, 3600, .45), q * 1.2)
    for at, n in ((TABLE + 8, 300), (TABLE + 12, 360), (THANK, 440)): f.put(at, pop(n), q * 1.1)
    f.put(CAKE - 9, whoosh(.32, 300, 4200, .95), q * 1.3); hit(CAKE, .55, 1.2); f.put(CAKE, high(rng.normal(size=int(.3 * R)), 900) * decay(T(.3), 20), q * .7); chime(CAKE + 2, (466, 587, 698, 932, 1175), .62, 1.6, 3)
    for i in range(9): f.put(CAKE + 4 + i * 2, pop(520 + 40 * (i % 5)), q * .35, rng.uniform(-.6, .6))
    f.put(NEXT - 8, whoosh(.42, 300, 5200, .6), q * 1.3); f.put(NEXT + 4, paper(.35), q * 1.5); f.put(NEXT + 11, thock(1.6, 1), q * .8)
    f.put(HER - 15, whoosh(.5, 300, 3000, .6), q * .9); hit(HER, .7, .9); chime(HER + 1, (698, 932, 1175), .6, 2, 3)
    f.put(STREET - 6, whoosh(.58, 300, 7000, .5), q * 1.8)
    for i in range(9): f.put(STREET + 6 + i * 3, tick(), q * .8, np.sin(i * 1.7) * .6); f.put(STREET + 6 + i * 3, bell((466, 523, 587, 698, 784, 932, 1047, 1175, 1397)[i], 4, 1.2), q * .42, np.sin(i * 1.7) * .6); f.put(ALL - 4 + i * 2, pop(330 + 40 * i), q * .6, np.sin(i) * .6)
    f.put(ALL + 12, pad([116.5, 174.6, 233, 293.7, 349], .9, .07)); hit(ALL + 12, .9, .6)
    for i, d in enumerate((0, 8, 15, 22, 29, 41)): f.put(SORRY + d - 5, paper(.22), q * 1.1, [-.4, .4, -.4, .4, 0, 0][i]); hit(SORRY + d, .85 - .06 * i, .55 + .11 * i)
    f.put(OFF - 6, paper(.65), q * 2.2); n = (CUT - OFF) / 30; t = T(n); f.put(OFF + 4, np.sign(np.sin(2 * np.pi * 120 * t)) * .5 * np.minimum(1, t * 12), q * .045)
    f.put(OFF + 12, thock(1.2, .8), q * 1.1); f.put(DEPOT + 2, bell(622, 5, .9), q * .8); f.put(DEPOT + 7, bell(494, 5, 1), q * .8)
    f.put(CUT - 10, pop(300), q * .8); f.put(CUT - 4, tick(), q * 1.5); f.put(CUT - 3, thock(1.3, .9), q * 1.3); f.put(CUT - 2, low(whoosh(.55, 250, 3400, .5), 3400), q * 1.5); t = T(.42); f.put(CUT - 1, np.sin(2 * np.pi * np.cumsum(170 + 110 * t / .42 + 16 * np.sin(t * 80)) / R) * np.sin(np.pi * t / .42) ** 2, q * .17)
    hit(NAME, .6, 1.2); chime(NAME + 1, (466, 698, 932), .7, 2, 2.4); f.put(NAME + 5, thock(1.3, .9), q); f.put(NAME, pad([58.3, 116.5, 174.6, 233, 293.7], (end - NAME) / 30 + .4, .085))
    for i in range(14): f.put(NAME + 6 + i * 3.6, tick(), q * .7, np.sin(i * 2.1) * .7); f.put(NAME + 6 + i * 3.6, pop(360 + 22 * i), q * .35, np.sin(i * 2.1) * .7)
    hit(LAST, .8, .9); f.put(LAST, high(rng.normal(size=int(.3 * R)), 900) * decay(T(.3), 20), q * .7); chime(LAST, (466, 587, 698, 932, 1175, 1397), .66, 2, 2.2)
    f.save("dorly.m4a", -14, .6, 1.3)

def kevin():
    """An ad for a sensor that speaks up for plants. Clay, earth, water, and a small voice made of bells. The frames are those of Kevin.tsx."""
    said = json.loads((pathlib.Path(__file__).parent / "project/src/kevin.json").read_text()); end = round([t for w, t in said if w.startswith("third")][0] * 30) + 39
    f = Film(end); h = spoken(f, "kevin", 1.0); q = .36
    SAG, LANDED, STONE, WHIP, STONE2, TOPPLE, SO, SET, SHOW, PUSH, LISTEN, DRY, GLOW, PHONE, CARD, CAN, POUR, HAPPY, MON, FERN, WED, BIG, AWAY, GONE, SISTER, MSG, LOOK, LEAF, WIDE, KILL, MEET, THIRD = h("plants"), h("purpose") + 4, h("kevin") + 3, h("and") + 2, h("kevin", 1) + 1, h("kevin", 1) + 6, h("so") + 1, h("now") + 1, h("pot") + 2, h("in") + 1, h("listens"), h("when") - 2, h("glows") + 1, h("phone") + 1, h("me") + 2, h("a", 1) - 2, h("little") + 5, h("happy") + 1, h("monday") - 3, h("fern") + 1, h("wednesday") + 3, h("one", 1) + 1, h("and", 4), h("away") + 2, h("sister") - 5, h("message") + 2, h("look") - 1, h("new") + 3, h("i", 1) - 1, h("kill", 1), h("meet") - 1, h("third") + 1
    clay = lambda p=1.0: thock(p, .9) + .35 * np.pad(bell(760 * p, 24, .2), (0, max(0, len(thock()) - int(.2 * R))))[: len(thock())]
    hit = lambda at, deep=.6, v=1.0: (f.put(at, clay(deep), q * 2.0 * v), f.put(at, boom(50, 6), q * 1.7 * v))
    chime = lambda at, notes, v=.6, gap=3, k=4: [f.put(at + i * gap, bell(n, k, 1.6), q * v, -.4 + .8 * i / max(1, len(notes) - 1)) for i, n in enumerate(notes)]
    dirt = lambda sec: high(low(rng.normal(size=int(sec * R)), 3800), 500) * decay(T(sec), 9)
    rustle = lambda sec: high(low(whoosh(sec, 1500, 8000, .4), 9000), 1200)
    race = lambda at, v=1.0: (f.put(at - 8, whoosh(.58, 200, 7000, .56), q * 1.9 * v), f.put(at + 6, boom(48, 7), q * .7 * v))
    f.put(0, room(end), .55); groove(f, SET, LOOK - 4, 14, [65.4, 65.4, 87.3, 73.4], q * .6); groove(f, LEAF, end - 14, 14, [87.3, 73.4, 65.4, 65.4], q * .64)
    # a slow sad piano without a piano
    for i, n in enumerate((392, 311, 262, 294, 233, 196)): f.put(3 + i * 15, bell(n, 2.2, 2.2), q * .5, -.3 + .12 * i)
    f.put(0, pad([65.4, 98, 130.8, 155.6], SO / 30, .05)); f.put(2, rustle(1.0), q * .5); f.put(SAG, rustle(.4), q * 1.0); f.put(SAG + 4, thock(.9, .3), q * .8); f.put(LANDED - 2, rustle(.3), q * .9, .3)
    for at in (STONE, STONE2): f.put(at - 8, whoosh(.26, 300, 4200, .96), q * 1.1); hit(at, .5, 1.1); f.put(at, dirt(.5), q * 1.1)
    race(WHIP); [f.put(WHIP + d, rustle(.25), q * .9) for d in (9, 21, 31)]
    f.put(TOPPLE + 3, low(whoosh(.5, 200, 2400, .9), 2400), q * 1.1); hit(TOPPLE + 15, .7, 1.1); f.put(TOPPLE + 15, dirt(.9), q * 1.6, .3); f.put(TOPPLE + 21, clay(.9), q * .9, .3)
    race(SO, 1.1); hit(SET, .9, 1.0); f.put(SET + 1, rustle(.35), q); chime(SET, (392, 523, 659), .5, 2); f.put(SET, pad([130.8, 196, 261.6, 329.6], (PUSH - SET) / 30, .05))
    f.put(SHOW - 2, whoosh(.45, 500, 6000, .6), q); chime(SHOW + 4, (784, 988, 1175, 1568), .55, 2, 3.4); f.put(SHOW + 24, pop(520), q * .9)
    f.put(PUSH - 19, whoosh(.45, 300, 3600, .6), q * 1.0); hit(PUSH, .75, .9); f.put(PUSH - 3, dirt(.4), q * 1.3); chime(PUSH + 2, (659, 988), .6, 3, 5)
    for i in range(4): f.put(LISTEN + i * 9, bell(523, 3, 1.3), q * .42, (-.4, .4)[i % 2]); f.put(LISTEN + i * 9, low(whoosh(.5, 120, 900, .4), 900), q * .9)
    for i in range(5): f.put(DRY + 4 + i * 6, bell(880 - 70 * i, 9, .5), q * .3)
    f.put(GLOW - 9, whoosh(.45, 200, 3000, .85), q * .9)
    for i in range(3): f.put(GLOW + i * 7, bell(740, 7, .7), q * .7); f.put(GLOW + 3 + i * 7, bell(587, 7, .7), q * .6)
    f.put(PHONE - 3, whoosh(.4, 300, 4600, .7), q * 1.3); f.put(PHONE + 6, thock(1.3, .6), q * 1.1); chime(CARD, (880, 1175), .75, 4, 5)
    for at in (CARD + 1, CARD + 19, MSG + 1): t = T(.3); f.put(at, np.tanh(3 * np.sin(2 * np.pi * 155 * t)) * (np.sin(2 * np.pi * 13 * t) > -.2) * decay(t, 7), q * .3)
    f.put(CAN - 9, whoosh(.35, 300, 3600, .6), q); f.put(CAN + 2, whoosh(.4, 300, 2600, .7), q * .9, .4); f.put(CAN + 9, bell(1240, 14, .4), q * .4, .4)
    n = (HAPPY + 12 - POUR) / 30; t = T(n); f.put(POUR, high(low(rng.normal(size=len(t)), 5200), 900) * np.minimum(1, t * 8) * np.minimum(1, (n - t) * 4) * (1 + .5 * np.sin(t * 60)), q * .42)
    for i in range(34): f.put(POUR + 6 + i * (HAPPY + 4 - POUR) / 34, pop(700 + rng.uniform(-250, 800)), q * rng.uniform(.15, .42), rng.uniform(-.4, .4))
    chime(HAPPY, (523, 659, 784, 1047, 1319), .7, 2, 3); f.put(HAPPY + 1, rustle(.5), q * 1.1); f.put(HAPPY, pad([130.8, 196, 261.6, 329.6, 392], (MON - HAPPY) / 30 + .2, .07))
    race(MON, 1.0); hit(MON + 8, 1.1, .7)
    f.put(FERN - 13, whoosh(.45, 300, 3000, .8), q * .9, .4); hit(FERN, .85, 1.0); chime(FERN + 9, (784, 1047), .6, 2)
    f.put(WED - 5, whoosh(.2, 900, 5200, .7), q * .8, -.3); f.put(WED + 2, thock(1.3, 1.5), q * 1.5, -.3); f.put(BIG - 15, low(whoosh(.55, 200, 2600, .92), 2600), q * 1.4, .4); hit(BIG, .42, 1.6); f.put(BIG, dirt(.6), q * 1.1); f.put(BIG + 12, clay(.9), q * 1.1, .1); f.put(BIG + 12, thock(1.3, .8), q * .8, -.4); chime(BIG + 9, (659, 988), .6, 2)
    race(AWAY, 1.0); f.put(GONE - 9, whoosh(.6, 400, 5200, .6), q * 1.4, .5); f.put(SISTER - 3, whoosh(.4, 300, 4600, .7), q * 1.2); f.put(SISTER + 7, thock(1.4, .6), q)
    f.put(MSG - 16, whoosh(.55, 700, 6500, .8), q * .9); f.put(MSG - 15, pop(380), q * .9, -.4); chime(MSG, (880, 1175), .75, 4, 5); f.put(MSG + 8, pop(600), q * 1.1, .2)
    race(LOOK, 1.1); t = T(1.05); f.put(LEAF - 24, np.sin(2 * np.pi * np.cumsum(196 * 4 ** (t / 1.05)) / R) * t ** 1.4 * np.minimum(1, (1.05 - t) * 16), q * .3); f.put(LEAF - 20, rustle(.8), q * .9)
    for at, v in ((LEAF + 1, 1.0), (THIRD, 1.05)): f.put(at, high(rng.normal(size=int(.3 * R)), 900) * decay(T(.3), 20), q * .8 * v); f.put(at, boom(56, 5), q * 1.5 * v); chime(at, (523, 659, 784, 1047, 1319, 1568), .66 * v, 1.6, 2.6)
    f.put(LEAF, pad([130.8, 196, 261.6, 329.6, 392], 1.2, .07)); race(WIDE + 2, .9)
    for i in range(5): at = KILL + 14 + (i * 4 + 2 if i else 0); f.put(at, clay(1.0 + .12 * i), q * 1.3, (0, .5, -.5, .6, -.3)[i]); f.put(at, pop(330 + 60 * i), q * .6)
    f.put(MEET, whoosh(.6, 250, 3400, .6), q); f.put(THIRD - 8, whoosh(.26, 300, 4200, .96), q * 1.2); hit(THIRD, .5, 1.2); f.put(THIRD, dirt(.4), q * .8); f.put(THIRD + 1, pad([130.8, 196, 261.6, 329.6, 392], (end - THIRD) / 30 + .4, .09))
    f.save("kevin.m4a", -14, .6, 1.3)

films = [trailer, can, tiles, lull, linger, knock, short, board, again, oomph, still, talk, showreel, parcel, pawn, dorly, kevin]
# `python3 sounds.py parcel` makes only that one.
for one in [x for x in films if not sys.argv[1:] or x.__name__ in sys.argv[1:]]: one()
