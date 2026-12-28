/** Prepare weak rig labels from our own synthetic reference recordings.
 * This is a display calibration, never a validation set of human positions.
 */
import {readFileSync, writeFileSync} from 'node:fs'
import {audioKey, buildTimeline, demos, defaultPhrase, pronounce, sample, rest, type ArticulationPose} from '@articula/phonetics'
const dir='apps/web/public/'
const dict=JSON.parse(readFileSync(dir+'cmu.json','utf8'))
const entries:Record<string,[number,number,number[],number[]]>=JSON.parse(readFileSync(dir+'audio/english.json','utf8'))
const exclude=new Set([audioKey(defaultPhrase),'i think so','i sink so', ...demos.flatMap(d=>[d.word,d.alternative])])
function controls(p:ArticulationPose){
  const half=p.lipOpen*(1-p.lipClosure)/2
  return [p.tipX,p.tipY,p.bodyX,p.bodyY,p.dorsumX,p.dorsumY,p.lipProtrusion,.5+half,p.lipProtrusion,.5-half,p.jawAdvance,1-p.jawOpen].map(v=>+v.toFixed(5))
}
const examples=[]
let counter=0
for(const [text,[offset,bytes,durations]] of Object.entries(entries)){
  if(exclude.has(text)||text.startsWith('/')||text.startsWith('~'))continue
  const line=buildTimeline(pronounce(text,dict),durations,'synthesizer')
  if(line.segments.length!==durations.length||line.durationMs<380)continue
  const labels=Array.from({length:Math.ceil(line.durationMs/10)},(_,i)=>controls(sample(line,i*10)))
  examples.push({offset,bytes,holdout:counter++%7===0,labels})
}
writeFileSync(process.argv[2],JSON.stringify({examples,rest:controls(rest)}))
console.log(examples.length,'synthetic samples, with a disjoint holdout for mapping diagnostics.')
