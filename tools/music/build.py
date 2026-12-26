"""Makes assets/music.mp3 (every recording the music is played with, one after the other) and tells src/score.js where each one is.

    python tools/music/build.py <folder for the downloads>        needs numpy, scipy, soundfile and ffmpeg. Fetches about 90 MB the first time

The recordings are single notes from VSCO 2 Community Edition and the Versilian Community Sample Library, both by Versilian Studios
and both CC0: free for anything, also in a game that sells things.
"""
import json, os, re, subprocess, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np, soundfile as sf
from scipy import signal

HERE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); STORE = sys.argv[1]; RATE = 32000; GAP = 0.12
REPOS = {'VSCO-2-CE': '52ceb8232052f43e60090dbdccc6eff7d0252ac2', 'VCSL': '7f9e4b50cf48d03092cbcb8091c77bc67cd81409'}
V, C = 'VSCO-2-CE', 'VCSL'; ST, BR = 'Strings/', 'Brass/'; BASS, CELLO = ST + 'Solo Contrabass/', ST + 'Cello Section/'; ID, ME = 'Idiophones/Struck Idiophones/', 'Membranophones/Struck Membranophones/'
GONG, GIANT, ORGAN, PIANO = 'VSCO 1 Percussion/varMetal/Gong/', 'VSCO 1 Percussion/drums/other/ethnic/giant/', 'Aerophones/Edge-blown Aerophones/Pipe Organ/', 'Chordophones/Zithers/Upright Piano, Knight/Sustains/'
# name: where it is, from which second, how many seconds, the note it plays (Hz, about; 0 = no note), keep what lies between these two (Hz), fade at the end (s)
CUTS = {
    # low strings, bowed softly
    'bass':    (V, BASS + 'SusVib/BKCtbss_SusVib_D1_v3_rr1.wav', 0.0, 9.5, 73.4, 35, 2200, 0.8),
    'bass_b':  (V, BASS + 'SusVib/BKCtbss_SusVib_A#0_v3_rr1.wav', 0.0, 8.5, 58.3, 35, 2200, 0.8),
    'cello_c': (V, CELLO + 'susvib/susvib_C1_v1_1.wav', 0.15, 7.4, 65.4, 50, 3000, 0.8),
    'cello_g': (V, CELLO + 'susvib/susvib_G1_v1_1.wav', 0.1, 6.8, 98.0, 60, 3000, 0.8),
    'cello_d': (V, CELLO + 'susvib/susvib_D2_v1_1.wav', 0.1, 8.0, 146.8, 80, 3500, 0.8),
    'cello_f': (V, CELLO + 'susvib/susvib_F2_v1_1.wav', 0.1, 7.2, 174.6, 90, 3500, 0.8),
    'cello_a': (V, CELLO + 'susvib/susvib_A2_v1_1.wav', 0.1, 7.7, 220.0, 100, 4000, 0.8),
    'cello_h': (V, CELLO + 'susvib/susvib_C3_v1_1.wav', 0.05, 8.3, 261.6, 120, 4000, 0.8),
    # shivering strings
    'trem_c':  (V, CELLO + 'trem/trem_C1_v2_1.wav', 0.6, 5.6, 65.4, 40, 5000, 0.5),
    'trem_d':  (V, CELLO + 'trem/trem_D2_v2_1.wav', 0.6, 4.7, 146.8, 80, 6000, 0.5),
    'shiver':  (V, ST + 'Violin Section/Trem/VlnEns_Trem_A3_v1.wav', 0.2, 8.2, 440.0, 200, 8000, 0.8),
    # short strokes of the bow
    'dig':     (V, CELLO + 'spic/spic_C1_v2_RR1.wav', 0.0, 1.0, 65.4, 40, 7000, 0.4),
    'dig2':    (V, CELLO + 'spic/spic_C1_v2_RR2.wav', 0.0, 1.0, 65.4, 40, 7000, 0.4),
    'dig_d':   (V, CELLO + 'spic/spic_D2_v2_RR1.wav', 0.0, 0.8, 146.8, 80, 7000, 0.4),
    'dig_d2':  (V, CELLO + 'spic/spic_D2_v2_RR2.wav', 0.0, 0.8, 146.8, 80, 7000, 0.4),
    # horns, tuba and trombones
    'horn_d':  (V, BR + 'F Horn/sus/MOHorn_sus_D2_v2_1.wav', 0.0, 5.4, 146.8, 90, 2500, 0.6),
    'horn_f':  (V, BR + 'F Horn/sus/MOHorn_sus_F2_v2_1.wav', 0.0, 5.4, 174.6, 100, 2500, 0.6),
    'horn_a':  (V, BR + 'F Horn/sus/MOHorn_sus_A2_v2_1.wav', 0.0, 5.4, 220.0, 120, 2500, 0.6),
    'blare':   (V, BR + 'F Horn/sus/MOHorn_sus_D2_v4_1.wav', 0.0, 4.8, 146.8, 90, 6000, 0.6),
    'tuba':    (V, BR + 'Tuba/sus/Tuba3_sus_D#1_v3_rr1_Mid.wav', 0.0, 2.9, 77.8, 45, 5000, 0.4),
    'bone_f':  (V, BR + 'Tenor Trombone/sus/tenortbn_sus_F1_v3_1.wav', 0.0, 5.3, 87.3, 55, 6000, 0.6),
    'bone_b':  (V, BR + 'Tenor Trombone/sus/tenortbn_sus_A#1_v3_1.wav', 0.0, 4.6, 116.5, 70, 6000, 0.6),
    'stab':    (V, BR + 'Tenor Trombone/stac/tenortbn_stac_A#1_v4_rr2.wav', 0.0, 0.8, 116.5, 70, 7000, 0.4),
    # an organ's pedals, softly and with everything open
    'pedal':   (C, ORGAN + 'Quiet Pedal/NT5_PedalQuiet_C1_rr1.wav', 0.3, 8.5, 65.4, 40, 1500, 0.8),
    'organ':   (C, ORGAN + 'Loud Pedal/Rode_Pedal_D#2.wav', 0.0, 6.5, 77.8, 40, 6000, 0.6),
    # bell and gongs
    'bell':    (C, ID + 'Tubular Bells 1/chimes_D3_ff_rr1.wav', 0.0, 9.0, 296.0, 120, 8000, 4.0),
    'gong':    (C, ID + 'Gong 1/gong_f.wav', 0.0, 11.0, 70.9, 35, 6000, 5.0),
    'crash':   (C, ID + 'Gong 1/gong_fff.wav', 0.0, 6.5, 0, 35, 9000, 2.5),
    'swell':   (V, GONG + 'gong_roll_medium_f.wav', 0.5, 7.0, 0, 60, 8000, 3.0),
    # an old piano
    'key_low': (C, PIANO + 'Player_vl2_rr1_C#0.wav', 0.0, 9.0, 34.65, 28, 5000, 3.0),
    'key':     (C, PIANO + 'Player_vl2_rr1_C#1.wav', 0.0, 7.0, 69.3, 45, 5000, 2.5),
    'key_f':   (C, PIANO + 'Player_vl2_rr1_F2.wav', 0.0, 5.0, 174.6, 100, 5000, 2.0),
    # things that should not be out there: bowed metal and glass, a drum skin rubbed with rubber
    'bowed':   (C, ID + 'Vibraphone/Bowed/Vibes_bowed_D4_rr1_Main.wav', 1.0, 8.0, 587.3, 300, 6000, 1.5),
    'glass':   (C, 'Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow/glass3_A#4_Slow_1_Main.wav', 0.5, 7.0, 963.2, 500, 6000, 1.5),
    'wail':    (C, ID + 'Suspended Cymbal 1/susCymb1_bow_17.wav', 0.4, 4.6, 0, 120, 9000, 1.2),
    'wail2':   (C, ID + 'Suspended Cymbal 1/susCymb1_bow_20.wav', 0.7, 3.8, 422.2, 200, 9000, 1.0),
    'groan':   (C, ME + 'Bass Drum 2/bassdrum_rub12.wav', 0.0, 2.3, 130.1, 50, 3000, 0.5),
    'groan2':  (C, ME + 'Bass Drum 2/bassdrum_rub10.wav', 0.1, 3.1, 104.1, 45, 3000, 0.6),
    'groan3':  (C, ME + 'Bass Drum 2/bassdrum_rub2.wav', 0.0, 5.0, 81.7, 40, 3000, 1.0),
    # drums and iron
    'boom':    (C, ME + 'Bass Drum 2/bassdrum_hit_ff.wav', 0.0, 3.4, 0, 28, 5000, 1.0),
    'drum':    (V, GIANT + 'mallet/EthnicLargeMallet_hit_ff_1.wav', 0.0, 1.3, 0, 30, 8000, 0.4),
    'drum2':   (V, GIANT + 'mallet/EthnicLargeMallet_hit_ff_2.wav', 0.0, 1.3, 0, 30, 8000, 0.4),
    'drum3':   (V, GIANT + 'mallet/EthnicLargeMallet_hit_mf_1.wav', 0.0, 1.2, 0, 30, 6000, 0.4),
    'stick':   (V, GIANT + 'sticks/EthnicLargeSticks_hit_f_2.wav', 0.0, 1.0, 0, 40, 9000, 0.4),
    'timp':    (V, 'Percussion/Timpani/Timpani3_Hit_v4_rr1_Sum.wav', 0.0, 2.8, 69.8, 40, 5000, 1.2),
    'timp_b':  (V, 'Percussion/Timpani/Timpani2_Hit_v4_rr2_Sum.wav', 0.0, 2.8, 59.9, 40, 5000, 1.2),
    'roll':    (C, ME + 'Timpani 1/Roll/Timpani3_Roll_v5_rr1_Sum.wav', 0.0, 7.0, 69.8, 40, 5000, 0.6),
    'iron':    (C, ID + 'Brake Drum/BrakeDrum1_Hammer_v3_rr1_Mid.wav', 0.0, 0.9, 0, 150, 9000, 0.4),
}
HITS = {'dig', 'dig2', 'dig_d', 'dig_d2', 'stab', 'bell', 'gong', 'crash', 'key_low', 'key', 'key_f', 'boom', 'drum', 'drum2', 'drum3', 'stick', 'timp', 'timp_b', 'iron'}

def fetch(cut):
    repo, path = cut[0], cut[1]; out = os.path.join(STORE, repo, path)
    if not os.path.exists(out):
        os.makedirs(os.path.dirname(out), exist_ok=True); url = f'https://raw.githubusercontent.com/sgossner/{repo}/{REPOS[repo]}/{urllib.parse.quote(path)}'
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=170) as r: data = r.read()
        with open(out + '.part', 'wb') as f: f.write(data)
        os.replace(out + '.part', out)
    return out

def pitch(x, sr, about):
    """The exact note, looked for within a semitone and a half of the one it should be."""
    n = len(x); a = x[int(n * 0.2):int(n * 0.2) + int(sr * 1.6)]; a = a - a.mean(); N = len(a); F = np.fft.rfft(a, 2 * N); ac = np.fft.irfft(abs(F) ** 2)[:N]; ac = ac / ac[0] * N / (N - np.arange(N) + 1.0)
    lo, hi = int(sr / about / 1.09), int(sr / about * 1.09) + 2; k = lo + int(np.argmax(ac[lo:hi])); y0, y1, y2 = ac[k - 1], ac[k], ac[k + 1]; return sr / (k + 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2 + 1e-12)), y1

def cut(name):
    repo, path, start, long, about, low, high, fade = CUTS[name]; x, sr = sf.read(fetch(CUTS[name]), always_2d=True); a = x[int(start * sr):int((start + long) * sr)]
    left, right = a[:, 0], a[:, -1]; r = np.corrcoef(left, right)[0, 1] if a.shape[1] > 1 else 1; m = (left + right) / 2 if r > 0.35 else left if (left ** 2).sum() > (right ** 2).sum() else right      # two microphones far apart can cancel each other out: then take one
    m = signal.resample_poly(m, RATE, sr) if sr != RATE else m; m = signal.sosfiltfilt(signal.butter(2, low, 'high', fs=RATE, output='sos'), m); m = signal.sosfilt(signal.butter(4, min(high, RATE * 0.47), 'low', fs=RATE, output='sos'), m)
    if name in HITS: loud = abs(m[:RATE]); on = max(0, int(np.argmax(loud > loud.max() * 0.12)) - int(RATE * 0.004)); m = m[on:]      # a drum starts on the beat, not after the silence in front of it
    n = len(m); up = int(RATE * (0.002 if name in HITS else 0.02)); down = int(RATE * fade); m[:up] *= np.linspace(0, 1, up); m[-down:] *= np.cos(np.linspace(0, np.pi / 2, down)) ** 2
    hz, sure = pitch(m, RATE, about) if about else (0, 1); hz = about if about and (sure < 0.45 or name in ('bell', 'gong', 'roll', 'groan', 'groan2', 'groan3', 'wail2', 'key_low')) else hz
    if name in HITS: m *= 0.8 / abs(m).max()
    else: w = RATE // 2; e = np.sqrt(signal.fftconvolve(m ** 2, np.ones(w) / w, 'same').clip(0)).max(); m *= min(0.12 / e, 0.9 / abs(m).max())
    return name, m.astype(np.float32), hz, r, sure, on / RATE if name in HITS else 0

def main():
    with ThreadPoolExecutor(6) as ex: list(ex.map(fetch, CUTS.values()))
    with ThreadPoolExecutor(4) as ex: cuts = list(ex.map(cut, CUTS))
    head = np.zeros(int(RATE * 0.4), np.float32); head[int(RATE * 0.1):int(RATE * 0.1) + 24] = 0.9 * np.hanning(26)[1:25]      # a click at 0.1 s: src/score.js looks where the browser puts it
    parts, table, at = [head], {}, len(head)
    for name, m, hz, r, sure, on in cuts:
        table[name] = [round(at / RATE, 4), round(len(m) / RATE, 3), round(hz, 2)]; parts += [m, np.zeros(int(RATE * GAP), np.float32)]; at += len(m) + int(RATE * GAP)
        print(f'{name:8} {table[name][0]:8.2f} {table[name][1]:6.2f} s {hz:7.2f} Hz   left/right alike {r:5.2f}   sure of the note {sure:4.2f}   peak {abs(m).max():.2f}   silence taken off {on * 1000:.0f} ms')
    whole = np.concatenate(parts); out = os.path.join(HERE, 'assets', 'music.mp3')
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1', '-fflags', '+bitexact', out], input=whole.tobytes(), check=True)
    code = os.path.join(HERE, 'src', 'score.js')
    if os.path.exists(code):
        t = open(code, encoding='utf8').read(); line = 'export const CUTS = ' + json.dumps(table, separators=(', ', ': ')).replace('"', '') + ';'; t, n = re.subn(r'export const CUTS = \{.*?\};', lambda _: line, t, count=1, flags=re.S); assert n == 1; open(code, 'w', encoding='utf8').write(t)
    print(f'{len(whole) / RATE:.0f} s, {os.path.getsize(out) / 1e6:.2f} MB'); json.dump(table, open(os.path.join(STORE, 'cuts.json'), 'w'))
main()
