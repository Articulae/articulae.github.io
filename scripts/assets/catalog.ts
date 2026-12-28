import { readFileSync,writeFileSync } from 'node:fs'
import {phrases,pairs,drills,inventory,pronounce,audioKey} from '@articula/phonetics'
const dict=JSON.parse(readFileSync('apps/web/public/cmu.json','utf8'))
const lines=[...phrases,...Object.values(drills),'I sink so.','I think.','Think about it.','Hello.','How are you?','I love you.','Articula.','See how to say it.']
const words=[...inventory.flatMap(s=>s.examples),...pairs.flatMap(pair=>pair.slice(0,2)),...lines.flatMap(p=>audioKey(p).split(' '))]
const items:Record<string,string[][]>={}
for(const line of new Set([...words,...lines])){
  for(const accent of ['general','merged'] as const){
    const key=audioKey(line), spoken=pronounce(line,dict,accent)
    if(spoken.some(s=>s.guessed))console.log('Review',line)
    const tokens=spoken.map(s=>s.phones.map((phone,i)=>(s.stress[i]===1?'ˈ':s.stress[i]===2?'ˌ':'')+phone))
    if(accent==='merged'&&JSON.stringify(tokens)===JSON.stringify(items[key]))continue
    items[accent==='merged'?'~'+key:key]=tokens
  }
}
for(const s of inventory)items['/'+s.ipa]=[[s.ipa]]
writeFileSync(process.argv[2],JSON.stringify(items))
