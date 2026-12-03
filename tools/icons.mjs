import {chromium} from 'playwright'; import fs from 'fs';
const b=await chromium.launch(); const svg=fs.readFileSync('site/icons/icon.svg','utf8');
for(const [n,sz] of [['icon-192',192],['icon-512',512],['apple-touch-icon',180]]){
 const p=await b.newPage({viewport:{width:sz,height:sz}}); await p.setContent(`<body style="margin:0">${svg.replace('<svg ',`<svg width="${sz}" height="${sz}" `)}</body>`); await p.screenshot({path:`site/icons/${n}.png`}); await p.close();}
await b.close();
