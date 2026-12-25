const { cinema } = require('/mnt/project-files/videos/kit/film.cjs'); const fs=require('fs');
const M=JSON.parse(fs.readFileSync('/home/user/themapofunknown/src/generated/map.json')), K='/mnt/project-files/videos/kit/music-box/';
const T=JSON.parse(fs.readFileSync(K+'turn.json')), N=JSON.parse(fs.readFileSync(K+'notes.json')).notes;
const angle=t=>{const L=T.angle; const i=Math.max(0,Math.min(L.length-1,Math.round((t-T.first_frame_at)*30))); return T.first_angle+L[i];};
const TT = Math.tan(20*Math.PI/180), C = { r: 195.376, y: -15 }, n = Math.hypot(C.r, 9), fx = -C.r / n, fy = -9 / n;
const at = (pos, th, up) => { const a = Math.atan2(pos[2], pos[0]) - th, R = Math.hypot(pos[0], pos[2]), dx = R*Math.cos(a) - C.r, dy = pos[1] - C.y, k = 960 / TT / (dx*fx + dy*fy); return [540 - R*Math.sin(a)*k, 960 - (dx*fy - dy*fx)*k - up]; };
const P=Object.fromEntries([...M.questions,...M.answered].map(q=>[q.id,q.pos]));
let bad=0,behind=0; for(const x of N.filter(x=>x.part==='turn')){const [X,Y]=at(P[x.id],angle(x.t),0); if(Math.abs(X-540)>100) {bad++;console.log('far',x.id,X|0,Y|0);} }
console.log('hook',at(P.beginning,T.first_angle+.03,0),'far',bad, 'first_frame_at',T.first_frame_at, 'end', angle(40.32)-T.first_angle, 2*Math.PI);
for(const [t,id] of [[7.92,'nature-of-time'],[37.8,'cosmic-size'],[35.28,'weak-gravity'],[30.96,'planet-nine']]) console.log(id,at(P[id],angle(t),0).map(Math.round));
console.log('atoms at island',at(P.atoms,1.841,-500).map(Math.round),at(P.atoms,1.841,0).map(Math.round));
(async()=>{
 await cinema({out:'c1.mp4',width:540},async c=>{
  const go=async(th,up,f)=>{await c.page.evaluate(([th,up])=>{stage.world.panel(0,up/2);stage.world.jump(.19,th);stage.world.step(1/30);},[th,up]); await c.page.screenshot({path:f,type:'jpeg',quality:85});};
  await go(T.first_angle+.03,0,'h0.jpg'); await go(angle(20.52),0,'h1.jpg'); await go(1.841,-500,'h2.jpg'); await go(1.841,500,'h3.jpg'); await c.frame();
  const w=await c.page.evaluate(async()=>{await document.fonts.ready; const x=document.createElement('canvas').getContext('2d'); const fam=[...document.fonts].map(f=>f.family+' '+f.weight+' '+f.status).slice(0,40); const o={fam}; await Promise.all(['500 60px "Alegreya Sans"','italic 56px "Alegreya Variable"'].map(f=>document.fonts.load(f))); for(const [s,f] of [['is 2,376',108],['is about',108],['2,375 years',108],['2,375 years',84],['This note',108],['is about 2,375',72],['years old.',108],['one note out.',62],['has been left out.',62],['simulation: stars and gas',54],['simulation: with the halo',54],['measured speeds',54]]){x.font=`500 ${f}px "Alegreya Sans"`;o[s+' '+f]=Math.round(x.measureText(s).width);} return o;}); console.log(JSON.stringify(w,null,0));
 });
 await cinema({out:'c2.mp4',width:432,hide:false},async c=>{ for(let i=0;i<6;i++){await c.page.evaluate(()=>{stage.world.jump(.19,1.841);stage.world.step(.2);}); await c.page.waitForTimeout(250);} await c.page.screenshot({path:'h4.jpg',type:'jpeg',quality:85}); await c.frame();});
})();
