import {z} from 'zod'
import {maxWav,validWav} from '@articula/speech'

export type Capabilities={azure:boolean;calliphon:boolean;articulation:boolean}
function serviceUrl(){
  const raw=process.env.ARTICULATION_SERVICE_URL
  if(!raw||process.env.ENABLE_ADVANCED_ARTICULATION!=='true')return
  try{
    const url=new URL(raw)
    const internal=['localhost','127.0.0.1','[::1]'].includes(url.hostname)
    if(url.protocol==='https:'||(internal&&url.protocol==='http:'))return url.origin
  }catch{return}
}
export function capabilities():Capabilities{
  const enabled=process.env.ENABLE_CLOUD_ASSESSMENT==='true'
  return {
    azure:enabled&&!!process.env.AZURE_SPEECH_KEY?.trim()&&/^[a-z0-9-]{2,40}$/.test(process.env.AZURE_SPEECH_REGION??''),
    calliphon:enabled&&!!process.env.CALLIPHON_KEY?.trim(),
    articulation:!!serviceUrl()
  }
}
export async function available(){
  const config=capabilities(),origin=serviceUrl()
  if(origin){
    try{
      const r=await fetch(new URL('/health',origin),{signal:AbortSignal.timeout(2200),cache:'no-store',redirect:'error'})
      config.articulation=r.ok&&(await r.json()).ready===true
    }catch{config.articulation=false}
  }
  return config
}
const text=z.string().trim().min(1).max(240).regex(/[a-zA-Z0-9]/).refine(s=>!/[\p{Cc}]/u.test(s))
const recording=z.string().min(1).max(Math.ceil(maxWav/3)*4)
const consent=z.literal(true)
const synthesis=z.strictObject({consent,text})
const assessment=z.strictObject({consent,text,provider:z.enum(['azure','calliphon']),wav:recording})
const articulation=z.strictObject({consent,wav:recording})
const buckets=new Map<string,{until:number;count:number}>()
function limited(request:Request){
  const now=Date.now()
  // Use one shared quota unless a trusted reverse proxy overwrites X-Real-IP.
  const key=process.env.TRUST_PROXY==='true'?request.headers.get('x-real-ip')?.slice(0,64)??'shared':'shared'
  for(const [id,b] of buckets)if(b.until<=now)buckets.delete(id)
  const bucket=buckets.get(key)??{until:now+60_000,count:0}
  if(!buckets.has(key)&&buckets.size>=1024)return true
  buckets.set(key,bucket)
  return ++bucket.count>24
}
export function response(data:unknown,status=200){
  return Response.json(data,{status,headers:{'Cache-Control':'no-store, max-age=0'}})
}
class BadRequest extends Error{constructor(public status:number){super('Invalid request')}}
async function read(request:Request,limit:number,signal:AbortSignal):Promise<unknown>{
  if(request.headers.get('content-type')?.split(';')[0]!=='application/json')throw new BadRequest(415)
  if(Number(request.headers.get('content-length'))>limit)throw new BadRequest(413)
  const reader=request.body?.getReader()
  if(!reader)throw new BadRequest(400)
  const chunks:Uint8Array[]=[]
  let size=0
  const cancel=()=>{void reader.cancel().catch(()=>{})}
  signal.addEventListener('abort',cancel,{once:true})
  try{
    while(true){
      signal.throwIfAborted()
      const {value,done}=await reader.read()
      if(done)break
      size+=value.byteLength
      if(size>limit){cancel();throw new BadRequest(413)}
      chunks.push(value)
    }
    signal.throwIfAborted()
    try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw new BadRequest(400)}
  }finally{reader.releaseLock();signal.removeEventListener('abort',cancel)}
}
function decode(value:string){
  const audio=Buffer.from(value,'base64')
  if(audio.toString('base64')!==value)throw new BadRequest(400)
  const data=Uint8Array.from(audio).buffer
  if(!validWav(data))throw new BadRequest(422)
  return data
}
type Operation='assessment'|'articulation'|'synthesis'
export async function handle(request:Request,op:Operation){
  const url=new URL(request.url),origin=request.headers.get('origin')
  const local=['127.0.0.1','localhost','[::1]'].includes(url.hostname)
  if(url.protocol!=='https:'&&!local)return response({error:'HTTPS required.'},403)
  if((origin&&origin!==url.origin)||request.headers.get('sec-fetch-site')==='cross-site')return response({error:'Same origin required.'},403)
  if(limited(request))return response({error:'Please wait before trying again.'},429)
  const config=capabilities()
  const offline=response({error:'This provider is unavailable.'},503)
  const signal=AbortSignal.any([request.signal,AbortSignal.timeout(25000)])
  try{
    const data=await read(request,op==='synthesis'?2048:858000,signal)
    const input=({assessment,synthesis,articulation}[op]).safeParse(data)
    if(!input.success)return response({error:'Check the input and consent.'},400)
    const args=input.data
    if(!('text' in args)){
      if(!config.articulation)return offline
      const wav=decode(args.wav)
      const {InversionService}=await import('@articula/speech/server')
      const frames=await new InversionService(serviceUrl()!).infer(wav,signal)
      return response({frames})
    }
    const provider='provider' in args&&args.provider==='calliphon'?'calliphon':'azure'
    if(!config[provider])return offline
    const {AzureSpeech,Calliphon}=await import('@articula/speech/server')
    const azure=()=>new AzureSpeech(process.env.AZURE_SPEECH_KEY!,process.env.AZURE_SPEECH_REGION!)
    if('wav' in args&&typeof args.wav==='string'){
      const engine=provider==='azure'?azure():new Calliphon(process.env.CALLIPHON_KEY!)
      return response(await engine.assess(decode(args.wav),args.text,signal))
    }
    const {audio,...rest}=await azure().synthesize(args.text,signal)
    return response({...rest,wav:Buffer.from(audio).toString('base64')})
  }catch(e){
    if(e instanceof BadRequest)return response({error:'Invalid audio or request.'},e.status)
    // Upstream messages may include text, audio or credential information.
    return response({error:signal.aborted?'Request cancelled or timed out.':'No usable result from the provider.'},signal.aborted?504:502)
  }
}
