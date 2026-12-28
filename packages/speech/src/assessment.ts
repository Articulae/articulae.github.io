import {z} from 'zod'
import {byIPA,normalizeIPA,audioKey,type Timeline,type Segment} from '@articula/phonetics'
import type {AssessmentResult,PhonemeAssessment,WordAssessment} from './types'

const score=z.number().min(0).max(100).nullish()
const time=z.number().min(0).max(3600*1e7).nullish()
const ticks=(value?:number|null)=>value==null?null:value/10000
const segmentTimes={Offset:time,Duration:time}
const stats=z.object({AccuracyScore:score,FluencyScore:score,CompletenessScore:score,ProsodyScore:score,ErrorType:z.string().nullish()})
const azurePhone=z.object({
  Phoneme:z.string(),...segmentTimes,
  PronunciationAssessment:z.object({
    AccuracyScore:score,
    NBestPhonemes:z.array(z.object({Phoneme:z.string(),Score:z.number().min(0).max(100)})).optional()
  }).optional()
})
const azureWord=z.object({Word:z.string(),...segmentTimes,PronunciationAssessment:stats.optional(),Phonemes:z.array(azurePhone).optional()})
const azure=z.object({DisplayText:z.string().optional(),NBest:z.array(z.object({Display:z.string().optional(),Lexical:z.string().optional(),PronunciationAssessment:stats.optional(),Words:z.array(azureWord)})).min(1)})
/** Azure's ranking values are 0–100 scores. They do not sum to 100.
 * Conservative UI gates only, not a calibrated probability model. */
export function rankedSound(expected:string,options:PhonemeAssessment['alternatives'],accuracy:number|null){
  const [winner,next]=options
  if(options.length<2||!winner||winner.confidence<80||winner.confidence-next.confidence<20||!byIPA.has(winner.ipa))return null
  if(expected!==winner.ipa&&(accuracy===null||accuracy>65))return null
  return winner.ipa
}
export function normalizeAzure(payload:unknown,referenceText:string):AssessmentResult{
  const raw=azure.parse(payload),top=raw.NBest[0],overall=top.PronunciationAssessment
  const words=top.Words.map((word,wordIndex):WordAssessment=>{
    const phonemes=(word.Phonemes??[]).map((phone):PhonemeAssessment=>{
      const expectedIPA=normalizeIPA(phone.Phoneme)
      const accuracy=phone.PronunciationAssessment?.AccuracyScore??null
      const alternatives=(phone.PronunciationAssessment?.NBestPhonemes??[]).map(a=>({ipa:normalizeIPA(a.Phoneme),confidence:a.Score})).sort((a,b)=>b.confidence-a.confidence)
      const detectedIPA=rankedSound(expectedIPA,alternatives,accuracy)
      return {expectedIPA,detectedIPA,accuracy,alternatives,startMs:ticks(phone.Offset),durationMs:ticks(phone.Duration),wordIndex,evidence:detectedIPA?'ranked':null}
    })
    return {word:word.Word,startMs:ticks(word.Offset),durationMs:ticks(word.Duration),phonemes,accuracy:word.PronunciationAssessment?.AccuracyScore??null,errorType:word.PronunciationAssessment?.ErrorType??null}
  })
  return {referenceText,recognisedText:top.Display??raw.DisplayText??top.Lexical??null,locale:'en-US',words,
    accuracy:overall?.AccuracyScore??null,fluency:overall?.FluencyScore??null,completeness:overall?.CompletenessScore??null,prosody:overall?.ProsodyScore??null,provider:'Azure Speech'}
}

const seconds={start:z.number().nonnegative(),end:z.number().nonnegative()}
const calliphon=z.object({
  score,
  words:z.array(z.object({word:z.string(),expected:z.array(z.string()),...seconds})),
  mistakes:z.array(z.object({word_index:z.number().int().nonnegative(),type:z.enum(['wrong','missing','extra']),expected:z.array(z.string()).optional(),heard:z.array(z.string()).optional(),...seconds}))
})
export function normalizeCalliphon(payload:unknown,referenceText:string):AssessmentResult{
  const raw=calliphon.parse(payload)
  const words=raw.words.map((word,wordIndex):WordAssessment=>{
    const mistakes=raw.mistakes.filter(m=>m.word_index===wordIndex)
    const ipa=word.expected.map(normalizeIPA)
    const phonemes=ipa.map((expectedIPA):PhonemeAssessment=>{
      // Only one-to-one, unambiguous substitutions. The API documents word
      // indices but not an index into repeated sounds within the same word.
      const match=mistakes.find(m=>m.type==='wrong'&&m.expected?.length===1&&normalizeIPA(m.expected[0])===expectedIPA&&m.heard?.length===1&&ipa.indexOf(expectedIPA)===ipa.lastIndexOf(expectedIPA))
      const alt=match?.heard?.[0]?normalizeIPA(match.heard[0]):null
      const detectedIPA=alt&&byIPA.has(alt)?alt:null
      return {expectedIPA,detectedIPA,accuracy:null,alternatives:[],wordIndex,
        startMs:match?match.start*1000:null,durationMs:match?Math.max(0,match.end-match.start)*1000:null,evidence:detectedIPA?'provider':null}
    })
    const labels={wrong:'Mispronunciation',missing:'Missing sound',extra:'Additional sound'}
    return {word:word.word,startMs:word.start*1000,durationMs:Math.max(0,word.end-word.start)*1000,phonemes,accuracy:null,errorType:mistakes.length?labels[mistakes[0].type]:null}
  })
  return {referenceText,recognisedText:null,locale:'en-US',words,accuracy:raw.score??null,fluency:null,completeness:null,prosody:null,provider:'Calliphon'}
}

export type Feedback={segment:Segment;detected:string;word:string;phone:PhonemeAssessment}
const interchangeable=(a:string,b:string)=>a===b||['ɚɝ','ɝɚ','ɑɔ','ɔɑ','əʌ','ʌə','əɪ','ɪə'].includes(a+b)
export function analyzeResult(line:Timeline,result:AssessmentResult){
  const corrections:Feedback[]=[],markers=new Map<number,'focus'|'match'>()
  const times=new Map<number,PhonemeAssessment>()
  let cursor=0
  for(const word of result.words){
    if(word.errorType==='Insertion')continue
    const index=line.words.findIndex((s,i)=>i>=cursor&&audioKey(s.word)===audioKey(word.word))
    if(index<0)continue
    cursor=index+1
    if(word.errorType==='Omission')continue
    const expected=line.words[index]
    const group=line.segments.filter(s=>s.wordIndex===index)
    if(group.length!==word.phonemes.length)continue
    word.phonemes.forEach((phone,i)=>{
      const segment=group[i],ipa=segment.ipa,alt=phone.detectedIPA
      if(!interchangeable(ipa,phone.expectedIPA))return
      if(phone.startMs!=null&&phone.durationMs!=null)times.set(segment.index,phone)
      if(!alt||!phone.evidence||!byIPA.has(alt))return
      if(interchangeable(ipa,alt)||expected.variants.some(v=>v.length===group.length&&v[i]===alt)){
        if(ipa===alt)markers.set(segment.index,'match')
        return
      }
      if(expected.guessed)return
      markers.set(segment.index,'focus')
      corrections.push({segment,detected:alt,word:word.word,phone})
    })
  }
  corrections.sort((a,b)=>(a.phone.accuracy??50)-(b.phone.accuracy??50))
  return {corrections:corrections.slice(0,2),markers,times}
}
/** Map recording time onto known provider segments, interpolating gaps only.
 * If no anchors exist use a labelled, duration-scaled target demonstration. */
export function recordingTime(line:Timeline,times:Map<number,PhonemeAssessment>,ms:number,length:number){
  let prevFrom=0,prevTo=0
  for(const [index,phone] of times){
    const s=line.segments[index],start=phone.startMs??0,span=phone.durationMs??0
    if(!s||span<=0||start<prevFrom)continue
    if(ms<start)return prevTo+(s.startMs-prevTo)*(ms-prevFrom)/Math.max(1,start-prevFrom)
    if(ms<=start+span)return s.startMs+(ms-start)/span*s.durationMs
    prevFrom=start+span;prevTo=s.startMs+s.durationMs
  }
  return prevTo+(line.durationMs-prevTo)*Math.max(0,ms-prevFrom)/Math.max(1,length-prevFrom)
}

/** Inverse of recordingTime for synchronized audio/rig comparison. Prefer
 * a measured interval when the target lies inside one. Interpolate the gaps. */
export function takePosition(line:Timeline,times:Map<number,PhonemeAssessment>|undefined,cursor:number,length:number){
  let lastEnd=0,lastTarget=0
  for(const [index,p] of times??[]){
    const s=line.segments[index],start=p.startMs??0,duration=p.durationMs??0
    if(!s||duration<=0||start<lastEnd||start+duration>length+20||s.startMs<lastTarget)continue
    if(cursor<s.startMs)return lastEnd+(start-lastEnd)*Math.max(0,cursor-lastTarget)/Math.max(1,s.startMs-lastTarget)
    if(cursor<=s.startMs+s.durationMs)return Math.min(length,start+duration*(cursor-s.startMs)/s.durationMs)
    lastEnd=start+duration
    lastTarget=s.startMs+s.durationMs
  }
  return Math.min(length,lastEnd+(length-lastEnd)*Math.max(0,cursor-lastTarget)/Math.max(1,line.durationMs-lastTarget))
}
