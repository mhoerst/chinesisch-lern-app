const M={a:'āáǎàa',e:'ēéěèe',i:'īíǐìi',o:'ōóǒòo',u:'ūúǔùu',v:'ǖǘǚǜü'};
export function mark(syl){ // "nv3" -> {py:"nǚ",tone:3}
  const m=syl.match(/^([a-züv]+?)([1-5])$/i); if(!m) throw new Error('bad syllable '+syl);
  let s=m[1].toLowerCase().replace('ü','v'), t=+m[2];
  let idx=s.search(/[ae]/); if(idx<0){ idx=s.indexOf('ou')>=0? s.indexOf('o'):-1; }
  if(idx<0){ for(let i=s.length-1;i>=0;i--) if(M[s[i]]){idx=i;break;} }
  let out=''; for(let i=0;i<s.length;i++){ out+= i===idx? M[s[i]][t-1] : (s[i]==='v'?'ü':s[i]); }
  if(/^[a-z]/.test(m[1])&&m[1][0]===m[1][0].toUpperCase()) out=out[0].toUpperCase()+out.slice(1);
  return {py:out,tone:t};
}
