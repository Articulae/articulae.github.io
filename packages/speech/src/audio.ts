export const sampleRate=16000, recordLimit=20, maxWav=44+sampleRate*recordLimit*2

// Windowed-sinc interpolation. The low-pass cutoff follows the lower Nyquist
// frequency. Reuse polyphase coefficients for common hardware sample rates.
export function resample(samples:Float32Array,rate:number,to=sampleRate){
  if(!Number.isFinite(rate+to)||Math.min(rate,to)<1||Math.max(rate,to)>384000)throw new RangeError('Invalid sample rate')
  if(rate===to)return samples.slice()
  const ratio=rate/to
  const output=new Float32Array(Math.round(samples.length/ratio))
  const cutoff=Math.min(1,1/ratio)*.94
  const width=Math.ceil(18/cutoff)
  const phases=new Map<number,Float64Array>()
  for(let i=0;i<output.length;i++){
    const t=i*ratio,center=Math.floor(t),frac=Math.round((t-center)*1024)
    let kernel=phases.get(frac)
    if(!kernel){
      kernel=new Float64Array(width*2+1)
      let norm=0
      for(let j=-width;j<=width;j++){
        const x=j-frac/1024,a=Math.PI*x*cutoff,w=Math.PI*x/width
        const tap=(a===0?1:Math.sin(a)/a)*(.42+.5*Math.cos(w)+.08*Math.cos(2*w))
        kernel[j+width]=tap;norm+=tap
      }
      for(let k=0;k<kernel.length;k++)kernel[k]/=norm
      phases.set(frac,kernel)
    }
    let value=0
    for(let k=0;k<kernel.length;k++)value+=kernel[k]*(samples[center+k-width]??0)
    output[i]=value
  }
  return output
}

export function encodeWav(pcm:Float32Array,rate=sampleRate){
  const bytes=new ArrayBuffer(44+pcm.length*2)
  const data=new DataView(bytes)
  function label(offset:number,value:string){for(let i=0;i<value.length;i++)data.setUint8(offset+i,value.charCodeAt(i))}
  label(0,'RIFF');data.setUint32(4,bytes.byteLength-8,true);label(8,'WAVEfmt ')
  data.setUint32(16,16,true);data.setUint16(20,1,true);data.setUint16(22,1,true)
  data.setUint32(24,rate,true);data.setUint32(28,rate*2,true);data.setUint16(32,2,true);data.setUint16(34,16,true)
  label(36,'data');data.setUint32(40,pcm.length*2,true)
  pcm.forEach((x,i)=>data.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,x))*(x<0?32768:32767)),true))
  return bytes
}
/** Accept only Articula's canonical mono WAV envelope, including exact lengths. */
export function validWav(audio:ArrayBuffer){
  if(audio.byteLength<44+3200||audio.byteLength>maxWav||audio.byteLength%2!==0)return false
  const view=new DataView(audio)
  const u32=(at:number)=>view.getUint32(at,true), u16=(at:number)=>view.getUint16(at,true)
  return u32(0)===0x46464952&&u32(4)===audio.byteLength-8&&u32(8)===0x45564157&&u32(12)===0x20746d66&&
    u32(16)===16&&u16(20)===1&&u16(22)===1&&u32(24)===sampleRate&&u32(28)===sampleRate*2&&u16(32)===2&&
    u16(34)===16&&u32(36)===0x61746164&&u32(40)===audio.byteLength-44
}
export function decodeWav(audio:ArrayBuffer){
  if(!validWav(audio))throw new Error('Expected mono PCM WAV at 16 kHz')
  return Float32Array.from(new Int16Array(audio,44),v=>v/32768)
}
export function peaks(samples:Float32Array,bars=92){
  const width=samples.length/bars
  return Array.from({length:bars},(_,i)=>{
    let max=0
    for(let j=Math.floor(i*width);j<(i+1)*width&&j<samples.length;j++)max=Math.max(max,Math.abs(samples[j]))
    return max
  })
}
export function recordingQuality(pcm:Float32Array){
  let clip=0,peak=0
  const frames:number[]=[]
  for(let i=0;i<pcm.length;i+=320){
    let sum=0
    const len=Math.min(320,pcm.length-i)
    for(let j=i;j<i+len;j++){
      const x=pcm[j];sum+=x*x;peak=Math.max(peak,Math.abs(x))
      if(Math.abs(x)>.995)clip++
    }
    frames.push(Math.sqrt(sum/len))
  }
  const levels=[...frames].sort((a,b)=>a-b)
  const active=frames.filter(f=>f>.002).length
  if(!pcm.length||peak<.002||active<4||active<frames.length*.06)return {usable:false,warning:'Mostly silence. Check your microphone and try again.'}
  if(clip>pcm.length*.001)return {usable:true,warning:'The recording may be clipped. Move a little farther from the microphone.'}
  if(peak<.038||levels[Math.floor(levels.length*.95)]<.009)return {usable:true,warning:'Your voice is very quiet. Try moving closer to the microphone.'}
  if(frames.length>90&&levels[Math.floor(levels.length*.12)]>.025&&levels[Math.floor(levels.length*.88)]<levels[Math.floor(levels.length*.12)]*2)
    return {usable:true,warning:'There is a steady loud signal. Check for background noise.'}
  return {usable:true,warning:null}
}
export type CaptureState='idle'|'requesting'|'recording'|'finishing'
export type Take={id:string;created:number;wav:ArrayBuffer;durationMs:number;wave:number[];warning:string|null;usable:boolean}
export function makeTake(input:Float32Array,rate:number):Take{
  const pcm=resample(input.subarray(0,rate*recordLimit),rate)
  const time=Date.now()
  return {id:crypto.randomUUID(),created:time,wav:encodeWav(pcm),durationMs:pcm.length/16,wave:peaks(pcm),...recordingQuality(pcm)}
}
