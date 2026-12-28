'use client'
import {useEffect,useState} from 'react'
import Link from 'next/link'
import {ArrowRight,AudioLines,BookOpen,ChartNoAxesColumn,Clock,Mic,Pause,Play,Trash2,Target,Repeat,ShieldCheck} from 'lucide-react'
import {byIPA,soundFor,buildTimeline,pronounce,isolated} from '@articula/phonetics'
import {useStudio} from '@/stores/studio'
import {usePlayer} from '@/hooks/usePlayer'
import {useHistory} from '@/hooks/useHistory'
import {deleteAttempt,type Attempt} from '@/services/history'
import {summary,type SoundStats} from '@/services/stats'
import {Heading} from '@/components/ui/Sections'
import {IconButton,Modal} from '@/components/ui/Common'
import {HistoryTools} from '@/components/ui/HistoryTools'

const date=(time:number)=>new Date(time).toLocaleString(undefined,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})
function duration(ms:number){
  const seconds=Math.max(1,Math.round(ms/1000))
  return seconds<60?seconds+'s':Math.floor(seconds/60)+'m '+seconds%60+'s'
}
function SoundRow({item}:{item:SoundStats}){
  const s=soundFor(item.ipa),scores=item.scores.sort((a,b)=>a.time-b.time)
  const comparable=scores.filter(score=>score.provider===scores.at(-1)?.provider)
  const delta=comparable.length>1?Math.round(comparable.at(-1)!.value-comparable[0].value):undefined
  return <div className="progress-sound">
    <Link href={'/sounds/'+s.slug} className="row"><span className="ipa">/{s.ipa}/</span><div><strong>{s.name}</strong><p>{item.attempts} {item.attempts===1?'attempt':'attempts'}</p></div></Link>
    <div>
      {item.results>0&&<p>{item.matched} matches · {item.suggested} contrasts</p>}
      {Object.entries(item.alternatives).map(([alt,n])=><p key={alt}>Closer to /{alt}/ · {n}×</p>)}
      {delta!==undefined&&<p>{delta>0?'+':''}{delta} points · {scores.at(-1)?.provider}</p>}
    </div>
  </div>
}
export function Progress(){
  const {entries,error}=useHistory()
  const {prefs,practice,dictionary}=useStudio()
  const {player,key,status}=usePlayer()
  const [confirm,select]=useState<Attempt>(),[limit,more]=useState(8),[all,showAll]=useState(false)
  const [failed,warn]=useState(false)
  const stats=summary(entries??[])
  useEffect(()=>{if(!entries?.some(e=>e.id===key))player.stop()},[entries,key,player])
  function listen(item:Attempt){
    if(status!=='idle'&&item.id===key){player.stop();return}
    const line=item.text.startsWith('/')&&item.focus?isolated(item.focus):buildTimeline(pronounce(item.text,dictionary,prefs.accent))
    void player.play({text:item.text,key:item.id,audio:item.audio,line})
  }
  const suggestion=stats.next?.ipa??entries?.[0]?.focus
  const s=suggestion?byIPA.get(suggestion):undefined
  return <div className="sub-page">
    <Heading title="Your progress" actions={<Link className="status row" href="/settings"><ShieldCheck size={16}/>Saved on this device</Link>}>Review the sounds, words and exercises you’ve practised.</Heading>
    {!prefs.history&&<p className="notice">New attempts are not being saved. <Link className="link" href="/settings">Manage history</Link></p>}
    {error?<p className="warning">This browser couldn’t open local history. Check its storage settings.</p>:!entries?<p role="status">Opening your local history…</p>:!entries.length?<div className="panel empty">
      <span><ChartNoAxesColumn size={35}/></span><h2>Your first session starts here</h2>
      <p>Record a phrase or complete an exercise. Your practice time and recent sounds will appear here when history is on.</p>
      <Link className="btn primary large" href="/practice"><Mic size={18}/>Start practising</Link>
    </div>:<>
      <div className="panel stats">
        {([[AudioLines,stats.sessions,'Practice sessions'],[Clock,duration(stats.duration),'Active practice'],[BookOpen,stats.words,'Words practised'],[Target,stats.exercises,'Exercises completed']] as const).map(([Icon,value,name])=>
          <div key={name}><Icon size={20}/><div><strong>{value}</strong><span>{name}</span></div></div>)}
      </div>
      <div className="progress-layout">
        <section className="panel settings-block">
          <h2>Practice history</h2>
          <div className="attempt-list">
            {entries.slice(0,limit).map(item=><div className="attempt" key={item.id}>
              <div>
                <strong>{item.text}</strong>
                <p>{date(item.created)} · {duration(item.durationMs)} · {item.exercise??'Recording'}{item.kind==='listening'?(item.correct?' · Correct':' · Review'):''}</p>
                {item.result&&<p>{item.result.provider}{item.result.accuracy!==null?' · Accuracy '+Math.round(item.result.accuracy)+'/100':''}</p>}
              </div>
              <div className="row">
                {item.audio&&<IconButton label={key===item.id?'Stop saved recording':'Play saved recording'} className="sm" onClick={()=>listen(item)}>{key===item.id?<Pause size={16}/>:<Play size={16}/>}</IconButton>}
                <Link href="/practice" className="icon-btn sm" title="Practise again" aria-label="Practise again" onClick={()=>practice(item.text.startsWith('/')&&item.focus?soundFor(item.focus).examples[0]:item.text,item.focus,item.text.startsWith('/'))}><Repeat size={16}/></Link>
                <IconButton label="Delete attempt" className="sm" onClick={()=>select(item)}><Trash2 size={16}/></IconButton>
              </div>
            </div>)}
          </div>
          {entries.length>limit&&<button className="link" onClick={()=>more(n=>n+12)}>Show more attempts</button>}
          <HistoryTools entries={entries}/>
        </section>
        <div className="stack">
          {s&&<section className="panel settings-block suggestion">
            <h2>{stats.next?'Recommended practice':'Continue practising'}</h2>
            <p>{stats.next?'A different sound was suggested more than once. Try a focused drill.':'Revisit your recent sound in a guided exercise.'}</p>
            <Link className="link" href={'/exercises?sound='+s.slug}>{s.name} /{s.ipa}/ <ArrowRight size={17}/></Link>
          </section>}
          <section className="panel settings-block"><h2>Sounds practised</h2>
            <p>{stats.sounds.some(row=>row.results)?'Matches and contrasts are counted once per recorded attempt. Score changes compare first and latest ratings from the same provider.':'Your selected sounds appear here. Performance trends need assessed attempts.'}</p>
            <div>{stats.sounds.slice(0,all?undefined:6).map(row=><SoundRow key={row.ipa} item={row}/>)}</div>
            {stats.sounds.length>6&&<button className="link" onClick={()=>showAll(v=>!v)}>{all?'Show less':'All '+stats.sounds.length+' sounds'}</button>}
          </section>
        </div>
      </div>
    </>}
    {confirm&&<Modal title="Delete this attempt?" onClose={()=>select(undefined)}><p>“{confirm.text}” and any saved recording for this attempt will be removed from this browser.</p>
      <div className="row"><button className="btn" onClick={()=>select(undefined)}>Keep</button><button className="btn danger" onClick={async()=>{try{await deleteAttempt(confirm.id);select(undefined)}catch{warn(true)}}}>Delete</button></div>
      {failed&&<p className="warning">Check browser storage and try again.</p>}
    </Modal>}
  </div>
}
