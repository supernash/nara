let importPdf;
export async function openPdf(source){
  const pdf=await (importPdf??=import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.mjs').catch(e=>{importPdf=null;throw e}));
  pdf.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.mjs';
  return pdf.getDocument({data:new Uint8Array(source instanceof ArrayBuffer?source.slice(0):source),isEvalSupported:false}).promise;
}
// Visual line endings never stop narration. Keep source offsets for PDF highlight.
const titleAbbreviations=new Set(['dr','dra','drs','prof','ir','mr','mrs','ms','sr','jr','st']);
const contextualAbbreviations=new Set(['no','hlm','jl','rt','rw','vol','ed','dll','dsb','dst']);
const closingPunctuation=/["'”’»)\]}]/u;
const whiteSpace=/\s/u;
const digit=/\p{Nd}/u;
const isLetter=/\p{L}/u;
export function splitSentences(text,lang='id'){
  const out=[];
  let begin=0;
  function add(from,to,spokenEnd){
    while(from<to&&whiteSpace.test(text[from]))from++;
    while(to>from&&whiteSpace.test(text[to-1]))to--;
    if(from>=to||!(/[\p{L}\p{N}]/u.test(text.slice(from,to))))return;
    const body=text.slice(from,to).replace(/[\s\u00ad]+/gu,' ').trim();
    // Keep the pause cue for TTS, but do not highlight the final punctuation.
    const cue=(spokenEnd>to?text.slice(to,spokenEnd).match(/[.!?…]+/u)?.[0]:'')||'';
    out.push({text:body,spokenText:body+cue,start:from,end:to});
  }
  for(let i=0;i<text.length;i++){
    const mark=text[i];
    if(!'.!?…'.includes(mark))continue;
    if(mark==='.'&&digit.test(text[i-1]||'')&&digit.test(text[i+1]||''))continue;
    let after=i+1;
    while(after<text.length&&'.!?…'.includes(text[after]))after++;
    let tail=after;
    while(tail<text.length&&closingPunctuation.test(text[tail]))tail++;
    const following=text.slice(tail).trimStart()[0]||'';
    if(mark==='.'&&after===i+1){
      const previous=text.slice(Math.max(begin,i-24),i).match(/[\p{L}]+$/u)?.[0]||'';
      const nextImmediate=text[i+1]||'';
      // Internal dots in tokens such as email, URLs and initial groups.
      if(isLetter.test(text[i-1]||'')&&isLetter.test(nextImmediate))continue;
      if(following&&(titleAbbreviations.has(previous.toLowerCase())||
          (contextualAbbreviations.has(previous.toLowerCase())&&(digit.test(following)||/^\p{Ll}$/u.test(following)))||
          (/^\p{Lu}$/u.test(previous)&&/^\p{Lu}$/u.test(following))))continue;
    }
    add(begin,i,after);
    begin=tail;
    i=tail-1;
  }
  add(begin,text.length,text.length);
  return out;
}
export function pdfText(items,v){
  let text='';const runs=[];
  let lineBreak=false;
  for(const it of items){
    if(typeof it.str!=='string')continue;
    if(it.str){
      const first=it.str[0],last=text.at(-1);
      const joinsPunctuation=/[.,!?…:;%\)\]”’]/u.test(first);
      const opensPunctuation=last&&/[(\[“]/u.test(last);
      const decimalContinuation=last==='.'&&digit.test(text.at(-2)||'')&&digit.test(first)&&!lineBreak;
      const wrapsHyphen=lineBreak&&last==='-'&&isLetter.test(first);
      if(last&&!whiteSpace.test(last)&&!whiteSpace.test(first)&&!joinsPunctuation&&!opensPunctuation&&!decimalContinuation&&!wrapsHyphen)text+=' ';
      const start=text.length;text+=it.str;
      if(it.str.trim()&&it.width>0){
        const [a,b,c,d,x,y]=it.transform;
        const angle=Math.atan2(b,a);
        const h=Math.max(it.height||Math.hypot(c,d),1);
        const ux=Math.cos(angle),uy=Math.sin(angle);
        const point=(i,j)=>v.convertToViewportPoint(x+i*ux-j*uy,y+i*uy+j*ux);
        const q=[point(0,-h*.19),point(it.width,-h*.19),point(0,h*.87),point(it.width,h*.87)];
        runs.push({start,end:text.length,q});
      }
    }
    lineBreak=it.hasEOL||(!it.str&&lineBreak);
  }
  return {text,runs,w:v.width,h:v.height};
}
export function pdfBoxes(data,s){
  return data.runs.filter(r=>r.end>s.start&&r.start<s.end).map(r=>{
    const n=r.end-r.start;
    const f=Math.max(0,(s.start-r.start)/n),g=Math.min(1,(s.end-r.start)/n);
    const lerp=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t);
    const q=[lerp(r.q[0],r.q[1],f),lerp(r.q[0],r.q[1],g),lerp(r.q[2],r.q[3],f),lerp(r.q[2],r.q[3],g)];
    const xs=q.map(p=>p[0]),ys=q.map(p=>p[1]);
    return {left:100*Math.min(...xs)/data.w,top:100*Math.min(...ys)/data.h,width:100*(Math.max(...xs)-Math.min(...xs))/data.w,height:100*(Math.max(...ys)-Math.min(...ys))/data.h};
  });
}
