'use client'
import {useEffect,useState,useRef,useSyncExternalStore} from 'react'
import {type Take,type CaptureState,recordLimit,type AssessmentResult} from '@articula/speech'
import {Mic,Square,Play,Trash2,X,Pause,ArrowLeftRight,ShieldCheck,Info,RotateCcw,ChevronDown} from 'lucide-react'
import {Recorder} from '@/services/recorder'
import {timeText,Waveform,IconButton,Modal} from '@/components/ui/Common'
import {modeNames,useStudio} from '@/stores/studio'

export type AttemptTake=Take&{result?:AssessmentResult;frames?:import('@articula/phonetics').ArticulatoryFrame[]}
const subscribe=()=>()=>{}
function localRecordingLink(){
  if(window.isSecureContext)return ''
  const url=new URL(location.href)
  url.hostname='localhost'
  return url.href
}
type Props={
  takes:AttemptTake[];onTake:(take:Take)=>void;remove:(id:string)=>void
  replay:(t:Take)=>void;alternate:(a:Take,b?:Take)=>void
  playing:string;ratio:number;stopAudio:()=>void;changeCapture:(s:CaptureState)=>void
  disabled:boolean;isolated?:string;analyze?:(take:Take)=>void;busy?:boolean
}
export function RecordPanel({takes,onTake,remove,replay,alternate,playing,ratio,stopAudio,changeCapture,disabled,isolated,analyze,busy}:Props){
  const access=useStudio(s=>s.access)
  const localUrl=useSyncExternalStore(subscribe,localRecordingLink,()=>'')
  const [state,setState]=useState<CaptureState>('idle'),[elapsed,time]=useState(0),[wave,setWave]=useState<number[]>([])
  const [error,fail]=useState(''),[info,showInfo]=useState(false),[selected,select]=useState('')
  const recorder=useRef<Recorder|null>(null)
  const current=takes.find(t=>t.id===selected)??takes[0]
  const active=playing===current?.id
  const capturing=state==='recording'||state==='finishing'
  useEffect(()=>()=>{recorder.current?.cancel()},[])
  function begin(){
    stopAudio();time(0);fail('');setWave(Array(76).fill(0))
    const capture=recorder.current=new Recorder({
      state:s=>{setState(s);changeCapture(s)},
      complete:t=>{select(t.id);onTake(t)},error:fail,
      progress:(t,level)=>{time(t);setWave(prev=>[...prev.slice(-75),level])}
    })
    void capture.start()
  }
  return <section className="panel recorder" aria-label="Record your pronunciation">
    <div className="row between recorder-heading">
      <h2>{capturing?'Recording…':state==='requesting'?'Allow microphone':current?'Your recording':'Your turn'}</h2>
      {current&&takes.length>1&&state==='idle'?<span className="take-select">
        Take {takes.length-takes.indexOf(current)}<ChevronDown size={14}/>
        <select aria-label="Choose attempt" value={current.id} onChange={e=>{stopAudio();select(e.target.value)}}>{takes.map((t,i)=><option key={t.id} value={t.id}>Take {takes.length-i}</option>)}</select>
      </span>:<IconButton className="sm" label="About microphone access" onClick={()=>showInfo(true)}><Info size={17}/></IconButton>}
    </div>
    {info&&<Modal title="Recording your voice" onClose={()=>showInfo(false)}>
      <p>Articula needs microphone access to let you record and replay your pronunciation. Recording stops after {recordLimit} seconds, or whenever you stop it.</p>
      <p>{access.mode==='local'?'Your voice stays in this browser. Automatic assessment is off.':access.mode==='device'?'Assessment runs on this device.':'Audio is only sent when you ask for analysis with '+modeNames[access.mode]+'.'}</p>
      <p>{useStudio.getState().prefs.keepAudio?'You opted to save recordings on this device.':'Audio is kept in this practice view only.'}</p>
    </Modal>}
    {state==='idle'&&!current&&<p>Record {isolated?'the /'+isolated+'/ sound':'your voice'} and compare with the reference.</p>}
    {state==='requesting'&&<p role="status">Allow access to record your voice for playback.</p>}
    {state!=='requesting'&&<div className={'record-track row '+(capturing?'capturing':'')}>
      {current&&!capturing&&<IconButton label={active?'Pause recording':'Play recording'} onClick={()=>replay(current)} className="sm">{active?<Pause size={17}/>:<Play size={17} fill="currentColor"/>}</IconButton>}
      {capturing||current?<Waveform bars={capturing?wave:current.wave} ratio={active?ratio:0}/>:<div className="quiet-wave" aria-hidden="true"/>}
      <span className="timer">{timeText(capturing?elapsed:current?current.durationMs/1000:0)}</span>
      {current&&!capturing&&<IconButton className="sm" label="Delete this recording" onClick={()=>remove(current.id)}><Trash2 size={16}/></IconButton>}
    </div>}
    {state==='idle'&&current&&<>
      {current.warning&&<aside className="warning" role="status">{current.warning}</aside>}
      <div className="listen-choices">
        <button className="link" onClick={()=>alternate(current)}><ArrowLeftRight size={15}/>Reference + me</button>
        {takes.length>1&&<button className="link" onClick={()=>alternate(takes[1],takes[0])}>Last two takes</button>}
      </div>
      {access.mode==='local'?<small>Automatic assessment is off. {analyze?'Use Compare to explore a teaching example.':'Replay your take and listen for the target sound.'}</small>:
      !isolated&&current.usable&&analyze?<button className="btn soft" disabled={busy} onClick={()=>analyze(current)}>{busy?'Analysing…':current.result||current.frames?'View analysis':access.mode==='inversion'?'Send for movement estimate':access.mode==='device'?'Analyse on device':'Send to '+(access.mode==='azure'?'Azure':'Calliphon')+' for analysis'}</button>:isolated?<small>Use a word or phrase for automatic feedback.</small>:null}
    </>}
    {error&&<aside className="warning" role="alert">{error}</aside>}
    {localUrl?<div className="notice">
      <strong>Microphone needs a secure connection</strong>
      <p>On the computer running Articula, <a href={localUrl} className="link">open localhost</a> to record. On another device, use HTTPS.</p>
    </div>:<div className="row record-actions">
      {state==='idle'?<button className="btn primary large" disabled={disabled||busy} onClick={begin}>
        {error?<RotateCcw size={19}/>:<Mic size={20}/>}{error?'Try again':current?'Record again':'Record'}
      </button>:<>
        {capturing&&<button className="btn large recording-stop" onClick={()=>recorder.current?.stop()}><Square size={16} fill="currentColor"/>Stop</button>}
        <button className="btn large" onClick={()=>recorder.current?.cancel()}><X size={18}/>Cancel</button>
      </>}
    </div>}
    {!localUrl&&state==='idle'&&!current&&!error&&<small className="row local-caption"><ShieldCheck size={14}/> {access.mode==='local'?'Your audio stays on this device':access.mode==='device'?'Private on-device analysis':'Review before sending for analysis'}</small>}
  </section>
}
