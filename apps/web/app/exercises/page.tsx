import {bySlug} from '@articula/phonetics'
import {Exercises} from './Exercises'
export const metadata={title:'Guided pronunciation exercises'}
export default async function Page({searchParams}:{searchParams:Promise<{sound?:string}>}){
  const {sound}=await searchParams
  return <Exercises initial={sound?bySlug(sound)?.ipa:undefined}/>
}
