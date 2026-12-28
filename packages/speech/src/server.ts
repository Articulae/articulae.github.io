import * as sdk from 'microsoft-cognitiveservices-speech-sdk'
import {z} from 'zod'
import type {Viseme} from '@articula/phonetics'
import {normalizeAzure,normalizeCalliphon} from './assessment'
import type {PronunciationAssessmentProvider,SpeechSynthesisProvider,ArticulatoryInferenceProvider} from './types'

function invoke<T>(signal:AbortSignal,run:(success:(value:T)=>void,failure:()=>void)=>void){
  return new Promise<T>((resolve,reject)=>{
    signal.throwIfAborted()
    const fail=()=>{signal.removeEventListener('abort',fail);reject(new Error('Speech service unavailable'))}
    signal.addEventListener('abort',fail,{once:true})
    try{run(result=>{signal.removeEventListener('abort',fail);resolve(result)},fail)}catch{fail()}
  })
}
export class AzureSpeech implements PronunciationAssessmentProvider,SpeechSynthesisProvider {
  constructor(private key:string,private region:string){}
  private config(){
    const config=sdk.SpeechConfig.fromSubscription(this.key,this.region)
    config.speechRecognitionLanguage='en-US'
    return config
  }
  async assess(audio:ArrayBuffer,text:string,signal:AbortSignal){
    signal.throwIfAborted()
    const input=sdk.AudioConfig.fromWavFileInput(Buffer.from(audio),'practice.wav')
    const recognizer=new sdk.SpeechRecognizer(this.config(),input)
    try{
      const assessment=new sdk.PronunciationAssessmentConfig(text,sdk.PronunciationAssessmentGradingSystem.HundredMark,sdk.PronunciationAssessmentGranularity.Phoneme,true)
      assessment.phonemeAlphabet='IPA'
      assessment.nbestPhonemeCount=5
      assessment.enableProsodyAssessment=true
      assessment.applyTo(recognizer)
      const result=await invoke<sdk.SpeechRecognitionResult>(signal,(success,failure)=>recognizer.recognizeOnceAsync(success,failure))
      if(result.reason!==sdk.ResultReason.RecognizedSpeech)throw new Error('No speech result')
      return normalizeAzure(JSON.parse(result.properties.getProperty(sdk.PropertyId.SpeechServiceResponse_JsonResult)),text)
    }finally{recognizer.close();input.close()}
  }
  async synthesize(text:string,signal:AbortSignal){
    signal.throwIfAborted()
    const config=this.config()
    config.speechSynthesisVoiceName='en-US-JennyNeural'
    config.speechSynthesisOutputFormat=sdk.SpeechSynthesisOutputFormat.Riff24Khz16BitMonoPcm
    const synth=new sdk.SpeechSynthesizer(config,null)
    const visemes:Viseme[]=[],words:{startMs:number;text:string}[]=[]
    synth.visemeReceived=(_,e)=>visemes.push({id:e.visemeId,startMs:e.audioOffset/10000})
    synth.wordBoundary=(_,e)=>{
      if(e.boundaryType===sdk.SpeechSynthesisBoundaryType.Word)words.push({text:e.text,startMs:e.audioOffset/10000})
    }
    try{
      const result=await invoke<sdk.SpeechSynthesisResult>(signal,(success,failure)=>synth.speakTextAsync(text,success,failure))
      if(result.reason!==sdk.ResultReason.SynthesizingAudioCompleted||!result.audioData?.byteLength)throw new Error('No synthesis result')
      return {audio:result.audioData,visemes,words,durationMs:result.audioDuration/10000}
    }finally{synth.close()}
  }
}
export class Calliphon implements PronunciationAssessmentProvider{
  constructor(private key:string){}
  async assess(wav:ArrayBuffer,text:string,signal:AbortSignal){
    const data=new FormData()
    data.set('audio',new Blob([wav],{type:'audio/wav'}),'practice.wav')
    data.set('text',text)
    // The published contract does not define mouth channel axes or field order.
    data.set('mouth','false')
    const response=await fetch('https://api.calliphon.com/v1/check',{method:'POST',body:data,headers:{Authorization:'Bearer '+this.key},signal,cache:'no-store',redirect:'error'})
    if(!response.ok)throw new Error('No assessment result')
    return normalizeCalliphon(await response.json(),text)
  }
}

const point=z.object({x:z.number().min(0).max(1),y:z.number().min(0).max(1)})
const frames=z.array(z.object({timestampMs:z.number().nonnegative().max(20000),tongueTip:point,tongueBody:point,tongueDorsum:point,upperLip:point,lowerLip:point,jaw:point})).min(1).max(2001)
export class InversionService implements ArticulatoryInferenceProvider{
  constructor(private origin:string){}
  async infer(audio:ArrayBuffer,signal:AbortSignal){
    const response=await fetch(new URL('/infer',this.origin),{method:'POST',headers:{'content-type':'audio/wav'},body:audio,signal,cache:'no-store',redirect:'error'})
    if(!response.ok)throw new Error('No inference result')
    const data=frames.parse((await response.json()).frames)
    if(data.some((f,i)=>i&&data[i-1].timestampMs>=f.timestampMs)||data.at(-1)!.timestampMs>(audio.byteLength-44)/32+20)throw new Error('Invalid timing')
    return data
  }
}
