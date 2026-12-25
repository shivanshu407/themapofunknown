import fs from 'fs';
const brief=fs.readFileSync('research/BRIEF.md','utf8');
const ids={};for(const l of brief.split('## All question ids')[1].split('##')[0].trim().split('\n')){const [f,r]=l.split(': ');r.split(', ').forEach(i=>ids[i.trim()]=f)}
const wc=s=>(s||'').trim().split(/\s+/).filter(Boolean).length;let bad=0;const e=(i,m)=>{bad++;console.log(`${i}: ${m}`)};
const range=(i,k,s,a,b)=>{const n=wc(s);if(n<a||n>b)e(i,`${k} has ${n} words, wants ${a}-${b}`)};
const url=(i,u)=>{if(!/^https:\/\/\S+$/.test(u||''))e(i,`bad url ${u}`)};
for(const f of process.argv.slice(2)){const d=JSON.parse(fs.readFileSync(f,'utf8'));
for(const q of d.questions){const i=q.id;if(ids[i]!==q.field)e(i,`unknown id or field ${q.field}`);
if(!q.name||q.name.length>22)e(i,'name length');range(i,'question',q.question,3,14);
if(!['open','disputed','framing','claimed'].includes(q.status))e(i,'status');
if(!Number.isInteger(q.asked?.year)||typeof q.asked?.approx!=='boolean'||!q.asked?.who||q.asked.who.length>90)e(i,'asked');
range(i,'scene',q.scene,30,62);range(i,'known',q.known,55,98);range(i,'unknown',q.unknown,45,88);range(i,'settle',q.settle,15,47);
if(!(q.ideas?.length>=2&&q.ideas.length<=4))e(i,'ideas count');(q.ideas||[]).forEach(x=>{if(!/^[a-z0-9-]+$/.test(x.id||'')||!x.name)e(i,'idea id/name');range(i,`idea ${x.id}`,x.text,12,47)});
if(q.next){if(!q.next.when||!q.next.what)e(i,'next');url(i,q.next.url)}
if(!(q.working?.length>=2&&q.working.length<=3))e(i,'working count');(q.working||[]).forEach(x=>{url(i,x.url);if(!x.who||wc(x.what)>20)e(i,'working item')});
(q.help||[]).forEach(x=>{url(i,x.url)});if((q.help||[]).length>2)e(i,'help count');
if(!(q.sources?.length>=3&&q.sources.length<=5))e(i,'sources count');(q.sources||[]).forEach(x=>{url(i,x.url);if(!x.title||!x.by||!Number.isInteger(x.year))e(i,'source item')});
if(!(q.doors?.length>=3&&q.doors.length<=5))e(i,'doors count');let cross=false;(q.doors||[]).forEach(x=>{if(!ids[x.to]||x.to===i)e(i,`door to ${x.to}`);if(ids[x.to]!==q.field)cross=true;range(i,`door ${x.to}`,x.why,15,48);if(/this question|this mystery/i.test(x.why))e(i,`door ${x.to} says "this question"`)});if(!cross)console.log(`${i}: note, no door to another field`);
const all=JSON.stringify(q);if(/—/.test(all))e(i,'em dash');if(/[!]/.test([q.scene,q.known,q.unknown,q.settle].join(' ')))e(i,'exclamation mark');if(/remains unknown|mind-blowing|fascinating|delve|tapestry/i.test(all))e(i,'banned phrase');
if(!/^2026-12-\d\d$/.test(q.checked||''))e(i,'checked')}
for(const a of d.answered||[]){if(!a.id||!a.name||!Number.isInteger(a.asked)||!Number.isInteger(a.answered))e(a.id,'answered fields');range(a.id,'how',a.how,30,62);url(a.id,a.url)}
console.log(f,d.questions.length,'questions',(d.answered||[]).length,'answered',bad?`${bad} problems`:'OK')}
