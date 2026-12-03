import fs from 'fs'; import {pinyin} from 'pinyin-pro'; import {mark} from './pinyinlib.mjs';
function pyArr(zh){const out=[];for(const part of zh.match(/[\u4e00-\u9fff]+|[^\u4e00-\u9fff]+/g)){if(/^[\u4e00-\u9fff]/.test(part)){const a=pinyin(part,{type:'array',toneType:'symbol',v:true,toneSandhi:false});[...part].forEach((c,k)=>out.push(c==='得'?'de':c==='儿'?'ér':a[k]));}else [...part].forEach(()=>out.push(''));}const cs=[...zh];cs.forEach((c,k)=>{if(c==='儿'&&!(cs[k+1]==='子'||cs[k-1]==='女'))out[k]='r';});return out;}
// Korrekturen für Mehrdeutigkeiten, die pinyin-pro im Satzkontext falsch liest: [Satz, Zeichenindex, Lesung]
const PYFIX=[['他教我们数学。',1,'jiāo'],['他高兴地说：“谢谢！”',3,'de'],['他高兴地说谢谢',3,'de'],['你长得像你爸爸。',1,'zhǎng']];
const _pyArr=pyArr; const pyArr2=zh=>{const a=_pyArr(zh);for(const [z,i,r] of PYFIX) if(z===zh) a[i]=r;return a;};
const FILES=['vocab.txt','vocab-add12.txt','vocab3a.txt','vocab4a.txt','vocab4b.txt','vocab4c.txt'];
const LEVEL_FIX={火车站:1,零:1,日:1,说话:1,宾馆:3,面条:3,铅笔:3,虽然:3,为什么:3}; // HSK-2.0-Liste (2 Quellen) weicht von der alten Einordnung ab
const REF=JSON.parse(fs.readFileSync('tools/hsk-ref.json','utf8')); const refSet=new Set(REF.words.map(w=>w.h));
let level=0; const words=[]; const problems=[];
for(const f of FILES) for(const l of fs.readFileSync('tools/'+f,'utf8').split('\n').filter(Boolean)){ if(l[0]==='#'){level=+l.slice(1);continue;}
  const [zh,py,de,ex,exde]=l.split('|'); const syl=py.split(' ').map(mark);
  const lvl=LEVEL_FIX[zh]??level; const extra=lvl<4&&!refSet.has(zh);
  if([...zh].length!==syl.length) problems.push('len '+zh);
  if(!ex.includes(zh.replace(/儿$/,'')) && !['打电话'].includes(zh)) problems.push('ex lacks '+zh);
  // cross-check against pinyin-pro (tone-number form, ignoring neutral tone & sandhi differences)
  const ref=pinyin(zh,{type:'array',toneType:'num',v:true,toneSandhi:false}).map(s=>s.replace('ü','v'));
  const mine=py.split(' ').map(s=>s.toLowerCase());
  const diff=ref.map((r,i)=>[r,mine[i]]).filter(([r,m])=>{ if(!/\d$/.test(r)) r+='5'; return r!==m && !(m.endsWith('5')&&r.slice(0,-1)===m.slice(0,-1)) && !(r.endsWith('5')&&r.slice(0,-1)===m.slice(0,-1)) });
  if(diff.length) problems.push('pinyin-pro differs '+zh+' '+JSON.stringify(diff));
  const exPy=pyArr2(ex); if(exPy.length!==[...ex].length) problems.push('pylen '+ex);
  words.push({id:words.length+1,h:zh,s:syl,de,ex,exPy,exDe:exde,lvl,...(extra?{extra:1}:{})});
}
console.log(problems.join('\n')||'no problems'); 
const chars=[...new Set(words.flatMap(w=>[...w.h]))];
const strokes={}; let missing=[];
for(const c of chars){ const p='node_modules/hanzi-writer-data/'+c+'.json'; if(fs.existsSync(p)) strokes[c]=JSON.parse(fs.readFileSync(p,'utf8')); else missing.push(c);}
console.log('words',words.length,'chars',chars.length,'missing strokes',missing.join(''));
fs.writeFileSync('site/data/vocab.js','export const VOCAB='+JSON.stringify(words)+';\nexport const CHARS='+JSON.stringify(chars)+';\n');
fs.writeFileSync('site/data/strokes.json',JSON.stringify(strokes));
fs.copyFileSync('node_modules/hanzi-writer/dist/hanzi-writer.min.js','site/vendor/hanzi-writer.min.js');
fs.copyFileSync('node_modules/hanzi-writer-data/ARPHICPL.TXT','site/vendor/hanzi-writer-data-ARPHICPL.txt');
const G4=(await import('./grammar4.mjs')).default; const gr=[...JSON.parse(fs.readFileSync('tools/grammar.json','utf8')),...G4].map((g,i)=>({id:i+1,...g,ex:g.ex.map(([zh,de])=>({zh,py:pyArr2(zh),de}))}));
fs.writeFileSync('site/data/grammar.js','export const GRAMMAR='+JSON.stringify(gr)+';\n');
console.log('grammar',gr.length); gr.forEach(g=>g.ex.forEach(e=>{if(e.py.length!==[...e.zh].length)console.log('LEN',e.zh)}));
// ---- Satzbau-Übungen ----
const drills=fs.readFileSync('tools/drills.txt','utf8').split('\n').filter(l=>l&&l[0]!=='#').map((l,i)=>{const [lvl,toks,de,tag]=l.split('|');const t=toks.split(' ');const zh=t.join('');return {id:i+1,lvl:+lvl,t,zh,py:pyArr2(zh),de,tag};});
fs.writeFileSync('site/data/drills.js','export const DRILLS='+JSON.stringify(drills)+';\n');
console.log('drills',drills.length);
// ---- Merkhilfen: Bausteine je Zeichen (Make Me a Hanzi dictionary.txt) ----
fs.writeFileSync('site/data/comps.js','export const COMPS='+fs.readFileSync('tools/comps.json','utf8')+';\n');
// ---- Gegenprüfung Pinyin gegen Referenzliste (nur Hinweis; Test erzwingt Abgleich) ----
const strip=s=>s.toLowerCase().replace(/[āáǎà]/g,'a').replace(/[ēéěè]/g,'e').replace(/[īíǐì]/g,'i').replace(/[ōóǒò]/g,'o').replace(/[ūúǔù]/g,'u').replace(/[ǖǘǚǜü]/g,'v').replace(/\s+/g,'');
let rd=0; for(const r of REF.words){const w=words.find(x=>x.h===r.h); if(w&&strip(w.s.map(x=>x.py).join(''))!==strip(r.py)){rd++;console.log('REF pinyin base differs',r.h,r.py,w.s.map(x=>x.py).join(' '));}}
console.log('ref pinyin base diffs',rd);
