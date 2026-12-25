const { live } = require('/mnt/project-files/videos/kit/film.cjs');
(async()=>{
 const css='#panel-scroll .measure{padding-right:48px!important}';
 await live({out:'/tmp/marg/site/t2.mp4',width:400,css},async s=>{ const p=s.page;
  const slide=(i,v)=>p.evaluate(([i,v])=>{const e=document.querySelectorAll('.xp input[type=range]')[i];e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));},[i,v]);
  const at=(y)=>p.evaluate((y)=>{document.querySelector('#panel-scroll').scrollTop=y},y);
  const shot=async(n)=>{await p.clock.runFor(700);await p.evaluate(()=>{for(const a of document.getAnimations())try{a.finish()}catch(e){}});await p.screenshot({path:`/tmp/marg/site/q_${n}.png`});console.log(n,await p.evaluate(()=>{const r=document.querySelector('.xp canvas').getBoundingClientRect();return [document.querySelector('#panel-scroll').scrollTop,r.left,r.top,r.width,r.height, document.querySelector('.xp-result').innerText,...[...document.querySelectorAll('.xp input[type=range]')].map(e=>JSON.stringify(e.getBoundingClientRect()))].join(' | ')}))};
  await s.open('dark-matter'); await p.clock.runFor(6000); await at(300); await p.clock.runFor(1500);
  await at(963); await shot('D19'); await slide(0,95); await shot('D95'); await slide(0,19); await at(1033); await p.evaluate(()=>document.querySelector('.xp-switch').click()); await p.clock.runFor(1500); await shot('E188');
  await at(1501); await shot('G0'); await at(2849); await shot('G1'); await at(2974); await shot('G2'); await at(3210); await shot('G3'); await at(3445); await shot('G4'); await at(3496); await shot('G5');
 });
})();
