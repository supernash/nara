import {openPdf,pdfText,splitSentences,pdfBoxes} from "./pdf-reader.mjs?v=6";
const $=id=>document.getElementById(id);let book=null,index=0,token=0,playing=false,activeSentence=-1,timer=null,voices=[], pdfTask=null, pdfId=null, pdfPage=null, pdfRender=null, pendingAudioPage=null, viewStamp=0, segments=[], paused=false;const synth=window.speechSynthesis;
const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('nara',1);r.onupgradeneeded=()=>r.result.createObjectStore('books',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
function store(method,arg){return new Promise((resolve,reject)=>{const tx=db.transaction('books',method==='getAll'?'readonly':'readwrite');const r=tx.objectStore('books')[method](arg);tx.oncomplete=()=>resolve(r.result);tx.onerror=()=>reject(tx.error)})}
function status(s){$('status').textContent=s}function save(){if(book)store('put',book).catch(e=>status(e.message))}
function chunks(text){const paras=text.replace(/\r/g,'').split(/\n[\t ]*\n+/).map(p=>p.replace(/[\t ]+/g,' ').trim()).filter(Boolean);const out=[];for(const para of paras){if(para.length<=1800){out.push(para);continue}const sentences=para.match(/[^.!?]+[.!?]+[”’”')\]]*|[^.!?]+$/g)||[para];let part='';for(const sentence of sentences){if(part&&part.length+sentence.length>1800){out.push(part.trim());part=''}part+=sentence}if(part.trim())out.push(part.trim())}return out}
async function parse(file){const ext=file.name.split('.').pop().toLowerCase();if(ext==='txt')return chunks(await file.text());if(ext==='epub'){const {default:JSZip}=await import('https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm');const zip=await JSZip.loadAsync(await file.arrayBuffer());const xml=async path=>new DOMParser().parseFromString(await zip.file(path).async('string'),'application/xml');const container=await xml('META-INF/container.xml');const path=container.getElementsByTagNameNS('*','rootfile')[0].getAttribute('full-path');const opf=await xml(path);const manifest=new Map([...opf.getElementsByTagNameNS('*','item')].map(x=>[x.getAttribute('id'),x.getAttribute('href')]));const pages=[];for(const ref of opf.getElementsByTagNameNS('*','itemref')){const href=manifest.get(ref.getAttribute('idref'));if(!href)continue;const entry=decodeURIComponent(new URL(href,'https://local.invalid/'+path).pathname.slice(1));if(!zip.file(entry))continue;const html=new DOMParser().parseFromString(await zip.file(entry).async('string'),'text/html');html.querySelectorAll('script,style').forEach(x=>x.remove());const blocks=[...html.body.querySelectorAll('h1,h2,h3,p,li,blockquote')].map(x=>x.textContent.trim()).filter(Boolean);pages.push(...chunks(blocks.length?blocks.join('\n\n'):html.body.textContent))}return pages}throw Error('Format tidak didukung')}
async function library(){const root=$('library');root.replaceChildren();for(const b of await store('getAll')){if(!b.title.toLowerCase().includes($('search').value.toLowerCase()))continue;const row=document.createElement('div'),open=document.createElement('button'),del=document.createElement('button');const cover=document.createElement('span');cover.className='cover';cover.textContent=b.title.slice(0,2).toUpperCase();const label=document.createElement('span');label.textContent=b.title+' · '+Math.round(((b.position||0)+1)/b.pages.length*100)+'%';open.append(cover,label);open.onclick=()=>{stop();book=b;index=b.position||0;setLayout(!!b.originalPdf);render();document.body.classList.remove('library-open')};del.textContent='×';del.setAttribute('aria-label','Hapus '+b.title);del.onclick=async()=>{if(!confirm('Hapus buku ini?'))return;if(book?.id===b.id){stop();book=null;render()}await store('delete',b.id);library()};row.append(open,del);root.append(row)}}
$('file').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{status('Memproses…');const originalPdf=f.name.toLowerCase().endsWith('.pdf')?await f.arrayBuffer():null;
let pages;
if(originalPdf){const pdf=await openPdf(originalPdf);try{pages=Array(pdf.numPages).fill('')}finally{await pdf.destroy()}}
else{pages=await parse(f);if(!pages.length)throw Error('Tidak ada teks yang bisa dibaca.')}
stop();book={id:crypto.randomUUID(),title:f.name,pages,position:0,bookmark:null,
  ...(originalPdf?{originalPdf,pdfVersion:1}:{})};
index=0;await store('put',book);setLayout(!!originalPdf);render();await library();status('Buku tersimpan.')}catch(err){status(err.message)}finally{e.target.value=''}};
function setLayout(original){
  document.body.classList.toggle('pdf-original',original);
  $('reader').hidden=original;$('pdfOriginal').hidden=!original;
  $('settingsToggle').hidden=original;
  $('textSize').hidden=original;
  if(original)document.querySelector('.settings-drawer').open=false;
}
function setText(text){
  const source = text || '';
  segments = splitSentences(source, $('lang').value);
  const box=$('reader');box.replaceChildren();
  if(!segments.length){box.textContent='Halaman ini tidak memiliki teks yang bisa dibacakan.';return}
  const p=document.createElement('p');box.append(p);
  let cursor=0;
  for(const [i,s] of segments.entries()){
    p.append(document.createTextNode(source.slice(cursor,s.start)));
    const span=document.createElement('span');span.textContent=source.slice(s.start,s.end);
    span.onclick=()=>start(i);p.append(span);cursor=s.end;
  }
  p.append(document.createTextNode(source.slice(cursor)));
}
async function render(){
  const stamp=++viewStamp; pdfPage=null;segments=[];$('pdfHighlight').replaceChildren();
  pdfRender?.cancel(); $('pdfSheet').style.visibility='hidden';
  $('title').textContent=book?.title||'Baca dengan caramu.';
  $('reader').textContent=book?'Memuat halaman…':'Impor PDF, EPUB atau TXT untuk mulai membaca.';
  $('play').disabled=true;
  if(!book){setLayout(false);$('progress').textContent='';return}
  const current=book, pageIndex=index;book.position=index;save();
  const total=book.pdfVersion?book.pages.length:book.pdfTotal||book.pages.length;
  $('progress').textContent=(book.originalPdf?'Halaman ':'Bagian ')+(index+1)+' / '+total;
  $('pageLabel').textContent=String(index+1);$('pageTotal').textContent=String(total);
  $('seek').max=String(total-1);$('seek').value=String(index);
  if(!book.originalPdf){setText(book.pages[index]);$('play').disabled=!segments.length;return;}
  try{
    if(pdfId!==current.id){
      const previous=pdfTask;
      if(previous)previous.then(d=>d.destroy()).catch(()=>{});
      pdfId=current.id;pdfTask=openPdf(current.originalPdf);
      pdfTask.catch(()=>{if(pdfId===current.id){pdfId=null;pdfTask=null}});
    }
    const doc=await pdfTask;
    if(stamp!==viewStamp)return;
    if(!current.pdfVersion){
      const oldTotal=current.pages.length;
      const mapPosition=n=>Math.min(doc.numPages-1,Math.round(n*(doc.numPages-1)/Math.max(1,oldTotal-1)));
      current.pages=Array(doc.numPages).fill('');current.pdfVersion=1;
      if(current.bookmark!=null)current.bookmark=mapPosition(current.bookmark);
      index=mapPosition(pageIndex);return render();
    }
    const page=await doc.getPage(pageIndex+1);
    const tc=await page.getTextContent();
    if(stamp!==viewStamp)return;
    const base=page.getViewport({scale:1});
    const data=pdfText(tc.items,base);
    pdfPage=data;setText(data.text);
    $('play').disabled=!segments.length;
    if(!segments.length)$('voiceStatus').textContent='Halaman ini tidak memiliki teks; PDF hasil pindai memerlukan OCR.';
    else refreshVoices();
    const canvas=$('pdfSheet').querySelector('canvas');
    const viewport=page.getViewport({scale:Math.min(2.5,1500/base.width)});
    if(pdfRender)await pdfRender.promise.catch(()=>{});
    if(stamp!==viewStamp)return;
    canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
    $('pdfSheet').style.visibility='';
    pdfRender=page.render({canvasContext:canvas.getContext('2d'),viewport});
    await pdfRender.promise;
  }catch(e){
    if(stamp===viewStamp&&e.name!=='RenderingCancelledException')$('voiceStatus').textContent='PDF tidak bisa dibuka: '+e.message;
  }
}
function move(n){if(!book)return;stop();index=Math.max(0,Math.min(book.pages.length-1,index+n));render()}$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);$('mark').onclick=()=>{if(book){book.bookmark=index;save();status('Bookmark tersimpan')}};$('jump').onclick=()=>{if(book?.bookmark!=null){stop();index=book.bookmark;render()}};
function refreshVoices(){
  voices=synth?.getVoices()||[];
  const lang=$('lang').value, allowNetwork=$('mode').value==='remote';
  const matches=voices.filter(v=>v.lang.toLowerCase().split(/[-_]/)[0]===lang&&(v.localService||allowNetwork));
  const previous=$('voice').value;
  $('voice').replaceChildren();
  for(const v of matches){
    const o=document.createElement('option');o.value=v.voiceURI;
    o.textContent=v.name+(v.localService?'':' · jaringan');$('voice').append(o);
  }
  if(matches.some(v=>v.voiceURI===previous))$('voice').value=previous;
  if(!book||segments.length)$('voiceStatus').textContent=matches.length?'':'Suara tidak tersedia. Coba cek pengaturan suara perangkat.';
}
if(synth)synth.onvoiceschanged=refreshVoices;
$('lang').onchange=()=>{stop();refreshVoices();if(book)render()};
$('mode').onchange=()=>{
  stop();
  if($('mode').value==='remote'&&!confirm('Mesin suara jaringan dapat mengirim teks kalimat ke penyedia suara. Lanjutkan?'))$('mode').value='auto';
  refreshVoices();
};
refreshVoices();
function buttonState(){
  $('pause').hidden=!playing&&!paused;$('pause').textContent=paused?'Lanjutkan':'Jeda';
  $('play').hidden=playing||paused;
  $('stop').hidden=!playing&&!paused;
}
function highlight(i,scroll){
  const spans=$('reader').querySelectorAll('span');
  spans.forEach((x,k)=>x.classList.toggle('active',k===i));
  const layer=$('pdfHighlight');layer.replaceChildren();
  if(pdfPage&&segments[i])for(const box of pdfBoxes(pdfPage,segments[i])){
    const rect=document.createElement('i');
    for(const [key,value] of Object.entries(box))rect.style[key]=value+'%';
    layer.append(rect);
  }
  if(scroll&&$('follow').checked){
    const target=$('reader').hidden?layer.firstElementChild:spans[i];
    target?.scrollIntoView({block:'nearest',behavior:'smooth'});
  }
}
function stop(){
  token++;playing=false;paused=false;activeSentence=-1;
  synth?.cancel();highlight(-1);buttonState();
}
function start(i){
  if(document.hidden||!book||!segments[i])return;
  if(!synth){$('voiceStatus').textContent='Browser ini belum mendukung TTS.';return}
  refreshVoices();stop();playing=true;buttonState();speak(token,i);
}
async function speak(t,i=0){
  if(t!==token||!playing||!book)return;
  if(document.hidden){pausePlayback(true);return}
  while(i>=segments.length){
    if(index+1>=book.pages.length){stop();return}
    index++;activeSentence=0;
    const upcoming=viewStamp, pageLoad=render();
    pendingAudioPage=pageLoad;
    await pageLoad;
    if(pendingAudioPage===pageLoad)pendingAudioPage=null;
    if(t!==token||!playing||viewStamp!==upcoming+1)return;
    if($('reader').textContent.startsWith('Memuat halaman')){stop();return}
    i=0;
  }
  const v=voices.find(v=>v.voiceURI===$('voice').value);
  if(!v){stop();$('voiceStatus').textContent='Tidak ada suara cocok. Buka pengaturan Suara.';return}
  activeSentence=i;
  const u=new SpeechSynthesisUtterance(segments[i].spokenText);
  u.voice=v;u.lang=v.lang;u.rate=Number($('rate').value);u.pitch=Number($('pitch').value);
  u.onstart=()=>{if(t===token)highlight(i,true)};
  u.onend=()=>{
    if(t!==token||!playing)return;
    if(i+1>=segments.length&&index+1>=book.pages.length){stop();return}
    activeSentence=i+1;
    setTimeout(()=>speak(t,i+1),Number($('delay').value));
  };
  u.onerror=e=>{if(t===token){stop();$('voiceStatus').textContent='TTS: '+e.error}};
  synth.speak(u);
}
$('play').onclick=()=>start(0);
$('pdfSheet').onclick=e=>{
  if(!pdfPage||!segments.length)return;
  const r=$('pdfSheet').getBoundingClientRect();
  const x=100*(e.clientX-r.left)/r.width,y=100*(e.clientY-r.top)/r.height;
  const hit=segments.findIndex(s=>pdfBoxes(pdfPage,s).some(b=>x>=b.left&&x<=b.left+b.width&&y>=b.top&&y<=b.top+b.height));
  if(hit>=0)start(hit);
};
function pausePlayback(fromHidden=false){
  if(!playing)return;
  token++;playing=false;paused=true;synth?.cancel();buttonState();
  if(fromHidden)$('voiceStatus').textContent='Dijeda karena halaman tidak terlihat. Tekan Lanjutkan untuk mulai lagi.';
}
$('pause').onclick=async ()=>{
  if(!paused){pausePlayback();return}
  if(document.hidden)return;
  if(pendingAudioPage)await pendingAudioPage;
  if(document.hidden||!paused)return;
  refreshVoices();playing=true;paused=false;buttonState();speak(token,Math.max(0,activeSentence));
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)pausePlayback(true)});
window.addEventListener('pagehide',()=>pausePlayback(true));
$('stop').onclick=stop;
$('timer').onchange=()=>{clearTimeout(timer);const n=Number($('timer').value);if(n)timer=setTimeout(()=>{stop();$('timer').value='0'},n*60000)};
$('size').oninput=()=>{$('reader').style.fontSize=$('size').value+'px'};const themes=['light','dark','sepia'];document.body.dataset.theme=localStorage.getItem('nara-theme')||'light';$('theme').onclick=()=>{document.body.dataset.theme=themes[(themes.indexOf(document.body.dataset.theme)+1)%3];localStorage.setItem('nara-theme',document.body.dataset.theme)};await library();

$('audioToggle').onclick=()=>{const open=$('audioControls').hidden;$('audioControls').hidden=!open;$('audioToggle').setAttribute('aria-expanded',String(open))};
$('pdfZoom').onchange=()=>{
  $('pdfSheet').style.setProperty('--pdf-width',$('pdfZoom').value+'%');
};
$('search').oninput=library;
$('libraryToggle').onclick=()=>document.body.classList.toggle('library-open');
$('focus').onclick=()=>{const active=document.body.classList.toggle('focus');$('focus').setAttribute('aria-pressed',String(active))};
$('spread').onclick=()=>{const active=document.body.classList.toggle('spread');$('spread').setAttribute('aria-pressed',String(active))};
for(const [id,prop,unit] of [['font','fontFamily',''],['spacing','lineHeight',''],['margin','paddingInline','px'],['size','fontSize','px']]){const el=$(id);const saved=localStorage.getItem('nara-'+id);if(saved)el.value=saved;const apply=()=>{$('reader').style[prop]=el.value+unit;localStorage.setItem('nara-'+id,el.value)};el.oninput=apply;apply()}
$('settingsToggle').onclick=()=>{const d=document.querySelector('.settings-drawer');d.open=!d.open;$('settingsToggle').setAttribute('aria-expanded',String(d.open))};
$('seek').onchange=()=>{if(book){stop();index=Number($('seek').value);render()}};
