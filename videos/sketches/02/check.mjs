import { gas, BIG, SMALL } from './egg.mjs';
const big = gas(BIG.pts, BIG.H).run(2000).reverse(); while (big.t > 0) big.step(); console.log('big', big.n, big.home());          // big 5182 5182
const mk = () => gas(SMALL.pts, SMALL.H).run(1600).reverse(), good = mk(), bad = mk(), m = bad.middle(); bad.nudge(m);
while (good.t > 0) { good.step(); bad.step(); } console.log('small', good.n, good.home(), bad.home(), 'moved grain', m);           // small 1711 1711 0 moved grain 801
console.log('moved grain ends at', (bad.x[m] / 65536).toFixed(1), (bad.y[m] / 65536).toFixed(1));
