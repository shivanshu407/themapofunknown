#!/usr/bin/env python3
"""Loudness, true silence, encoding, checks.   finish.py picture.mp4 mix.wav videos/final/08-stops-at-38.mp4 scratch_folder
videos/kit/finish.py resamples around its limiter and lets the encoder choose, which leaves traces in a silence. Here the zeros are written
last, and they are placed so that they are still zeros when the file is decoded again."""
import json, math, pathlib, re, subprocess, sys
import numpy as np, soundfile as sf
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import resample_poly

SR, LUFS, PEAK = 48000, -14.0, -1.5
cues = json.loads((pathlib.Path(__file__).parent / 'cues.json').read_text())
picture, mix, out, tmp = sys.argv[1], sys.argv[2], sys.argv[3], pathlib.Path(sys.argv[4])
run = lambda *c: subprocess.run([str(x) for x in c], check=True, capture_output=True, text=True)
CUT, SEA, LAST, N = cues['cut'] * SR, cues['band_still'] * SR, round(58.93 * SR), cues['length'] * SR

def loud(f):
    s = run('ffmpeg', '-hide_banner', '-nostats', '-i', f, '-map', '0:a', '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-').stderr; s = s[s.rindex('Summary:'):]
    return float(re.search(r'I:\s+(-?[\d.]+|-inf) LUFS', s)[1]), float(re.search(r'Peak:\s+(-?[\d.]+|-inf) dBFS', s)[1])

def limit(x, top):
    """Look-ahead limiter on four times the samples. The gain is worked out at 48 kHz and nothing else touches the sound."""
    a = np.abs(resample_poly(x, 4, 1)).max(1).reshape(-1, 4).max(1); g = np.minimum(1, top / np.maximum(a, 1e-9))
    g = uniform_filter1d(-maximum_filter1d(-g, 241), 241); return x * g[:, None], 20 * math.log10(g.min())

def zeros(x):
    """AAC is made of windows. A short one ends on every sample 64 + 128 k of this file, and lets its rounding noise run to its own end. So the sound
    stops 192 samples, 4 ms, before the cut: the last window with anything in it is over 64 samples before frame 1140, and all that is decoded after is 0."""
    x = x.copy(); end = CUT - 192; x[end - 48:end] *= np.linspace(1, 0, 48)[:, None]; x[end:SEA + 2200] = 0   # 1 ms, so that it stops and does not click
    x[LAST:] = 0; return x

x, _ = sf.read(mix); assert len(x) == N; gain = LUFS - loud(mix)[0]; wav = tmp / 'master.wav'
for _ in range(8):
    y, held = limit(x * 10 ** (gain / 20), 10 ** (PEAK / 20)); y = zeros(y); sf.write(wav, y, SR, subtype='FLOAT'); i, p = loud(wav)
    if abs(i - LUFS) < 0.05: break
    gain += LUFS - i
pathlib.Path(out).parent.mkdir(parents=True, exist_ok=True)
run('ffmpeg', '-v', 'error', '-y', '-i', picture, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-aac_pns', '0', '-t', cues['length'], '-movflags', '+faststart', out)

# ---------- what came out ----------
s = json.loads(run('ffprobe', '-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', out).stdout); v, w = (next(q for q in s['streams'] if q['codec_type'] == k) for k in ('video', 'audio'))
i, p = loud(out); print(f"{out}\n  {v['width']} x {v['height']}, {v['avg_frame_rate']} fps, {v['nb_read_frames']} frames, {v['pix_fmt']}, {v.get('color_space')}\n  file {float(s['format']['duration']):.3f} s, picture {float(v['duration']):.3f} s, sound {float(w['duration']):.3f} s, {int(s['format']['size']) / 1e6:.1f} MB\n  {i} LUFS, true peak {p} dBTP, gain {gain:+.1f} dB, limiter at most {held:.1f} dB")
run('ffmpeg', '-v', 'error', '-y', '-i', out, '-map', '0:a', '-c:a', 'pcm_f32le', tmp / 'decoded.wav'); z, _ = sf.read(tmp / 'decoded.wav')
far_end = np.flatnonzero(np.abs(z[:SEA - SR]).max(1) > 0).max(); quiet = lambda a, b: np.abs(z[a:b]).max()
print(f'  decoded again: last sound at sample {far_end} ({(far_end - CUT) / SR * 1000:+.1f} ms from the cut), biggest sample from 38 to 41 s: {quiet(CUT, SEA)}, from 59 s to the end: {quiet(59 * SR, len(z))}')
a, b = (round(cues['voice'][k] * SR) for k in ('v10', 'v15')); q = slice(0, int(2.2 * SR)); r = np.corrcoef(z[a:][q].mean(1), z[b:][q].mean(1))[0, 1]; print(f'  v10 against v15 in the finished file: correlation {r:.3f}')
run('ffmpeg', '-v', 'error', '-y', '-i', tmp / 'decoded.wav', '-lavfi', 'showspectrumpic=s=1800x700:scale=log:fscale=log:start=20:stop=16000:legend=0', tmp / 'spectrum.png')
run('ffmpeg', '-v', 'error', '-y', '-i', tmp / 'decoded.wav', '-lavfi', 'showwavespic=s=1800x300:split_channels=0', tmp / 'wave.png')
sheets = tmp / 'final'; sheets.mkdir(exist_ok=True); stamp = "drawtext=text='%{n}':x=6:y=6:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.6"
run('ffmpeg', '-v', 'error', '-y', '-i', out, '-vf', f"select='not(mod(n,30))',scale=270:480,drawtext=text='%{{pts\\:hms}}':x=6:y=6:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.6,tile=8x3:padding=6", '-fps_mode', 'vfr', '-q:v', 3, sheets / 'second-%d.jpg')
