// A silent sink. Transfer short mono blocks instead of keeping a worklet-side
// recording or routing microphone samples to the user's speakers.
class MonoCapture extends AudioWorkletProcessor {
  constructor(){
    super()
    this.block=new Float32Array(2048)
    this.written=0
    this.port.onmessage=()=>{this.flush();this.port.postMessage(null)}
  }
  flush(){
    if(!this.written)return
    const samples=this.block.slice(0,this.written)
    this.port.postMessage(samples,[samples.buffer])
    this.written=0
  }
  process(inputs){
    const channels=inputs[0]
    if(!channels.length)return true
    for(let i=0;i<channels[0].length;i++){
      let v=0
      for(const channel of channels)v+=channel[i]
      this.block[this.written++]=v/channels.length
      if(this.written===this.block.length)this.flush()
    }
    return true
  }
}
registerProcessor('mono-capture',MonoCapture)
