const { chromium } = require('playwright'); const fs = require('fs'); const D = '/home/user/themapofunknown/node_modules/';
const u = (f) => `url(data:font/woff2;base64,${fs.readFileSync(f).toString('base64')})`;
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
await p.setContent(`<style>@font-face{font-family:AL;font-weight:400 900;src:${u(D + '@fontsource-variable/alegreya/files/alegreya-latin-wght-normal.woff2')}}@font-face{font-family:AS;font-weight:700;src:${u(D + '@fontsource/alegreya-sans/files/alegreya-sans-latin-700-normal.woff2')}}
body{margin:0;width:1080px;height:1920px;background:url(data:image/png;base64,${fs.readFileSync('j_8sea3.png').toString('base64')}) 0 0/1080px 1920px;position:relative;color:#eaf6f5}
.sh{position:absolute;inset:0;background:linear-gradient(transparent 700px,rgba(7,27,49,.62) 900px,rgba(7,27,49,.62) 1520px,rgba(7,27,49,.3))}p{position:absolute;left:60px;margin:0;width:890px}</style>
<div class=sh></div><p style="top:880px;font:600 84px/94px AL">Every loop you can<br>draw has one.</p><p style="top:1105px;font:600 84px/94px AL;color:#ff8abb">The one that might not,<br>no pen can draw.</p><p id=ad style="top:1400px;font:700 66px/80px AS;width:auto">themapofunknown.vercel.app</p>`);
await p.evaluate(() => document.fonts.ready); console.log(await p.evaluate(() => document.getElementById('ad').getBoundingClientRect().right)); await p.screenshot({ path: 'end.png' }); await b.close(); })();
