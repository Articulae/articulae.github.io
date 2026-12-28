import {mapClock,segmentAt,type Timeline,type Viseme} from '@articula/phonetics'
import {reference,soundSequence,type Clip,type Spoken} from './reference'

type Status='idle'|'loading'|'playing'|'paused'
export type PlayRequest={
  key:string;text:string;line:Timeline;sound?:string;audio?:ArrayBuffer
  offset?:number;study?:boolean;onEnd?:()=>void
}
export type Snapshot={status:Status;key:string;line?:Timeline;ms:number;visemes:Viseme[];source:string;error?:string}
const empty:Snapshot={status:'idle',key:'',ms:0,visemes:[],source:''}
export class Player {
  private value=empty
  private subscribers=new Set<()=>void>()
  private request?:PlayRequest
  private abort?:AbortController
  private media?:HTMLAudioElement
  private url?:string
  private speech?:SpeechSynthesisUtterance
  private frame=0
  private pendingSeek?:number
  private anchor=0
  private offset=0
  private speed=1
  private repeat=false
  setLoop=(enabled:boolean)=>{this.repeat=enabled}
  get=()=>this.value
  subscribe=(fn:()=>void)=>{this.subscribers.add(fn);return ()=>{this.subscribers.delete(fn)}}
  private publish(patch:Partial<Snapshot>){this.value={...this.value,...patch};this.subscribers.forEach(fn=>fn())}
  private tick=()=>{
    if(this.value.status!=='playing'||!this.value.line)return
    const duration=this.value.line.durationMs
    const audio=this.media
    const ms=audio?(audio.duration>0?audio.currentTime/audio.duration*duration:0):this.offset+(performance.now()-this.anchor)*this.speed
    if(this.pendingSeek===undefined&&ms!==this.value.ms)this.publish({ms:Math.min(duration,ms)})
    this.frame=requestAnimationFrame(this.tick)
  }
  private finish=()=>{
    const request=this.request
    if(this.repeat&&request){
      if(this.media){const audio=this.media;audio.currentTime=0;audio.play().catch(()=>{if(this.media===audio)this.fail()});return}
      void this.play({...request,offset:0})
      return
    }
    this.stop()
    request?.onEnd?.()
  }
  stop=()=>{
    this.abort?.abort();this.abort=undefined;this.pendingSeek=undefined
    cancelAnimationFrame(this.frame)
    if(this.media){
      this.media.onloadedmetadata=this.media.onended=this.media.onerror=this.media.onseeked=null
      this.media.pause()
      this.media.removeAttribute('src')
      this.media.load()
      this.media=undefined
    }
    if(this.speech){this.speech.onend=this.speech.onerror=null;window.speechSynthesis.cancel();this.speech=undefined}
    if(this.url){URL.revokeObjectURL(this.url);this.url=undefined}
    this.request=undefined;this.value=empty;this.publish({})
  }
  private fail=(e?:unknown)=>{
    this.stop()
    this.publish({error:e instanceof Error&&!(e instanceof DOMException)?e.message:'Audio could not play. Try tapping play again.'})
  }
  async play(req:PlayRequest){
    this.stop()
    const controller=this.abort=new AbortController()
    this.request=req
    this.publish({key:req.key,line:req.line,status:'loading'})
    const {signal}=controller
    try{
      const clip:Clip|Spoken=req.audio?{audio:new Blob([req.audio],{type:'audio/wav'}),line:req.line,source:'Your recording'}:req.study?await soundSequence(req.line,signal):await reference(req.text,req.line,signal,req.sound)
      if(signal.aborted)return
      this.publish({line:clip.line,source:clip.source,visemes:'visemes' in clip?clip.visemes??[]:[]})
      if('utterance' in clip){
        const voice=this.speech=clip.utterance
        // SpeechSynthesis has no sample cursor. Resume from the nearest
        // word, then re-anchor our estimated clock on each word event.
        const requested=(req.offset??0)*clip.line.durationMs
        const startAt=segmentAt(clip.line,requested)?.wordIndex??0
        const startMs=clip.line.segments.find(s=>s.wordIndex===startAt)?.startMs??0
        if(startAt)voice.text=clip.line.words.slice(startAt).map(w=>w.word).join(' ')
        voice.rate=this.speed
        voice.onstart=()=>{
          if(signal.aborted)return
          this.offset=startMs;this.anchor=performance.now();this.publish({status:'playing'});this.tick()
        }
        voice.onboundary=e=>{
          if(signal.aborted||e.name!=='word')return
          const n=startAt+voice.text.slice(0,e.charIndex).trim().split(/\s+/).filter(Boolean).length
          this.anchor=performance.now();this.offset=clip.line.segments.find(s=>s.wordIndex===n)?.startMs??this.value.ms
        }
        voice.onend=this.finish
        voice.onerror=()=>{if(!signal.aborted)this.fail()}
        window.speechSynthesis.speak(voice)
      }else{
        const audio=this.media=new Audio()
        this.url=URL.createObjectURL(clip.audio)
        audio.preload='auto';audio.src=this.url
        audio.preservesPitch=true;audio.playbackRate=this.speed
        audio.onloadedmetadata=()=>{
          if(req.offset&&Number.isFinite(audio.duration))audio.currentTime=mapClock(req.offset*req.line.durationMs,req.line,clip.line)/clip.line.durationMs*audio.duration
        }
        audio.onseeked=()=>{if(!signal.aborted)this.commitSeek()}
        audio.onended=this.finish
        audio.onerror=()=>{if(!signal.aborted)this.fail()}
        await audio.play()
        if(!signal.aborted){this.publish({status:'playing'});this.tick()}
      }
    }catch(e){if(!signal.aborted)this.fail(e)}
  }
  pause=()=>{
    if(this.value.status!=='playing')return
    this.media?.pause()
    if(this.speech)window.speechSynthesis.pause()
    cancelAnimationFrame(this.frame);this.publish({status:'paused'})
  }
  resume=()=>{
    if(this.value.status!=='paused')return
    const signal=this.abort?.signal
    this.commitSeek(true)
    if(this.media)void this.media.play().catch(()=>{if(!signal?.aborted)this.fail()})
    if(this.speech&&this.speech.rate!==this.speed&&this.request){
      void this.play({...this.request,offset:this.value.ms/Math.max(this.request.line.durationMs,1)})
      return
    }
    if(this.speech){this.anchor=performance.now();this.offset=this.value.ms;window.speechSynthesis.resume()}
    this.publish({status:'playing'});this.tick()
  }
  private commitSeek(resuming=false){
    const audio=this.media
    // Coalesce rapid scrubs. Overlapping seeks to and from end-of-stream
    // can strand a Chromium WAV decoder in HAVE_CURRENT_DATA indefinitely.
    if(!audio||audio.seeking||this.pendingSeek===undefined||!Number.isFinite(audio.duration))return
    if(!resuming&&this.value.status==='paused')return
    const ratio=this.pendingSeek
    this.pendingSeek=undefined
    audio.currentTime=ratio===1&&resuming?0:Math.min(audio.duration-.0001,audio.duration*ratio)
  }
  seek=(ratio:number)=>{
    const audio=this.media
    if(audio&&Number.isFinite(ratio)&&Number.isFinite(audio.duration)&&this.value.line){
      this.pendingSeek=Math.max(0,Math.min(1,ratio))
      this.publish({ms:this.value.line.durationMs*this.pendingSeek})
      this.commitSeek()
      return true
    }
    return false
  }
  setSpeed=(n:number)=>{
    if(n===this.speed)return
    this.speed=n
    if(this.media)this.media.playbackRate=n
    if(this.speech&&this.request&&this.value.status!=='paused'){
      const offset=this.value.ms/Math.max(this.request.line.durationMs,1)
      void this.play({...this.request,offset})
    }
  }
}
