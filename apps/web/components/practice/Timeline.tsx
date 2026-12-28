'use client'
import {useRef,useEffect} from 'react'
import {Play,Pause,SkipBack,SkipForward,Repeat,ChevronLeft,ChevronRight,LoaderCircle,Check,Dot,Undo2} from 'lucide-react'
import {type Timeline as Line,type Segment} from '@articula/phonetics'
import {useStudio} from '@/stores/studio'
import {IconButton,timeText,Speed} from '@/components/ui/Common'
type Props={
  line:Line;selected?:Segment;ms:number;focusWord?:number;playing:boolean;loading:boolean;repeat:boolean
  disabled?:boolean;play:()=>void;next:(n:number)=>void;seek:(value:number)=>void
  word:(index?:number)=>void;sound:(segment:Segment)=>void;loop:()=>void;markers?:Map<number,'focus'|'match'>
  source?:string
}
export function Transport({line,ms,playing,loading,repeat,disabled,play,next,seek,loop,source}:Props){
  const speed=useStudio(s=>s.speed)
  const format=(ms:number)=>line.durationMs/speed<1000?(ms/speed/1000).toFixed(1)+'s':timeText(ms/speed/1000)
  const percent=Math.min(100,ms/Math.max(line.durationMs,1)*100)
  return <div className="transport" aria-label="Playback controls">
    <div className="row">
      <IconButton label="Step back" disabled={disabled} onClick={()=>next(-1)}><SkipBack size={18} fill="currentColor"/></IconButton>
      <IconButton label={loading?'Cancel playback':playing?'Pause':'Play'} className="primary transport-play" disabled={disabled} onClick={play}>{loading?<LoaderCircle className="spin" size={20}/>:playing?<Pause size={19} fill="currentColor"/>:<Play size={19} fill="currentColor"/>}</IconButton>
      <IconButton label="Step forward" disabled={disabled} onClick={()=>next(1)}><SkipForward size={18} fill="currentColor"/></IconButton>
    </div>
    <div className="scrubber row" title={source??(line.timing==='teaching'?'Approximate timing':'Local studio voice')}>
      <span>{format(ms)}</span>
      <input type="range" aria-label="Playback position" min={0} max={Math.max(1,Math.round(line.durationMs))} value={Math.round(ms)} disabled={disabled} style={{background:'linear-gradient(to right,var(--primary) '+percent+'%,var(--line) '+percent+'%)'}} onChange={e=>seek(+e.target.value)} onKeyDown={e=>{
        if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();seek(Math.min(line.durationMs,Math.max(0,ms+(e.key==='ArrowRight'?20:-20))))}
      }}/>
      <span>{format(line.durationMs)}</span>
    </div>
    <div className="row transport-end">
      <IconButton label="Loop selection" aria-pressed={repeat} disabled={disabled} onClick={loop}><Repeat size={19}/></IconButton>
      <span className="vline"/><Speed/>
    </div>
  </div>
}
export function Timeline(props:Props){
  const {line,sound,selected,word,disabled,focusWord,markers}=props
  const row=useRef<HTMLDivElement>(null)
  const zoom=focusWord!==undefined
  useEffect(()=>{
    const container=row.current,cell=container?.querySelector<HTMLElement>('[aria-pressed=true].symbol')
    if(!container||!cell)return
    const left=cell.getBoundingClientRect().left-container.getBoundingClientRect().left
    if(left<2||left+cell.offsetWidth>container.clientWidth-2)container.scrollLeft+=left-container.clientWidth*.4
  },[selected?.index,zoom])
  return <div className="timeline">
    <div className={'symbols'+(zoom?' zoomed':'')} role="group" aria-label="Phoneme timeline" ref={row}>
      {zoom&&<button className="row link" onClick={()=>word()}><Undo2 size={15}/>All words</button>}
      {zoom&&<IconButton label="Previous word" disabled={disabled||!focusWord} onClick={()=>word(focusWord-1)}><ChevronLeft size={18}/></IconButton>}
      {!line.words.length&&<span className="muted">Enter an English word or phrase to see its sounds.</span>}
      {line.words.map((w,i)=>{
        if(zoom&&focusWord!==i)return null
        const group=line.segments.filter(s=>s.wordIndex===i)
        return <div className={'word'+(selected?.wordIndex===i?' current':'')} style={{flexGrow:group.length}} key={i}>
          <button className="word-name" disabled={disabled} aria-label={'Play word '+w.word} onClick={()=>word(i)}>{w.word}</button>
          <div className="word-phones">
            {group.map(s=>{
              const mark=markers?.get(s.index)
              return <button key={s.index} disabled={disabled} onClick={()=>sound(s)} className="symbol ipa" aria-label={'Sound /'+s.ipa+'/ in '+w.word+(mark==='focus'?', practise':mark=== 'match'?', matching':'')} aria-pressed={s.index===selected?.index}>{s.ipa}
                {mark==='focus'?<Dot size={19}/>:mark==='match'?<Check size={11}/>:null}
              </button>
            })}
          </div>
        </div>
      })}
      {zoom&&<IconButton label="Next word" disabled={disabled||focusWord>=line.words.length-1} onClick={()=>word(focusWord+1)}><ChevronRight size={18}/></IconButton>}
    </div>
    {!!markers?.size&&<div className="row markers"><Dot size={17}/>Practise <Check size={14}/>Sound match</div>}
    <Transport {...props}/>
  </div>
}
