/* One piece of the film:   node render.cjs out.mp4 from to
 * This is videos/kit/canvas.cjs with one difference. Thousands of grains going their own ways are the hardest thing there is for a video encoder: at the kit's setting this film is 150 MB.
 * A slower preset and CRF 21 bring it under 100 MB. All pieces must be made with the same setting, or they cannot be joined. */
const cp = require('node:child_process'), path = require('node:path'), spawn = cp.spawn, mine = { '-preset': 'slow', '-crf': '21' };
cp.spawn = (cmd, args, o) => spawn(cmd, cmd === 'ffmpeg' ? args.map((a, i) => mine[args[i - 1]] ?? a) : args, o);
const { render } = require('../../kit/canvas.cjs'), [out, from, to] = process.argv.slice(2);
render(path.join(__dirname, 'film.html'), out, { fps: 60, from: Number(from), to: Number(to), assets: process.env.SCRATCH || '/tmp/films/02' }).then((r) => console.log(JSON.stringify(r))).catch((e) => { console.error(e); process.exit(1); });
