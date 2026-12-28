import {create} from 'zustand'
import {z} from 'zod'
import {defaultPhrase,type Dictionary,type Accent} from '@articula/phonetics'

const schema=z.object({
  speed:z.number().min(.25).max(1.25).default(.75),
  theme:z.enum(['system','light','dark']).default('light'),
  history:z.boolean().default(true),
  keepAudio:z.boolean().default(false),
  accent:z.enum(['general','merged']).default('general'),
  reduced:z.boolean().default(false),
  labels:z.boolean().default(true),
  air:z.boolean().default(true),
  technical:z.boolean().default(false),
  curled:z.boolean().default(false),
  voice:z.enum(['studio','browser']).default('studio')
})
export type Preferences = z.infer<typeof schema>
export type Mode='local'|'device'|'azure'|'calliphon'|'inversion'
export const modeNames:Record<Mode,string>={local:'Local practice',device:'On-device AI',azure:'Azure assessment',calliphon:'Calliphon assessment',inversion:'Movement estimates'}
export const modeLabel=(m:Mode)=>m==='azure'||m==='calliphon'?'Cloud · '+(m==='azure'?'Azure':'Calliphon'):modeNames[m]
export type Access = {mode:Mode;advanced:boolean;synthesis:boolean}
type Store={
  prefs:Preferences;ready:boolean;access:Access;dictionary?:Dictionary;dictionaryError:boolean
  text:string;focus?:string;isolated:boolean;speed:number;version:number
  update:(patch:Partial<Preferences>)=>void; setAccess:(access:Access)=>void
  practice:(text:string,focus?:string,isolated?:boolean)=>void
  setSpeed:(n:number)=>void; refresh:()=>void
}
const defaults=schema.parse({})
const local:Access={mode:'local',advanced:false,synthesis:false}
const key='articula.preferences.v1'
export const useStudio=create<Store>((set,get)=>({
  prefs:defaults,ready:false,access:local,dictionaryError:false,text:defaultPhrase,focus:'θ',isolated:false,speed:defaults.speed,version:0,
  update:patch=>{
    const prefs={...get().prefs,...patch}
    if(!prefs.history)prefs.keepAudio=false
    try {localStorage.setItem(key,JSON.stringify(prefs))}catch{/* Session preferences still work. */}
    set({prefs})
  },
  setAccess:access=>set({access:access.mode==='local'?local:access}),
  practice:(text,focus,isolated=false)=>set({text,focus,isolated}),
  setSpeed:speed=>{
    if(!Number.isFinite(speed)||speed<.25||speed>1.25)return
    get().update({speed})
    set({speed})
  },refresh:()=>set(s=>({version:s.version+1}))
}))
let dictionary:Promise<Dictionary>|undefined
export function fetchDictionary(){
  return dictionary??=fetch('/cmu.json').then(res=>{
    if(!res.ok)throw new Error('Dictionary unavailable')
    return res.json() as Promise<Dictionary>
  }).catch(e=>{dictionary=undefined;throw e})
}
export function initialize(){
  let prefs=defaults
  try {prefs=schema.parse(JSON.parse(localStorage.getItem(key)??'{}'))} catch { /* use local defaults */ }
  useStudio.setState({prefs,speed:prefs.speed,ready:true})
  fetchDictionary().then(dict=>useStudio.setState({dictionary:dict,dictionaryError:false})).catch(()=>useStudio.setState({dictionaryError:true}))
}
export const getAccent=():Accent=>useStudio.getState().prefs.accent
