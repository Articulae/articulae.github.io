'use client'
import {useState,useRef,useEffect,useLayoutEffect,useSyncExternalStore,type ReactNode} from 'react'
import {Box,Columns2,Maximize,Minimize,SlidersHorizontal,Tags,Wind,RotateCcw,Plus,Minus,X,ScanFace,Crosshair} from 'lucide-react'
import {motion,AnimatePresence,useReducedMotion} from 'motion/react'
import {type ArticulationPose,interpolate,smooth} from '@articula/phonetics'
import {useStudio} from '@/stores/studio'
import {IconButton,Toggle} from '@/components/ui/Common'
import {SideMouth} from './SideMouth'
import {FrontMouth} from './FrontMouth'
import {anatomy,type Part} from './parts'
import {ThreeMouth} from './ThreeMouth'

function Profile(){
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M17 21v-3.5c2.2-2 3.1-4.6 2.7-7.9A7.4 7.4 0 0 0 5 9l-2 3.7c-.3.6 0 1.2.8 1.2H5l.5 3.3c.2 1 1 1.5 2 1.5H10V21"/>
    <path d="M7 14.6c2-.6 4.2-.6 5.5 1.2M7.8 9h.4"/>
  </svg>
}
export type View='Side view'|'Front view'|'3D view'|'Compare'
const views=[['Side view',Profile],['Front view',ScanFace],['3D view',Box],['Compare',Columns2]] as const
// Keep the actual last drawn shape across live playback, manual selection
// and pause. A new transition always departs from that shape. Using the last
// selected static phone here would cause a one-frame jump when audio stops.
class PoseTransition {
  private pose:ArticulationPose
  private origin:ArticulationPose
  private began=0
  private frame=0
  private live=false
  private notify=()=>{}
  constructor(input:ArticulationPose){this.pose=this.origin=input}
  get=()=>this.pose
  subscribe=(notify:()=>void)=>{this.notify=notify;return ()=>{this.notify=()=>{}}}
  cancel=()=>cancelAnimationFrame(this.frame)
  update(input:ArticulationPose,running:boolean,reduced:boolean){
    const now=performance.now()
    if(!running||!this.live){this.origin=this.pose;this.began=now}
    this.live=running
    const duration=running?78:255
    const tick=(time:number)=>{
      const t=reduced||this.origin===input?1:Math.min(1,(time-this.began)/duration)
      this.pose=t===1?input:interpolate(this.origin,input,smooth(t))
      this.notify()
      if(t<1)this.frame=requestAnimationFrame(tick)
    }
    tick(now)
  }
}
export function useSmoothPose(input:ArticulationPose,running:boolean){
  const systemReduced=useReducedMotion()
  const reduced=useStudio(s=>s.prefs.reduced)||!!systemReduced
  const [tween]=useState(()=>new PoseTransition(input))
  useLayoutEffect(()=>{
    tween.update(input,running,reduced)
    return tween.cancel
  },[input,running,reduced,tween])
  return useSyncExternalStore(tween.subscribe,tween.get,tween.get)
}
export type ViewProps={
  pose:ArticulationPose;running?:boolean;compare?:ReactNode;view:View;onView:(v:View)=>void
  highlight?:Part;source?:string;symbol?:string;fullscreenControls?:ReactNode
}
export function Viewer({pose,running=false,compare,view,onView,highlight,symbol,source='Target pronunciation',fullscreenControls}:ViewProps){
  const prefs=useStudio(s=>s.prefs),update=useStudio(s=>s.update)
  const [active,select]=useState<Part>(),[options,show]=useState(false),[zoom,setZoom]=useState(1)
  const [expanded,expand]=useState(false),[isolated,isolate]=useState(false)
  const [reset,setReset]=useState(0)
  const [visible,setVisible]=useState(true)
  const panel=useRef<HTMLDivElement>(null),menu=useRef<HTMLDivElement>(null)
  const drawn=useSmoothPose(pose,running)
  useEffect(()=>{
    const el=panel.current!
    const observer=new IntersectionObserver(entries=>setVisible(entries[0].isIntersecting))
    observer.observe(el)
    return ()=>observer.disconnect()
  },[])
  useEffect(()=>{
    const outside=(e:PointerEvent)=>{if(menu.current&&!menu.current.contains(e.target as Node))show(false)}
    const close=(e:KeyboardEvent)=>{if(e.key==='Escape'){expand(false);select(undefined);show(false)}}
    window.addEventListener('keydown',close)
    window.addEventListener('pointerdown',outside)
    if(expanded)document.body.style.overflow='hidden'
    return ()=>{window.removeEventListener('keydown',close);window.removeEventListener('pointerdown',outside);document.body.style.overflow=''}
  },[expanded])
  const props={pose:drawn,airflow:prefs.air,labels:prefs.labels,active:active??highlight,select,zoom,isolate:isolated,running}
  return <div className={'viewer'+(expanded?' expanded':'')+(!visible?' offscreen':'')+(view==='Compare'?' comparing':'')} ref={panel}>
    <div className="viewer-top">
      <div className="tabs" role="group" aria-label="Mouth view">
        {views.map(([name,Icon])=>name==='Compare'&&!compare?null:<button key={name} aria-pressed={view===name} onClick={()=>{select(undefined);show(false);onView(name)}}><Icon size={17}/><span>{name}</span></button>)}
      </div>
      <div className="row view-actions">
        <div className="relative" ref={menu}>
          <IconButton className="view-btn" label="View options" aria-expanded={options} onClick={()=>show(!options)}><SlidersHorizontal size={18}/></IconButton>
          {options&&<div className="popover view-menu">
            <div className="row between"><strong>Display</strong><IconButton className="sm" label="Close options" onClick={()=>show(false)}><X size={16}/></IconButton></div>
            <Toggle checked={prefs.labels} onChange={labels=>update({labels})}>Anatomy labels</Toggle>
            <Toggle checked={prefs.air} onChange={air=>update({air})}>Airflow</Toggle>
            {(view==='Side view'||view==='3D view')&&<Toggle checked={isolated} onChange={isolate}>Isolate tongue</Toggle>}
            {view!=='Compare'&&<div className="row between">
              {view!=='3D view'&&<><IconButton className="sm" label="Zoom out" disabled={zoom<=.75} onClick={()=>setZoom(z=>z-.25)}><Minus size={16}/></IconButton><span>{zoom*100}%</span><IconButton className="sm" label="Zoom in" disabled={zoom>=2} onClick={()=>setZoom(z=>z+.25)}><Plus size={16}/></IconButton></>}
              <button className="link" onClick={()=>{setZoom(1);isolate(false);setReset(r=>r+1)}}><RotateCcw size={15}/> Reset</button>
            </div>}
            {['Side view','3D view'].includes(view)&&<label className="field-label">Explore anatomy
              <select aria-label="Explore anatomy" value={active??''} onChange={e=>{select(e.target.value as Part);show(false)}}>
                <option value="">Choose a structure</option>{Object.entries(anatomy).map(([key,[name]])=><option key={key} value={key}>{name}</option>)}
              </select>
            </label>}
          </div>}
        </div>
        <IconButton className="view-btn" label={expanded?'Exit fullscreen':'Fullscreen'} onClick={()=>expand(!expanded)}>{expanded?<Minimize size={18}/>:<Maximize size={18}/>}</IconButton>
      </div>
    </div>
    {view==='Compare'?compare:<>
      <div className="model-space">
        {view==='3D view'?<ThreeMouth key={reset} {...props} visible={visible} reset={reset}/>:view==='Front view'?<FrontMouth {...props}/>:<SideMouth {...props}/>}
      </div>
      <div className="view-bottom">
        <div className="row">
          <button aria-pressed={prefs.labels} onClick={()=>update({labels:!prefs.labels})}><Tags size={16}/>Labels</button>
          <button aria-pressed={prefs.air} onClick={()=>update({air:!prefs.air})}><Wind size={17}/>Airflow</button>
        </div>
        {symbol&&<span className="ipa live-sound" aria-hidden="true">/{symbol}/</span>}
        <span className="source"><Crosshair size={15}/>{source}</span>
      </div>
      <AnimatePresence>{active&&<motion.aside className="part-description" initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={{opacity:0,y:5}} role="status">
        <div className="row between"><strong>{anatomy[active][0]}</strong><IconButton className="sm" label="Close description" onClick={()=>select(undefined)}><X size={16}/></IconButton></div>
        <p>{anatomy[active][1]}</p>
      </motion.aside>}</AnimatePresence>
    </>}
    {expanded&&fullscreenControls}
  </div>
}
