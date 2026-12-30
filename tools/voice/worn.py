# What is left of the crew's voices after eight hundred turns. Each one is a piece of that person's own
# log (assets/voice), slowed, and with the moments run together until there is a throat and a breath in
# it and no words: he is still trying to say it. Nobody real is imitated; see crew.py.
#   python3 tools/voice/worn.py     -> assets/audio/moan0..5.mp3
import os, subprocess, wave, tempfile
import numpy as np
from scipy.signal import butter, sosfilt
HERE = os.path.dirname(os.path.abspath(__file__)); V = HERE + "/../../assets/voice/"; OUT = HERE + "/../../assets/audio/"; SR = 24000; R = np.random.default_rng(8)
def read(f): return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", V + f + ".mp3", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, "<f4")
def smear(x, slow, win):          # overlapping windows with their phases shuffled: the pitch and the vowel stay, the consonants go
    n = int(win * SR) // 2 * 2; w = np.sin(np.pi * np.arange(n) / n) ** 2; hop = n // 4; out = np.zeros(int(len(x) * slow) + 2 * n); norm = np.zeros_like(out)
    for o in range(0, int(len(x) * slow), hop):
        i = int(o / slow); s = x[i:i + n]
        if len(s) < n: break
        F = np.fft.rfft(s * w); F = np.abs(F) * np.exp(1j * (np.angle(F) * .35 + R.uniform(-np.pi, np.pi, len(F)) * .65)); y = np.fft.irfft(F, n) * w; out[o:o + n] += y; norm[o:o + n] += w * w
    return out / np.maximum(norm, .2)
def loud(x, sec):                 # the stretch of it with the most voice in it
    e = np.convolve(sosfilt(butter(2, [90, 900], "bandpass", fs=SR, output="sos"), x) ** 2, np.ones(int(sec * SR)), "valid"); e[:SR] = 0; return e
for k, (f, sec, slow, pitch, back) in enumerate([("c1", 1.1, 1.9, .78, 0), ("c4", 1.3, 2.0, .72, 0), ("c5", .9, 2.4, .66, 1), ("last", 1.4, 1.7, .74, 0), ("c3", .8, 2.6, .62, 1), ("c2", 1.6, 1.8, .70, 0)]):
    x = read(f); e = loud(x, sec); i = int(np.argmax(e)); x = x[i:i + int(sec * SR)][::-1 if back else 1].copy()
    y = smear(x, slow, .13); y = np.interp(np.arange(0, len(y), pitch), np.arange(len(y)), y); n = len(y); t = np.arange(n) / SR
    y = np.interp(np.arange(n) + 60 * np.sin(2 * np.pi * 4.1 * t) * np.clip(t, 0, 1), np.arange(n), y)           # it shakes
    env = np.abs(sosfilt(butter(1, 5, fs=SR, output="sos"), np.abs(y))); breath = sosfilt(butter(2, [700, 2600], "bandpass", fs=SR, output="sos"), R.normal(size=n)) * (env + env.max() * .15) * .55
    y = sosfilt(butter(2, [110, 1700], "bandpass", fs=SR, output="sos"), y); y = np.tanh(y / np.abs(y).max() * 2.2) + breath / np.abs(breath).max() * .35; y *= np.clip(t / .35, 0, 1) ** 1.5 * np.clip((t[-1] - t) / .9, 0, 1) ** 1.3
    m = int(.5 * SR); ir = R.normal(size=m) * np.exp(-np.arange(m) / SR / .11); y = np.r_[y, np.zeros(m)]; y = y + np.convolve(y, ir / np.sqrt((ir ** 2).sum()))[:len(y)] * .3; y = y / np.abs(y).max() * .8
    with tempfile.NamedTemporaryFile(suffix=".wav") as T:
        w = wave.open(T.name, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y * 32767).astype("<i2").tobytes()); w.close()
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", T.name, "-af", "loudnorm=I=-20:TP=-3", "-ar", str(SR), "-b:a", "48k", "-map_metadata", "-1", f"{OUT}moan{k}.mp3"], check=True); print(k, f, round(len(y) / SR, 1), "s")
