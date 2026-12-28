import {fromArpa,soundFor,type Timeline} from '@articula/phonetics'
import type {AssessmentResult,PhonemeAssessment} from './types'
import vocab from './phoneme-vocab.json'
const names=Object.keys(vocab).sort((a,b)=>vocab[a as keyof typeof vocab]-vocab[b as keyof typeof vocab])
const channels=127,blank=124,frameMs=20

export function whiten(input:Float32Array){
  let mean=0,variance=0
  for(const x of input)mean+=x
  mean/=input.length
  for(const x of input)variance+=(x-mean)**2
  const sd=Math.sqrt(variance/input.length)+1e-7
  if(!Number.isFinite(sd)||sd<.0001)throw new Error('Insufficient audio')
  return input.map(v=>(v-mean)/sd)
}
type Peak={ipa:string;at:number;margin:number}
export function decodeCTC(scores:Float32Array){
  if(scores.length%channels||!scores.length)throw new Error('Invalid CTC dimensions')
  const result:Peak[]=[]
  let prev=blank
  for(let i=0;i<scores.length;i+=channels){
    let first=-Infinity,second=-Infinity,id=-1
    for(let c=0;c<channels;c++){
      const value=scores[i+c]
      if(!Number.isFinite(value))throw new Error('Non-finite CTC result')
      if(value>first){second=first;first=value;id=c}else if(value>second)second=value
    }
    const ipa=fromArpa(names[id]??'')
    if(ipa&&id!==blank){
      if(prev!==id)result.push({ipa,at:(i/channels+.5)*frameMs,margin:first-second})
      else result[result.length-1].margin=Math.max(result[result.length-1].margin,first-second)
    }
    prev=id
  }
  return result
}
const equivalent=(a:string,b:string)=>a===b||['əʌ','ʌə','ɚɝ','ɝɚ','ɑɔ','ɔɑ'].includes(a+b)
/** Align collapsed CTC peaks to the script using edit distance. Skip additions
 * and leave uncertain sounds unknown. Margins are evidence, never probabilities. */
export function alignPeaks(expected:string[],heard:Peak[]){
  const n=expected.length,m=heard.length
  const cost=Array.from({length:n+1},()=>new Uint16Array(m+1))
  for(let i=1;i<=n;i++)cost[i][0]=i
  for(let j=1;j<=m;j++)cost[0][j]=j
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){
    const penalty=equivalent(expected[i-1],heard[j-1].ipa)?0:1
    cost[i][j]=Math.min(cost[i-1][j-1]+penalty,cost[i][j-1]+1,cost[i-1][j]+1)
  }
  const aligned=Array<Peak|null>(n).fill(null)
  let i=n,j=m
  while(i&&j){
    const penalty=equivalent(expected[i-1],heard[j-1].ipa)?0:1
    if(cost[i][j]===cost[i-1][j-1]+penalty)aligned[--i]=heard[--j]
    else if(cost[i][j]===cost[i-1][j]+1)i--
    else j--
  }
  return {aligned,edits:cost[n][m]}
}
export function ctcAssessment(text:string,line:Timeline,logits:Float32Array,durationMs:number):AssessmentResult{
  const expected=line.segments.map(s=>s.ipa),heard=decodeCTC(logits)
  if(!heard.length)throw new Error('No clear sounds detected.')
  const {aligned,edits}=alignPeaks(expected,heard)
  const matches=(i:number)=>!!aligned[i]&&equivalent(expected[i],aligned[i]!.ipa)
  const agree=expected.filter((_,i)=>matches(i)).length
  const usable=expected.length>=2&&agree>=Math.max(1,Math.ceil(expected.length*.55))&&edits<=Math.max(1,Math.floor(expected.length*.4))
  const result:AssessmentResult={referenceText:text,recognisedText:null,locale:'en-US',words:[],accuracy:null,fluency:null,completeness:null,prosody:null,provider:'On-device CTC'}
  for(const [wordIndex,word] of line.words.entries()){
    const phones=line.segments.filter(s=>s.wordIndex===wordIndex)
    const phonemes=phones.map(({ipa,index}):PhonemeAssessment=>{
      const peak=aligned[index]
      const neighbours=(index===0||matches(index-1))&&(index===expected.length-1||matches(index+1))
      const known=peak&&soundFor(ipa).confusions.includes(peak.ipa)
      const clear=usable&&peak&&!word.guessed&&(matches(index)?peak.margin>=1.4:known&&neighbours&&peak.margin>=2.6)
      const start=usable&&peak?Math.max(0,((aligned[index-1]?.at??Math.max(0,peak.at-120))+peak.at)/2):null
      const end=peak?Math.min(durationMs,(peak.at+(aligned[index+1]?.at??peak.at+180))/2):null
      return {wordIndex,expectedIPA:ipa,detectedIPA:clear?peak.ipa:null,evidence:clear?'ctc':null,accuracy:null,alternatives:[],startMs:start,durationMs:start==null||end==null?null:Math.max(0,end-start)}
    })
    const startMs=phonemes[0]?.startMs??null,last=phonemes.at(-1)
    result.words.push({word:word.word,phonemes,accuracy:null,errorType:null,startMs,durationMs:startMs==null||last?.startMs==null?null:last.startMs+(last.durationMs??0)-startMs})
  }
  return result
}
