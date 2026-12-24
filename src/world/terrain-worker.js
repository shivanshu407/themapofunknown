import { buildGround } from './ground.js';
onmessage = (e) => { const g = buildGround(e.data); postMessage(g, [g.pos.buffer, g.nor.buffer, g.lit.buffer, g.idx.buffer]); };
