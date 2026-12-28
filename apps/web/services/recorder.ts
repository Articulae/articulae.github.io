import {makeTake,recordLimit,type Take,type CaptureState} from '@articula/speech'

type Listener = {
  state:(s:CaptureState)=>void
  progress:(duration:number,peak:number)=>void
  complete:(t:Take)=>void
  error:(message:string)=>void
}
export class Recorder {
  private state:CaptureState='idle'
  private context?: AudioContext
  private stream?:MediaStream
  private source?:MediaStreamAudioSourceNode
  private sink?:AudioWorkletNode|ScriptProcessorNode
  private generation=0
  private blocks:Float32Array[]=[]
  private length=0
  private timer?:ReturnType<typeof setTimeout>
  private flushTimer?:ReturnType<typeof setTimeout>
  constructor(private events:Listener){}
  private change(s:CaptureState){this.state=s;this.events.state(s)}
  private dispose(){
    this.generation++
    clearTimeout(this.timer);clearTimeout(this.flushTimer)
    this.stream?.getTracks().forEach(t=>{t.onended=null;t.stop()})
    this.source?.disconnect()
    this.sink?.disconnect()
    if(this.sink&&'port' in this.sink)this.sink.port.close()
    if(this.context){this.context.onstatechange=null;void this.context.close().catch(()=>{})}
    this.context=undefined; this.source=undefined; this.sink=undefined;this.stream=undefined
    this.blocks=[];this.length=0
    this.change('idle')
  }
  cancel(){this.dispose()}
  private fail(text:string){this.dispose();this.events.error(text)}
  async start(){
    if(this.state!=='idle')return
    if(!navigator.mediaDevices?.getUserMedia||!window.AudioContext)return this.fail('Recording needs a supported browser on HTTPS or localhost.')
    this.change('requesting')
    const id=++this.generation
    try {
      const ctx=this.context=new AudioContext()
      const ready=ctx.resume().then(()=>true,()=>false)
      const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:{ideal:1},echoCancellation:false,autoGainControl:false,noiseSuppression:false},video:false})
      if(id!==this.generation){stream.getTracks().forEach(t=>t.stop());return}
      this.stream=stream
      const interrupted=()=>{if(id===this.generation)this.fail('Recording was interrupted. Reconnect your microphone and try again.')}
      if(!stream.getAudioTracks().length)return interrupted()
      stream.getAudioTracks().forEach(track=>{track.onended=interrupted})
      if(!await ready||id!==this.generation)return interrupted()
      this.source=ctx.createMediaStreamSource(stream)
      const receive=(data:Float32Array|null)=>{
        if(id!==this.generation)return
        if(data===null){this.finish();return}
        const limit=ctx.sampleRate*recordLimit
        const block=data.subarray(0,limit-this.length)
        this.blocks.push(block);this.length+=block.length
        let peak=0;for(const v of block)peak=Math.max(peak,Math.abs(v))
        this.events.progress(this.length/ctx.sampleRate,peak)
        if(this.length>=limit)this.finish()
      }
      if(ctx.audioWorklet){
        await ctx.audioWorklet.addModule('/audio/recorder.js')
        if(id!==this.generation)return
        const node=this.sink=new AudioWorkletNode(ctx,'mono-capture')
        node.port.onmessage=e=>receive(e.data)
        node.onprocessorerror=interrupted
      }else{
        // Compatibility path for older WebKit.
        const node=this.sink=ctx.createScriptProcessor(2048,1,1)
        node.onaudioprocess=e=>receive(e.inputBuffer.getChannelData(0).slice())
      }
      this.source.connect(this.sink);this.sink.connect(ctx.destination)
      ctx.onstatechange=()=>{if(ctx.state!=='running'&&this.state==='recording')interrupted()}
      this.change('recording')
      this.timer=setTimeout(()=>this.stop(),recordLimit*1000)
    }catch(e){
      if(id!==this.generation)return
      const name=(e as DOMException).name
      this.fail(name==='NotAllowedError'?'Microphone access was blocked. Allow it in your browser’s site settings, then try again.':name==='NotFoundError'?'No microphone found. Connect one and try again.':'The microphone could not start. Close other recording apps and try again.')
    }
  }
  stop(){
    if(this.state!=='recording')return
    this.change('finishing')
    if(this.sink&&'port' in this.sink){
      this.sink.port.postMessage('flush')
      this.flushTimer=setTimeout(()=>this.finish(),250)
    }else this.finish()
  }
  private finish(){
    if(!this.context)return
    const rate=this.context.sampleRate
    if(this.length<rate*.1)return this.fail('That was too short. Record a little longer.')
    const samples=new Float32Array(this.length)
    let cursor=0
    for(const b of this.blocks){samples.set(b,cursor);cursor+=b.length}
    this.dispose()
    this.events.complete(makeTake(samples,rate))
  }
}
