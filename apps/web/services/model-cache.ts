import {openDB} from 'idb'
const store='verified'
const key='phones-ca77c146'
async function cache(){
  return openDB('articula-models',1,{upgrade(db){db.createObjectStore(store)}})
}
export async function hasModel(){
  const db=await cache()
  try{return (await db.count(store,key))>0}finally{db.close()}
}
export async function getModel():Promise<Blob|undefined>{
  const db=await cache()
  try{return await db.get(store,key)}finally{db.close()}
}
export async function putModel(bytes:ArrayBuffer){
  const db=await cache()
  try{await db.put(store,new Blob([bytes]),key)}finally{db.close()}
}
export async function removeModel(){
  const db=await cache()
  try{await db.clear(store)}finally{db.close()}
}
