// new frame one: ship L=600, bow 760,1215, edge from (0,1124) to (1080,1253)
const EA=1124, EB=1253;
function A2(t,o={}){x.fillStyle='#04070a';x.fillRect(0,0,1080,1920);const H=700,k=Math.min(1,Math.max(0,(t-.35)/1.25)),e=k*k*(3-2*k);
 const a=EA+e*1500,b=EB+e*1500;const g=x.createLinearGradient(0,H,0,1920);g.addColorStop(0,'#cfdcdc');g.addColorStop(.12,'#eef5f3');g.addColorStop(1,'#ffffff');
 x.beginPath();x.moveTo(0,H);x.lineTo(1080,H);x.lineTo(1080,b);for(let i=60;i>=0;i--){const u=i/60;x.lineTo(u*1080,a+(b-a)*u+Math.sin(u*37)*5+Math.sin(u*91+1)*3)}x.closePath();x.fillStyle=g;x.fill();
 const s=x.createLinearGradient(0,H-90,0,H);s.addColorStop(0,'rgba(207,220,220,0)');s.addColorStop(1,'rgba(207,220,220,.35)');x.fillStyle=s;x.fillRect(0,H-90,1080,90);
 if(!o.noship){const X=760,L=600,Y=1215;x.strokeStyle=k<.5?'rgba(150,170,175,.55)':'rgba(120,140,145,.5)';x.lineWidth=5;for(const d of[12,44,84]){x.beginPath();x.moveTo(X-L*.97,Y+5);x.quadraticCurveTo(X-L-80,Y+d*.6,-20,Y+d*1.3);x.stroke()}
 const m=hull(X,Y,L);const r=x.createRadialGradient(...m,0,...m,95);r.addColorStop(0,'rgba(255,217,160,1)');r.addColorStop(.12,'rgba(255,217,160,.85)');r.addColorStop(.3,'rgba(255,200,130,.25)');r.addColorStop(1,'rgba(255,200,130,0)');x.fillStyle=r;x.fillRect(m[0]-100,m[1]-100,200,200);document.title=m.join()}
 x.textAlign='left';x.font='500 72px AS';x.fillStyle='#f2f7f6';(o.cap||['This is the middle','of the night.']).forEach((c,i)=>x.fillText(c,90,400+i*80));
 x.fillStyle='#10212b';x.font='500 60px AS';(o.lab||[]).forEach((c,i)=>x.fillText(c,90,800+i*72));
 if(o.blank){x.fillRect(90+x.measureText('Research ship: ').width,806,430,5)}
 if(o.url){x.fillStyle='#f2f7f6';x.font='500 62px AS';x.fillText('themapofunknown.vercel.app',90,1430);document.title=x.measureText('themapofunknown.vercel.app').width}
}
async function B2(){await B();x.textAlign='left';x.fillStyle='rgba(220,232,230,.9)';x.font='500 54px AS';
 x.fillRect(605,1080,108,4);x.fillRect(605,1070,3,24);x.fillRect(711,1070,3,24);x.fillText('100 km',735,1098);
 x.fillText('Area to scale.',420,1200);x.fillText('Shape and place invented.',420,1262);
 x.fillStyle='#fff';x.font='500 64px AS';x.fillText('It covered about fifteen',90,1380);x.fillText('thousand square kilometres',90,1456)}
