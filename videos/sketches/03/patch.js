const rnd=(s)=>()=>((s=Math.imul(s^s>>>15,s|1),s^=s+Math.imul(s^s>>>7,s|61),(s^s>>>14)>>>0)/4294967296);
const n=360,R=rnd(7),am=[...Array(9)].map((_,i)=>[(R()-.5)*.34/(1+i*.35),R()*6.28]);
const rr=[...Array(n)].map((_,i)=>{const f=i/n*2*Math.PI,el=1/Math.hypot(Math.cos(f)/1.75,Math.sin(f)/.62);return el*(1+am.reduce((s,[a,p],j)=>s+a*Math.sin((j+2)*f+p),0))});
let ar=0;for(let i=0;i<n;i++)ar+=.5*rr[i]*rr[(i+1)%n]*Math.sin(2*Math.PI/n);const sc=Math.sqrt(15400/ar)*1.08;
const inside=(x,y)=>{let a=x-659,b=y-972;const c=Math.cos(-.5),s=Math.sin(-.5);const u=a*c-b*s,v=a*s+b*c;let f=Math.atan2(v,u);if(f<0)f+=2*Math.PI;return Math.hypot(u,v)<rr[Math.floor(f/2/Math.PI*n)%n]*sc};
const H0=672,H1=2442000,T0=9.6,D=13.0;const ship=[595,927];
const sm=k=>k*k*(3-2*k);
console.log('ship inside',inside(...ship));
const st=(t)=>{const s=sm(Math.min(1,Math.max(0,(t-T0)/D)));const h=H0*(H1/H0)**s;const z=H1/h;const on=(X,Y)=>inside(ship[0]+(X-ship[0])/z,ship[1]+(Y-ship[1])/z);let w=0,c=0,cw=0,cc=0;for(let X=0;X<=1080;X+=20)for(let Y=0;Y<=1920;Y+=20){w++;c+=on(X,Y)}for(let X=90;X<=750;X+=20)for(let Y=1270;Y<=1480;Y+=20){cw++;cc+=on(X,Y)}return [t.toFixed(1),'s',s.toFixed(2),'km wide',(0.4095*h/1000).toFixed(1),'white',(c/w).toFixed(2),'under cap',(cc/cw).toFixed(2),'ship px',(150/(0.4095*h)*1080).toFixed(1)].join(' ')};
for(let t=10;t<=23.4;t+=.5)console.log(st(t));
// frame-one geometry
const f=960/Math.tan(20*Math.PI/180),p=Math.atan(260/f);
const g=(X,Y,h)=>{const a=Math.atan((Y-960)/f)+p;const gr=h/Math.tan(a);const dep=gr*Math.cos(p)+h*Math.sin(p);return [((X-540)/f*dep).toFixed(0),gr.toFixed(0),dep.toFixed(0)]};
console.log('pitch',p*180/Math.PI,'edge L',g(0,1124,130),'edge R',g(1080,1253,130),'bow',g(760,1215,130),'old',g(0,985,200),g(1080,1345,200),'px of 150m',150*f/g(760,1215,130)[2]);
