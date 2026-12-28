import {ctcAssessment,decodeWav,type AssessmentResult} from '@articula/speech'
import type {Timeline} from '@articula/phonetics'
import {useStudio} from '@/stores/studio'
import {create} from 'zustand'
import {hasModel,removeModel} from './model-cache'

type State={busy:boolean;progress:number;backend?:string;error?:string;cached?:boolean}
export const useDevice=create<State>(()=>({busy:false,progress:0}))
let worker:Worker|undefined
let timer:ReturnType<typeof setTimeout>|undefined
let job:{reject:(e:Error)=>void}|undefined
export async function checkModel(){
  const cached=await hasModel().catch(()=>false)
  useDevice.setState({cached})
}
export function unload(){
  clearTimeout(timer);worker?.terminate();worker=undefined
  job?.reject(new Error('Device analysis stopped.'));job=undefined
  useDevice.setState({busy:false,progress:0,backend:undefined,error:undefined})
  if(useStudio.getState().access.mode==='device')useStudio.getState().setAccess({mode:'local',advanced:false,synthesis:false})
}
export async function forgetModel(){
  unload()
  try{await removeModel();useDevice.setState({cached:false})}
  catch{useDevice.setState({error:'Could not access saved models. Check your browser storage.'})}
}
export function enableModel(install:boolean,gpu:boolean,file?:File){
  unload()
  let cached=true
  function fail(error:string){unload();useDevice.setState({error});void checkModel()}
  try{
    const instance=worker=new Worker('/ort/device.js',{type:'module'})
    useDevice.setState({busy:true})
    instance.onmessage=({data})=>{
      if(instance!==worker)return
      if(data.memoryOnly)cached=false
      if(data.error){fail(data.error);return}
      if(data.progress!==undefined)useDevice.setState({progress:data.progress})
      if(data.backend){
        clearTimeout(timer)
        useDevice.setState({busy:false,backend:data.backend,cached})
        useStudio.getState().setAccess({mode:'device',advanced:false,synthesis:false})
      }
    }
    instance.onerror=()=>{if(instance===worker)fail('The AI worker could not start on this device.')}
    timer=setTimeout(()=>fail('Installation timed out. Try importing the model file.'),install?600000:90000)
    instance.postMessage({action:install?'install':'load',file,gpu})
  }catch{fail('This browser cannot start the AI worker.')}
}
export function analyzeDevice(wav:ArrayBuffer,text:string,line:Timeline,signal:AbortSignal):Promise<AssessmentResult>{
  return new Promise((resolve,reject)=>{
    const engine=worker
    if(!engine||useStudio.getState().access.mode!=='device'||!useDevice.getState().backend||job)throw new Error('Enable on-device AI in Settings.')
    signal.throwIfAborted()
    const samples=decodeWav(wav),duration=samples.length/16
    const end=()=>{clearTimeout(timer);job=undefined;signal.removeEventListener('abort',cancel)}
    const cancel=()=>{end();reject(new Error('Analysis cancelled.'));unload()}
    job={reject}
    signal.addEventListener('abort',cancel,{once:true})
    timer=setTimeout(cancel,90000)
    engine.onmessage=({data})=>{
      end()
      if(data.error){reject(new Error(data.error));return}
      try{resolve(ctcAssessment(text,line,data.logits,duration))}catch(e){reject(e)}
    }
    engine.onerror=cancel
    engine.postMessage({action:'analyze',samples},[samples.buffer])
  })
}
