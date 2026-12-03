import fs from 'fs'; import {pinyin} from 'pinyin-pro'; import {mark} from './pinyinlib.mjs';
function pyArr(zh){const out=[];for(const part of zh.match(/[\u4e00-\u9fff]+|[^\u4e00-\u9fff]+/g)){if(/^[\u4e00-\u9fff]/.test(part)){const a=pinyin(part,{type:'array',toneType:'symbol',v:true,toneSandhi:false});[...part].forEach((c,k)=>out.push(c==='得'?'de':c==='儿'?'ér':a[k]));}else [...part].forEach(()=>out.push(''));}const cs=[...zh];cs.forEach((c,k)=>{if(c==='儿'&&!(cs[k+1]==='子'||cs[k-1]==='女'))out[k]='r';});return out;}
const lines=fs.readFileSync('tools/vocab.txt','utf8').split('\n').filter(Boolean);
let level=0; const words=[]; const problems=[];
for(const l of lines){ if(l[0]==='#'){level=+l.slice(1);continue;}
  const [zh,py,de,ex,exde]=l.split('|'); const syl=py.split(' ').map(mark);
  if([...zh].length!==syl.length) problems.push('len '+zh);
  if(!ex.includes(zh.replace(/儿$/,'')) && !['打电话'].includes(zh)) problems.push('ex lacks '+zh);
  // cross-check against pinyin-pro (tone-number form, ignoring neutral tone & sandhi differences)
  const ref=pinyin(zh,{type:'array',toneType:'num',v:true,toneSandhi:false}).map(s=>s.replace('ü','v'));
  const mine=py.split(' ').map(s=>s.toLowerCase());
  const diff=ref.map((r,i)=>[r,mine[i]]).filter(([r,m])=>{ if(!/\d$/.test(r)) r+='5'; return r!==m && !(m.endsWith('5')&&r.slice(0,-1)===m.slice(0,-1)) && !(r.endsWith('5')&&r.slice(0,-1)===m.slice(0,-1)) });
  if(diff.length) problems.push('pinyin-pro differs '+zh+' '+JSON.stringify(diff));
  const exPy=pyArr(ex); if(exPy.length!==[...ex].length) problems.push('pylen '+ex);
  words.push({id:words.length+1,h:zh,s:syl,de,ex,exPy,exDe:exde,lvl:level});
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
const gr=JSON.parse(fs.readFileSync('tools/grammar.json','utf8')).map((g,i)=>({id:i+1,...g,ex:g.ex.map(([zh,de])=>({zh,py:pyArr(zh),de}))}));
fs.writeFileSync('site/data/grammar.js','export const GRAMMAR='+JSON.stringify(gr)+';\n');
console.log('grammar',gr.length); gr.forEach(g=>g.ex.forEach(e=>{if(e.py.length!==[...e.zh].length)console.log('LEN',e.zh)}));
