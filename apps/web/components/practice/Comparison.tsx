'use client'
import {useEffect,useState} from 'react'
import {Check,Columns2,Layers2,Footprints,Play,Pause,Repeat,MoveRight,MoveHorizontal,Volume2,ArrowRight,Settings2,X} from 'lucide-react'
import {coach,smooth,focusNames,guidedPose,interpolate,soundFor,type ArticulationPose,type Demo,type Lesson} from '@articula/phonetics'
import {SideMouth} from '@/components/anatomy/SideMouth'
import {IconButton,Toggle} from '@/components/ui/Common'
import {useStudio} from '@/stores/studio'
import {partMap} from './Guide'

type Style='Overlay'|'Side by side'|'Guided'
const styles=[['Overlay',Layers2],['Side by side',Columns2],['Guided',Footprints]] as const
export function useCorrection(){
  const speed=useStudio(s=>s.speed)
  const [style,mode]=useState<Style>('Overlay'),[step,selectStep]=useState(0)
  const [amount,set]=useState(0),[playing,play]=useState(false),[loop,repeat]=useState(false)
  useEffect(()=>{
    if(!playing)return
    let last=performance.now(),id=0
    const length=style==='Guided'?1440:2200
    let current=amount,direction=1
    const tick=(now:number)=>{
      current+=Math.min(90,now-last)*speed/length*direction
      last=now
      if(current>=1){
        if(loop){current=1;direction=-1}
        else{play(false);set(1);return}
      }
      if(current<=0){current=0;direction=1}
      set(current);id=requestAnimationFrame(tick)
    }
    id=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(id)
    // amount is the starting position for each play/resume. The frame loop advances it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[playing,style,loop,speed,step])
  function jump(n:number){play(false);set(n)}
  function change(s:Style){mode(s);selectStep(0);jump(0)}
  function guide(n:number){mode('Guided');selectStep(n);set(0);play(true)}
  function toggle(){if(amount>=1)set(0);play(!playing)}
  return {style,step,amount,playing,loop,repeat,jump,change,guide,toggle}
}
type Correction=ReturnType<typeof useCorrection>
type Props={lesson:Lesson;control:Correction;label:string;from:ArticulationPose;to:ArticulationPose;onStart:()=>void}
export function Comparison({lesson,control:c,label,from,to,onStart}:Props){
  const [showA,first]=useState(true),[showB,second]=useState(true),[arrows,point]=useState(true),[only,isolate]=useState(false),[settings,options]=useState(false)
  const {air,labels}=useStudio(s=>s.prefs)
  const {style,jump,amount}=c
  const paired=style==='Side by side',guided=style==='Guided'
  const pose=guided?guidedPose(lesson,c.step,amount,from,to):interpolate(from,to,smooth(amount))
  const focal=lesson.steps[c.step]?.part
  const target='Target /'+lesson.target+'/'
  const source=label==='Estimated from audio'?label:label+' /'+lesson.other+'/'
  return <div className="comparison">
    <div className="compare-top">
      <div className="row">
        {styles.map(([name,Icon])=><button className="type-choice" key={name} aria-pressed={name===style} onClick={()=>{c.change(name);first(true);second(true)}}><Icon size={16}/>{name}</button>)}
      </div>
      <IconButton label="Comparison layers" aria-expanded={settings} onClick={()=>options(!settings)} className="sm">{settings?<X size={16}/>:<Settings2 size={17}/>}</IconButton>
      {settings&&<div className="popover compare-options">
        {!paired&&!guided&&<>
          <Toggle checked={showA} onChange={v=>{first(v);if(!v)second(true)}}>Show comparison</Toggle>
          <Toggle checked={showB} onChange={v=>{second(v);if(!v)first(true)}}>Show target</Toggle>
          <Toggle checked={arrows} onChange={point}>Movement arrows</Toggle>
        </>}
        <Toggle checked={only} onChange={isolate}>Isolate tongue</Toggle>
      </div>}
    </div>
    <div className={'compare-model '+(paired?'pair':'')}>
      {paired?<><SideMouth pose={pose} labels={labels} compact airflow={air} isolate={only}/><SideMouth pose={to} labels={labels} compact airflow={air} isolate={only}/></>:
        guided?<SideMouth closeUp={focal==='voice'?'voice':'mouth'} labels={labels} pose={pose} airflow={air} isolate={only} active={focal==='tongue'&&to.location==='dental'?'tip':partMap[focal]}/>:
        <SideMouth closeUp={lesson.steps[0].part==='voice'?'voice':'mouth'} labels={labels} pose={showB?to:pose} airflow={air} isolate={only} overlay comparisonOnly={!showB} ghost={showB&&showA?pose:undefined} arrows={arrows&&showA&&showB}/>}
    </div>
    <div className={'legend row '+(paired?'pair':'')}>
      {guided?<span>Step {c.step+1} · {focusNames[focal]}</span>:<>
        {(paired||showA)&&<span className="estimated">{amount===0?source:'Moving towards /'+lesson.target+'/'}</span>}
        {(paired||showB)&&<span className="target">{target}</span>}
      </>}
    </div>
    <div className="compare-actions row">
      <IconButton className="sm primary" label={c.playing?'Pause correction':'Play correction'} onClick={()=>{onStart();c.toggle()}}>{c.playing?<Pause size={16}/>:<Play size={15} fill="currentColor"/>}</IconButton>
      <MoveHorizontal size={16}/>
      <input type="range" aria-label="Correction position" min="0" max="100" value={Math.round(amount*100)} onChange={e=>{onStart();jump(+e.target.value/100)}}/>
      <IconButton label="Loop correction" className="sm" onClick={()=>c.repeat(!c.loop)} aria-pressed={c.loop}><Repeat size={16}/></IconButton>
    </div>
  </div>
}
export function CorrectionGuide({lesson,control:c,source,hear,practice,onStart,otherChange,disabled=false,example}:{lesson:Lesson;example?:Demo;control:Correction;source:'demo'|'typical'|'detected'|'estimated';hear:(ipa:string)=>void;practice:()=>void;onStart:()=>void;otherChange?:(ipa:string)=>void;disabled?:boolean}){
  const {other,target}=lesson
  const from=soundFor(other),to=soundFor(target)
  return <section className="panel correction-guide">
    <div className="row between">
      <span className="eyebrow">{source==='demo'?'Demonstration example':source==='detected'?'Typical positions · detected sound':source==='estimated'?'Estimated from audio':'Typical positions'}</span>
      {otherChange&&<select aria-label="Comparison sound" value={other} onChange={e=>{c.change('Overlay');otherChange(e.target.value)}}>
        {to.confusions.map(s=><option key={s} value={s}>/{s}/</option>)}
      </select>}
    </div>
    {other!==target&&<div className="compare-phones row">
      {[from,to].map(s=><button disabled={disabled} key={s.ipa} className="row" onClick={()=>hear(s.ipa)}><span className="ipa">/{s.ipa}/</span>{example?(s.ipa===target?example.word:example.alternative):s.examples[0]}<Volume2 size={15}/></button>).flatMap((el,i)=>i?[<MoveRight key="arrow" size={19}/>,el]:[el])}
    </div>}
    <h2>{lesson.heading}</h2>
    <p>{source==='estimated'&&target===other?'The coral outline is an estimate. Timing is approximate. Try these steps for /'+target+'/.':source==='detected'||source==='estimated'?'Your sound may be closer to /'+other+'/. Try this movement.':'Try moving from /'+other+'/ to /'+target+'/. These are teaching examples.'}</p>
    <div className="correction-steps">
      {lesson.steps.map((step,i)=><button key={i} aria-pressed={c.style==='Guided'&&c.step===i} onClick={()=>{onStart();c.guide(i)}}>
        <span>{c.style==='Guided'&&c.step===i&&c.amount>=1?<Check size={16}/>:i+1}</span>{step.text}
      </button>)}
    </div>
    <button disabled={disabled} className="link" onClick={practice}>Practise /{target}/ <ArrowRight size={16}/></button>
  </section>
}
export {coach}
