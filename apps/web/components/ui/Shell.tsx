'use client'
import {useEffect,useState} from 'react'
import Link from 'next/link'
import {usePathname} from 'next/navigation'
import {AudioLines,Grid2X2,BookOpen,ChartNoAxesColumn,Settings,ChevronDown,Check,Globe2} from 'lucide-react'
import {MotionConfig} from 'motion/react'
import {accents,type Accent} from '@articula/phonetics'
import {initialize,useStudio} from '@/stores/studio'
import {Modal} from './Common'

const pages=[['/practice','Practice',AudioLines],['/sounds','Sounds',Grid2X2],['/exercises','Exercises',BookOpen],['/progress','Progress',ChartNoAxesColumn]] as const
function Brand(){
  return <Link href="/" aria-label="Articula home" className="brand">
    <svg width="44" height="41" viewBox="0 0 46 42" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 33 16 8Q19 2 22 8L34 33" strokeWidth="6.1"/>
      <path d="M13 29v-3m6 7V19m6 10v-3m12-7v8m6-6v4" strokeWidth="3.65"/>
    </svg>Articula</Link>
}
function Flag(){
  return <svg className="flag" viewBox="0 0 24 24" aria-hidden="true">
    <clipPath id="roundFlag"><circle cx="12" cy="12" r="12"/></clipPath>
    <g clipPath="url(#roundFlag)"><rect width="24" height="24" fill="#fff"/>
    {Array.from({length:7},(_,i)=><rect key={i} y={i*3.69} width="24" height="1.85" fill="#d54b52"/>)}
    <path fill="#354f89" d="M0 0H13V13H0Z"/>
    {Array.from({length:20},(_,i)=><circle key={i} cx={1.5+i%4*3+Math.floor(i/4)%2} cy={2+Math.floor(i/4)*2.3} r=".57" fill="#fff"/>)}</g>
  </svg>
}
export function Shell({children}:{children:React.ReactNode}){
  const pathname=usePathname()
  const [language,open]=useState(false)
  const prefs=useStudio(s=>s.prefs),update=useStudio(s=>s.update)
  useEffect(initialize,[])
  useEffect(()=>{
    const system=matchMedia('(prefers-color-scheme: dark)')
    function theme(){
      document.documentElement.dataset.theme=prefs.theme==='system'?(system.matches?'dark':'light'):prefs.theme
      document.documentElement.dataset.motion=prefs.reduced?'reduce':'auto'
    }
    theme();system.addEventListener('change',theme)
    return ()=>system.removeEventListener('change',theme)
  },[prefs.theme,prefs.reduced])
  return <MotionConfig reducedMotion={prefs.reduced?'always':'user'}>
    <a className="skip" href="#content">Skip to content</a>
    <header className="site-header">
      <div className="wrap topbar">
        <Brand/>
        <nav aria-label="Main">
          {pages.map(([href,name,Icon])=>{
            const selected=href==='/practice'?['/','/practice','/compare'].includes(pathname):pathname.startsWith(href)
            return <Link href={href} key={href} aria-current={selected?'page':undefined}><Icon size={18} strokeWidth={selected?2.3:1.9}/>{name}</Link>
          })}
        </nav>
        <div className="row tools">
          <button className="accent-select" aria-label={'Language and accent, English, '+accents[prefs.accent]} onClick={()=>open(true)}><Flag/><span>{prefs.accent==='general'?'American English':'US · Merged'}</span><ChevronDown size={15}/></button>
          <span className="vline"/>
          <Link href="/settings" className="icon-btn" title="Settings" aria-label="Settings" aria-current={pathname==='/settings'?'page':undefined}><Settings size={21}/></Link>
        </div>
      </div>
    </header>
    {language&&<Modal title="Language & accent" onClose={()=>open(false)}>
      <label className="field-label">Target language <span className="field row"><Globe2 size={18}/> English <small>More languages coming later</small></span></label>
      <span className="field-label">Pronunciation target</span>
      {(Object.keys(accents) as Accent[]).map(a=><button key={a} className={'choice '+(prefs.accent===a?'chosen':'')} onClick={()=>{update({accent:a});open(false)}}>
        {accents[a]}{prefs.accent===a&&<Check size={18}/>}</button>)}
      <p>In the merged accent, words like “cot” and “caught” share a vowel. The sound guide and studio clips reflect this choice. Other voices may vary.</p>
    </Modal>}
    <main className="wrap" id="content">{children}</main>
    <footer className="wrap footer"><span>Articula <span>·</span> See how to say it.</span><div className="row"><Link href="/about">Methodology</Link><Link href="/privacy">Privacy</Link></div></footer>
  </MotionConfig>
}
