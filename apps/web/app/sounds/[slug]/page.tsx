import {notFound} from 'next/navigation'
import {bySlug,inventory} from '@articula/phonetics'
import {Lesson} from './Lesson'

type Props={params:Promise<{slug:string}>}
export function generateStaticParams(){return inventory.map(({slug})=>({slug}))}
export async function generateMetadata({params}:Props){
  const s=bySlug((await params).slug)
  return s?{title:'How to say /'+s.ipa+'/ · '+s.name,description:'Learn /'+s.ipa+'/ as in “'+s.examples[0]+'”. '+s.steps[0].text+' See the mouth position, listen and practise.'}:{}
}
export default async function Page({params}:Props){
  const s=bySlug((await params).slug)
  if(!s)notFound()
  return <Lesson ipa={s.ipa}/>
}
