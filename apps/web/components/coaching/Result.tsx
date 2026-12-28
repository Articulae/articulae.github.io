'use client'
import {ArrowRight,X,AudioLines,Play,ScanLine} from 'lucide-react'
import {coach,soundFor,type Timeline} from '@articula/phonetics'
import type {AssessmentResult,Feedback} from '@articula/speech'
import {IconButton} from '@/components/ui/Common'
import {Instruction} from '../practice/Guide'
export function Result({result,line,focus,corrections,estimated,compare,close,replay}:{
  result?:AssessmentResult;line:Timeline;focus:number;corrections:Feedback[];estimated:boolean
  compare:(item?:Feedback)=>void;close:()=>void;replay:()=>void
}){
  const main=corrections.find(c=>c.segment.index===focus)??corrections[0]
  const sound=soundFor(main?.segment.ipa??line.segments[focus]?.ipa??line.segments[0].ipa)
  const guidance=main?coach(main.segment.ipa,main.detected):null
  const metrics=result?[['Accuracy',result.accuracy],['Fluency',result.fluency],['Completeness',result.completeness],['Prosody',result.prosody]] as const:[]
  const miscues=result?.words.filter(w=>w.errorType&&w.errorType!=='None'&&(w.errorType!=='Mispronunciation'||!main)).slice(0,2)??[]
  return <section className="panel analysis">
    <div className="row between"><h2 className="row"><AudioLines size={20}/>Your feedback</h2><IconButton className="sm" label="Close feedback" onClick={close}><X size={17}/></IconButton></div>
    <span className="eyebrow">{result?.provider??'Experimental movement estimate'}</span>
    {main&&guidance?<><h3>{guidance.heading}</h3>
      <p>In <strong>“{main.word}”</strong>, your sound was closer to <strong className="ipa">/{main.detected}/</strong>. The target here is <strong className="ipa">/{main.segment.ipa}/</strong>.</p>
      <Instruction {...guidance.steps[0]}/>
      <button className="btn soft" onClick={()=>compare(main)}>Compare /{main.detected}/ and /{main.segment.ipa}/ <ArrowRight size={16}/></button>
      {corrections.filter(f=>f!==main).map(f=><button key={f.segment.index} className="link" onClick={()=>compare(f)}>Also practise /{f.segment.ipa}/ in “{f.word}” <ArrowRight size={15}/></button>)}
    </>:<>
      <h3>{estimated?'Explore your estimated movement':'Try /'+sound.ipa+'/ again'}</h3>
      <p>{estimated?'The recording suggests a possible path for your tongue, lips and jaw. Timing may be approximate.':'No clear substitution stands out. Try this target position and listen again.'}</p>
      <Instruction {...sound.steps[0]}/>
      {estimated&&<button className="btn soft" onClick={()=>compare()}><ScanLine size={17}/>Compare estimated position</button>}
    </>}
    {estimated&&<button className="link" onClick={replay}><Play size={16}/>Replay estimated movement</button>}
    {miscues.map((w,i)=><p key={i}>{w.errorType==='Omission'?'Listen for a possible skipped word':w.errorType==='Insertion'?'Listen for a possible extra word':'Listen again to'} “{w.word}”.</p>)}
    {result&&<details>
      <summary>Assessment details</summary>
      {result.recognisedText&&<p>Recognised speech · {result.recognisedText}</p>}
      {metrics.some(([,v])=>v!==null)&&<div className="metrics">{metrics.map(([name,value])=>value===null?null:<div key={name} className="row between">{name}<strong>{Math.round(value)}/100</strong></div>)}</div>}
      <p>{result.provider==='On-device CTC'?'Experimental phoneme matches. No calibrated score is available.':'Provider scores are estimates, not probabilities.'} Accents and connected speech can affect the result.</p>
      {result.words.map((w,i)=><div className="assessment-word" key={i}>
        <strong>{w.word}{w.accuracy!==null?' · '+Math.round(w.accuracy)+'/100':''}</strong>
        <div className="row wrap-row">{w.phonemes.map((p,j)=><span key={j} className="ipa">/{p.expectedIPA}/ {p.accuracy!==null?Math.round(p.accuracy):p.detectedIPA===p.expectedIPA?'✓':p.detectedIPA?'≈ /'+p.detectedIPA+'/':'—'}</span>)}</div>
      </div>)}
    </details>}
  </section>
}
