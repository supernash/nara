const TITLE = {
  id:{Mr:'mister',Mrs:'misis',Ms:'miz'},
  en:{Mr:'mister',Mrs:'missus',Ms:'miz'}
};
const LETTERS={
  id:{A:'a',C:'se',D:'de',I:'i',M:'em',N:'en',R:'er',T:'te'},
  en:{A:'ay',C:'see',D:'dee',I:'eye',M:'em',N:'en',R:'ar',T:'tee'}
};
const esc=s=>s.replace(/[.*+?^{}$()|[\]\\]/g,'\\$&');
export function parsePronunciation(input=''){
  const map=new Map(),lines=input.split(/\r?\n/u);
  if(lines.length>100)throw Error('Maksimal 100 baris pelafalan.');
  for(const [i,entry] of lines.entries()){
    const line=entry.trim();if(!line||line.startsWith('#'))continue;
    const eq=line.indexOf('=');
    if(eq<1)throw Error('Gunakan istilah = pelafalan pada baris '+(i+1)+'.');
    const from=line.slice(0,eq).trim(),to=line.slice(eq+1).trim();
    if(!from||!to||from.length>80||to.length>140)throw Error('Istilah atau pelafalan tidak valid pada baris '+(i+1)+'.');
    map.set(from,to);
  }
  return map;
}
export function normalizeSpoken(text,lang='id',custom=new Map()){
  const locale=lang.toLowerCase().startsWith('en')?'en':'id';
  const keys=Array.from(custom.keys()).sort((a,b)=>b.length-a.length),branches=[];
  if(keys.length)branches.push('(?<custom>'+keys.map(esc).join('|')+')');
  branches.push(/(?<title>Mrs|Mr|Ms)\.?(?=\s+\p{Lu})/u.source);
  branches.push('(?<initial>MRI|DNA|MR|CT)');
  const rule=new RegExp(/(?<![\p{L}\p{N}_])/u.source+'(?:'+branches.join('|')+')'+/(?![\p{L}\p{N}_])/u.source,'gu');
  return text.replace(rule,(match,...args)=>{
    const {custom:term,title,initial}=args.at(-1);
    if(term!==undefined)return custom.get(term);
    if(title!==undefined)return TITLE[locale][title];
    if(initial!==undefined)return Array.from(initial,k=>LETTERS[locale][k]||k).join(' ');
    return match;
  });
}
