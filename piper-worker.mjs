import {TtsSession} from './vendor/piper/piper-tts-web.js';
let session, activeVoice;
let tasks=Promise.resolve();
const assets=new URL('./vendor/piper/',import.meta.url);
self.onmessage=({data:{id,text,voiceId}})=>{
  tasks=tasks.then(async()=>{
    try{
      if(!['id_ID-news_tts-medium','en_US-lessac-medium'].includes(voiceId))throw Error('Suara Piper tidak didukung.');
      if(voiceId!==activeVoice){session=null;TtsSession._instance=null;activeVoice=voiceId}
      session??=TtsSession.create({voiceId,
        wasmPaths:{onnxWasm:assets.href,piperData:new URL('piper_phonemize.data',assets).href,
          piperWasm:new URL('piper_phonemize.wasm',assets).href},
        progress:e=>{if(e.url.startsWith('http')&&e.total>0)self.postMessage({progress:Math.min(100,Math.round(e.loaded*100/e.total))})}
      });
      const engine=await session;
      const wav=await (await engine.predict(text)).arrayBuffer();
      self.postMessage({id,wav},[wav]);
    }catch(e){session=null;TtsSession._instance=null;self.postMessage({id,error:e?.message||'Model suara gagal dimuat.'})}
  });
};
