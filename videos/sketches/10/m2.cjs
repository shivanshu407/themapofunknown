const { chromium } = require('playwright'); const fs=require('fs'); const D='/tmp/marg/site/';
const map=JSON.parse(fs.readFileSync('/home/user/themapofunknown/src/generated/map.json'));
const T=Math.tan(20*Math.PI/180), C={r:195.376,y:-15,ly:-24}, n=Math.hypot(C.r,C.ly-C.y), fx=-C.r/n, fy=(C.ly-C.y)/n;
// frame position of a map point seen from camera angle th, picture moved up by `up` px
const proj=(pos,th,up)=>{const a=Math.atan2(pos[2],pos[0])-th,R=Math.hypot(pos[0],pos[2]),px=R*Math.cos(a),pz=R*Math.sin(a),dx=px-C.r,dy=pos[1]-C.y,d=dx*fx+dy*fy,h=-dx*fy+dy*fx*-1; const k=960/T/d; return [540-pz*k, 960-(dy*-fx+dx*fy)*k-up, d];};
module.exports={proj,map};
if(require.main===module)(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1080,height:1920}});
 const ang=o=>Math.atan2(o.pos[2],o.pos[0]), q=id=>[...map.questions,...map.answered].find(x=>x.id==id);
 for(const id of ['beginning','hubble-tension','cosmic-size','are-we-alone','navier-stokes','dark-oxygen','animal-minds','atoms']) console.log(id,proj(q(id).pos,ang(q(id)),500).map(Math.round)); console.log('hubble from beginning',proj(q('hubble-tension').pos,ang(q('beginning')),500).map(Math.round));
 const at=ang(q('atoms')); const flags=map.answered.map(a=>[a.id,...proj(a.pos,at,0).map(Math.round)]).sort((a,b)=>a[1]-b[1]); console.log(flags.join(' ; '));
 const F='file:///home/user/themapofunknown/node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-', A='file:///home/user/themapofunknown/node_modules/@fontsource-variable/alegreya/files/';
 const page=(bg,o)=>`<style>@font-face{font-family:S;src:url(${F}500-normal.woff2)}@font-face{font-family:S;font-weight:700;src:url(${F}700-normal.woff2)}@font-face{font-family:G;font-style:italic;font-weight:400 900;src:url(${A}alegreya-latin-wght-italic.woff2)}body{margin:0;position:relative;width:1080px;height:1920px;background:url(${bg}) 0 0/1080px 1920px;font-family:S;color:#eaf6f5}canvas{position:absolute}.w{position:absolute;right:${1080-498}px;text-align:right;font-weight:500;text-shadow:0 0 14px #071b31,0 0 34px #071b31}.n{position:absolute;left:584px;font:italic 500 60px G;text-shadow:0 0 14px #071b31,0 0 30px #071b31}.i{position:absolute;left:60px;color:#10212b}</style><canvas id=c width=1080 height=1920></canvas>${o.html}<script>const x=c.getContext('2d');
 function string(p,amp,u,tau,hz,y0,y1){ // p: where it is plucked, u: seconds since
  for(let g=0;g<7;g++){const v=u+g*.004;x.beginPath();for(let i=0;i<=300;i++){const s=i/300;let d=0;for(let n=1;n<=14;n++)d+=Math.sin(n*Math.PI*p)*Math.sin(n*Math.PI*s)/(n*n)*Math.cos(2*Math.PI*hz*n*v)*Math.exp(-v*n**.7/tau);d*=2/(Math.PI*Math.PI*p*(1-p));x.lineTo(540+amp*d,y0+(y1-y0)*s);}x.strokeStyle='rgba(234,246,245,'+(.16+.05*g)+')';x.lineWidth=g==6?4.5:3;x.stroke();}}
 function lamp(X,Y,r,col){const g=x.createRadialGradient(X,Y,0,X,Y,r*5);g.addColorStop(0,col+'cc');g.addColorStop(.25,col+'55');g.addColorStop(1,col+'00');x.fillStyle=g;x.beginPath();x.arc(X,Y,r*5,0,7);x.fill();x.fillStyle='#ffffff';x.beginPath();x.arc(X,Y,r,0,7);x.fill();}
 ${o.js}</script>`;
 const shoot=async(name,bg,o)=>{fs.writeFileSync(D+'m2.html',page(bg,o));await p.goto('file://'+D+'m2.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(150);await p.screenshot({path:D+name+'.png'});};
 const H=1700,by=proj(q('beginning').pos,ang(q('beginning')),500)[1];
 await shoot('k1','mb_begin.png',{html:'<div class=w style="top:930px;font-size:112px;line-height:112px">This note<br>is 2,376<br>years old.</div>',js:`string(${by}/${H},64,0.012,2.2,3.2,-10,${H});lamp(540+58,${by},15,'#cff5f0');`});
 const ay=proj(q('ageing').pos,ang(q('ageing')),500)[1];
 await shoot('k2','mb_ageing.png',{html:`<div class=n style="top:${ay-44}px">Ageing</div>`,js:`string(${ay}/${H},48,0.30,2.2,3.2,-10,${H});lamp(540,${ay},14,'#cff5f0');`});
 const ty=proj([q('atoms').pos[0]*85/14,-61.8,q('atoms').pos[2]*85/14],at,500)[1]; console.log('atoms deep y',ty);
 await shoot('k3','mb_atoms5.png',{html:`<div class=w style="top:1000px;font-size:84px;line-height:88px">This one<br>waited about<br>2,350 years.</div><div class=n style="top:${ty-44}px">Atoms</div>`,js:`string(${ty}/${H},60,0.06,2.6,3.6,-10,${H});lamp(560,${ty},17,'#ffd98a');`});
 await shoot('k4','mb_atoms0.png',{html:`<div class=i style="top:252px;font-size:72px;line-height:78px;font-weight:500">Nine have been answered.</div>`,js:`${JSON.stringify(flags)}.forEach(([id,X,Y,d],i)=>{x.strokeStyle='#10212b';x.lineWidth=3;x.beginPath();x.moveTo(X,Y);x.lineTo(X,Y-92);x.stroke();lamp(X,Y-92,9,'#e08a1e');});`});
 await b.close(); })();
