import {byIPA,wordsOf} from '@articula/phonetics'
import type {Attempt} from './history'
export type SoundStats={ipa:string;attempts:number;results:number;suggested:number;matched:number;recent:number;alternatives:Record<string,number>;scores:{value:number;provider:string;time:number}[]}
export function summary(entries:Attempt[]){
  const sounds=new Map<string,SoundStats>()
  let duration=0,words=0,exercises=0
  for(const item of entries){
    duration+=item.durationMs
    if(!item.text.startsWith('/'))words+=wordsOf(item.text).length
    if(item.kind!=='recording')exercises++
    for(const ipa of new Set(item.sounds)){
      if(!byIPA.has(ipa))continue
      const row:SoundStats=sounds.get(ipa)??{ipa,attempts:0,results:0,suggested:0,matched:0,recent:0,alternatives:{},scores:[]}
      row.attempts++
      row.recent=Math.max(row.recent,item.created)
      const phones=item.result?.words.flatMap(w=>w.phonemes).filter(p=>p.expectedIPA===ipa)??[]
      const scores=phones.map(p=>p.accuracy).filter((s):s is number=>s!==null)
      if(scores.length&&item.result)row.scores.push({value:scores.reduce((a,b)=>a+b,0)/scores.length,provider:item.result.provider,time:item.created})
      const alternative=item.suggestions?item.suggestions.find(s=>s.target===ipa)?.other:phones.find(p=>p.evidence&&p.detectedIPA&&byIPA.has(p.detectedIPA)&&p.detectedIPA!==ipa&&!['ɚɝ','ɝɚ','əʌ','ʌə','ɑɔ','ɔɑ','əɪ','ɪə'].includes(ipa+p.detectedIPA))?.detectedIPA
      if(alternative){
        row.alternatives[alternative]=(row.alternatives[alternative]??0)+1
        row.suggested++;row.results++
      }else if(phones.some(p=>p.evidence&&p.detectedIPA===ipa)){
        row.matched++;row.results++
      }
      sounds.set(ipa,row)
    }
  }
  const ranked=[...sounds.values()].sort((a,b)=>b.suggested-a.suggested||b.recent-a.recent)
  const next=ranked.find(s=>s.suggested>=2)
  return {duration,words,exercises,sessions:new Set(entries.map(i=>i.session)).size,sounds:ranked,next}
}
