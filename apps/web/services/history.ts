import {openDB,type DBSchema} from 'idb'
import type {Timeline} from '@articula/phonetics'
import {analyzeResult,type AssessmentResult,type Take} from '@articula/speech'
import {useStudio} from '@/stores/studio'

export interface Attempt {
  id:string;created:number;session:string;text:string;durationMs:number;sounds:string[]
  kind:'recording'|'exercise'|'listening'
  focus?:string;exercise?:string;correct?:boolean
  result?:AssessmentResult
  suggestions?:{target:string;other:string}[]
  audio?:ArrayBuffer
}
interface PracticeDB extends DBSchema{attempts:{key:string;value:Attempt}}

// A local entry ID must also work on plain HTTP during LAN development.
// getRandomValues is available in that context, randomUUID is not.
export function localId(){
  if(typeof crypto.randomUUID==='function')return crypto.randomUUID()
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')
}
let session:string|undefined
export function sessionId(){return session??=localId()}
const store='attempts'
function connect(){
  return openDB<PracticeDB>('articula-history',1,{upgrade:db=>db.createObjectStore(store,{keyPath:'id'})})
}
let db:ReturnType<typeof connect>|undefined
const database=()=>db??=connect()
export async function listAttempts(){
  const entries=await (await database()).getAll(store)
  return entries.sort((a,b)=>b.created-a.created)
}
export async function addAttempt(attempt:Attempt,take?:Take){
  const {prefs,refresh}=useStudio.getState()
  if(!prefs.history)return
  const entry={...attempt,audio:prefs.keepAudio?take?.wav:undefined}
  await (await database()).put(store,entry)
  refresh()
}
export async function saveResult(id:string,result:AssessmentResult,line:Timeline){
  if(!useStudio.getState().prefs.history)return
  const tx=(await database()).transaction(store,'readwrite')
  const entry=await tx.store.get(id)
  if(entry){
    const suggestions=analyzeResult(line,result).corrections.map(f=>({target:f.segment.ipa,other:f.detected}))
    await tx.store.put({...entry,result,suggestions})
  }
  await tx.done;useStudio.getState().refresh()
}
export async function deleteAttempt(id:string){
  await (await database()).delete(store,id)
  useStudio.getState().refresh()
}
export async function clearHistory(){
  await (await database()).clear(store)
  useStudio.getState().refresh()
}
export async function clearAudio(){
  const tx=(await database()).transaction(store,'readwrite')
  let cursor=await tx.store.openCursor()
  while(cursor){
    if(cursor.value.audio){
      const record=cursor.value;delete record.audio
      await cursor.update(record)
    }
    cursor=await cursor.continue()
  }
  await tx.done
  useStudio.getState().refresh()
}
export function downloadHistory(entries:Attempt[]){
  const metadata=entries.map(item=>({...item,audio:undefined}))
  const url=URL.createObjectURL(new Blob([JSON.stringify(metadata,null,2)],{type:'application/json'}))
  const a=document.createElement('a')
  a.href=url;a.download='articula-history.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
