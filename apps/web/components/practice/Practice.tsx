'use client'
import {useEffect,useMemo,useState,useRef} from 'react'
import Link from 'next/link'
import {useRouter} from 'next/navigation'
import {AnimatePresence,motion} from 'motion/react'
import {ShieldCheck,ChevronDown,Volume2,Shuffle,X,Pause,LoaderCircle,ArrowLeft,ArrowRight,PlayCircle,Cloud,Monitor,PenLine,AudioLines} from 'lucide-react'
import {defaultPhrase,demos,pronounce,isolated,segmentAt,sample,applyVisemes,wordRange,mapClock,buildTimeline,soundFor,phrases,rest,targetPose,coach,byIPA,audioKey,type Segment} from '@articula/phonetics'
import {estimatedPose,contrastLine} from '@articula/phonetics'
import {Result} from '@/components/coaching/Result'
import {assess,infer} from '@/services/cloud'
import {analyzeResult,recordingTime,takePosition,type Feedback,type Take,type CaptureState} from '@articula/speech'
import {useStudio,modeLabel} from '@/stores/studio'
import {usePlayer} from '@/hooks/usePlayer'
import {getEntry,catalog,timeWith} from '@/services/reference'
import {addAttempt,deleteAttempt,sessionId,saveResult} from '@/services/history'
import {IconButton,Modal} from '@/components/ui/Common'
import {RecordPanel,type AttemptTake} from '@/components/audio/RecordPanel'
import {Viewer,type View} from '@/components/anatomy/Viewer'
import type {Part} from '@/components/anatomy/parts'
import {Guide} from './Guide'
import {Timeline,Transport} from './Timeline'
import {Comparison,CorrectionGuide,useCorrection} from './Comparison'

function ModeButton(){
  const access=useStudio(s=>s.access)
  const [open,set]=useState(false)
  const Icon=access.mode==='local'?ShieldCheck:access.mode==='device'?Monitor:Cloud
  return <>
    <button className="privacy-badge" onClick={()=>set(true)}><Icon size={16}/>{modeLabel(access.mode)}<ChevronDown size={14}/></button>
    {open&&<Modal title={modeLabel(access.mode)} onClose={()=>set(false)}>
      <p>{access.mode==='local'?'Your voice and practice text stay on this device. You can listen and record as often as you like. For automatic sound feedback, choose an available assessment provider in Settings.':access.mode==='device'?'The model analyses audio inside this browser. It can suggest sounds to practise.':'You choose when to send a recording for analysis. Your selected provider receives the phrase and audio.'}</p>
      <Link href="/settings" className="btn primary">Privacy & settings <ArrowRight size={16}/></Link>
      <Link href="/privacy" className="link">How your data is handled</Link>
    </Modal>}
  </>
}

type Scope={kind:'phrase'}|{kind:'word';index:number}|{kind:'phone';index:number}
const full:Scope={kind:'phrase'}
export function Practice({demo=false}:{demo?:boolean}){
  const {prefs,practice,text:stored,focus,isolated:solo,access,dictionary,dictionaryError}=useStudio()
  const router=useRouter()
  const [scenario,pick]=useState(0)
  const example=demos[scenario]
  const text=demo?example.word:stored
  const single=!demo&&solo&&!!focus&&byIPA.has(focus)
  const input=useRef<HTMLInputElement>(null)
  const [clips,loadClips]=useState<Awaited<ReturnType<typeof catalog>>>({})
  const [view,setView]=useState<View>(demo?'Compare':'Side view'),[part,highlight]=useState<Part>()
  const [position,positionAt]=useState<number>(),[scope,setScope]=useState<Scope>(full)
  const [index,setIndex]=useState<number>(),[loop,repeat]=useState(false)
  const [other,compareWith]=useState<string>()
  const [capture,record]=useState<CaptureState>('idle')
  const [attempts,save]=useState<Record<string,AttemptTake[]>>({})
  const [notice,report]=useState('')
  const playback=usePlayer(), {player,status,key,ms}=playback
  const correction=useCorrection()
  const [review,setReview]=useState<string>()
  const [pending,setPending]=useState(false)
  const job=useRef<AbortController|undefined>(undefined)
  useEffect(()=>()=>job.current?.abort(),[])
  useEffect(()=>{let live=true;catalog().then(a=>{if(live)loadClips(a)}).catch(()=>{});return ()=>{live=false}},[])
  const line=useMemo(()=>{
    const content=single?isolated(focus!):buildTimeline(pronounce(text,dictionary,prefs.accent))
    return timeWith(content,getEntry(clips,text,prefs.accent,single?focus:undefined))
  },[single,text,dictionary,prefs.accent,focus,clips])
  const base=line.segments.find(s=>s.ipa===(demo?example.target:focus))??line.segments[0]
  const pinned=line.segments[index??-1]??base
  const target=pinned?.ipa??'θ'
  const id=single?'/'+focus:audioKey(text)
  const takes=attempts[id]??[]
  const reviewed=takes.find(t=>t.id===review)
  const result=reviewed?.result
  const feedback=useMemo(()=>reviewed?.result?analyzeResult(line,reviewed.result):undefined,[line,reviewed])
  const matched=feedback?.corrections.find(f=>f.segment.index===pinned?.index)
  const take=takes.find(t=>t.id===key)
  const takeTimes=useMemo(()=>take?.result?analyzeResult(line,take.result).times:undefined,[take,line])
  const length=playback.line?.durationMs??1
  const ratio=ms/Math.max(length,1)
  const active=status!=='idle',paused=status==='paused'
  const zoom=scope.kind==='word'?scope.index:undefined
  const range=key.startsWith('word-')?wordRange(line,Number(key.slice(5))):(key.startsWith('phone-')||key==='other')&&pinned?[pinned.startMs,pinned.startMs+pinned.durationMs]:[0,line.durationMs]
  const study=key==='study'
  const synced=playback.line&&(key==='phrase'||key==='alternative'||study)?mapClock(ms,playback.line,line):undefined
  const cursor=synced??(take&&takeTimes?recordingTime(line,takeTimes,ratio*take.durationMs,take.durationMs):active?range[0]+ratio*(range[1]-range[0]):position??0)
  const selected=(active||position!==undefined)?segmentAt(line,cursor):pinned
  const current=selected?.ipa??target
  const valid=!!line.segments.length
  const locked=capture!=='idle'||pending
  const comparingEstimate=!!reviewed?.frames?.length
  const lesson=matched||!comparingEstimate?coach(target,matched?.detected??(other&&other!==target?other:demo&&target===example.target?example.other:soundFor(target).confusions[0])):{target,other:target,heading:'Recommended position',steps:soundFor(target).steps}
  const showCompare=view==='Compare'&&valid
  const listenOther=key==='other'||key==='alternative'
  const demoPair=demo&&target===example.target
  const pose=useMemo(()=>{
    if(!valid)return rest
    if((!active||status==='loading')&&position===undefined)return targetPose(current,prefs.curled)
    if(take?.frames&&view!=='Compare')return estimatedPose(take.frames,take.durationMs*ratio)
    if(take)return sample(line,cursor,prefs.curled)
    const timing=playback.line??line
    return applyVisemes(sample(timing,active?ms:cursor,prefs.curled),playback.visemes,ms)
  },[line,valid,active,status,position,current,prefs.curled,playback.line,playback.visemes,ms,cursor,take,view,ratio])
  const demonstrating=active&&!take
  const referencePlaying=key==='phrase'
  const correctionTarget=targetPose(target,prefs.curled)
  const correctionSource=targetPose(lesson.other,prefs.curled)
  const stillTime=(pinned?.startMs??0)+(pinned?.durationMs??0)/2
  const showingSpeech=status==='playing'||paused||position!==undefined
  const frameTime=reviewed?(key===reviewed.id?ms/length*reviewed.durationMs:takePosition(line,feedback?.times,showingSpeech?cursor:stillTime,reviewed.durationMs)):0
  // Give both teaching mouths the same time base, including neighbouring
  // sounds. Substituting only the selected segment preserves coarticulation.
  const contrast=useMemo(()=>{
    if(!showCompare||!pinned)return line
    const track=take?line:playback.line??line
    const word=key.startsWith('word-')?pinned.wordIndex:undefined
    const local=track.segments.length===1?0:word!==undefined?
      pinned.index-line.segments.findIndex(s=>s.wordIndex===word):pinned.index
    return contrastLine(track,local,lesson.other)
  },[showCompare,pinned,line,take,playback.line,key,lesson.other])
  const from=comparingEstimate&&reviewed?.frames?estimatedPose(reviewed.frames,frameTime):
    showingSpeech?sample(contrast,active&&!take?ms:cursor,prefs.curled):correctionSource
  const to=showingSpeech?listenOther?sample(line,cursor,prefs.curled):pose:correctionTarget
  function stop(){
    player.stop();positionAt(undefined);highlight(undefined);correction.jump(0)
  }
  function reset(){
    stop();setScope(full);setIndex(undefined);compareWith(undefined);setReview(undefined);report('')
  }
  function updateText(value:string){
    reset();practice(value,value.toLowerCase().includes('think')?'θ':undefined)
    if(!value)setView('Side view')
  }
  function shuffle(){
    const group=phrases.filter(p=>p!==text)
    updateText(group[Math.floor(Math.random()*group.length)])
  }
  function playFull(offset=0,onEnd?:()=>void){
    if(!valid||locked)return
    stop();setScope(full)
    void player.play({key:'phrase',text,line,sound:single?focus:undefined,offset,onEnd})
  }
  function bySound(){
    if(!valid||locked)return
    if(study){toggle();return}
    stop();setScope(full)
    void player.play({key:'study',text,line,study:true})
  }
  function hear(ipa:string,other=false){
    if(locked)return
    stop()
    void player.play({key:other?'other':'phone-'+ipa,text,line:isolated(ipa),sound:ipa})
  }
  function hearComparison(ipa:string){
    if(!demoPair||locked){hear(ipa,ipa!==target);return}
    if(ipa===target){playFull();return}
    stop();setScope(full)
    void player.play({key:'alternative',text:example.alternative,line:buildTimeline(pronounce(example.alternative,dictionary,prefs.accent))})
  }
  function chooseSound(segment:Segment,play=true){
    if(locked)return
    stop();setIndex(segment.index);compareWith(undefined)
    setScope({kind:'phone',index:segment.index})
    if(play)hear(segment.ipa)
  }
  function chooseWord(i?:number){
    if(locked)return
    if(i===undefined){reset();return}
    const word=line.words[i]
    if(!word)return
    stop();compareWith(undefined)
    setIndex((demo?base:line.segments.find(s=>s.wordIndex===i&&s.ipa===focus)??line.segments.find(s=>s.wordIndex===i))?.index);setScope({kind:'word',index:i})
    if(single){hear(target);return}
    void player.play({key:'word-'+i,text:word.word,line:buildTimeline([word])})
  }
  function step(delta:number){
    if(single||!selected)return
    chooseSound(line.segments[(selected.index+delta+line.segments.length)%line.segments.length],false)
  }
  function toggle(){
    if(status==='loading')player.stop()
    else if(status==='playing')player.pause()
    else if(paused)player.resume()
    else if(position!==undefined)playFull(position>=line.durationMs?0:position/line.durationMs)
    else if(scope.kind==='word')chooseWord(scope.index)
    else if(scope.kind==='phone')hear(target)
    else playFull()
  }
  function seek(time:number){
    if(study&&playback.line&&player.seek(time/playback.line.durationMs))return
    if(referencePlaying&&playback.line&&player.seek(mapClock(time,line,playback.line)/playback.line.durationMs))return
    if(take&&player.seek(takePosition(line,takeTimes,time,take.durationMs)/take.durationMs))return
    stop();setScope(full);positionAt(time);setIndex(segmentAt(line,time)?.index)
  }
  function toggleSolo(){
    reset();setView('Side view')
    practice(text,showCompare?target:guideSound?.ipa??target,!single)
    if(demo)router.push('/practice')
  }
  function goTo(v:View){
    if(v==='Compare'){const i=selected?.index;stop();setIndex(i)}
    highlight(undefined);setView(v)
  }
  function replay(t:Take,onEnd?:()=>void){
    if(pending)return
    if(!onEnd&&key===t.id&&player.get().key===t.id){if(paused)player.resume();else player.pause();return}
    stop();setScope(full)
    void player.play({key:t.id,line,audio:t.wav,text,onEnd})
  }
  function alternate(a:Take,b?:Take){
    repeat(false);player.setLoop(false);stop()
    if(b)replay(a,()=>replay(b))
    else playFull(0,()=>replay(a))
  }
  function stopForCorrection(){player.stop();positionAt(undefined)}
  function compareFeedback(item?:Feedback){
    stop();compareWith(undefined)
    if(item)setIndex(item.segment.index)
    correction.change('Overlay');setView('Compare')
  }
  function inspect(t:AttemptTake){
    stop();setReview(t.id);setView('Side view')
    const item=t.result?analyzeResult(line,t.result).corrections[0]:undefined
    if(item)setIndex(item.segment.index)
  }
  async function analyze(t:AttemptTake){
    if(t.result||t.frames){inspect(t);return}
    if(locked||demo||access.mode==='local')return
    const controller=job.current=new AbortController()
    stop();report('');setPending(true)
    try{
      const [answer,estimate]=await Promise.allSettled([
        access.mode!=='inversion'?assess(t.wav,text,line,controller.signal):Promise.resolve(undefined),
        access.advanced?infer(t.wav,controller.signal):Promise.resolve(undefined)
      ])
      if(controller.signal.aborted)return
      const result=answer.status==='fulfilled'?answer.value:undefined
      const frames=estimate.status==='fulfilled'?estimate.value:undefined
      if(!result&&!frames)throw (answer.status==='rejected'?answer.reason:estimate.status==='rejected'?estimate.reason:new Error('No clear result.'))
      if(estimate.status==='rejected')report('The movement estimate is unavailable. Showing sound feedback only.')
      if(answer.status==='rejected')report('No sound assessment available. Showing estimated movement only.')
      const updated={...t,result,frames}
      save(all=>({...all,[id]:all[id].map(a=>a.id===t.id?updated:a)}))
      inspect(updated)
      if(result)await saveResult(t.id,result,line).catch(()=>report('Feedback is available, but history could not be updated.'))
    }catch(e){if(!controller.signal.aborted)report(e instanceof Error?e.message:'Analysis unavailable. Try another recording.')}
    finally{if(!controller.signal.aborted)setPending(false)}
  }
  function complete(t:Take){
    setReview(undefined);report('')
    save(all=>({...all,[id]:[t,...(all[id]??[])].slice(0,12)}))
    if(t.usable)void addAttempt({kind:'recording',text:single?id:text,created:t.created,id:t.id,durationMs:t.durationMs,session:sessionId(),sounds:line.segments.map(s=>s.ipa),focus:target},t).catch(()=>report('History could not be saved on this device.'))
  }
  function remove(removeId:string){
    if(pending)return
    stop();setReview(undefined)
    save(all=>({...all,[id]:(all[id]??[]).filter(t=>t.id!==removeId)}))
    void deleteAttempt(removeId).catch(()=>report('Unable to delete the saved copy. Check your browser storage.'))
  }
  const transport={line:study&&playback.line?playback.line:line,markers:feedback?.markers,ms:study?ms:cursor,selected,focusWord:zoom,playing:status==='playing',loading:status==='loading',repeat:loop,disabled:!valid||locked,play:toggle,next:step,seek,word:chooseWord,sound:chooseSound,loop:()=>{player.setLoop(!loop);repeat(!loop)},source:playback.source}
  const comparison=<Comparison lesson={lesson} control={correction} label={demo?'Example':comparingEstimate?'Estimated from audio':'Typical'} from={from} to={to} onStart={stopForCorrection}/>
  const visualSource=study?'Isolated sounds':demo?'Demonstration example':take?.frames?'Estimated from audio':take?'Target · approximate timing':'Target pronunciation'
  const guideSound=status==='playing'&&scope.kind!=='phone'&&!study?pinned:selected
  const guide=valid?showCompare?<CorrectionGuide lesson={lesson} control={correction} onStart={stopForCorrection} source={demo?'demo':comparingEstimate?'estimated':matched?'detected':'typical'} otherChange={demo||matched||comparingEstimate?undefined:compareWith} disabled={locked} practice={toggleSolo} hear={hearComparison} example={demoPair?example:undefined}/>:
    reviewed?<Result result={result} line={line} focus={pinned.index} corrections={feedback?.corrections??[]} estimated={comparingEstimate} compare={compareFeedback} close={()=>setReview(undefined)} replay={()=>replay(reviewed)}/>:
    <Guide sound={soundFor(guideSound?.ipa??current)} disabled={locked} next={step} audition={()=>{if(guideSound)chooseSound(guideSound)}} practice={toggleSolo} isolated={single} onHighlight={p=>{highlight(part===p?undefined:p);if(view==='Front view'&&p!=='lips')setView('Side view')}}/>:
    <section className="panel sound-guide"><h2>Choose a phrase</h2><p className="muted">Type in English or try a suggested phrase to see how each sound is made.</p><button className="btn soft" onClick={()=>updateText(defaultPhrase)}>Try an example</button></section>
  return <div className="practice">
    <div className="page-title row between">
      <h1>{demo?'Comparison studio':'Practice studio'}</h1>
      <div className="row title-tools">
        {!demo&&<Link href="/compare" className="demo-link"><PlayCircle size={17}/>Try a demo</Link>}
        {demo?<Link href="/practice" className="link"><ArrowLeft size={16}/> Practice</Link>:<ModeButton/>}
      </div>
    </div>
    {demo?<div className="panel demo-switch row">
      <strong>Demonstration</strong>
      {demos.map((item,i)=><button key={item.word} aria-pressed={scenario===i} onClick={()=>{reset();pick(i);setView('Compare');correction.change('Overlay')}}>{item.alternative} <ArrowRight size={15}/> {item.word}</button>)}
    </div>:<div className="phrase panel row">
      {single?<><button className="link" onClick={toggleSolo} disabled={locked}><ArrowLeft size={16}/>Phrase</button><span className="phrase-solo">Practising <b className="ipa">/{target}/</b> <small>as in {soundFor(target).examples[0]}</small></span></>:
        <>
          <PenLine size={20} className="edit-ico"/>
          <input aria-label="Practice phrase" ref={input} type="text" placeholder="Enter a word or phrase…" maxLength={240} value={text} disabled={locked}
            onChange={e=>updateText(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')playFull()}}/>
          {text&&<IconButton label="Clear phrase" disabled={locked} className="clear" onClick={()=>{updateText('');input.current?.focus()}}><X size={19}/></IconButton>}
          <span className="vline"/>
          <IconButton label="Random phrase" disabled={locked} onClick={shuffle}><Shuffle size={20}/></IconButton>
        </>}
      {!single&&<button className="btn soft study-btn" disabled={!valid||locked||line.segments.length<2}
        aria-label={study&&!paused?'Pause sound by sound':'Play sound by sound'} aria-pressed={study}
        title="Hear the phrase one sound at a time" onClick={bySound}>
        {study&&!paused?status==='loading'?<LoaderCircle size={19} className="spin"/>:<Pause size={18}/>:<AudioLines size={19}/>}
        Sound by sound
      </button>}
      <button className="btn primary listen-btn" disabled={!valid||locked} aria-label={referencePlaying&&!paused?'Pause reference':'Listen to reference'} onClick={()=>referencePlaying?toggle():playFull()}>
        {referencePlaying&&!paused?status==='loading'?<LoaderCircle size={20} className="spin"/>:<Pause size={19}/>:<Volume2 size={20}/>}<span>{referencePlaying&&!paused?'Pause':'Listen'}</span>
      </button>
    </div>}
    {(playback.error||notice||dictionaryError||(!demo&&dictionary&&line.words.some(w=>w.guessed)))&&<p className="warning" role="status">
      {playback.error||notice||(dictionaryError?'The dictionary did not load. Some sound spellings are approximate.':'Unfamiliar word. The suggested sounds are a spelling-based estimate.')}
    </p>}
    {pending&&<div className="notice row between" role="status">Analysing your recording… <button className="link" onClick={()=>{job.current?.abort();setPending(false)}}>Cancel analysis</button></div>}
    <div className="studio-grid">
      <section className="panel stage-panel">
        <Viewer pose={pose} highlight={part} view={view} onView={goTo} running={status==='playing'||paused||position!==undefined} source={visualSource} symbol={showingSpeech&&valid?current:undefined} compare={valid?comparison:undefined} fullscreenControls={<Transport {...transport}/>}/>
        <Timeline {...transport}/>
      </section>
      <div className="coaching">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={showCompare?'compare':'practice'} className="coach-wrap" initial={{opacity:0,y:5}} animate={{opacity:1,y:0}} exit={{opacity:0}} transition={{duration:.13}}>
            {guide}
          </motion.div>
        </AnimatePresence>
        {demo?<section className="panel demo-cta">
          <h2>Try “{example.word}”</h2>
          <p>This example uses typical sound positions. It does not analyse your voice.</p>
          <Link className="btn primary large" href="/practice" onClick={()=>practice(example.word,example.target)}>Practise this word <ArrowRight size={17}/></Link>
        </section>:<RecordPanel key={id} takes={takes} analyze={analyze} busy={pending} onTake={complete} remove={remove} replay={replay} alternate={alternate} playing={paused?'':key} ratio={ratio} stopAudio={stop} changeCapture={record} disabled={!valid} isolated={single?target:undefined}/>}
      </div>
    </div>
    {(demonstrating&&playback.source.includes('approximate')||access.mode==='device'&&single)&&<small className="muted">{single?'Practise a full word to enable automatic feedback.':playback.source}</small>}
  </div>
}
