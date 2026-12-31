# The supper at camp four: everything heard at that table. All of it is synthesised here, except the
# whispering, which is the crew's own logs (assets/voice, themselves synthetic) with the voice taken out
# and only the breath left. Nobody real is in it.
#   python3 tools/audio/supper.py    -> assets/audio/sup_*.mp3
import os, subprocess, wave, tempfile, numpy as np
from scipy.signal import butter, sosfilt, lfilter
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + "/../../assets/audio/"; V = HERE + "/../../assets/voice/"; SR = 32000; R = np.random.default_rng(48)
T = lambda s: np.arange(int(s * SR)) / SR
bp = lambda x, a, b, o=2: sosfilt(butter(o, [a, b], "bandpass", fs=SR, output="sos"), x)
lp = lambda x, a, o=2: sosfilt(butter(o, a, fs=SR, output="sos"), x)
hp = lambda x, a, o=2: sosfilt(butter(o, a, "highpass", fs=SR, output="sos"), x)
nz = lambda s: R.normal(size=int(s * SR)); norm = lambda x, p=.9: x / (np.abs(x).max() + 1e-9) * p
def put(y, x, at, g=1.0):
    i = int(at * SR); n = min(len(x), len(y) - i); 
    if n > 0: y[i:i + n] += x[:n] * g
    return y
def room(y, sec=.5, wet=.25, hz=2600): m = int(sec * SR); ir = lp(R.normal(size=m), hz) * np.exp(-np.arange(m) / SR / (sec / 4)); ir /= np.sqrt((ir ** 2).sum()); z = np.r_[y, np.zeros(m)]; return z + np.convolve(z, ir)[:len(z)] * wet
def save(name, y, lufs=-18, br="56k", peak=-1.5):
    with tempfile.NamedTemporaryFile(suffix=".wav") as t:
        w = wave.open(t.name, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((norm(y) * 32767).astype("<i2").tobytes()); w.close()
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", t.name, "-b:a", br, "-map_metadata", "-1", f"{OUT}sup_{name}.mp3"], check=True); print(name, round(len(y) / SR, 2), "s", os.path.getsize(f"{OUT}sup_{name}.mp3") // 1024, "KB")
modes = lambda s, L: sum(a * np.sin(2 * np.pi * f * T(s) + p) * np.exp(-T(s) / d) for f, a, d, p in L)

# --- the table. Knuckles on a two-inch plank that is not fixed down, and what is standing on it
def knock(f, hard, rattle):
    y = modes(.7, [(f * k, a, d, R.uniform(0, 6)) for k, a, d in [(1, 1, .075), (1.71, .75, .05), (2.63, .5, .034), (3.9, .32, .022), (5.8, .18, .014), (.52, .6, .10)]]); y[:int(.006 * SR)] += R.normal(size=int(.006 * SR)) * 1.2 * hard
    if rattle:
        for _ in range(7): put(y, modes(.12, [(q, .1, .025, 0) for q in R.uniform(2300, 6200, 3)]), R.uniform(.015, .15), rattle * R.uniform(.3, 1))
    return room(np.tanh(y * 1.6 * hard), .45, .30)
for i, (f, h, r) in enumerate([(168, 1.0, .5), (131, 1.3, .7), (196, .8, .35), (149, 1.1, .5), (182, 1.5, 1.0)]): save(f"knock{i}", knock(f, h, r))
# --- a stool dragged over packed ground and leaves, and one taking somebody's weight
def slip(sec, f0, f1, rough):
    t = T(sec); rate = np.interp(t, [0, sec * .3, sec], [26, 62, 30]) * (1 + .25 * lp(nz(sec), 6) / .02 * .02); ph = np.cumsum(rate) / SR; k = np.floor(ph); hit = np.r_[0, np.diff(k)] * (0.5 + R.uniform(size=len(t))); f = np.interp(t, [0, sec], [f0, f1]); y = np.zeros(len(t))
    for m, a, q in [(1, 1, .010), (2.3, .7, .007), (3.7, .5, .005), (6.1, .25, .003)]: e = lfilter([1], [1, -np.exp(-1 / (q * SR))], hit); y += a * e * np.sin(2 * np.pi * np.cumsum(f * m) / SR)
    env = np.interp(t, [0, .05, sec * .8, sec], [0, 1, .7, 0]); return (y * .5 + bp(nz(sec), 500, 3800) * rough) * env
save("stool", room(slip(.85, 310, 235, .22), .4, .25)); y = np.zeros(int(1.5 * SR))
for a, s, f in [(0, .5, 205), (.62, .28, 260), (1.02, .18, 180)]: t = T(s); g = np.sin(2 * np.pi * np.cumsum(f * (1 + .18 * np.sin(np.pi * t / s)) * (1 + .02 * lp(R.normal(size=len(t)), 90) / .05)) / SR); put(y, np.tanh(g * 3 * (.4 + .6 * (np.sin(2 * np.pi * 31 * t + 3 * np.sin(9 * t)) > .1))) * np.sin(np.pi * t / s) ** .7, a, .7)
save("creak", room(bp(y, 150, 2600), .35, .25))
# --- spoons on enamel, with nothing on the plate
for i in range(2):
    s = 2.2; y = np.zeros(int(s * SR))
    for at in ([.1, .75, 1.5] if i else [.05, .55, 1.25]): d = R.uniform(.28, .5); t = T(d); n = bp(R.normal(size=len(t)), 2500, 7500); q = sum(np.sin(2 * np.pi * f * t * (1 + .012 * np.sin(5 * t))) for f in (2740 + 190 * i, 4130, 5320)); put(y, (n * .5 + q * .16 * (1 + n * .5)) * np.sin(np.pi * t / d) ** .8, at, .6); put(y, modes(.3, [(1910 + 140 * i, .6, .06, 0), (3320, .5, .05, 1), (5130, .3, .03, 2)]), at + d, .5)
    save(f"spoon{i}", room(y, .3, .18, 5000))
# --- a cup going over the edge
y = np.zeros(int(2.4 * SR)); at = .02; g = 1.0
for k in range(13): put(y, modes(.4, [(f * R.uniform(.985, 1.015), a, d, 0) for f, a, d in [(890, 1, .07), (2210, .8, .09), (3790, .6, .06), (5600, .4, .04)]]) + np.r_[nz(.012), np.zeros(int(.4 * SR) - int(.012 * SR))] * .7, at, g); at += max(.035, .34 * .72 ** k); g *= .80
save("cup", room(np.tanh(y * 1.4), .4, .25, 6000))
# --- a mark being scored in a board, by nobody
s = .9; t = T(s); e = np.interp(t, [0, .04, .5, .62, .9], [0, 1, .85, 0, 0]); gr = (np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, .6, .9], [95, 48, 48])) / SR) > .2) * .8 + .2; save("score", room(bp(nz(s), 700, 5200) * e * gr + modes(s, [(420, .2, .1, 0)]) * e, .7, .4))
# --- a pencil, close to the ear
s = 5.5; y = np.zeros(int(s * SR)); at = .1
while at < s - .4: d = R.uniform(.09, .30); t = T(d); put(y, bp(R.normal(size=len(t)), 1700, 6800) * np.sin(np.pi * t / d) ** .6 * (1 + .5 * np.sin(2 * np.pi * R.uniform(28, 45) * t)), at, R.uniform(.5, 1)); at += d + (R.uniform(.02, .07) if R.uniform() < .8 else R.uniform(.25, .5))
save("pencil", y)
# --- him. Breath inside a helmet: in, out, out and shaking, the gasp; and his heart
def breath(sec, a, b, shape, body, shake=0): t = T(sec); n = nz(sec); f = lambda x, u, v: bp(x, u, v, 1); y = f(n, a, b) + body * f(n, 330, 620) + .5 * f(n, 2600, 4200); e = np.interp(t / sec, *shape) * (1 + shake * np.sin(2 * np.pi * 9.5 * t + 2 * np.sin(5 * t))); y = y * e; d = int(.0042 * SR); y[d:] += .55 * y[:-d]; return y
save("in", breath(1.05, 900, 2300, ([0, .25, .8, 1], [0, .8, 1, 0]), .25)); save("out", breath(1.35, 520, 1500, ([0, .12, .5, 1], [0, 1, .55, 0]), .7)); save("shake", breath(1.7, 520, 1700, ([0, .1, .6, 1], [0, 1, .6, 0]), .8, .75))
g = breath(.62, 850, 3000, ([0, .10, .62, .8, 1], [0, .7, 1, .15, 0]), .5); t = T(.62); g += .22 * bp(np.sign(np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, .5, .62], [190, 335, 335])) / SR)), 300, 1900) * np.interp(t, [0, .08, .42, .52], [0, 1, .8, 0]) * (1 + .4 * bp(nz(.62), 20, 90)); save("gasp", g)
t = T(.62); f = lambda at, hz, a: a * np.sin(2 * np.pi * hz * np.clip(t - at, 0, 9) * (1 - .5 * np.clip(t - at, 0, .2))) * np.exp(-np.clip(t - at, 0, 9) / .062) * (t >= at); save("heart", np.tanh((f(0, 58, 1) + f(.23, 74, .62) + .3 * f(0, 118, 1) + .2 * f(.23, 150, .6)) * 2.2))
# --- the crew, whispering: the shape of the words with no throat in them, laid over each other backwards and forwards
def read(n): return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", V + n + ".mp3", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, "<f4")
def whisper(x, n=1024):
    h = n // 4; w = np.hanning(n); y = np.zeros(len(x) + n); q = R.normal(size=len(x) + n)
    for i in range(0, len(x) - n, h): M = np.abs(np.fft.rfft(x[i:i + n] * w)); M = np.convolve(M, np.hanning(15) / 7, "same"); N = np.fft.rfft(q[i:i + n] * w); y[i:i + n] += np.fft.irfft(N / (np.abs(N) + 1e-6) * M * np.linspace(.3, 2.2, len(M)).clip(0, 1.6), n) * w
    return hp(y, 500)
S = [whisper(read(n)[int(a * SR):int((a + 6) * SR)]) for n, a in [("c4", 12), ("c5", 9), ("c2", 8), ("last", 14), ("c1", 6)]]
for i in range(2):
    y = np.zeros(int(5.2 * SR)); 
    for j, x in enumerate(S): x = norm(x)[::(-1 if (j + i) % 2 else 1)]; put(y, x[int(.3 * j * SR):], .12 * j, .5)
    t = T(5.2); save(f"whisper{i}", y * np.interp(t, [0, 1.4, 4.4, 5.2], [0, .7, 1, 0]))
# --- under it all: a bed that repeats. Two low notes not quite the same, a bowed edge, and them, a long way down
s = 24.5; t = T(s); y = .55 * np.sin(2 * np.pi * 41.2 * t) + .5 * np.sin(2 * np.pi * 43.1 * t) + .22 * np.sin(2 * np.pi * 61.9 * t + 2 * np.sin(.4 * t))
for f, a in [(311.1, .05), (329.6, .05), (466.2, .03), (493.9, .035), (739.0, .015)]: y += a * np.sin(2 * np.pi * f * t + 1.5 * np.sin(2 * np.pi * R.uniform(3, 5) * t)) * (.5 + .5 * np.sin(2 * np.pi * t / R.uniform(5, 11) + R.uniform(0, 6))) ** 2
y += lp(nz(s), 260) * 1.1 * (.6 + .4 * np.sin(2 * np.pi * t / 7.7)); 
for j, at in enumerate([1, 6, 11.5, 17]): put(y, lp(norm(S[j]), 1800), at, .13)
x = int(1.5 * SR); r = np.sin(np.linspace(0, np.pi / 2, x)) ** 2; y[:x] *= r; y[-x:] *= r[::-1]          # it breathes out, and in again, where it repeats
save("bed", y, br="64k")
# --- the hits. One low and sick, one like a sheet of metal being torn, one with somebody in it
def boom(s, a=78, b=29): t = T(s); return np.sin(2 * np.pi * np.cumsum(b + (a - b) * np.exp(-t / .09)) / SR) * np.exp(-t / .55)
def strings(s, fs, bite, dec):
    t = T(s); y = np.zeros(len(t))
    for f in fs: v = f * (1 + .006 * np.sin(2 * np.pi * R.uniform(5, 8) * t + R.uniform(0, 6)) + .0015 * R.normal()) * (1 + .05 * np.exp(-t / .05)); y += ((np.cumsum(v) / SR + R.uniform()) % 1) * 2 - 1
    return bp(y, 400, 7500) * np.exp(-t / dec) * (1 + bite * np.sign(np.sin(2 * np.pi * 17 * t)) * .35)
s = 2.6; save("hit0", room(boom(s) * 1.4 + .22 * norm(strings(s, [523, 554, 587, 622], 0, .8)) + .35 * bp(nz(s), 60, 400) * np.exp(-T(s) / .15), .9, .35))
s = 2.4; t = T(s); m = sum(np.sin(2 * np.pi * np.cumsum(f * (1 + .10 * np.exp(-t / .16))) / SR + 2.5 * np.sin(2 * np.pi * f * .413 * t)) * a for f, a in [(1187, 1), (1733, .8), (2459, .6), (3120, .4)]); save("hit1", room(boom(s, 95, 34) * 1.2 + .55 * norm(m * np.exp(-t / .42)) + .6 * norm(strings(s, [932, 988, 1047, 1109, 1865, 1976], 1, .55)) + .5 * hp(nz(s), 2500) * np.exp(-t / .05), .9, .4, 5000))
x = norm(read("last")[int(20 * SR):int(23 * SR)]); n = 1024; q = np.interp(np.arange(0, len(x), 2.35), np.arange(len(x)), x)[:int(1.25 * SR)]; q = np.tanh(bp(q, 500, 5200) / .12); s = 2.8; t = T(s); y = boom(s, 110, 30) * 1.4 + .55 * norm(strings(s, [740, 784, 831, 1480, 1568, 1661, 2093], 1, .75)) + .45 * hp(nz(s), 1800) * np.exp(-t / .07); put(y, q * np.interp(T(len(q) / SR), [0, .02, .7, 1.25], [0, 1, .6, 0]), 0, .5); save("hit2", room(y, 1.1, .45, 5000))
# --- the bowl of a spoon against the glass of a helmet, with nothing breathing behind it
y = modes(.5, [(1480, 1, .055, 0), (2210, .55, .04, 1), (3390, .5, .06, 2), (5120, .35, .035, 0), (430, .7, .07, 0), (268, .5, .09, 1)]); y[:int(.002 * SR)] += R.normal(size=int(.002 * SR)) * .8; save("tap", room(y, .35, .28, 5000))
# --- canvas: the flap falling shut, somebody ducking in under it, and a hand going along the outside of the wall
def canvas(s, pts, hz=1500, ripple=0): t = T(s); n = lp(nz(s), hz) * .8 + bp(nz(s), 1800, 5200) * .25; e = np.interp(t, *pts); return n * e * (1 + ripple * np.sin(2 * np.pi * 13 * t + 4 * np.sin(5 * t)))
y = canvas(1.6, ([0, .10, .22, .30, .36, .60, 1.6], [0, .5, .25, 1.0, .55, .16, 0]), 1300, .35); t = T(1.6); y += .8 * np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, .30, .5], [90, 90, 46])) / SR) * np.exp(-np.clip(t - .30, 0, 9) / .07) * (t >= .30); save("flap", room(y, .5, .25, 2200))
y = canvas(1.9, ([0, .2, .5, .8, 1.15, 1.5, 1.9], [0, .45, .2, .6, .25, .35, 0]), 900, .5); save("flapin", room(y, .4, .2, 1800))
y = canvas(3.2, ([0, .4, 2.6, 3.2], [0, .6, .8, 0]), 700, .25) + .35 * bp(nz(3.2), 300, 900) * np.interp(T(3.2), [0, .4, 2.6, 3.2], [0, 1, 1, 0]) * (np.sin(2 * np.pi * 21 * T(3.2) + 6 * np.sin(1.7 * T(3.2))) > .2); save("canvas", y)
# --- winding a lamp: a small ratchet, and the spring taking it up
y = np.zeros(int(1.05 * SR)); at = .02
for k in range(15): put(y, modes(.09, [(3150 * R.uniform(.98, 1.02), 1, .006, 0), (1720, .8, .010, 1), (5400, .5, .004, 2), (610, .5, .016, 0)]), at, .6 + .4 * (k % 2)); at += .056 + .008 * np.sin(k * .8)
y += .10 * np.sin(2 * np.pi * np.cumsum(np.interp(T(1.05), [0, .9, 1.05], [210, 330, 330])) / SR) * np.interp(T(1.05), [0, .1, .85, 1.05], [0, 1, 1, 0]); save("wind", room(y, .3, .2, 5000))
