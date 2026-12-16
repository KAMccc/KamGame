# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1", "soundfile==0.14.0"]
# ///
"""Re-render the original audition masters for review. No runtime files are overwritten."""

from pathlib import Path
import argparse
import hashlib
import io
import json
import subprocess

import numpy as np
import scipy.signal as sg
import soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
src = json.loads(
    subprocess.check_output(["node", "tools/audio.cjs", "--catalog"], cwd=ROOT)
)
sr = 32000
pi = np.pi
rng = np.random.default_rng(66361)


def grid(d):
    return np.arange(round(d * sr)) / sr


def ramp(t, a):
    return np.clip(t / max(a, 1e-5), 0, 1)


def env(t, d, a=0.003, k=4):
    return ramp(t, a) * np.exp(-k * t / d) * ramp(d - t, min(0.03, d * 0.18))


def freq(n):
    return 440 * 2 ** ((n - 69) / 12)


def filt(x, lo, hi):
    return sg.sosfilt(sg.butter(2, [lo, hi], fs=sr, btype="bandpass", output="sos"), x)


def sweep(f, g, d, a=0.002, k=4):
    t = grid(d)
    q = np.log(g / f) / d if f != g else 1e-9
    return np.sin(2 * pi * f * np.expm1(q * t) / q) * env(t, d, a, k)


def air(d, lo, hi, a=0.003, k=3):
    t = grid(d)
    x = filt(rng.standard_normal(len(t)), lo, hi)
    return x / (np.std(x) + 0.001) * env(t, d, a, k)


def sound(n, d, v):
    t = grid(d)
    f = freq(n)
    p = 2 * pi * f * t
    if v == "reed":
        p = p + 0.10 * np.sin(2 * pi * 5 * t) * ramp(t, 0.2)
        return (
            (
                np.sin(p)
                + 0.22 * np.sin(2 * p)
                + 0.14 * np.sin(3 * p)
                + air(d, 1200, 4100, 0.06, 1) * 0.033
            )
            * env(t, d, 0.042, 1.45)
            * ramp(d - t, 0.09)
        )
    if v == "felt":
        return (
            np.sin(p + 0.72 * np.exp(-10 * t) * np.sin(2 * p))
            * 0.81
            * env(t, d, 0.009, 3)
            + 0.19 * np.sin(2.003 * p) * env(t, d, 0.004, 5)
            + 0.32 * np.sin(0.998 * p) * env(t, d, 0.012, 3.4)
        )
    if v == "cloud":
        return (
            (np.sin(p) + 0.28 * np.sin(1.993 * p) + 0.52 * np.sin(p * 1.004))
            * 0.65
            * env(t, d, 0.24, 0.9)
            * ramp(d - t, 0.36)
        )
    partials = {
        "glass": [(1, 1, 4), (2.006, 0.28, 7), (3.98, 0.13, 9), (5.45, 0.06, 15)],
        "wood": [(1, 1, 5), (2, 0.12, 8), (4.03, 0.34, 16), (9.14, 0.09, 25)],
        "bass": [(1, 0.91, 3), (2, 0.49, 5), (3, 0.24, 8), (4, 0.11, 9)],
        "pluck": [
            (1, 0.87, 4),
            (2, 0.45, 7),
            (3.006, 0.25, 10),
            (4.01, 0.15, 15),
            (5, 0.07, 20),
            (7.03, 0.055, 21),
        ],
        "toy": [(1, 0.74, 5), (2.75, 0.23, 9), (4.1, 0.14, 15), (6.15, 0.13, 18)],
    }[v]
    p += 0.006 * 2 * pi * f * 0.012 * (1 - np.exp(-t / 0.012))
    y = sum(
        np.sin(p * h) * g * env(t, d, 0.0017 if v != "bass" else 0.007, k)
        for h, g, k in partials
        if h * f < 13200
    )
    if v in ("pluck", "wood", "bass"):
        y += air(d, 340, 3350, 0.001, 55) * 0.065
    return y


class Mix:
    def __init__(self, d):
        self.x = np.zeros(round(sr * d))

    def add(self, t, x, g=1):
        i = round(t * sr)
        size = min(len(x), len(self.x) - i)
        if size > 0:
            self.x[i : i + size] += x[:size] * g

    def n(self, t, n, d, g, v="wood"):
        self.add(t, sound(n, d, v), g)

    def s(self, t, f, h, d, g, a=0.002, k=4):
        self.add(t, sweep(f, h, d, a, k), g)

    def w(self, t, d, lo, hi, g, a=0.003, k=3):
        self.add(t, air(d, lo, hi, a, k), g)

    def rev(self, amt=0.14, loop=0, tail=0.48):
        t = grid(tail)
        ir = (
            filt(rng.standard_normal(len(t)), 220, 5600)
            * env(t, tail, 0.034, 5)
            * (t > 0.014)
        )
        ir = ir / np.linalg.norm(ir)
        y = self.x + amt * sg.fftconvolve(self.x, ir)[: len(self.x)]
        if loop:
            y[: len(y) - loop] += y[loop:]
            y = y[:loop]
        else:
            y[-min(480, len(y)) :] *= np.linspace(1, 0, min(480, len(y)))
        return y


def level(x, goal=0.10, peak=0.76):
    # Match loudness on active 50 ms windows to preserve timing gaps.
    u = filt(x, 105, 11500)
    w = np.pad(u, (0, 1600 - len(u) % 1600)).reshape(-1, 1600)
    p = np.mean(w**2, axis=1)
    rms = np.sqrt(np.mean(p[p > np.max(p) * 0.025]))
    y = x * min(goal / max(rms, 0.0001), peak / max(np.max(abs(x)), 0.0001))
    assert np.isfinite(y).all() and np.max(abs(y)) > 0.02
    return y


# Eight-bar phrases. Melody events use eighth-note offsets, MIDI pitch and held eighths.
mel = [
    [
        "0:76:2 3:79:1 4:81:2 6:79:1",
        "0:74:3 4:71:2",
        "1:72:1 2:76:2 5:79:2",
        "0:74:3 6:72:1",
        "0:69:2 3:72:1 4:76:3",
        "0:79:2 3:76:1 5:74:2",
        "0:72:2 2:69:1 4:71:2 7:74:1",
        "0:72:4",
    ],
    [
        "0:74:2 3:76:1 4:79:2 7:76:1",
        "1:72:2 4:69:3",
        "0:71:1 1:74:2 4:78:2 7:76:1",
        "1:74:3 6:71:1",
        "0:69:2 3:72:2 6:76:1",
        "1:74:1 2:72:3 6:69:1",
        "0:71:2 3:69:1 4:67:2 7:69:1",
        "0:67:4",
    ],
    [
        "0:79:3 4:76:1 5:74:1",
        "0:72:3 3:69:2",
        "0:71:2 2:74:1 3:79:2",
        "0:76:4",
        "1:72:1 2:74:1 3:76:2",
        "0:81:2 3:79:2",
        "0:76:2 2:74:1 3:71:2",
        "0:72:4",
    ],
]
harm = {
    "C": [36, 55, 60, 64, 71],
    "F": [41, 57, 60, 64, 69],
    "G": [43, 55, 59, 62, 69],
    "Am": [45, 55, 60, 64, 69],
    "Dm": [38, 53, 57, 60, 64],
    "Em": [40, 55, 59, 62, 66],
    "G7": [43, 53, 59, 62, 69],
    "D7": [38, 54, 57, 60, 64],
}
changes = ["C G Am Em F C Dm C", "G Am Em G F Dm D7 G", "C F G Am F Dm G7 C"]


def score(v, scene):
    bpm = [[86, 108, 108], [92, 116, 116], [106, 136, 136]][v][scene]
    beat = 60 / bpm
    L = 6 if v == 2 else 8
    e = beat / 2
    length = round(sr * 8 * e * L)
    m = Mix(length / sr + 2.8)
    busy = scene > 0
    drive = scene == 2

    def T(j):
        return t + j * e + (0.14 * e if v == 1 and j % 2 else 0) + rng.uniform(0, 0.007)

    for b, key in enumerate(changes[v].split()):
        t = b * e * L
        root, *ch = harm[key]
        bar = e * L
        if v == 2 or not busy:
            for n in ch[:3]:
                m.n(t, n, bar + 0.36, 0.074 if v != 2 else 0.12, "cloud")
        for j in [0, 3] if v == 2 else [0, 4, 7] if busy else [0, 4]:
            n = root if j == 0 else root + (7 if j != 7 else 12)
            m.n(T(j), n, (2.9 if j == 0 else 1.9) * e, 0.32 if j == 0 else 0.22, "bass")
        if v == 0:
            for j in [0, 2, 3, 5, 6] if busy else [0, 2, 4, 6]:
                m.n(
                    T(j),
                    ch[
                        (
                            [0, 1, 2, 1, 3, 2, 1, 0]
                            if b % 2 == 0
                            else [0, 1, 3, 2, 2, 0, 1, 2]
                        )[j]
                    ],
                    0.45,
                    0.16,
                    "pluck",
                )
            for j in [1, 5] if busy else [3]:
                for z, n in enumerate(ch[1:3]):
                    m.n(T(j) + z * 0.017, n, 0.23, 0.087, "wood")
        if v == 1:
            for j in [0, 3, 6] if busy else [0, 5]:
                for z, n in enumerate(ch):
                    m.n(
                        T(j) + 0.013 * z,
                        n,
                        beat * (1.4 if j == 0 else 0.8),
                        0.12,
                        "felt",
                    )
        if v == 2:
            for j in [0, 1, 2, 3, 4, 5] if busy else [0, 2, 3, 5]:
                m.n(T(j), ch[[0, 1, 2, 3, 2, 1][j]], 0.86, 0.142, "pluck")
        for item in mel[v][b].split():
            j, n, h = map(int, item.split(":"))
            at = T(j)
            instr = (
                ["reed", "felt", "glass"] if not busy else ["wood", "pluck", "felt"]
            )[v]
            m.n(
                at,
                n,
                e * h * (1.5 if instr != "reed" else 1.04) + 0.09,
                0.32 if j == 0 else 0.265,
                instr,
            )
            if (j == 0 and b % 2 == 0) or drive:
                m.n(
                    at + 0.014,
                    n - (12 if drive else 0),
                    0.45,
                    0.104,
                    ["pluck", "wood", "glass"][v],
                )
        if b % 2 and b != 7:
            for j, n in enumerate([ch[1], ch[2]]):
                m.n(T(L - 2 + j), n + 12, 0.44, 0.101, "glass" if v == 2 else "wood")
        if busy or v == 1:
            for j in range(L):
                m.w(T(j), 0.12, 3600, 9000, 0.021 if j % 2 else 0.009, 0.017)
            for j in [0, 3] if v == 2 else [0, 4]:
                m.s(T(j), 158, 57, 0.20, 0.235 if busy else 0.105)
                u = T(j + (1.98 if v != 2 else 2))
                m.w(u, 0.15, 700, 5300, 0.05 if busy else 0.027, 0.004)
                if busy:
                    m.n(u, 57, 0.102, 0.12, "wood")
            if drive:
                for j in [2, 5] if v == 2 else [2, 3, 6, 7]:
                    m.s(T(j), 241 if j % 2 else 178, 96, 0.135, 0.176)
                    m.n(T(j), root + 12, 0.165, 0.19, "pluck")
                if b % 2 == 1:
                    m.w(t + bar - 0.37, 0.37, 1000, 7000, 0.055, 0.35, 0.1)
    return m.rev([0.135, 0.12, 0.22][v], length, 0.83), bpm


def pop(k, v):
    m = Mix(0.59)
    q = [0, 2, 4, 7, 9][k]
    m.s(0, [384, 508, 340][v], 201, 0.05, 0.27)
    if v == 0:
        m.n(0.045, 65 + q, 0.081, 0.36, "wood")
        m.n(0.1, 72 + q, 0.23, 0.65, "wood")
        m.s(0.101, 458, 136, 0.097, 0.44)
        m.n(0.175, 67 + q, 0.15, 0.23, "pluck")
    elif v == 1:
        m.s(0.045, 300, 690 + 26 * q, 0.061, 0.35)
        m.s(0.10, 890 + 36 * q, 180, 0.15, 0.66)
        m.s(0.12, 265, 395, 0.09, 0.3)
        m.s(0.175, 560, 789 + 17 * q, 0.076, 0.31)
    else:
        m.w(0.04, 0.064, 640, 3350, 0.127, 0.026)
        m.n(0.1, 72 + q, 0.29, 0.52, "glass")
        m.s(0.1, 520, 168, 0.104, 0.45)
        m.n(0.175, 79 + q, 0.27, 0.224, "glass")
    for j in range(max(0, k - 1)):
        m.n(
            0.194 + j * 0.048,
            67 + q + [0, 4, 7][j],
            0.162,
            0.185,
            ["pluck", "felt", "glass"][v],
        )
    m.s(0.419, 246, 112, 0.075, 0.22)
    m.w(0.419, 0.053, 350, 1580, 0.06)
    return m.rev(0.062)


def attack(c, k, v):
    hits = [i / 1000 for i in src["marks"][c][k]]
    m = Mix(src["durations"][c][k] / 1000)
    inst = [
        ["wood", "bass", "pluck"],
        ["pluck", "glass", "toy"],
        ["bass", "wood", "felt"],
        ["felt", "toy", "glass"],
    ][c][v]
    base = [48, 72, 55, 64][c]
    m.w(
        0.095,
        0.105 if k == 0 else 0.19,
        260 + 160 * c,
        2100 + 210 * v,
        0.075,
        0.048,
        1.8,
    )
    if k == 4:
        m.s(0.101, 92 + 32 * c, 245 + 55 * c, 0.61, 0.22, 0.19, 1)
        for j, z in enumerate([0, 7, 12, 16, 19, 24]):
            m.n(0.63 + 0.074 * j, base - 7 + z, 0.48, 0.24, inst)
        m.w(1.18, 0.32, 220 + 120 * c, 3600, 0.106, 0.29, 0.42)
        m.s(1.24, [402, 1240, 600, 920][c], 121, 0.29, 0.214, 0.038, 1.1)
    elif k > 0:
        m.n(0.103, base + 7, 0.21, 0.16, inst)
        if c == 1 and k == 1:
            m.s(0.297, 1160, 240, 0.15, 0.27, 0.025)
        if k == 3 and c == 0:
            m.s(0.52, 178, 741, 0.367, 0.21, 0.054, 1.3)
    for j, t in enumerate(hits):
        last = j == len(hits) - 1
        g = 1 if last else 0.68 + 0.058 * j
        heavy = k in (1, 4) or (last and k >= 2)
        d = 0.29 if heavy else 0.16
        m.w(
            t - 0.109,
            0.105,
            [220, 1300, 570, 370][c],
            [1860, 6400, 3300, 2270][c],
            0.088 * g,
            0.09,
            0.46,
        )
        if c == 0:
            m.s(t, [212, 159, 283][v], 74, d, 0.73 * g)
            m.w(t, 0.111, 180, 1390 + v * 600, 0.23 * g)
            if v == 0:
                m.n(t, 54 + j * 2, 0.18, 0.46 * g, "wood")
                m.w(t + 0.022, 0.103, 800, 2400, 0.094 * g)
            if v == 1:
                m.s(t + 0.012, 112, 49, d * 1.45, 0.68 * g)
                m.s(t + 0.014, 284, 128, 0.18, 0.27 * g)
            if v == 2:
                for i in range(4):
                    m.w(t + i * 0.021, 0.08, 320, 4200, 0.172 * g)
                m.n(t + 0.052, 57, 0.22, 0.42 * g, "pluck")
        if c == 1:
            m.s(t, 462, 127, d * 0.73, 0.56 * g)
            m.w(t, 0.119, 970, 5200, 0.138 * g)
            m.n(t, base + [0, 4, 7, 12][j], d + 0.13, 0.51 * g, inst)
            if v == 0:
                for i in range(3):
                    m.w(t + i * 0.018, 0.052, 1780, 6340, 0.152 * g)
            elif v == 1:
                m.n(t + 0.034, base + 12 + [0, 4, 7, 12][j], 0.385, 0.26 * g, "glass")
            else:
                m.s(t + 0.012, 1310, 281, 0.13, 0.41 * g)
        if c == 2:
            m.s(t, 405 + 33 * j, 141, 0.109, 0.73 * g)
            m.s(t, 188, 88, d, 0.41 * g)
            m.w(t, 0.065, 760, 3800, 0.19 * g)
            if v == 0:
                for i, r in enumerate([1, 1.47, 2.17]):
                    m.s(t + 0.006, 231 * r, 168 * r, 0.12, 0.34 * g / (i + 1))
            if v == 1:
                m.n(t + 0.048, 62 + j * 2, 0.106, 0.51 * g, "wood")
                m.w(t + 0.051, 0.048, 1500, 4300, 0.16 * g)
            if v == 2:
                m.s(t + 0.022, 312 + 65 * j, 725 + 65 * j, 0.122, 0.34 * g)
                m.n(t + 0.047, 69 + j * 2, 0.204, 0.32 * g, "felt")
        if c == 3:
            m.s(t, 240, 103, d, 0.58 * g, 0.004)
            m.w(t, 0.179, 320, 1370, 0.21 * g, 0.008)
            m.n(t, base + [0, 3, 8, 12][j], 0.33, 0.55 * g, inst)
            if v == 0:
                m.w(t + 0.02, 0.19, 280, 1860, 0.15 * g, 0.026)
            if v == 1:
                m.s(t + 0.028, 540, 757, 0.095, 0.25 * g)
            if v == 2:
                m.n(t + 0.068, base + 12 + [0, 3, 8, 12][j], 0.41, 0.32 * g, "glass")
        if heavy:
            m.s(t + 0.014, 143, 58, 0.365, 0.36 * g)
            if k == 4:
                m.w(t + 0.018, 0.42, 110, 1480, 0.14)
                for i, z in enumerate([0, 7, 12]):
                    m.n(t + 0.077 + i * 0.074, base + z, 0.42, 0.262, inst)
    return m.rev([0.083, 0.18, 0.093, 0.15][c])


def call(m, v, high):
    # Synthesized rounded vowel contours.
    d = [0.356, 0.425, 0.29][v]
    t = grid(d)
    f = [410, 330, 495][v] * (1 if high else 0.8)
    p = (
        2
        * pi
        * np.cumsum(
            f
            * np.interp(
                t / d,
                [0, 0.16, 0.34, 0.66, 1],
                [
                    [0.86, 1.25, 1.32, 1, 0.84],
                    [0.95, 1.09, 1.13, 0.81, 0.79],
                    [0.91, 1.05, 1.23, 1.15, 1.41],
                ][v],
            )
            * (1 + 0.013 * np.sin(2 * pi * t * 14))
        )
        / sr
    )
    x = sum(
        np.sin(p * h) * g
        for h, g in enumerate([0, 0.67, 0.31, 0.17, 0.09, 0.046, 0.021])
    )
    m.add(0, x * np.sin(pi * t / d) ** 0.75 * (0.82 + 0.14 * np.sin(2 * pi * 23 * t)))
    m.w(0.042, d * 0.81, 490, 2800, 0.045, 0.08)
    if high:
        m.s(0.009, 325, 152, 0.098, 0.4)
    else:
        m.w(0, 0.206, 170, 820, 0.127, 0.042)


def fx(key, v):
    m = Mix(0.85)
    inst = ["wood", "felt", "glass"][v]
    gestures = {
        "ok": ([71, 76], 0.046),
        "open": ([60, 64, 71], 0.054),
        "close": ([71, 64], 0.068),
        "start": ([60, 67, 72, 76], 0.079),
        "muteoff": ([67, 74], 0.086),
        "pause": ([67, 60], 0.103),
        "resume": ([60, 67], 0.098),
        "deny": ([53, 48], 0.071),
        "miss": ([50], 0.045),
        "swap": ([64, 71], 0.072),
        "fix": ([60, 62, 67], 0.076),
        "select": ([69, 76], 0.052),
        "cancel": ([69, 62], 0.052),
        "bonus": ([72, 76, 79, 84], 0.063),
        "low": ([62, 57], 0.143),
        "goal": ([72, 79], 0.067),
        "unlock": ([67, 72, 79], 0.096),
    }
    if key in gestures:
        notes, dt = gestures[key]
        for j, n in enumerate(notes):
            m.n(
                j * dt,
                n + [0, -2, 0][v],
                0.14 if key in ["ok", "miss", "deny"] else 0.28,
                0.51,
                inst,
            )
        if key in ("open", "close", "swap", "start", "fix"):
            m.w(0, 0.158, 530, 3210, 0.094, 0.073, 1.12)
        if key in ("miss", "deny"):
            m.s(0, 214, 101, 0.103, 0.39)
        if key == "unlock":
            m.w(0, 0.055, 1000, 4020, 0.173)
    elif key in ("cow", "doll"):
        call(m, v, key == "cow")
    elif key == "box":
        for j in range([5, 9, 4][v]):
            m.w(0.013 * j, 0.071, 415, 2260 + 740 * v, 0.26 / (1 + j * 0.23))
        m.s(0.006, 245, 116, 0.135, 0.41)
        m.n(0.052, 58 + 5 * v, 0.153, 0.35, ["wood", "pluck", "toy"][v])
    elif key == "ice":
        for j, n in enumerate([[79, 91, 88], [84, 79, 93, 86], [76, 83, 88]][v]):
            m.n(0.027 * j, n, 0.23, 0.38, ["glass", "toy", "pluck"][v])
            m.w(0.024 * j, 0.052, 1510, 7150, 0.139)
        m.s(0, 576, 187, 0.093, 0.3)
    elif key == "fish":
        for j in range(2 + v):
            m.s(j * 0.056, 380 + j * 90, 780 + j * 140, 0.082, 0.44)
            m.w(j * 0.056, 0.034, 706, 3020, 0.082)
        m.n(0.116, 79 + v * 2, 0.267, 0.32, inst)
    elif key == "owl":
        for j in range(2):
            m.s(0.154 * j, 525 + 83 * v, 345 + 112 * v, 0.152, 0.44, 0.041, 1.15)
        m.w(0.16, 0.19, 660, 3260, 0.086, 0.056)
        if v:
            m.n(0.225, 74, 0.26, 0.26, inst)
    elif key == "rabbit":
        for j in range(2):
            m.s(0.098 * j, 262 + v * 66, 123, 0.082, 0.42)
            m.n(0.097 * j, 65 + 7 * j, 0.154, 0.33, inst)
        m.w(0.116, 0.096, 430, 2520, 0.12)
    elif key == "shuffle":
        for j in range(7):
            m.w(0.036 * j, 0.072, 410 + 176 * j, 3800, 0.113, 0.01)
            m.n(0.036 * j, 55 + [0, 7, 12, 4, 9, 16, 19][j], 0.122, 0.231, inst)
    elif key == "hammer":
        m.w(0, 0.125, 310, 2510, 0.113, 0.104, 0.3)
        m.s(0.105, 215, 70, 0.26, 0.72)
        m.w(0.105, 0.108, 367, 2110, 0.243)
        m.n(0.106, [50, 55, 62][v], 0.258, 0.55, ["wood", "bass", "toy"][v])
    elif key in ("row", "col"):
        up = key == "col"
        m.w(0, 0.253, 530, 3100, 0.124, 0.122, 1.34)
        for j in range(5):
            m.n(
                j * 0.038, 60 + [0, 4, 7, 12, 16][j if up else 4 - j], 0.129, 0.27, inst
            )
    elif key in ("win", "lose", "end"):
        m = Mix(1.95 if key == "win" else 1.56 if key == "lose" else 2.95)
        ns = {
            "win": [
                [64, 67, 69, 72, 79],
                [62, 64, 67, 71, 74, 79],
                [79, 76, 74, 72, 84],
            ],
            "lose": [[67, 64, 62, 60], [74, 71, 67, 69], [76, 72, 69, 67]],
            "end": [
                [60, 64, 67, 69, 72, 76, 79, 84],
                [62, 64, 67, 71, 74, 79, 83, 86],
                [67, 72, 76, 79, 76, 79, 84, 88],
            ],
        }[key][v]
        dt = {"win": 0.159, "lose": 0.22, "end": 0.215}[key]
        for j, n in enumerate(ns):
            t = j * dt + (dt * 0.3 if j % 2 and v == 1 else 0)
            last = j == len(ns) - 1
            m.n(t, n, 1.12 if last else 0.49, 0.48, ["pluck", "felt", "glass"][v])
            if not j or last:
                for z in [0, 4, 7] if key != "lose" else [0, 7]:
                    m.n(t, n - 24 + z, 1.21, 0.276, "felt")
                if key != "lose":
                    m.w(t, 0.25, 2400, 7400, 0.053)
    else:
        raise ValueError(key)
    x = m.rev(0.165)
    return x[: min(len(x), np.flatnonzero(abs(x) > 0.0008)[-1] + 580)]


# The audition used one continuous noise stream. Keep this render order stable,
# including unselected variants, to reproduce all original samples exactly.
def candidates():
    for i, key in enumerate(("home", "play", "rush")):
        for v in range(3):
            x, _ = score(v, i)
            yield key, v, level(x, 0.076, 0.59)
    keys = """win lose end cow doll ok open close start deny muteoff pause resume miss swap fix box ice fish bonus goal low rabbit owl select cancel shuffle hammer row col unlock"""
    quiet = "ok open close start deny muteoff pause resume miss swap fix".split()
    for key in keys.split():
        for v in range(3):
            yield key, v, level(fx(key, v), 0.098 if key in quiet else 0.114)
    for k in range(5):
        for v in range(3):
            yield f"pop{k}", v, level(pop(k, v), 0.085 + 0.008 * k)
    for c in range(4):
        for k in range(5):
            for v in range(3):
                yield (
                    f"cat{c}{k}",
                    v,
                    level(attack(c, k, v), [0.093, 0.114, 0.108, 0.111, 0.133][k]),
                )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--id", help="limit output to one sound ID")
    parser.add_argument(
        "--variants", action="store_true", help="also write alternatives"
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="fail if selected PCM differs from the installed manifest",
    )
    args = parser.parse_args()
    manifest = json.loads((ROOT / "audio/manifest.json").read_text(encoding="utf8"))
    if args.id and args.id not in manifest:
        parser.error("unknown id")
    dest = ROOT / "preview/audio-render"
    dest.mkdir(parents=True, exist_ok=True)
    changed = []
    seen = set()
    for key, v, x in candidates():
        if args.id and args.id != key:
            continue
        choice = "ABC"[v]
        selected = manifest[key]["choice"] == choice
        if not args.variants and not selected:
            continue
        buf = io.BytesIO()
        sf.write(buf, x, sr, format="WAV", subtype="PCM_16")
        data = buf.getvalue()
        (dest / f"{key}-{choice}.wav").write_bytes(data)
        if selected:
            seen.add(key)
            if hashlib.sha256(data).hexdigest() != manifest[key]["sha256"]:
                changed.append(key)
    if seen != ({args.id} if args.id else set(manifest)):
        raise ValueError("missing selected sound")
    print("Rendered", len(seen), "selected sounds. Changed:", changed)
    if args.check and changed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
