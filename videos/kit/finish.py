#!/usr/bin/env python3
"""Puts the sound on a finished picture, at the right loudness, and checks the result.

  python3 videos/kit/finish.py picture.mp4 mix.wav videos/final/04-say-stop.mp4 [--cover 0.0] [--sheets folder]
picture.mp4 is not encoded again. The mix is brought to -14 LUFS with one fixed gain and a peak limiter, so silences stay silent.
--sheets writes contact sheets: one frame a second with its time, 24 to a page, and the first two seconds.
"""
import argparse, json, math, pathlib, re, subprocess, tempfile

ap = argparse.ArgumentParser()
ap.add_argument('picture'); ap.add_argument('mix'); ap.add_argument('out')
ap.add_argument('--lufs', type=float, default=-14); ap.add_argument('--peak', type=float, default=-1.5)
ap.add_argument('--cover', type=float); ap.add_argument('--sheets')
a = ap.parse_args()
run = lambda *c: subprocess.run([str(x) for x in c], check=True, capture_output=True, text=True)

def loud(f, chain='anull'):
    s = run('ffmpeg', '-hide_banner', '-nostats', '-i', f, '-map', '0:a', '-af', f'{chain},ebur128=peak=true:framelog=quiet', '-f', 'null', '-').stderr
    s = s[s.rindex('Summary:'):]
    return float(re.search(r'I:\s+(-?[\d.]+|-inf) LUFS', s)[1]), float(re.search(r'Peak:\s+(-?[\d.]+|-inf) dBFS', s)[1])

ceiling, gain, chain = a.peak, a.lufs - loud(a.mix)[0], ''
for _ in range(8):  # the limiter takes a little loudness away, so the gain is found by trying
    chain = f'aresample=192000,volume={gain:.3f}dB,alimiter=level=false:limit={10 ** (ceiling / 20):.5f}:attack=2:release=60,aresample=48000'
    i, p = loud(a.mix, chain)
    if abs(i - a.lufs) < 0.15 and p <= -1: break
    gain += a.lufs - i
    if p > -1: ceiling -= p + 1.1
long = float(run('ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=duration', '-of', 'csv=p=0', a.picture).stdout.strip().strip(','))
pathlib.Path(a.out).parent.mkdir(parents=True, exist_ok=True)
run('ffmpeg', '-v', 'error', '-y', '-i', a.picture, '-i', a.mix, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', f'{chain},apad,atrim=0:{long:.6f}', '-ac', 2, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', a.out)

i, p = loud(a.out)
s = json.loads(run('ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', a.out).stdout)
v = next(x for x in s['streams'] if x['codec_type'] == 'video'); w = next(x for x in s['streams'] if x['codec_type'] == 'audio')
print(f"{a.out}\n  {v['width']} x {v['height']}, {v['avg_frame_rate']} fps, {v['nb_frames']} frames, {v['pix_fmt']}, {v.get('color_space')}\n  picture {float(v['duration']):.3f} s, sound {float(w['duration']):.3f} s, {int(s['format']['size']) / 1e6:.1f} MB\n  {i} LUFS, true peak {p} dBTP, gain used {gain:+.1f} dB")
JPEG = 'scale=in_color_matrix=bt709:out_color_matrix=bt601:out_range=pc,format=yuvj420p'                    # a film and a JPEG mix colours by different rules: without this, reds go crimson
if a.cover is not None: run('ffmpeg', '-v', 'error', '-y', '-ss', a.cover, '-i', a.out, '-frames:v', 1, '-vf', JPEG, '-q:v', 2, str(pathlib.Path(a.out).with_suffix('.jpg')))
if a.sheets:
    d = pathlib.Path(a.sheets); d.mkdir(parents=True, exist_ok=True); stem = pathlib.Path(a.out).stem
    stamp = "drawtext=text='%{pts\\:hms}':x=6:y=6:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.6"
    run('ffmpeg', '-v', 'error', '-y', '-i', a.out, '-vf', f'fps=1:round=up,scale=270:480,{stamp},tile=8x3:padding=6,{JPEG}', '-q:v', 3, d / f'{stem}-%d.jpg')
    run('ffmpeg', '-v', 'error', '-y', '-t', 2, '-i', a.out, '-vf', f'fps=8,scale=270:480,{stamp},tile=8x2:padding=6,{JPEG}', '-frames:v', 1, '-q:v', 3, d / f'{stem}-start.jpg')
