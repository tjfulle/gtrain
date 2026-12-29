// Messages from family and coaches, played when a workout starts or finishes.
// The recording is a file in the private repo. Its entry in the database is v-<id> {who, when, file}.
import{db,put,read,sync,todayLog,write}from'./db.js'
import{loadFile,saveFile}from'./sync.js'

const MAX_SECONDS=30,RATE=16000
export const voices=()=>Object.entries(db).filter(([k])=>k.startsWith('v-')).map(([k,v])=>({k,...v}))

// Any recording the browser can open becomes a small mono WAV, which every phone can play.
export async function toWav(blob){
  const raw=await new OfflineAudioContext(1,1,RATE).decodeAudioData(await blob.arrayBuffer())
  if(raw.duration>MAX_SECONDS+1)throw new Error(`Keep it under ${MAX_SECONDS} seconds. This one is ${Math.round(raw.duration)}.`)
  const out=new OfflineAudioContext(1,Math.ceil(raw.duration*RATE),RATE),src=out.createBufferSource()
  src.buffer=raw;src.connect(out.destination);src.start()
  const sound=(await out.startRendering()).getChannelData(0)
  const peak=sound.reduce((m,x)=>Math.max(m,Math.abs(x)),0)
  if(peak<.005)throw new Error('That recording is silent.')
  const v=new DataView(new ArrayBuffer(44+sound.length*2)),text=(at,s)=>[...s].forEach((c,i)=>v.setUint8(at+i,c.charCodeAt()))
  text(0,'RIFF');v.setUint32(4,36+sound.length*2,true);text(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true)
  v.setUint32(24,RATE,true);v.setUint32(28,RATE*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);text(36,'data');v.setUint32(40,sound.length*2,true)
  // Bring quiet recordings up to the same loudness.
  sound.forEach((x,i)=>v.setInt16(44+i*2,x/peak*29000,true))
  return new Blob([v],{type:'audio/wav'})
}

const box=()=>caches.open('gtrain-voices')
export async function saveVoice(who,when,wav){
  const id=Date.now().toString(36),file=`audio/${id}.wav`
  await saveFile(sync,file,wav)
  await(await box()).put(file,new Response(wav))
  put('v-'+id,{who,when,file})
}

// Object URLs held in memory, because a phone only plays sound started directly by a tap.
const ready={}
export async function loadVoices(){
  if(!sync.token)return
  try{
    const store=await box()
    for(const{k,file}of voices()){
      if(ready[k])continue
      let hit=await store.match(file)
      if(!hit){hit=new Response(await loadFile(sync,file));await store.put(file,hit.clone())}
      ready[k]=URL.createObjectURL(await hit.blob())
    }
  }catch{}// Offline or missing: try again after the next sync.
}
export const voiceUrl=k=>ready[k]

export const voicesOn=()=>read('gt-voices',true)
export const setVoicesOn=on=>write('gt-voices',on)
let playing
export function stopVoice(){playing?.pause();playing=null}
// Plays the message heard longest ago. A start message plays only before the first workout of the day.
export function playVoice(when){
  if(!voicesOn()||when==='start'&&todayLog().length)return''
  const heard=read('gt-heard',{}),next=voices().filter(v=>(v.when===when||v.when==='both')&&ready[v.k]).sort((a,b)=>(heard[a.k]||0)-(heard[b.k]||0))[0]
  if(!next)return''
  stopVoice()
  playing=new Audio(ready[next.k]);playing.play().catch(()=>{})
  write('gt-heard',{...heard,[next.k]:Date.now()})
  return next.who
}
