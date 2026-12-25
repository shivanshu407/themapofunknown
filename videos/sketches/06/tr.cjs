const { chromium } = require('playwright'); const fs=require('fs'); const d=JSON.parse(fs.readFileSync('/tmp/marg/site/dots.json'));
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
const dots=(k,c,r)=>d.map(q=>`<circle cx=${q[k]} cy=${q[k+1]} r=${r} ${c} />`).join('');
fs.writeFileSync('/tmp/marg/site/tr.html',`<body style="margin:0"><svg width=1080 height=1920 style="position:absolute">
<image href="b.jpg" width=1080 height=1920 opacity=.55 />${dots(0,'fill="#f6f1e2"',7)}</svg>`); await p.goto('file:///tmp/marg/site/tr.html'); await p.screenshot({path:'tr1.png'});
fs.writeFileSync('/tmp/marg/site/tr.html',`<body style="margin:0"><svg width=1080 height=1920 style="position:absolute"><image href="q_D19.png" width=1080 height=1920 /><rect y=146 width=1080 height=264 fill="#071b31" />${dots(2,'fill="none" stroke="#c2186b" stroke-width=2',13)}</svg>`); await p.goto('file:///tmp/marg/site/tr.html'); await p.screenshot({path:'tr2.png'});
await b.close()})()
