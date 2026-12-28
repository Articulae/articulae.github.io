import * as ort from 'onnxruntime-web/webgpu'
import {whiten} from '@articula/speech'
import {getModel,putModel} from '../services/model-cache'

const url='https://huggingface.co/vksbhandary/pronunciation-en/resolve/1fbf522b4a99cb5798c8a3f86a4d7707cd1ee1c2/model.int8.onnx'
const size=317184449,digest='ca77c146b9cb568ae173d327ef3cf72e7f09a147ab829d572f8eba2ad28b2508'

ort.env.wasm.wasmPaths=new URL('/ort/',self.location.origin).href
ort.env.wasm.numThreads=1
ort.env.wasm.proxy=false
ort.env.logLevel='error'
let session:ort.InferenceSession|undefined
async function verify(bytes:ArrayBuffer){
  if(bytes.byteLength!==size)throw new Error('The model is incomplete or has the wrong size.')
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  if([...hash].map(n=>n.toString(16).padStart(2,'0')).join('')!==digest)throw new Error('The model checksum did not match.')
}
async function download(){
  const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'})
  if(!res.ok||!res.body)throw new Error('The model could not be downloaded.')
  const reader=res.body.getReader(),bytes=new Uint8Array(size)
  let received=0,percent=-1
  while(true){
    const {value,done}=await reader.read()
    if(done)break
    if(received+value.byteLength>size)throw new Error('Unexpected model size.')
    bytes.set(value,received);received+=value.byteLength
    const n=Math.floor(received/size*100)
    if(n!==percent){percent=n;self.postMessage({progress:percent})}
  }
  if(received!==size)throw new Error('Download was interrupted.')
  return bytes.buffer
}
async function run(samples:Float32Array){
  if(!session)throw new Error('Enable the model first.')
  const input=new ort.Tensor('float32',whiten(samples),[1,samples.length])
  const outputs=await session.run({audio:input})
  try{
    const output=outputs.logits
    if(output.type!=='float32'||output.dims[0]!==1||output.dims[2]!==127||output.dims[1]<1)throw new Error('Unexpected model output')
    const result=(output.data as Float32Array).slice()
    if(!result.every(Number.isFinite))throw new Error('Invalid model result')
    return result
  }finally{input.dispose();Object.values(outputs).forEach(t=>t.dispose())}
}
async function load(install:boolean,file?:File,accelerate=false){
  let bytes:ArrayBuffer|undefined
  if(install){
    if(file&&file.size!==size)throw new Error('Incorrect model file size.')
    bytes=file?await file.arrayBuffer():await download()
    await verify(bytes)
    await putModel(bytes).catch(()=>self.postMessage({memoryOnly:true}))
  }else{
    bytes=await (await getModel())?.arrayBuffer()
    if(!bytes)throw new Error('Download the model first.')
    await verify(bytes)
  }
  self.postMessage({progress:100})
  async function create(gpu:boolean){
    session=await ort.InferenceSession.create(bytes!,{executionProviders:gpu?['webgpu','wasm']:['wasm'],graphOptimizationLevel:'all',enableCpuMemArena:false})
    // Verify the actual graph on a deterministic input before enabling assessment.
    await run(Float32Array.from({length:8000},(_,i)=>Math.sin(.011*i*i)*.14))
  }
  if(accelerate&&'gpu' in navigator){
    try{
      const adapter=await navigator.gpu.requestAdapter()
      if(adapter){
        ort.env.webgpu.adapter=adapter
        await create(true)
        return 'WebGPU requested · WASM fallback'
      }
    }catch{await session?.release();session=undefined}
  }
  await create(false)
  return 'WebAssembly'
}
self.onmessage=async({data}:{data:{action:'install'|'load'|'analyze';file?:File;gpu?:boolean;samples?:Float32Array}})=>{
  try{
    if(data.action==='analyze'&&data.samples){
      const logits=await run(data.samples)
      self.postMessage({logits},{transfer:[logits.buffer]})
    }else self.postMessage({backend:await load(data.action==='install',data.file,data.gpu)})
  }catch(e){
    const safe=e instanceof Error&&/^(The model|Download|Incorrect model|Unexpected model)/.test(e.message)
    self.postMessage({error:safe?e.message:'Unable to run this model. Check memory and browser storage, or try WebAssembly.'})
  }
}
