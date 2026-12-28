import {useState} from 'react'
import Link from 'next/link'
import {motion} from 'motion/react'
import {Volume2,Wind,AudioLines,ArrowRight,ChevronRight,ChevronLeft,ScanLine,BookOpen,RotateCcw,ArrowUpRight} from 'lucide-react'
import {carrierNote,hasCarrier,focusNames,type Sound,type Focus} from '@articula/phonetics'
import {IconButton} from '@/components/ui/Common'
import type {Part} from '@/components/anatomy/parts'
import {useStudio} from '@/stores/studio'

function TongueIcon(){
  return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" aria-hidden="true">
    <path d="M3 9q4-5 9-3 4-2 9 3-1 5-4 6M3 9q1 5 4 6M4 10h16M7 10v6a5 5 0 0 0 10 0v-6m-5 0v5"/>
  </svg>
}
function LipsIcon(){return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
  <path d="M2 12Q8 5 12 8Q16 5 22 12C16 20 8 20 2 12ZM2 12H22"/>
</svg>}
const icons={tongue:TongueIcon,air:Wind,voice:AudioLines,jaw:ScanLine,lips:LipsIcon}
export const partMap:Record<Focus,Part>={tongue:'tongue',lips:'lips',voice:'folds',air:'air',jaw:'jaw'}
export function HighlightWord({word,spelling}:{word:string;spelling:string}){
  const i=word.toLowerCase().indexOf(spelling)
  return i<0?<strong>{word}</strong>:<>{word.slice(0,i)}<b>{word.slice(i,i+spelling.length)}</b>{word.slice(i+spelling.length)}</>
}
export function Instruction({part,text,onClick}:{part:Focus;text:string;onClick?:()=>void}){
  const Icon=icons[part]
  const content=<><span className={'guide-icon '+part}><Icon size={20}/></span><span><strong>{focusNames[part]}</strong><span>{text}</span></span></>
  return onClick?<button className="instruction" onClick={onClick}>{content}</button>:<div className="instruction">{content}</div>
}
type Props={
  sound:Sound;audition:()=>void;practice:()=>void;isolated:boolean;onHighlight:(p:Part)=>void
  next?:(n:number)=>void;disabled?:boolean
}
export function Guide({sound:s,audition,practice,isolated,onHighlight,next,disabled}:Props){
  const technical=useStudio(a=>a.prefs.technical)
  const [expanded,expand]=useState(false)
  const vowel=['Vowels','Diphthongs','Approximants'].includes(s.manner)
  const steps=technical||expanded?s.steps:[s.steps[0],vowel?s.steps[1]:s.steps[2],s.steps[3]]
  return <section className="panel sound-guide">
    <div className="row between guide-title">
      <h2 className="row"><BookOpen size={19}/>Sound guide</h2>
      {next&&<div className="row">
        <IconButton disabled={disabled||isolated} label="Previous sound" className="sm" onClick={()=>next(-1)}><ChevronLeft size={19}/></IconButton>
        <IconButton disabled={disabled||isolated} label="Next sound" className="sm" onClick={()=>next(1)}><ChevronRight size={19}/></IconButton>
      </div>}
    </div>
    <motion.div key={s.ipa} initial={{opacity:.7,y:2}} animate={{opacity:1,y:0}} transition={{duration:.16}} className="guide-details">
      <div className="row sound-name">
        <span className="ipa ipa-tile">/{s.ipa}/</span>
        <div><h3>{s.name}</h3><span>as in <span className="example"><HighlightWord word={s.examples[0]} spelling={s.spelling}/></span></span></div>
        <IconButton disabled={disabled} label={'Hear /'+s.ipa+'/'} onClick={audition}><Volume2 size={20}/></IconButton>
      </div>
      {(isolated||expanded)&&hasCarrier(s.ipa)&&<small>{carrierNote}</small>}
      {technical&&<small>{s.voiced?'Voiced':'Voiceless'} · {s.place} · {s.manner.toLowerCase()}</small>}
      <div className="instructions">
        {steps.map(({part,text})=><Instruction part={part} text={text} key={part} onClick={()=>onHighlight(part==='tongue'&&s.place==='dental'?'tip':partMap[part])}/>)}
      </div>
      {expanded&&<p className="notice">{s.note}</p>}
    </motion.div>
    <div className="row guide-links between">
      <button disabled={disabled} className="link" onClick={practice}>{isolated?<><RotateCcw size={16}/>Back to phrase</>:<>Practise this sound<ArrowRight size={16}/></>}</button>
      <Link href={'/sounds/'+s.slug} className="icon-btn sm" aria-label={'Open '+s.name+' lesson'} title="Full sound lesson"><ArrowUpRight size={17}/></Link>
      <button className="sr-only focus:not-sr-only" onClick={()=>expand(v=>!v)}>{expanded?'Less detail':'More detail'}</button>
    </div>
  </section>
}
