import type {Timeline,Viseme} from '@articula/phonetics'
import {wordAlignment} from '@articula/speech'
import {useStudio} from '@/stores/studio'
import type {Clip} from './reference'

export function canSend(){
  return window.isSecureContext && (location.protocol==='https:'||['localhost','127.0.0.1','[::1]'].includes(location.hostname))
}
export async function cloudSynthesis(text:string,line:Timeline,signal:AbortSignal):Promise<Clip>{
  const {mode,synthesis}=useStudio.getState().access
  if(mode!=='azure'||!synthesis||!canSend())throw new Error('Cloud voice is off or this connection is insecure.')
  const res=await fetch('/api/synthesis',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({consent:true,text}),signal})
  if(!res.ok)throw new Error('Azure voice is unavailable. Switch to a local voice in Settings.')
  const {wav,visemes,words,durationMs}:{wav:string;visemes:Viseme[];words:{text:string;startMs:number}[];durationMs:number}=await res.json()
  const audio=new Blob([Uint8Array.from(atob(wav),c=>c.charCodeAt(0))],{type:'audio/wav'})
  return {audio,line:wordAlignment.align(line.words,words,durationMs),source:'Azure · approximate phone timing',visemes}
}

function asBase64(buffer:ArrayBuffer){
  const bytes=new Uint8Array(buffer)
  let str=''
  for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(str)
}
export async function assess(wav:ArrayBuffer,text:string,line:Timeline,signal:AbortSignal):Promise<import('@articula/speech').AssessmentResult>{
  signal.throwIfAborted()
  const {mode}=useStudio.getState().access
  if(mode==='device'){
    const {analyzeDevice}=await import('./device')
    return analyzeDevice(wav,text,line,signal)
  }
  if(mode==='local'||mode==='inversion'||!canSend())throw new Error('Cloud assessment is off or this connection is insecure.')
  const r=await fetch('/api/assessment',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({consent:true,text,wav:asBase64(wav),provider:mode}),signal})
  if(!r.ok)throw new Error(r.status===429?'Please wait a minute before analysing again.':'No assessment available. Replay your recording or try a shorter phrase.')
  return r.json()
}
export async function infer(wav:ArrayBuffer,signal:AbortSignal):Promise<import('@articula/phonetics').ArticulatoryFrame[]>{
  signal.throwIfAborted()
  const {advanced,mode}=useStudio.getState().access
  if(!advanced||!['azure','calliphon','inversion'].includes(mode)||!canSend())throw new Error('Movement estimation is off.')
  const r=await fetch('/api/articulation',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({consent:true,wav:asBase64(wav)}),signal})
  if(!r.ok)throw new Error('Movement estimate unavailable.')
  return (await r.json()).frames
}
