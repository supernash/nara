let importPdf;
export async function openPdf(source){
  const pdf=await (importPdf??=import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.mjs').catch(e=>{importPdf=null;throw e}));
  pdf.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.mjs';
  return pdf.getDocument({data:new Uint8Array(source instanceof ArrayBuffer?source.slice(0):source),isEvalSupported:false}).promise;
}
export function splitSentences(text,lang='id'){
  const raw=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter(lang,{granularity:'sentence'}).segment(text)].map(x=>({text:x.segment,start:x.index})):
    Array.from(text.matchAll(/[^.!?]+[.!?]*\s*|[.!?]+/g),x=>({text:x[0],start:x.index}));
  const joined=[];
  for(const s of raw){
    const last=joined.at(-1);
    if(last&&/\b(?:Dr|dr|Prof|No|hlm|Mr|Mrs|Ms|St)\.\s*$/i.test(last.text))last.text+=s.text;
    else if(s.text.trim())joined.push(s);
  }
  return joined.map(s=>({...s,end:s.start+s.text.length}));
}
export function pdfText(items,v){
  let text='';const runs=[];
  for(const it of items){
    if(typeof it.str!=='string')continue;
    if(it.str){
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
    if(it.hasEOL||it.str&&!/\s$/.test(it.str))text+=' ';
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
