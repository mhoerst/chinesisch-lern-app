// Ergänzt tools/comps.json um Bausteine für die neuen HSK-4-Zeichen (Make Me a Hanzi dictionary.txt, LGPL).
import fs from 'fs'; import {pinyin} from 'pinyin-pro';
const dict={}; for(const l of fs.readFileSync(process.argv[2],'utf8').split('\n').filter(Boolean)){const o=JSON.parse(l);dict[o.character]=o;}
const comps=JSON.parse(fs.readFileSync('tools/comps.json','utf8'));
const vocab=['a','b','c'].map(x=>fs.readFileSync('tools/vocab4'+x+'.txt','utf8')).join('\n').split('\n').filter(l=>l&&l[0]!=='#').map(l=>l.split('|')[0]);
let added=0; for(const k in comps) comps[k].c=comps[k].c.map(x=>[x[0],typeof x[1]==='string'?x[1]:'']);
for(const c of new Set(vocab.flatMap(h=>[...h]))){ if(comps[c]) continue; const d=dict[c]; if(!d) continue;
  const parts=[...(d.decomposition||'')].filter(x=>!/[\u2FF0-\u2FFB？?]/.test(x));
  comps[c]={r:d.radical||'',c:parts.map(p=>{const py=pinyin(p,{toneType:'symbol',v:true});return [p,/[\u4e00-\u9fff]/.test(p)&&py&&py!==p?py:'']})}; added++; }
fs.writeFileSync('tools/comps.json',JSON.stringify(comps)); console.log('comps added',added,'total',Object.keys(comps).length);
