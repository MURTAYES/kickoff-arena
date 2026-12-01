#!/usr/bin/env python3
"""KickOff Arena FC-style trailer soundtrack.
128 BPM, ~56s, A minor. Beat-grid driven: every video cut lands on a beat.
Structure: cold open hits -> stadium riser -> hero breath -> kit stabs ->
GOAL boom -> build -> DROP 1 (booking) -> groove (owner) -> DROP 2 (schedule)
-> finale build -> END CARD slam -> outro pulse.
"""
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 48000
BPM = 128.0
BEAT = 60.0 / BPM          # 0.46875 s
BAR = 4 * BEAT             # 1.875 s
TOTAL = 56.0
N = int(SR * TOTAL)

rng = np.random.default_rng(7)

def t_axis(dur):
    return np.arange(int(SR * dur)) / SR

def env_exp(dur, decay):
    t = t_axis(dur)
    return np.exp(-t / decay)

def env_ad(dur, a, d):
    """attack-decay envelope"""
    n = int(SR * dur)
    e = np.zeros(n)
    na = max(1, int(SR * a))
    e[:na] = np.linspace(0, 1, na)
    e[na:] = np.exp(-np.arange(n - na) / SR / d)
    return e

def bp(sig, lo, hi, order=4):
    sos = butter(order, [lo, hi], btype='band', fs=SR, output='sos')
    return sosfilt(sos, sig)

def lp(sig, hi, order=4):
    sos = butter(order, hi, btype='low', fs=SR, output='sos')
    return sosfilt(sos, sig)

def hp(sig, lo, order=4):
    sos = butter(order, lo, btype='high', fs=SR, output='sos')
    return sosfilt(sos, sig)

# ---------- instruments ----------
def kick(vel=1.0):
    dur = 0.32
    t = t_axis(dur)
    f = 42 + 130 * np.exp(-t / 0.035)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * env_exp(dur, 0.11)
    click = hp(rng.normal(0, 1, int(SR * 0.008)), 2000) * env_exp(0.008, 0.002)
    out = np.zeros(N)
    return body[:len(body)], click  # body full-length handled by place()

def kick_place(out, t0, vel=1.0):
    dur = 0.32
    t = t_axis(dur)
    f = 42 + 130 * np.exp(-t / 0.035)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * env_exp(dur, 0.11)
    click = hp(rng.normal(0, 1, int(SR * 0.01)), 2500) * env_exp(0.01, 0.0022)
    i0 = int(t0 * SR)
    out[i0:i0 + len(body)] += vel * 1.15 * body
    out[i0:i0 + len(click)] += vel * 0.5 * click

def sub_note(out, t0, freq, dur, vel=1.0):
    t = t_axis(dur)
    e = env_ad(dur, 0.01, dur * 0.55)
    sig = np.sin(2 * np.pi * freq * t) * e
    i0 = int(t0 * SR)
    out[i0:i0 + len(sig)] += vel * sig

def bass_stab(out, t0, freq, dur, vel=1.0):
    t = t_axis(dur)
    e = env_ad(dur, 0.008, dur * 0.4)
    saw = np.sign(np.sin(2 * np.pi * freq * t))
    saw2 = np.sign(np.sin(2 * np.pi * freq * 1.007 * t))
    sig = lp((saw + saw2) * 0.5, 900) * e
    i0 = int(t0 * SR)
    out[i0:i0 + len(sig)] += vel * 0.55 * sig

def stab_chord(out, t0, freqs, dur, vel=1.0, bright=1.0):
    """detuned saw chord stab"""
    t = t_axis(dur)
    e = env_ad(dur, 0.006, dur * 0.35)
    sig = np.zeros(len(t))
    for f0 in freqs:
        for det in (0.994, 1.0, 1.006):
            sig += np.sign(np.sin(2 * np.pi * f0 * det * t))
    sig = lp(sig / (len(freqs) * 3), 1400 * bright + 600) * e
    sig = hp(sig, 180)
    i0 = int(t0 * SR)
    out[i0:i0 + len(sig)] += vel * 0.30 * sig

def hat(out, t0, vel=1.0, dur=0.045):
    n = int(SR * dur)
    noise = rng.normal(0, 1, n)
    sig = hp(noise, 8500) * env_exp(dur, 0.008)
    i0 = int(t0 * SR)
    out[i0:i0 + n] += vel * 0.16 * sig

def clap(out, t0, vel=1.0):
    dur = 0.20
    n = int(SR * dur)
    noise = rng.normal(0, 1, n)
    sig = bp(noise, 1200, 3200) * env_ad(dur, 0.004, 0.06)
    # double-slap
    i0 = int(t0 * SR)
    out[i0:i0 + n] += vel * 0.5 * sig
    j0 = int((t0 + 0.012) * SR)
    out[j0:j0 + n] += vel * 0.32 * sig

def snare_roll(out, t0, t1, v_start=0.12, v_end=0.9, div=2):
    """accelerating snare build from t0 to t1"""
    steps = int((t1 - t0) / (BEAT / div))
    for k in range(steps):
        tt = t0 + k * (t1 - t0) / steps
        v = v_start + (v_end - v_start) * (k / steps)
        clap(out, tt, vel=v * 0.7)

def riser(out, t0, dur, vel=1.0):
    t = t_axis(dur)
    n = len(t)
    noise = rng.normal(0, 1, n)
    # bandpass center sweeping up: approximate with time-varying ring-mod trick
    f_sweep = 300 * (2 ** (2.6 * t / dur))
    sig = noise * np.sin(2 * np.pi * np.cumsum(f_sweep) / SR)
    sig = bp(sig, 500, 7000) * (t / dur) ** 1.6 * vel * 0.5
    # sine glide underneath
    f2 = 180 * (2 ** (1.2 * t / dur))
    sig += np.sin(2 * np.pi * np.cumsum(f2) / SR) * (t / dur) ** 2 * vel * 0.22
    i0 = int(t0 * SR)
    out[i0:i0 + n] += sig

def impact(out, t0, vel=1.0):
    dur = 1.6
    t = t_axis(dur)
    f = 28 + 46 * np.exp(-t / 0.05)
    ph = 2 * np.pi * np.cumsum(f) / SR
    boom = np.sin(ph) * env_exp(dur, 0.35)
    thump = bp(rng.normal(0, 1, len(t)), 60, 400) * env_exp(dur, 0.12)
    sig = boom * 1.0 + thump * 0.35
    i0 = int(t0 * SR)
    out[i0:i0 + len(sig)] += vel * sig

def crowd_bed(out, level):
    """steady filtered-noise crowd murmur, slow swells"""
    n = N
    noise = rng.normal(0, 1, n)
    bed = bp(noise, 250, 1900)
    t = np.arange(n) / SR
    lfo = 0.72 + 0.28 * np.sin(2 * np.pi * 0.07 * t + 1.2)
    swell = np.interp(t, [0, 7.5, 12, 16.875, 22, 30, 41, 45, 56],
                         [0.0, 0.55, 0.35, 0.75, 0.4, 0.55, 0.5, 0.85, 0.30])
    sig = bed * lfo * swell * level
    out[:len(sig)] += sig * 0.22

def drone(out, t0, dur, level=1.0):
    t = t_axis(dur)
    sig = np.zeros(len(t))
    for f0, det in ((55, 0.9985), (55, 1.0015), (110, 1.0)):
        sig += np.sign(np.sin(2 * np.pi * f0 * det * t))
    sig = lp(sig / 3, 300) * level
    e = np.minimum(1, t / 1.2) * np.minimum(1, (dur - t) / 1.5)
    i0 = int(t0 * SR)
    out[i0:i0 + len(sig)] += sig * e * 0.30

# ---------- mix ----------
mix = np.zeros(N + SR * 3)  # headroom for tails

# COLD OPEN (bars 1-2): drone + sub hits on the wordmark slams
drone(mix, 0.0, 7.5, 0.8)
impact(mix, 0.02, 0.9)                       # logo slam hit
sub_note(mix, 1.40, 55, 0.5, 0.8)            # second punch
impact(mix, 1.87 * 1.0 + 0.4, 0.55)          # scan-bar whoosh hit

# STADIUM (bars 3-4): pulse kicks enter, riser
kick_place(mix, 3.75, 0.55)
kick_place(mix, 3.75 + BEAT, 0.30)
kick_place(mix, 3.75 + 2 * BEAT, 0.55)
kick_place(mix, 3.75 + 3 * BEAT, 0.30)
kick_place(mix, 3.75 + 4 * BEAT, 0.6)
kick_place(mix, 3.75 + 5 * BEAT, 0.4)
kick_place(mix, 3.75 + 6 * BEAT, 0.65)
kick_place(mix, 3.75 + 7 * BEAT, 0.5)
riser(mix, 5.6, 1.9, 0.85)

# KEEPER HERO (bar 5): breath — hits stop, crowd only + one low hit
impact(mix, 7.5, 0.75)
sub_note(mix, 8.4, 41.2, 1.1, 0.7)

# KIT STABS (bar 6): SPAIN / FRANCE
A2, C3, E3, A3, C4, E4 = 110.0, 130.81, 164.81, 220.0, 261.63, 329.63
stab_chord(mix, 9.375, [A2, E3, A3], 0.42, 0.95, bright=1.0)
impact(mix, 9.375, 0.45)
stab_chord(mix, 10.3125, [A2, E3, A3], 0.42, 0.95, bright=1.0)
impact(mix, 10.3125, 0.45)

# GOAL (bar 7): pink slam
stab_chord(mix, 11.25, [A2, C3, E3, A3, C4, E4], 0.9, 1.0, bright=1.2)
impact(mix, 11.25, 0.95)

# BUILD (bars 8-9): kick pulse + snare roll + riser
for k in range(8):
    kick_place(mix, 13.125 + k * BEAT, 0.5 + 0.06 * k)
snare_roll(mix, 14.0625, 16.875, 0.10, 0.85)
riser(mix, 15.0, 1.875, 1.0)

# DROP 1 (bar 10-13): booking montage 16.875-24.375
DROP1 = 16.875
for k in range(16):  # 4-on-floor for 4 bars
    kick_place(mix, DROP1 + k * BEAT, 0.95 if k % 4 == 0 else 0.85)
# bass line A A G E pattern, 2-beat notes
bass_pat = [(55.0, 0), (55.0, 1), (49.0, 2), (41.2, 3),
            (55.0, 4), (55.0, 5), (49.0, 6), (41.2, 7)]
for f0, b in bass_pat:
    for rep in range(2):
        bass_stab(mix, DROP1 + (b + 8 * rep) * BEAT, f0, BEAT * 0.9, 0.9)
# off-beat hats
for k in range(32):
    hat(mix, DROP1 + (k + 0.5) * BEAT / 2, 0.5 + 0.3 * ((k % 4) == 2), 0.04)
# stabs accent on drop start + bar 2
stab_chord(mix, DROP1, [A2, C3, E3, A3], 0.35, 0.8)
stab_chord(mix, DROP1 + 2 * BAR, [A2, C3, E3, A3], 0.35, 0.8)
clap(mix, DROP1 + 2 * BEAT, 0.5)
clap(mix, DROP1 + 6 * BEAT, 0.5)
clap(mix, DROP1 + 10 * BEAT, 0.55)
clap(mix, DROP1 + 14 * BEAT, 0.55)

# GROOVE (bars 14-16): owner charts 24.375-30.0 — keep drive, add claps
G1 = 24.375
for k in range(12):
    kick_place(mix, G1 + k * BEAT, 0.8)
for f0, b in bass_pat[:4]:
    bass_stab(mix, G1 + b * BEAT, f0, BEAT * 0.9, 0.85)
for k in range(24):
    hat(mix, G1 + (k + 0.5) * BEAT / 2, 0.45)
for k in range(6):
    clap(mix, G1 + k * 2 * BEAT, 0.6)
stab_chord(mix, G1, [A2, C3, E3, A3], 0.35, 0.75)
riser(mix, 28.4, 1.6, 0.8)

# DROP 2 (bars 17-18): schedule 30.0-33.75 — bigger
DROP2 = 30.0
for k in range(8):
    kick_place(mix, DROP2 + k * BEAT, 1.0)
for f0, b in [(55.0, 0), (55.0, 1), (41.2, 2), (43.65, 3)]:
    bass_stab(mix, DROP2 + b * BEAT, f0, BEAT * 0.95, 1.0)
    bass_stab(mix, DROP2 + (b + 4) * BEAT, f0, BEAT * 0.95, 0.9)
for k in range(16):
    hat(mix, DROP2 + (k + 0.5) * BEAT / 2, 0.6)
for k in range(4):
    clap(mix, DROP2 + k * 2 * BEAT, 0.7)
stab_chord(mix, DROP2, [A2, C3, E3, A3, C4], 0.4, 0.9, bright=1.3)
impact(mix, DROP2, 0.6)

# CONTINUE (bars 19-22): 33.75-41.25
C2 = 33.75
for k in range(16):
    kick_place(mix, C2 + k * BEAT, 0.85)
for k in range(32):
    hat(mix, C2 + (k + 0.5) * BEAT / 2, 0.5)
for k in range(8):
    clap(mix, C2 + k * 2 * BEAT, 0.65)
for f0, b in [(55.0, 0), (49.0, 1), (55.0, 2), (41.2, 3),
              (55.0, 4), (49.0, 5), (55.0, 6), (49.0, 7)]:
    bass_stab(mix, C2 + b * BEAT, f0, BEAT * 0.9, 0.9)
stab_chord(mix, C2 + 4 * BEAT, [A2, C3, E3, A3], 0.35, 0.8)
stab_chord(mix, C2 + 12 * BEAT, [G2 := 49.0, C3, E3], 0.35, 0.8)
riser(mix, 40.0, 1.25, 0.7)

# FINALE BUILD (bars 23-24): 41.25-45.0 accelerating + big riser
FB = 41.25
for k in range(8):
    kick_place(mix, FB + k * BEAT, 0.8)
snare_roll(mix, 42.1875, 45.0, 0.15, 1.0, div=2)
riser(mix, 41.25, 3.75, 1.0)

# END CARD SLAM (bar 25): 45.0 — the KICKOFF ARENA logo slam
impact(mix, 45.0, 1.0)
stab_chord(mix, 45.0, [A2, C3, E3, A3, C4, E4], 1.2, 1.0, bright=1.4)
sub_note(mix, 45.0, 55, 2.2, 0.95)

# OUTRO (bars 26-30): heartbeat pulse + crowd tail
OUT = 46.875
for k, v in zip(range(0, 10, 2), (0.6, 0.6, 0.55, 0.5, 0.45)):
    kick_place(mix, OUT + k * BEAT, v)
stab_chord(mix, OUT + 2 * BEAT, [A2, E3, A3], 0.6, 0.5)
sub_note(mix, OUT + 4 * BEAT, 41.2, 1.4, 0.5)
# soft final hit ~53.4 (fade into CTA hold)
impact(mix, 53.4, 0.35)

# crowd bed across the whole piece
crowd_bed(mix, 0.9)

# ---------- master ----------
mix = mix[:N]
# gentle sidechain: dip mix slightly on each kick grid during drops (pump feel)
t = np.arange(N) / SR
pump = np.ones(N)
grid = np.arange(DROP1, 45.0, BEAT)
for g in grid:
    i0 = int(g * SR)
    n = min(int(0.30 * SR), N - i0)
    if n <= 0:
        continue
    seg = 0.62 + 0.38 * np.linspace(0, 1, n) ** 0.7
    pump[i0:i0 + n] = np.minimum(pump[i0:i0 + n], seg)
mix *= (0.82 + 0.18 * pump)

# soft clip + normalize
mix = np.tanh(mix * 1.25)
mix /= np.max(np.abs(mix)) + 1e-9
mix *= 0.92

stereo = np.zeros((N, 2))
# tiny stereo width: right channel delayed 0.4ms on mids
sos = butter(2, 2000, btype='high', fs=SR, output='sos')
wide = sosfilt(sos, mix)
sh = int(0.0004 * SR)
stereo[:, 0] = mix - 0.12 * wide
stereo[:, 1] = np.concatenate([np.zeros(sh), mix[:-sh]]) + 0.12 * np.concatenate([wide[sh:], np.zeros(sh)])
stereo *= 0.98

wavfile.write('/home/z/my-project/video-work/trailer-music.wav', SR,
              (np.clip(stereo, -1, 1) * 32767).astype(np.int16))
print('music written:', N / SR, 'seconds')

# quick sanity: RMS per 4s block
for s in range(0, 56, 8):
    seg = stereo[s * SR:(s + 8) * SR]
    print(f'  {s:>2}-{s+8:>2}s rms={np.sqrt((seg**2).mean()):.3f}')
