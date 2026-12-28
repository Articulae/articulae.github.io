'use client'
import {useState,useMemo,useRef} from 'react'
import Link from 'next/link'
import {Target,Columns2,TextCursorInput,LetterText,Ear,Clapperboard,ScanLine,Check,ArrowRight,Volume2,Pause,Repeat,Headphones} from 'lucide-react'
import {inventory,soundFor,pairs,drills,buildTimeline,pronounce,isolated,sample,segmentAt,type Sound,type Dictionary,type Accent} from '@articula/phonetics'
import {type Take,type CaptureState} from '@articula/speech'
import {useStudio} from '@/stores/studio'
import {usePlayer} from '@/hooks/usePlayer'
import {useHistory} from '@/hooks/useHistory'
import {summary} from '@/services/stats'
import {addAttempt,sessionId,localId} from '@/services/history'
import {Heading} from '@/components/ui/Sections'
import {Speed} from '@/components/ui/Common'
import {Instruction} from '@/components/practice/Guide'
import {SideMouth} from '@/components/anatomy/SideMouth'
import {RecordPanel} from '@/components/audio/RecordPanel'

const exercises=[
  ['Single sound','Shape one sound at a time',Target],
  ['Minimal pairs','Contrast two similar words',Columns2],
  ['Word practice','Move the sound through a word',TextCursorInput],
  ['Sentence practice','Try connected speech',LetterText],
  ['Listening challenge','Identify the word you hear',Ear],
  ['Listen, watch, repeat','Follow a half-speed example',Clapperboard],
  ['Personal practice','Revisit frequent contrasts',ScanLine],
] as const
function positions(sound:Sound,dict:Dictionary|undefined,accent:Accent){
  const words=Array.from(new Set([...sound.examples,...inventory.flatMap(s=>s.examples),...pairs.flatMap(pair=>pair.slice(0,2))]))
  const options=words.map(w=>pronounce(w,dict,accent)[0]).filter(Boolean)
  const start=options.find(o=>o.phones[0]===sound.ipa)?.word
  const middle=options.find(o=>o.phones.slice(1,-1).includes(sound.ipa)&&o.word!==start)?.word
  const end=options.find(o=>o.phones.at(-1)===sound.ipa&&o.word!==start&&o.word!==middle)?.word
  return [['Beginning',start],['Middle',middle],['End',end]].filter((item):item is [string,string]=>!!item[1])
}
export function Exercises({initial}:{initial?:string}){
  const [style,setStyle]=useState(0),[ipa,choose]=useState(initial??'θ'),[index,setPair]=useState(0),[part,setPart]=useState(0)
  const {entries}=useHistory()
  const stats=useMemo(()=>summary(entries??[]),[entries])
  const [busy,record]=useState(false)
  const [round,next]=useState(0)
  const {dictionary,prefs}=useStudio()
  const pair=pairs[index],pairMode=style===1||style===4,personal=style===6
  const target=pairMode?pair[part===0?2:3]:personal?stats.next?.ipa??ipa:ipa
  const s=soundFor(target), words=useMemo(()=>positions(s,dictionary,prefs.accent),[s,dictionary,prefs.accent])
  const word=style===0||style===5?null:style===2?words[part]?.[1]??s.examples[0]:pairMode?pair[part===0?0:1]:drills[target]
  const type=exercises[style][0]
  function reset(){setPart(0);next(v=>v+1)}
  function advance(){
    if(pairMode){if(style===1&&!part)setPart(1);else {reset();setPair((index+1)%pairs.length)}}
    else if(style===2&&part<words.length-1)setPart(part+1)
    else if(personal)reset()
    else{reset();choose(inventory[(inventory.indexOf(s)+1)%inventory.length].ipa)}
  }
  return <div className="sub-page">
    <Heading title="Guided exercises" actions={<Link href="/compare" className="link">Try a comparison <ArrowRight size={16}/></Link>}>Train your ear, find the mouth position and build up to a sentence.</Heading>
    <div className="exercise-layout">
      <div className="panel exercise-menu">
        {exercises.map(([title,note,Icon],i)=><button key={title} disabled={busy} aria-pressed={i===style} onClick={()=>{setStyle(i);reset()}}>
          <Icon size={20}/><span><strong>{title}</strong><small>{note}</small></span>
        </button>)}
      </div>
      <section className="panel exercise-stage">
        <div className="row between heading-row">
          <h2>{type}</h2>
          {pairMode?<select disabled={busy} aria-label="Word pair" value={index} onChange={e=>{setPair(+e.target.value);reset()}}>
            {pairs.map(([a,b],i)=><option value={i} key={a+b}>{a} / {b}</option>)}
          </select>:!personal&&<select disabled={busy} aria-label="Sound to practise" value={ipa} onChange={e=>{choose(e.target.value);reset()}}>{inventory.map(s=><option value={s.ipa} key={s.ipa}>/{s.ipa}/ · {s.examples[0]}</option>)}</select>}
        </div>
        {personal&&!stats.next?<div className="empty">
          <Target size={38}/><h3>No repeated contrasts yet</h3>
          <p>Personal practice uses real, assessed attempts. When a different sound is suggested more than once, you can revisit it here.</p>
          <Link href="/practice" className="btn primary">Open practice studio</Link>
        </div>:<>
          {personal&&<p className="notice">Your recent assessments suggested another sound for /{s.ipa}/ in {stats.next?.suggested} attempts.</p>}
          {style===1&&<div className="tabs">{[pair[0],pair[1]].map((w,i)=><button disabled={busy} key={w} onClick={()=>setPart(i)} aria-pressed={part===i}>{w}</button>)}</div>}
          {style===2&&<div className="tabs position-options">{words.map(([pos,w],i)=><button key={pos} disabled={busy} aria-pressed={part===i} onClick={()=>setPart(i)}>{pos} · {w}</button>)}</div>}
          {style===4?<Listening key={index+'-'+round} pair={pair} advance={advance}/>:<RepeatExercise key={type+ipa+index+part+round} s={s} word={word} advance={advance} type={type} onBusy={record} slow={style===5}/>}
        </>}
      </section>
    </div>
  </div>
}

function Listening({pair,advance}:{pair:typeof pairs[number];advance:()=>void}){
  const {player,status,error}=usePlayer()
  const {dictionary,prefs}=useStudio()
  const [answerIndex,setAnswerIndex]=useState<0|1>(0)
  const [guess,answer]=useState<number>(),[done,heard]=useState(false),[saved,savedOk]=useState(true)
  const duration=useRef(0)
  const playing=status!=='idle'
  function listen(){
    if(playing)return
    const chosen=done?answerIndex:crypto.getRandomValues(new Uint8Array(1))[0]%2?1:0
    setAnswerIndex(chosen)
    const w=pair[chosen]
    const start=performance.now()
    void player.play({key:'question',text:w,line:buildTimeline(pronounce(w,dictionary,prefs.accent)),onEnd:()=>{duration.current+=performance.now()-start;heard(true)}})
  }
  function select(event:React.MouseEvent<HTMLButtonElement>){
    const i=Number(event.currentTarget.value)
    answer(i)
    const n=answerIndex
    void addAttempt({id:localId(),kind:'listening',session:sessionId(),created:Date.now(),text:pair[n],durationMs:duration.current,focus:pair[n+2],sounds:[pair[n+2]],correct:i===n,exercise:'Listening'}).catch(()=>savedOk(false))
  }
  return <div className="ear-trainer">
    <div className="ear-icon"><Headphones size={44}/></div>
    <h2>Which word did you hear?</h2>
    <button className="btn primary large" disabled={playing} onClick={listen}><Volume2 size={18}/>{playing?'Playing…':done?'Listen again':'Play a word'}</button>
    <div className="row listening-answers">{[pair[0],pair[1]].map((w,i)=><button key={w} className="btn" disabled={!done||guess!==undefined||playing} value={i} onClick={select}>{w}</button>)}</div>
    {error&&<p className="warning">{error}</p>}
    {guess!==undefined&&<div className="stack" role="status">
      <p className="notice">{guess===answerIndex?'You got it.':'You heard “'+pair[answerIndex]+'”.'} Listen for /{pair[answerIndex+2]}/ in “{pair[answerIndex]}”.</p>
      <button className="link" onClick={advance}>Next pair <ArrowRight size={16}/></button>
    </div>}
    {!saved&&<p>History could not be updated.</p>}
  </div>
}
function RepeatExercise({s,word,slow,type,advance,onBusy}:{s:Sound;word:string|null;slow:boolean;type:string;advance:()=>void;onBusy:(v:boolean)=>void}){
  const {dictionary,prefs,speed,practice}=useStudio()
  const {player,ms,line,key,status,error}=usePlayer()
  const [takes,store]=useState<Take[]>([]),[complete,finish]=useState(false),[watched,watch]=useState(false)
  const [capturing,capture]=useState(false),[failed,fail]=useState(false)
  const prompt=word??'/'+s.ipa+'/'
  const target=word?buildTimeline(pronounce(word,dictionary,prefs.accent)):isolated(s.ipa)
  const active=status!=='idle'&&line
  const current=active?segmentAt(line,ms)?.ipa:s.ipa
  const pose=active?sample(line,ms,prefs.curled):s.pose
  function listen(onEnd?:()=>void){
    if(key==='example'){if(status==='paused')player.resume();else player.pause();return}
    player.setSpeed(slow?.5:speed)
    void player.play({key:'example',text:word??s.examples[0],sound:word?undefined:s.ipa,line:target,onEnd:()=>{watch(true);onEnd?.()}})
  }
  function replay(t:Take,onEnd?:()=>void){
    if(key===t.id){if(status==='paused')player.resume();else player.pause();return}
    player.setSpeed(speed)
    void player.play({key:t.id,audio:t.wav,text:prompt,line:target,onEnd})
  }
  function state(v:CaptureState){onBusy(v!=='idle');capture(v!=='idle')}
  function record(take:Take){store(t=>[take,...t].slice(0,8))}
  async function save(){
    player.stop();finish(true)
    const valid=takes.filter(t=>t.usable)
    try{await addAttempt({kind:'exercise',id:valid[0].id,text:prompt,sounds:target.segments.map(s=>s.ipa),focus:s.ipa,durationMs:valid.reduce((total,t)=>total+t.durationMs,0),exercise:type,session:sessionId(),created:Date.now()},valid[0])}
    catch{fail(true)}
  }
  return <>
    <div className="exercise-grid">
      <div className="exercise-diagram"><SideMouth pose={pose} compact airflow={prefs.air}/><small>Target pronunciation</small></div>
      <div className="exercise-instructions stack">
        <h3 className="exercise-prompt">{prompt}</h3>
        <Instruction {...soundFor(current??s.ipa).steps[0]}/>
        <div className="row">
          <button className="btn primary" disabled={capturing} onClick={()=>listen()}>{key==='example'&&status==='playing'?<Pause size={16}/>:<Volume2 size={17}/>}{slow?'Watch at 0.5×':'Listen'}</button>
          {!slow&&<Speed/>}
        </div>
        {error&&<p className="warning">{error}</p>}
        <Link className="link" href="/practice" onClick={()=>practice(word??s.examples[0],s.ipa,!word)}>Open in practice studio <ArrowRight size={15}/></Link>
      </div>
    </div>
    {complete?<div className="notice row between" role="status"><span className="row"><Check size={17}/>Exercise completed</span><button className="link" onClick={advance}>Continue <ArrowRight size={16}/></button></div>:
      <div className="exercise-bottom">
        {slow&&!watched?<p className="notice">Watch the half-speed example first. Then record the sound yourself.</p>:<>
          <RecordPanel takes={takes} onTake={record} changeCapture={state} stopAudio={player.stop} replay={replay} alternate={(a,b)=>{player.stop();if(b)replay(a,()=>replay(b));else listen(()=>replay(a))}} remove={id=>{player.stop();store(t=>t.filter(v=>v.id!==id))}} disabled={false} isolated={word?undefined:s.ipa} playing={status==='paused'?'':key} ratio={ms/(line?.durationMs??1)}/>
          <div className="stack">
            <p>{s.exercise}</p>
            <button className="btn soft" disabled={!takes.some(t=>t.usable)||capturing} onClick={save}><Check size={16}/>Finish exercise</button>
            <button className="link" disabled={capturing} onClick={advance}><Repeat size={15}/>Change prompt</button>
          </div>
        </>}
      </div>}
    {failed&&<p className="warning">Could not save this exercise in your browser.</p>}
  </>
}
