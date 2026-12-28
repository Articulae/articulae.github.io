'use client'
import Link from 'next/link'
import {useState} from 'react'
import {ArrowRight,Search,Volume2,Pause,X,Grid2X2,ChartScatter} from 'lucide-react'
import {groups,inventory,soundFor,isolated,sample,type Sound} from '@articula/phonetics'
import {Heading} from '@/components/ui/Sections'
import {IconButton,Toggle} from '@/components/ui/Common'
import {SideMouth} from '@/components/anatomy/SideMouth'
import {useSmoothPose} from '@/components/anatomy/Viewer'
import {usePlayer} from '@/hooks/usePlayer'
import {useStudio} from '@/stores/studio'
const chart:Record<string,[number,number]>={i:[9,11],ɪ:[24,29],ɛ:[33,54],æ:[39,78],ɑ:[86,89],ɔ:[90,60],ʊ:[76,28],u:[91,11],ʌ:[61,70],ə:[54,45],ɝ:[64,27],ɚ:[69,47]}
function VowelChart({choose,current}:{choose:(ipa:string)=>void;current:string}){
  return <div className="vowel-chart">
    <div className="row between"><span>Front</span><span>Central</span><span>Back</span></div>
    <span className="axis-high">High</span><span className="axis-low">Low</span>
    <div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M9 11 H91V89H45ZM50 11 68 89M21 37H91M33 63H91" stroke="currentColor" vectorEffect="non-scaling-stroke" fill="none" strokeWidth="1.5"/></svg>
      {Object.entries(chart).map(([ipa,[x,y]])=><button key={ipa} className="ipa" aria-pressed={current===ipa} style={{left:x+'%',top:y+'%'}} onClick={()=>choose(ipa)} title={soundFor(ipa).examples[0]}>{ipa}</button>)}
    </div>
    <p>Choose a vowel to hear it. The chart shows approximate tongue height and how far forward the tongue sits.</p>
  </div>
}
export function Explorer(){
  const [query,filter]=useState(''),[current,set]=useState('θ'),[showChart,show]=useState(false)
  const {prefs,update}=useStudio()
  const {player,status,ms,line,error}=usePlayer()
  const filtered=inventory.filter(s=>[s.name,s.ipa,s.place,s.manner,...s.examples].join(' ').toLowerCase().includes(query.replaceAll('/','').trim().toLowerCase()))
  const sound=soundFor(current)
  const playing=status==='playing'
  const pose=useSmoothPose(playing&&line?sample(line,ms,prefs.curled):sound.pose,playing)
  function choose(ipa:string){
    if(current===ipa&&status!=='idle'){player.stop();return}
    set(ipa)
    void player.play({key:ipa,text:soundFor(ipa).examples[0],line:isolated(ipa),sound:ipa})
  }
  function tile(s:Sound){
    return <div className={'sound-tile '+(current===s.ipa?'chosen':'')} key={s.ipa}>
      <button className="tile-hear" aria-pressed={s.ipa===current} aria-label={'Hear /'+s.ipa+'/ as in '+s.examples[0]} onClick={()=>choose(s.ipa)}>
        <span className="ipa">/{s.ipa}/</span>{s.ipa===current&&playing?<Pause size={15}/>:<Volume2 size={15}/>}
      </button>
      <Link href={'/sounds/'+s.slug} aria-label={s.name+' lesson'}>{s.examples[0]} <ArrowRight size={13}/></Link>
    </div>
  }
  return <div className="sub-page">
    <Heading title="Sound explorer" actions={<Toggle checked={prefs.technical} onChange={technical=>update({technical})}>Phonetic terms</Toggle>}>Hear all 41 sounds in the General American guide. Select an example word to open its lesson.</Heading>
    <div className="explorer-layout">
      <div className="panel library">
        <div className="row between library-tools">
          <label className="search row"><Search size={18}/><input type="search" placeholder="Search by sound, word or IPA" aria-label="Search sounds" value={query} onChange={e=>filter(e.target.value)}/>
            {query&&<IconButton className="sm" label="Clear search" onClick={()=>filter('')}><X size={16}/></IconButton>}
          </label>
          <button className="btn" aria-pressed={showChart} onClick={()=>{show(!showChart);filter('')}}>{showChart?<Grid2X2 size={17}/>:<ChartScatter size={17}/>}{showChart?'Sound grid':'Vowel chart'}</button>
        </div>
        {showChart&&!query&&<VowelChart choose={choose} current={current}/>}
        {!filtered.length&&<p className="muted">No sounds found. Try “think”, “TH” or “θ”.</p>}
        {groups.map(group=>{
          const list=filtered.filter(s=>s.manner===group)
          if(!list.length||showChart&&group==='Vowels'&&!query)return null
          return <section key={group}><h2>{group}<span>{list.length}</span></h2><div className="sound-grid">{list.map(tile)}</div></section>
        })}
      </div>
      <aside className="panel quick-view">
        <div className="row sound-name"><span className="ipa ipa-tile">/{current}/</span><div><h2>{sound.name}</h2><span>{sound.examples.join(' · ')}</span></div>
          <IconButton label="Listen to selected sound" onClick={()=>choose(current)}>{playing?<Pause size={18}/>:<Volume2 size={19}/>}</IconButton>
        </div>
        <div className="quick-diagram"><SideMouth pose={pose} compact airflow={prefs.air}/><span>Target pronunciation</span></div>
        <div className="stack">
          {prefs.technical&&<span className="eyebrow">{sound.voiced?'Voiced':'Voiceless'} · {sound.place} · {sound.manner}</span>}
          <p>{sound.steps[0].text} {sound.steps[2].text}</p>
          {error&&<span className="warning">{error}</span>}
          <Link className="btn primary" href={'/sounds/'+sound.slug}>Open lesson <ArrowRight size={17}/></Link>
        </div>
      </aside>
    </div>
  </div>
}
