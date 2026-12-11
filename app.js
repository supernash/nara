import {parsePronunciation, normalizeSpoken} from "./pronunciation.mjs?v=10";
import {openPdf,pdfText,splitSentences,pdfBoxes} from "./pdf-reader.mjs?v=10.1";
const $=id=>document.getElementById(id);let book=null,index=0,token=0,playing=false,activeSentence=-1,timer=null,voices=[], pdfTask=null, pdfId=null, pdfPage=null, pdfRender=null, pendingAudioPage=null, previewing=false, viewStamp=0, segments=[], paused=false;const synth=window.speechSynthesis;
const cachedBooks=new Map();
const libraryDb=new Promise(resolve=>{
  try{
    const req=indexedDB.open('nara',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('books',{keyPath:'id'});
    req.onsuccess=()=>resolve(req.result);
    req.onerror=req.onblocked=()=>resolve(null);
  }catch{resolve(null)}
});
async function store(method,arg){
  const db=await libraryDb;
  if(!db){
    if(method==='put'){cachedBooks.set(arg.id,arg);return arg.id}
    if(method==='delete')return cachedBooks.delete(arg);
    return Array.from(cachedBooks.values());
  }
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('books',method==='getAll'?'readonly':'readwrite');
    const r=tx.objectStore('books')[method](arg);
    tx.oncomplete=()=>resolve(r.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
  });
}
function status(s){$('status').textContent=s}function save(){if(book&&!book.isDemo)store('put',book).catch(e=>status(e.message))}
function chunks(text){const paras=text.replace(/\r/g,'').split(/\n[\t ]*\n+/).map(p=>p.replace(/[\t ]+/g,' ').trim()).filter(Boolean);const out=[];for(const para of paras){if(para.length<=1800){out.push(para);continue}const sentences=para.match(/[^.!?]+[.!?]+[”’”')\]]*|[^.!?]+$/g)||[para];let part='';for(const sentence of sentences){if(part&&part.length+sentence.length>1800){out.push(part.trim());part=''}part+=sentence}if(part.trim())out.push(part.trim())}return out}
async function parse(file){const ext=file.name.split('.').pop().toLowerCase();if(ext==='txt')return chunks(await file.text());if(ext==='epub'){const {default:JSZip}=await import('https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm');const zip=await JSZip.loadAsync(await file.arrayBuffer());const xml=async path=>new DOMParser().parseFromString(await zip.file(path).async('string'),'application/xml');const container=await xml('META-INF/container.xml');const path=container.getElementsByTagNameNS('*','rootfile')[0].getAttribute('full-path');const opf=await xml(path);const manifest=new Map([...opf.getElementsByTagNameNS('*','item')].map(x=>[x.getAttribute('id'),x.getAttribute('href')]));const pages=[];for(const ref of opf.getElementsByTagNameNS('*','itemref')){const href=manifest.get(ref.getAttribute('idref'));if(!href)continue;const entry=decodeURIComponent(new URL(href,'https://local.invalid/'+path).pathname.slice(1));if(!zip.file(entry))continue;const html=new DOMParser().parseFromString(await zip.file(entry).async('string'),'text/html');html.querySelectorAll('script,style').forEach(x=>x.remove());const blocks=[...html.body.querySelectorAll('h1,h2,h3,p,li,blockquote')].map(x=>x.textContent.trim()).filter(Boolean);pages.push(...chunks(blocks.length?blocks.join('\n\n'):html.body.textContent))}return pages}throw Error('Format tidak didukung')}
async function library(){const root=$('library');root.replaceChildren();for(const b of await store('getAll')){if(!b.title.toLowerCase().includes($('search').value.toLowerCase()))continue;const row=document.createElement('div'),open=document.createElement('button'),del=document.createElement('button');const cover=document.createElement('span');cover.className='cover';cover.textContent=b.title.slice(0,2).toUpperCase();const label=document.createElement('span');label.textContent=b.title+' · '+Math.round(((b.position||0)+1)/b.pages.length*100)+'%';open.append(cover,label);open.onclick=()=>{stop();book=b;index=b.position||0;setLayout(!!b.originalPdf);render();closeLibrary()};del.textContent='×';del.setAttribute('aria-label','Hapus '+b.title);del.onclick=async()=>{if(!confirm('Hapus buku ini?'))return;if(book?.id===b.id){stop();book=null;render()}await store('delete',b.id);library()};row.append(open,del);root.append(row)}$('emptyLibrary').hidden=root.childElementCount>0}
async function loadBook(f,persist=true){if(!f)return;try{status('Memproses…');const originalPdf=f.name.toLowerCase().endsWith('.pdf')?await f.arrayBuffer():null;
let pages;
if(originalPdf){const pdf=await openPdf(originalPdf);try{pages=Array(pdf.numPages).fill('')}finally{await pdf.destroy()}}
else{pages=await parse(f);if(!pages.length)throw Error('Tidak ada teks yang bisa dibaca.')}
stop();book={id:crypto.randomUUID(),title:f.name,pages,position:0,bookmark:null,
  ...(originalPdf?{originalPdf,pdfVersion:1}:{})};
book.isDemo=!persist;index=0;
if(persist)await store('put',book);
setLayout(!!originalPdf);closeLibrary();
await render();if(persist)library().catch(()=>status("Koleksi belum bisa dimuat."));
status(persist?'Buku tersimpan.':'PDF contoh siap dibaca.');
}catch(err){status(err.message);$('voiceStatus').textContent=err.message}}
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';await loadBook(f)};
$('demo').onclick=async()=>{
  const button=$('demo');button.disabled=true;
  try{
    const response=await fetch(new URL('./Contoh-NARA.pdf',import.meta.url));
    if(!response.ok)throw Error('PDF contoh tidak tersedia. Coba pilih PDF dari perangkat.');
    await loadBook(new File([await response.blob()],'Contoh NARA.pdf',{type:'application/pdf'}),false);
  }catch(e){$('voiceStatus').textContent=e.message}finally{button.disabled=false}
};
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
  $('title').textContent=book?.title||'Baca PDF sambil dengar';$('welcome').hidden=!!book;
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
    if(stamp!==viewStamp)return;
    const base=page.getViewport({scale:1});
    const canvas=$('pdfSheet').querySelector('canvas');
    const viewport=page.getViewport({scale:Math.min(3,1700/base.width)});
    if(pdfRender)await pdfRender.promise.catch(()=>{});
    if(stamp!==viewStamp)return;
    canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
    const drawing=page.render({canvasContext:canvas.getContext('2d'),viewport});
    pdfRender=drawing;
    await drawing.promise;
    if(stamp!==viewStamp)return;
    $('pdfSheet').style.visibility='';
    // TTS is optional; text extraction never prevents viewing the original PDF.
    try{
      const tc=await page.getTextContent();
      if(stamp!==viewStamp)return;
      pdfPage=pdfText(tc.items,base);setText(pdfPage.text);
    }catch(error){
      if(stamp!==viewStamp)return;
      setText('');
      $('voiceStatus').textContent='Halaman tetap bisa dibaca, tetapi teksnya tidak bisa diekstrak untuk TTS.';
      return;
    }
    $('play').disabled=!segments.length;
    if(!segments.length)$('voiceStatus').textContent='Halaman ini tidak punya teks yang bisa dibacakan.';
    else refreshVoices();
  }catch(e){
    if(stamp===viewStamp&&e.name!=='RenderingCancelledException')$('voiceStatus').textContent='PDF tidak bisa dibuka: '+e.message;
  }
}
function move(n){if(!book)return;stop();index=Math.max(0,Math.min(book.pages.length-1,index+n));render()}$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);$('mark').onclick=()=>{if(book){book.bookmark=index;save();status('Bookmark tersimpan')}};$('jump').onclick=()=>{if(book?.bookmark!=null){stop();index=book.bookmark;render()}};
const piperMode=()=>['piper','piper-en'].includes($('mode').value);
const piperLanguage=()=>$('mode').value==='piper-en'?'en':'id';
const piperVoice=()=>piperLanguage()==='en'?'en_US-lessac-medium':'id_ID-news_tts-medium';
let rulesSource='';
try{rulesSource=localStorage.getItem('nara-pronunciation')||''}catch{}
let pronunciation=new Map();
try{pronunciation=parsePronunciation(rulesSource)}catch{}
const prepareSpeech=(text,lang)=>normalizeSpoken(text,lang,pronunciation);
let audioContext, audioNode, worker, requestSeq=0, warmedClip=null, audioEpoch=0;
const voiceJobs=new Map();
function wakeAudio(){
  audioContext??=new AudioContext();
  return audioContext.resume();
}
function endClip(){
  audioEpoch++;
  if(audioNode){const n=audioNode;audioNode=null;n.onended=null;try{n.stop()}catch{}}
}
function requestClip(text){
  const voiceId=piperVoice();
  if(warmedClip?.text===text&&warmedClip.voiceId===voiceId)return warmedClip.promise;
  if(!worker){
    worker=new Worker(new URL('./piper-worker.mjs?v=10.1',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{
      if(data.progress!==undefined){
        if(piperMode()&&(playing||previewing))$('voiceStatus').textContent='Mengunduh model suara: '+data.progress+'%';
        return;
      }
      const task=voiceJobs.get(data.id);if(!task)return;
      voiceJobs.delete(data.id);
      if(data.error)task.reject(new Error(data.error));
      else task.resolve(data.wav);
    };
    worker.onerror=()=>{
      worker.terminate();worker=null;
      for(const task of voiceJobs.values())task.reject(new Error('Mesin Piper tidak dapat dimuat di browser ini.'));
      voiceJobs.clear();
    };
  }
  const id=++requestSeq;
  const promise=new Promise((resolve,reject)=>{
    voiceJobs.set(id,{resolve,reject});worker.postMessage({id,text,voiceId});
  });
  warmedClip={text,voiceId,promise};
  promise.catch(()=>{if(warmedClip?.promise===promise)warmedClip=null});
  return promise;
}
async function playClip(text,stillPlaying,onStart,onEnd){
  const epoch=audioEpoch;
  const ready=wakeAudio();ready.catch(()=>{});
  const wav=await requestClip(text);
  if(epoch!==audioEpoch||!stillPlaying())return;
  await ready;
  const pcm=await audioContext.decodeAudioData(wav.slice(0));
  if(epoch!==audioEpoch||!stillPlaying())return;
  const node=audioContext.createBufferSource();
  node.buffer=pcm;node.playbackRate.value=Number($('rate').value);node.connect(audioContext.destination);
  node.onended=()=>{if(audioNode===node){audioNode=null;onEnd()}};
  audioNode=node;
  node.start();onStart();
}
const spokenLanguages=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames(['id'],{type:'language'}):{of:code=>({id:'Indonesia',en:'Inggris'})[code]||code};
const defaultLang=localStorage.getItem('nara-voice-language')||'id';
let rememberedVoice=localStorage.getItem('nara-voice-uri')||'';
const languageKey=v=>v.lang.split(/[-_]/)[0].toLowerCase();
function refreshVoices(){
  voices=synth?.getVoices()||[];
  const allowNetwork=$('mode').value==='remote';
  const localOnly=voices.filter(v=>v.localService||allowNetwork);
  const requested=$('lang').dataset.selected||defaultLang;
  $('piperNote').hidden=!piperMode();
  $('pitch').disabled=piperMode();
  $('lang').disabled=piperMode();
  if(piperMode()){
    const l=piperLanguage();
    $('lang').replaceChildren(new Option(l==='en'?'Inggris':'Indonesia',l));
    $('voice').replaceChildren(new Option(l==='en'?'Piper English · Lessac · lokal':'Piper Indonesia · lokal',piperVoice()));
    $('voicePreview').disabled=false;
    if(segments.length||!book)$('voiceStatus').textContent='';
    return;
  }
  const languages=new Set(['id','en',requested,...localOnly.map(languageKey).filter(l=>/^[a-z]{2,3}$/.test(l))]);
  $('lang').replaceChildren();
  for(const l of Array.from(languages).sort((a,b)=>spokenLanguages.of(a).localeCompare(spokenLanguages.of(b),'id'))){
    const option=new Option(spokenLanguages.of(l),l);$('lang').add(option);
  }
  $('lang').value=requested;
  const matches=localOnly.filter(v=>languageKey(v)===requested);
  matches.sort((a,b)=>Number(b.localService)-Number(a.localService)||Number(b.default)-Number(a.default)||a.name.localeCompare(b.name));
  const previous=$('voice').value||rememberedVoice;
  $('voice').replaceChildren();
  for(const v of matches){
    const o=new Option(v.name+' · '+v.lang+(v.localService?' · lokal':' · online'),v.voiceURI);
    $('voice').add(o);
  }
  if(!matches.length)$('voice').add(new Option('Belum ada suara untuk bahasa ini',''));
  if(matches.some(v=>v.voiceURI===previous))$('voice').value=previous;
  $('voicePreview').disabled=!matches.length;
  if(!book||segments.length)$('voiceStatus').textContent=matches.length?'':'Belum ada suara untuk bahasa ini. Pilih bahasa lain atau tambahkan suara di perangkat.';
}
$('voice').onchange=()=>{
  rememberedVoice=$('voice').value;
  if(rememberedVoice)localStorage.setItem('nara-voice-uri',rememberedVoice);
};
function previewVoice(sample=''){
  if(piperMode()&&!document.hidden){
    if(playing)pausePlayback();
    endClip();previewing=true;
    $('voiceStatus').textContent='Menyiapkan suara Piper…';
    const l=piperLanguage();
    const example=sample||(l==='en'?'Mr. Smith met Mrs. Lee. The code is MR.':'Mr. Smith bertemu Mrs. Lee. Kodenya MR.');
    playClip(prepareSpeech(example,l),()=>previewing&&!document.hidden,
      ()=>$('voiceStatus').textContent='Cuplikan Piper diputar.',()=>{previewing=false;$('voiceStatus').textContent='Cuplikan Piper selesai.'}).catch(err=>{
      if(previewing){previewing=false;$('voiceStatus').textContent='Piper belum siap: '+err.message}
    });
    return;
  }
  const voice=voices.find(v=>v.voiceURI===$('voice').value);
  if(!voice||document.hidden||!synth)return;
  if(playing)pausePlayback();
  synth.cancel();previewing=true;
  const samples={id:'Ini contoh suara NARA. Kamu tetap bisa membaca sambil mendengarkan.',en:'This is a sample of the NARA voice. Read and listen at the same time.'};
  const utterance=new SpeechSynthesisUtterance(prepareSpeech(sample||samples[languageKey(voice)]||spokenLanguages.of(languageKey(voice)), voice.lang));
  utterance.voice=voice;utterance.lang=voice.lang;utterance.rate=Number($('rate').value);
  utterance.onend=()=>{previewing=false};
  utterance.onerror=()=>{previewing=false};
  synth.speak(utterance);
}
$('voicePreview').onclick=()=>previewVoice();
if(synth)synth.onvoiceschanged=refreshVoices;
$('lang').onchange=()=>{stop();$('lang').dataset.selected=$('lang').value;localStorage.setItem('nara-voice-language',$('lang').value);refreshVoices()};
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
  token++;playing=false;paused=false;previewing=false;activeSentence=-1;endClip();
  synth?.cancel();highlight(-1);buttonState();
}
function start(i){
  if(document.hidden||!book||!segments[i])return;
  if(!synth&&!piperMode()){$('voiceStatus').textContent='Browser ini belum mendukung TTS.';return}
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
  if(piperMode()){
    activeSentence=i;
    $('voiceStatus').textContent='Menyiapkan narasi Piper…';
    try{
      await playClip(prepareSpeech(segments[i].spokenText,piperLanguage()),()=>t===token&&playing&&!document.hidden,()=>{
        $('voiceStatus').textContent='';highlight(i,true);
        const next=segments[i+1]?.spokenText;if(next)requestClip(prepareSpeech(next,piperLanguage())).catch(()=>{});
      },()=>afterSentence(t,i));
    }catch(err){
      if(t===token){stop();$('voiceStatus').textContent='Piper belum siap: '+err.message+' Kamu bisa kembali ke suara perangkat.'}
    }
    return;
  }
  const v=voices.find(v=>v.voiceURI===$('voice').value);
  if(!v){stop();$('voiceStatus').textContent='Tidak ada suara cocok. Buka pengaturan Suara.';return}
  activeSentence=i;
  const u=new SpeechSynthesisUtterance(prepareSpeech(segments[i].spokenText,v.lang));
  u.voice=v;u.lang=v.lang;u.rate=Number($('rate').value);u.pitch=Number($('pitch').value);
  u.onstart=()=>{if(t===token)highlight(i,true)};
  u.onend=()=>afterSentence(t,i);
  u.onerror=e=>{if(t===token){stop();$('voiceStatus').textContent='TTS: '+e.error}};
  synth.speak(u);
}
function afterSentence(t,i){
  if(t!==token||!playing)return;
  if(i+1>=segments.length&&index+1>=book.pages.length){stop();return}
  activeSentence=i+1;
  setTimeout(()=>speak(t,i+1),Number($('delay').value));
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
  token++;playing=false;paused=true;endClip();synth?.cancel();buttonState();
  if(fromHidden)$('voiceStatus').textContent='Dijeda karena halaman tidak terlihat. Tekan Lanjutkan untuk mulai lagi.';
}
$('pause').onclick=async ()=>{
  if(!paused){pausePlayback();return}
  if(document.hidden)return;
  if(pendingAudioPage)await pendingAudioPage;
  if(document.hidden||!paused)return;
  if(previewing){endClip();synth?.cancel();previewing=false}refreshVoices();playing=true;paused=false;buttonState();speak(token,Math.max(0,activeSentence));
};
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(previewing){endClip();synth?.cancel();previewing=false}pausePlayback(true)}});
window.addEventListener('pagehide',()=>{endClip();if(previewing){synth?.cancel();previewing=false}pausePlayback(true)});
$('stop').onclick=stop;
$('timer').onchange=()=>{clearTimeout(timer);const n=Number($('timer').value);if(n)timer=setTimeout(()=>{stop();$('timer').value='0'},n*60000)};
$('size').oninput=()=>{$('reader').style.fontSize=$('size').value+'px'};const themes=['light','dark','sepia'];document.body.dataset.theme=localStorage.getItem('nara-theme')||'light';$('theme').onclick=()=>{document.body.dataset.theme=themes[(themes.indexOf(document.body.dataset.theme)+1)%3];localStorage.setItem('nara-theme',document.body.dataset.theme)};await library();

$('audioToggle').onclick=()=>{const open=$('audioControls').hidden;$('audioControls').hidden=!open;$('audioToggle').setAttribute('aria-expanded',String(open))};
$('pdfZoom').onchange=()=>{
  $('pdfSheet').style.setProperty('--pdf-width',$('pdfZoom').value+'%');
};
const libraryDialog=$('libraryDialog');
function closeLibrary(){if(libraryDialog.open)libraryDialog.close()}
$('libraryToggle').onclick=()=>{
  if(libraryDialog.open)return;
  libraryDialog.showModal();$('libraryToggle').setAttribute('aria-expanded','true');
  library().catch(()=>status('Koleksi tidak dapat dimuat. Kamu masih bisa membuka PDF.'));
};
libraryDialog.onclose=()=>{$('libraryToggle').setAttribute('aria-expanded','false');$('libraryToggle').focus()};
$('closeLibrary').onclick=closeLibrary;
$('importBook').onclick=$('openPdf').onclick=()=>$('file').click();
$('search').oninput=()=>library().catch(()=>status('Pencarian belum bisa dimuat.'));
libraryDb.then(db=>{if(!db)status('Penyimpanan browser tidak aktif; koleksi hanya tersedia selama tab ini terbuka.')});
$('focus').onclick=()=>{const active=document.body.classList.toggle('focus');$('focus').setAttribute('aria-pressed',String(active))};
$('spread').onclick=()=>{const active=document.body.classList.toggle('spread');$('spread').setAttribute('aria-pressed',String(active))};
for(const [id,prop,unit] of [['font','fontFamily',''],['spacing','lineHeight',''],['margin','paddingInline','px'],['size','fontSize','px']]){const el=$(id);const saved=localStorage.getItem('nara-'+id);if(saved)el.value=saved;const apply=()=>{$('reader').style[prop]=el.value+unit;localStorage.setItem('nara-'+id,el.value)};el.oninput=apply;apply()}
$('settingsToggle').onclick=()=>{const d=document.querySelector('.settings-drawer');d.open=!d.open;$('settingsToggle').setAttribute('aria-expanded',String(d.open))};
$('seek').onchange=()=>{if(book){stop();index=Number($('seek').value);render()}};

const pronDialog=$('pronDialog');
$('pronOpen').onclick=()=>{
  $('pronRules').value=rulesSource;$('pronStatus').textContent='';
  pronDialog.showModal();
};
$('pronClose').onclick=()=>pronDialog.close();
function savePronunciation(){
  const source=$('pronRules').value;
  try{pronunciation=parsePronunciation(source);rulesSource=source}
  catch(e){$('pronStatus').textContent=e.message;return false}
  try{localStorage.setItem('nara-pronunciation',rulesSource);$('pronStatus').textContent='Kamus disimpan di browser ini.'}
  catch{$('pronStatus').textContent='Kamus aktif selama tab ini terbuka.'}
  return true;
}
$('pronSave').onclick=()=>savePronunciation();
$('pronTry').onclick=()=>{
  const sample=$('pronSample').value.trim();
  if(!sample){$('pronStatus').textContent='Masukkan teks untuk dicoba.';return}
  if(!savePronunciation())return;
  if($('voicePreview').disabled){$('pronStatus').textContent='Pilih suara yang tersedia terlebih dahulu.';return}
  pronDialog.close();previewVoice(sample);
};
