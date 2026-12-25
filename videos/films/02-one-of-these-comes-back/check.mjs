// The numbers the film says out loud, counted.   node check.mjs
import { gas, BIG, SMALL } from './egg.mjs';
const big = gas(BIG.pts, BIG.H).run(2000).reverse(); while (big.t > 0) big.step();
console.log(`BIG    ${big.home()} of ${big.n} home`);
const make = () => gas(SMALL.pts, SMALL.H).run(1600).reverse(), bottom = make(), top = make(), m = top.middle();
top.nudge(m); while (bottom.t > 0) { bottom.step(); top.step(); }
console.log(`SMALL  ${bottom.home()} of ${bottom.n} home; with grain ${m} nudged, ${top.home()} of ${top.n}`);
if (big.home() !== 5182 || bottom.home() !== 1711 || top.home() !== 0) { console.error('the film is not true on this machine'); process.exit(1); }
