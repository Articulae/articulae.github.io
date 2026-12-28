'use client'
import {useState} from 'react'
import Link from 'next/link'
import {ArrowRight,ArrowLeft,Volume2,Repeat,Mic,Play,Pause,Lightbulb} from 'lucide-react'
import {carrierNote,hasCarrier,buildTimeline,isolated,sample,targetPose,soundFor,pronounce,coach,drills} from '@articula/phonetics'
import {Heading} from '@/components/ui/Sections'
import {Speed,Toggle,IconButton} from '@/components/ui/Common'
import {Viewer,type View} from '@/components/anatomy/Viewer'
import {Instruction,partMap} from '@/components/practice/Guide'
import {usePlayer} from '@/hooks/usePlayer'
import {useHistory} from '@/hooks/useHistory'
import {summary} from '@/services/stats'
import {useStudio} from '@/stores/studio'
import type {Part} from '@/components/anatomy/parts'

export function Lesson({ipa}:{ipa:string}){
  const s=soundFor(ipa)
  const [view,setView]=useState<View>('Side view'),[highlight,point]=useState<Part>()
  const [loop,repeat]=useState(false)
  const {player,status,ms,line,error,key}=usePlayer()
  const {prefs,practice,dictionary,update}=useStudio()
  const {entries}=useHistory()
  const history=summary(entries??[]).sounds.find(t=>t.ipa===ipa)
  const active=status!=='idle'
  function speak(word?:string){
    if(active&&key===(word??ipa)){if(status==='paused')player.resume();else if(status==='playing')player.pause();else player.stop();return}
    void player.play({key:word??ipa,text:word??s.examples[0],line:word?buildTimeline(pronounce(word,dictionary,prefs.accent)):isolated(ipa),sound:word?undefined:ipa})
  }
  const controls=<div className="row between lesson-play">
    <button className="btn primary" onClick={()=>speak()}>{status==='playing'&&key===ipa?<><Pause size={17}/>Pause</>:<><Play size={16} fill="currentColor"/>Listen to /{ipa}/</>}</button>
    <div className="row"><IconButton label="Loop sound" aria-pressed={loop} onClick={()=>{player.setLoop(!loop);repeat(!loop)}}><Repeat size={18}/></IconButton><Speed/></div>
  </div>
  return <article className="sub-page lesson">
    <Link href="/sounds" className="link"><ArrowLeft size={16}/> All sounds</Link>
    <Heading title={s.name+' /'+ipa+'/'} actions={<Toggle checked={prefs.technical} onChange={technical=>update({technical})}>Phonetic terms</Toggle>}>
      {prefs.technical?(s.voiced?'Voiced':'Voiceless')+' · '+s.place+' · '+s.manner:'As in '+s.examples.join(', ')}
    </Heading>
    <div className="lesson-grid">
      <section className="panel stage-panel">
        <Viewer view={view} onView={setView} pose={active&&line?sample(line,ms,prefs.curled):targetPose(ipa,prefs.curled)} highlight={highlight} running={active} fullscreenControls={controls}/>
        {controls}
        {hasCarrier(ipa)&&<p className="carrier-note">{carrierNote}</p>}
        {error&&<p className="warning">{error}</p>}
      </section>
      <section className="panel settings-block">
        <h2>How to make the sound</h2>
        {s.steps.map(step=><Instruction key={step.part} {...step} onClick={()=>{setView('Side view');point(step.part==='tongue'&&s.place==='dental'?'tip':partMap[step.part])}}/>)}
        {!!s.alternatives.length&&<Toggle checked={prefs.curled} onChange={curled=>update({curled})}>Show the curled-tip version</Toggle>}
        <div className="row wrap-row example-list">{s.examples.map(word=><button className="btn" onClick={()=>speak(word)} key={word}>{status==='playing'&&word===key?<Pause size={15}/>:<Volume2 size={15}/>} {word}</button>)}</div>
        <Link className="btn primary large" href="/practice" onClick={()=>practice(s.examples[0],ipa,true)}><Mic size={17}/>Practise this sound</Link>
      </section>
    </div>
    <div className="lesson-more">
      <section className="panel settings-block">
        <h2>Listen for the difference</h2>
        {s.confusions.map(other=><Link className="related" key={other} href={'/sounds/'+soundFor(other).slug}>
          <span className="ipa">/{other}/</span><div><strong>{soundFor(other).name} · {soundFor(other).examples[0]}</strong><p>For /{ipa}/, {coach(ipa,other).steps[0].text.replace(/^./,c=>c.toLowerCase())}</p></div><ArrowRight size={17}/>
        </Link>)}
      </section>
      <section className="panel settings-block">
        <h2>Try it in a phrase</h2><p>{s.exercise}</p>
        <Link href="/practice" className="btn soft drill" onClick={()=>practice(drills[ipa],ipa)}>“{drills[ipa]}” <ArrowRight size={16}/></Link>
        <div className="lesson-note row"><Lightbulb size={19}/><p>{s.note}</p></div>
        {history&&<Link href="/progress" className="link">{history.attempts} local attempts · View progress <ArrowRight size={15}/></Link>}
        <small className="muted">Illustrative teaching model · <Link href="/about">Review status and sources</Link></small>
      </section>
    </div>
  </article>
}
