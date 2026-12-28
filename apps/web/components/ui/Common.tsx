'use client'
import {useEffect,useRef,type ButtonHTMLAttributes,type ReactNode} from 'react'
import {X,Gauge} from 'lucide-react'
import {speeds} from '@articula/phonetics'
import {useStudio} from '@/stores/studio'

export function IconButton({label,children,className='',...props}:ButtonHTMLAttributes<HTMLButtonElement>&{label:string}){
  return <button type="button" title={label} aria-label={label} className={'icon-btn '+className} {...props}>{children}</button>
}
export function Speed(){
  const speed=useStudio(s=>s.speed),setSpeed=useStudio(s=>s.setSpeed)
  const min=speeds[0],max=speeds[speeds.length-1]
  const pct=(speed-min)/(max-min)*100
  return <div className="speed" role="group" aria-label="Speed control">
    <label className="rate-track">
      <Gauge size={16}/><span className="rate-label">Speed</span>
      <input type="range" min={min} max={max} step={.05} value={speed}
        aria-label="Playback speed" aria-valuetext={speed+' times normal speed'}
        style={{'--fill':pct+'%'} as React.CSSProperties}
        onChange={e=>setSpeed(e.target.valueAsNumber)}/>
    </label>
    <button type="button" className="rate-reset" title="Reset speed to 1×" aria-label="Reset speed to 1×" onClick={()=>setSpeed(1)}>{speed}×</button>
  </div>
}
export function Toggle({checked,onChange,children,disabled=false}:{checked:boolean;onChange:(checked:boolean)=>void;children:ReactNode;disabled?:boolean}){
  return <button type="button" role="switch" aria-checked={checked} disabled={disabled} className="switch" onClick={()=>onChange(!checked)}>{children}<span aria-hidden="true"/></button>
}
export function Modal({title,onClose,children,wide=false}:{title:string;onClose:()=>void;children:ReactNode;wide?:boolean}){
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const el=dialog.current!
    el.showModal()
    return ()=>el.close()
  },[])
  return <dialog className={wide?'modal wide':'modal'} ref={dialog} aria-label={title} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
    <div className="modal-body">
      <div className="row between"><h2>{title}</h2><IconButton label="Close" onClick={onClose}><X size={20}/></IconButton></div>
      {children}
    </div>
  </dialog>
}
export const timeText=(seconds:number)=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
export function Waveform({bars,ratio=0}:{bars:number[];ratio?:number}){
  const max=Math.max(.15,...bars)
  return <svg className="waveform" viewBox={'0 0 '+bars.length*4+' 48'} preserveAspectRatio="none" aria-hidden="true">
    {bars.map((v,i)=>{const size=Math.max(1,Math.sqrt(v/max)*21)
      return <line key={i} x1={2+i*4} x2={2+i*4} y1={24-size} y2={24+size} stroke={i/bars.length<ratio?'var(--primary)':'currentColor'} strokeWidth={2.45} strokeLinecap="round"/>
    })}
  </svg>
}
