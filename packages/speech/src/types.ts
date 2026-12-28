import type {ArticulatoryFrame,Timeline,Viseme,SpokenWord} from '@articula/phonetics'

export type PhonemeAssessment={
  expectedIPA:string
  detectedIPA:string|null
  alternatives:{ipa:string;confidence:number}[]
  accuracy:number|null
  startMs:number|null
  durationMs:number|null
  wordIndex:number
  evidence:'provider'|'ranked'|'ctc'|null
}
export type WordAssessment={
  word:string;startMs:number|null;durationMs:number|null
  phonemes:PhonemeAssessment[];accuracy:number|null;errorType:string|null
}
export type AssessmentResult={
  referenceText:string;recognisedText:string|null;locale:string;words:WordAssessment[]
  accuracy:number|null;fluency:number|null;completeness:number|null;prosody:number|null
  provider:'Azure Speech'|'Calliphon'|'On-device CTC'
}
export type Synthesized={audio:ArrayBuffer;visemes:Viseme[];words:{startMs:number;text:string}[];durationMs:number}
export interface PronunciationAssessmentProvider{
  assess(audio:ArrayBuffer,text:string,signal:AbortSignal):Promise<AssessmentResult>
}
export interface ArticulatoryInferenceProvider{
  infer(audio:ArrayBuffer,signal:AbortSignal):Promise<ArticulatoryFrame[]>
}
export interface SpeechSynthesisProvider{
  synthesize(text:string,signal:AbortSignal):Promise<Synthesized>
}
export interface PhonemeAlignmentProvider{
  align(words:SpokenWord[],timestamps:{startMs:number;text:string}[],durationMs:number):Timeline
}
export interface GraphemeToPhonemeProvider{
  convert(text:string):SpokenWord[]
}
