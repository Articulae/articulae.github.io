import {audioKey,buildTimeline,fromArpa,wordsOf,type Timeline,type Viseme,type Accent} from '@articula/phonetics'
import {encodeWav} from '@articula/speech'
import {useStudio} from '@/stores/studio'
type Entry=[offset:number,bytes:number,durations:number[],peaks:number[]]
type Bank=Record<string,Entry>
let clips:Promise<Bank>|undefined,bank:Promise<Blob>|undefined
export function catalog(){
  return clips??=fetch('/audio/english.json').then(response=>response.json() as Promise<Bank>).catch(e=>{clips=undefined;throw e})
}
export function getEntry(catalog:Bank,text:string,accent:Accent,sound?:string){
  const key=sound?'/'+sound:audioKey(text)
  if(accent==='merged'&&Object.hasOwn(catalog,'~'+key))return catalog['~'+key]
  return Object.hasOwn(catalog,key)?catalog[key]:undefined
}
export function timeWith(line:Timeline,entry?:Entry){
  return entry?.[2].length===line.segments.length?buildTimeline(line.words,entry[2],'synthesizer'):line
}
export type Clip = {audio:Blob;line:Timeline;source:string;visemes?:Viseme[]}
export type Spoken = {utterance:SpeechSynthesisUtterance;line:Timeline;source:string}
function browserVoice(text:string,line:Timeline):Spoken|undefined{
  if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return
  const local=window.speechSynthesis.getVoices().find(v=>v.localService&&/^en[-_]US$/i.test(v.lang))
  if(!local)return
  const utterance=new SpeechSynthesisUtterance(text)
  utterance.voice=local;utterance.lang='en-US'
  return {utterance,line,source:'Browser voice · approximate timing'}
}
function flite(text:string,line:Timeline,signal:AbortSignal){
  return new Promise<Clip>((resolve,reject)=>{
    const worker=new Worker(new URL('../workers/flite.ts',import.meta.url),{type:'module'})
    const cleanup=()=>{clearTimeout(timer);signal.removeEventListener('abort',fail);worker.terminate()}
    const fail=()=>{cleanup();reject(new Error('Local voice could not load. Try an example phrase.'))}
    const timer=setTimeout(fail,30000)
    signal.addEventListener('abort',fail,{once:true})
    worker.onerror=fail
    worker.onmessage=({data}:MessageEvent<{wav:ArrayBuffer;markers:string}|null>)=>{
      cleanup()
      if(!data){fail();return}
      const markers=[...data.markers.matchAll(/(\w+):([\d.]+)/g)].map(m=>({phone:m[1],end:1000*Number(m[2])}))
      const relevant=markers.filter(m=>m.phone!=='pau')
      const aligned=line.segments.length===relevant.length&&line.segments.every((s,i)=>{
        const equivalent=fromArpa(relevant[i].phone.toUpperCase())
        return s.ipa===equivalent||s.ipa==='ə'&&equivalent==='ʌ'||s.ipa==='ɚ'&&equivalent==='ɝ'
      })
      if(aligned){
        const durations=relevant.map((mark,i)=>(i===relevant.length-1?markers.at(-1)!.end:mark.end)-(relevant[i-1]?.end??0))
        line=buildTimeline(line.words,durations,'synthesizer')
      }
      resolve({line,audio:new Blob([data.wav],{type:'audio/wav'}),source:aligned?'Local Flite voice':'Local Flite voice · approximate timing'})
    }
    worker.postMessage(wordsOf(text).join(' '))
  })
}

function getPack(){
  return bank??=fetch('/audio/english.pack').then(r=>{
    if(!r.ok)throw new Error('Sound library unavailable.')
    return r.blob()
  }).catch(error=>{bank=undefined;throw error})
}

// Build a single local track, so that study mode uses precisely the same
// media clock, rate, loop, pitch preservation and seeking as ordinary speech.
// Never synthesize, upload, or request the learner's phrase for this mode.
const teachingRate=24000
const decoded=new Map<string,Float32Array>()
export async function soundSequence(line:Timeline,signal:AbortSignal):Promise<Clip>{
  const [index,pack]=await Promise.all([catalog(),getPack()])
  signal.throwIfAborted()
  const context=new OfflineAudioContext(1,1,teachingRate)
  const chunks:Float32Array[]=[],durations:number[]=[]
  let length=0
  for (const segment of line.segments){
    const {ipa,wordIndex}=segment
    let data=decoded.get(ipa)
    if(!data){
      const entry=index['/'+ipa]
      if(!entry)throw new Error('A sound clip is missing. Try Listen instead.')
      const [start,bytes]=entry
      const buffer=await context.decodeAudioData(await pack.slice(start,start+bytes,'audio/mpeg').arrayBuffer())
      signal.throwIfAborted()
      data=buffer.getChannelData(0).slice()
      decoded.set(ipa,data)
    }
    // Hold the previous target through a small gap. Give word boundaries
    // more space, and always reserve transition time for very short clips.
    const gap=line.segments[segment.index+1]?.wordIndex===wordIndex?.10:.21
    const samples=Math.max(Math.round(.54*teachingRate),data.length+Math.round(gap*teachingRate))
    chunks.push(data)
    durations.push(1000*samples/teachingRate)
    length+=samples
  }
  const pcm=new Float32Array(length)
  let at=0
  chunks.forEach((chunk,i)=>{pcm.set(chunk,at);at+=Math.round(durations[i]*teachingRate/1000)})
  return {audio:new Blob([encodeWav(pcm,teachingRate)],{type:'audio/wav'}),
    line:buildTimeline(line.words,durations,'synthesizer'),source:'Isolated sounds · teaching sequence'}
}

export async function reference(text:string,line:Timeline,signal:AbortSignal,sound?:string):Promise<Clip|Spoken>{
  const {prefs,access}=useStudio.getState()
  if(!sound&&access.mode==='azure'&&access.synthesis){
    const {cloudSynthesis}=await import('./cloud')
    return cloudSynthesis(text,line,signal)
  }
  const voice=sound?undefined:browserVoice(text,line)
  if(voice&&prefs.voice==='browser')return voice
  const entry=getEntry(await catalog().catch(()=>({})),text,prefs.accent,sound)
  signal.throwIfAborted()
  if(entry){
    try{
      const pack=await getPack()
      const [offset,bytes]=entry
      if(offset+bytes>pack.size)throw new Error()
      return {audio:pack.slice(offset,offset+bytes,'audio/mpeg'),line:timeWith(line,entry),source:'Local studio voice'}
    }catch{bank=undefined}
  }
  signal.throwIfAborted()
  if(sound)throw new Error('This sound clip could not load. Try again.')
  try{return await flite(text,line,signal)}catch(error){
    if(voice&&!signal.aborted)return voice
    throw error
  }
}
