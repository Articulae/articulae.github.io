'use client'
import Link from 'next/link'
import {useState,useEffect} from 'react'
import {Cloud,Check,Download,ExternalLink,HardDrive,Monitor,ShieldCheck,Volume2,Database,Settings2,ChevronRight,Trash2,Upload} from 'lucide-react'
import {accents,type Accent} from '@articula/phonetics'
import {Heading,Setting} from '@/components/ui/Sections'
import {Modal,Toggle} from '@/components/ui/Common'
import {HistoryTools} from '@/components/ui/HistoryTools'
import {modeNames,useStudio,type Mode,type Preferences} from '@/stores/studio'
import {useDevice,enableModel,checkModel,forgetModel,unload} from '@/services/device'
import {canSend} from '@/services/cloud'
import {useHistory} from '@/hooks/useHistory'
import type {Capabilities} from '@/services/backend'

type Provider='azure'|'calliphon'|'inversion'
const names={azure:'Microsoft Azure Speech',calliphon:'Calliphon',inversion:'Articulation service'}
const modes=[['local',ShieldCheck],['device',Monitor],['cloud',Cloud]] as const
export function Settings(){
  const {access,prefs,update,setAccess}=useStudio()
  const device=useDevice()
  const {entries,error}=useHistory()
  const [cloud,available]=useState<Capabilities>(),[online,secure]=useState(false),[canRun,capable]=useState(false)
  const [allowGPU,webgpu]=useState(false),[gpu,preferGPU]=useState(false)
  const [consent,ask]=useState<Provider>(),[advanced,addAnalysis]=useState(false),[voice,sendText]=useState(false)
  const [tab,show]=useState<'local'|'device'|'cloud'>(['azure','calliphon','inversion'].includes(access.mode)?'cloud':access.mode as 'local'|'device')
  useEffect(()=>{
    const controller=new AbortController()
    fetch('/api/capabilities',{signal:controller.signal,cache:'no-store'}).then(r=>r.json()).then(available).catch(()=>{if(!controller.signal.aborted)available({azure:false,calliphon:false,articulation:false})})
    void checkModel().then(()=>{
      if(controller.signal.aborted)return
      secure(canSend())
      capable(!!(window.isSecureContext&&window.Worker&&window.WebAssembly&&window.crypto?.subtle))
    })
    if('gpu' in navigator)navigator.gpu.requestAdapter().then(adapter=>webgpu(!!adapter)).catch(()=>{})
    return ()=>controller.abort()
  },[])
  function useLocal(){
    unload();setAccess({mode:'local',advanced:false,synthesis:false});show('local')
  }
  function request(provider:Provider){
    addAnalysis(provider==='inversion')
    sendText(false);ask(provider)
  }
  const providers:Provider[]=['azure','calliphon','inversion']
  const toggle=(field:keyof Preferences,label:string,disabled=false)=><Toggle checked={!!prefs[field]} disabled={disabled} onChange={v=>update({[field]:v})}><span className="sr-only">{label}</span></Toggle>
  return <div className="sub-page settings-page">
    <Heading title="Settings & privacy" actions={<Link className="link" href="/privacy">Privacy information <ChevronRight size={16}/></Link>}>Choose where your speech is processed and what stays on this device.</Heading>
    <div className="panel settings-block">
      <div className="row between"><h2 className="row"><ShieldCheck size={22}/>Practice mode</h2><span className="status row"><Check size={14}/>{modeNames[access.mode]}</span></div>
      <div className="mode-tabs">
        {modes.map(([m,Icon])=><button key={m} aria-pressed={tab===m} onClick={()=>{if(device.busy&&m!=='device')unload();show(m)}}><Icon size={19}/>{m==='cloud'?'Cloud assessment':modeNames[m as Mode]}</button>)}
      </div>
      {tab==='local'&&<div className="setting-description">
        <h3>Practise privately</h3><p>Record, replay, explore sounds and try visual comparisons. Both your text and voice stay in this browser. Automatic pronunciation assessment is off.</p>
        {access.mode!=='local'&&<button className="btn primary" onClick={useLocal}>Switch to local practice</button>}
      </div>}
      {tab==='device'&&<div className="setting-description">
        <h3>English phoneme recognition <span className="tag">Experimental</span></h3>
        <p>Download a 317 MB English speech model from Hugging Face or import the same file. Audio stays in this browser. The model can suggest individual sounds from a phrase, with limited reliability for short clips and unfamiliar accents. It cannot track your tongue.</p>
        <a className="link" href="https://huggingface.co/vksbhandary/pronunciation-en" target="_blank" rel="noreferrer">Model details and licence <ExternalLink size={14}/></a>
        {!canRun?<p className="warning">On-device AI requires a secure browser with workers and WebAssembly.</p>:<>
          {!device.backend&&!device.busy&&<Setting title="Try WebGPU" note={allowGPU?'An adapter is available. Unsupported operations fall back to WebAssembly.':'No compatible adapter detected. WebAssembly will be used.'}>
            <Toggle checked={gpu} onChange={preferGPU} disabled={!allowGPU}><span className="sr-only">Try WebGPU</span></Toggle>
          </Setting>}
          {device.busy?<div role="status" className="stack">
            <progress max={100} value={device.progress}/><p>{device.progress===100?'Checking the model and testing inference…':'Downloading model · '+device.progress+'%'}</p>
            <button className="btn" onClick={unload}>Cancel installation</button>
          </div>:<div className="row wrap-row">
            {device.backend?<><span className="status">Running · {device.backend}</span><button className="btn" onClick={useLocal}>Turn off</button></>:
              <button className="btn primary" onClick={()=>enableModel(!device.cached,gpu)}><Download size={16}/>{device.cached?'Verify & enable':'Download & enable'}</button>}
            {!device.backend&&!device.cached&&<label className="btn file-btn"><Upload size={16}/>Import model<input type="file" accept=".onnx" aria-label="Import model file" onChange={e=>{const f=e.target.files?.[0];if(f)enableModel(true,gpu,f);e.target.value=''}}/></label>}
            {device.cached&&<button className="btn danger" onClick={()=>void forgetModel()}><Trash2 size={15}/>Delete model</button>}
          </div>}
          {device.backend&&!device.cached&&<p>There’s no room to save the model. It will work until this session ends.</p>}
        </>}
        {device.error&&<p className="warning" role="alert">{device.error}</p>}
        <p className="muted">Your browser must verify the file and complete a test inference before the model is enabled. Installation needs extra memory. No automatic cloud fallback.</p>
      </div>}
      {tab==='cloud'&&<div className="setting-description">
        <h3>Assessment services</h3>
        <p>Choose a provider for this session. Review a recording first, then choose to send it for analysis. Closing or reloading the app restores local practice.</p>
        {!online&&<p className="warning">A secure connection is required for assessment.</p>}
        {!cloud?<p>Checking available services…</p>:providers.map(p=>{
          const enabled=online&&(p==='inversion'?cloud.articulation:cloud[p])
          return <Setting key={p} title={names[p]} note={!enabled?'Unavailable on this server':p==='inversion'?'Estimated tongue, jaw and lip motion only.':'Scripted English speech assessment.'}>
            <button className="btn" disabled={!enabled} onClick={()=>request(p)}>{access.mode===p?'Edit consent':'Review'}</button>
          </Setting>
        })}
      </div>}
      {access.mode!=='local'&&tab!=='local'&&<button className="link" onClick={useLocal}>Return to local practice</button>}
    </div>
    {consent&&<Modal title={'Enable '+names[consent]+'?'} onClose={()=>ask(undefined)}>
      <p>{consent==='inversion'?'When you request a movement estimate, Articula sends the recording to the configured server for experimental inference. No speech score is provided.':'When you request analysis, Articula sends your recording and reference phrase through this server to '+names[consent]+'. The service returns speech feedback.'}</p>
      {consent==='azure'&&<Toggle checked={voice} onChange={sendText}>Also send reference text to Azure for neural playback</Toggle>}
      {consent!=='inversion'&&cloud?.articulation&&<Toggle checked={advanced} onChange={addAnalysis}>Also send audio to the server for movement estimates</Toggle>}
      <p>Articula processes these requests in memory. Provider terms apply. You can revoke consent in Settings at any time.</p>
      <div className="row wrap-row"><button className="btn" onClick={()=>ask(undefined)}>Cancel</button>
        <button className="btn primary" onClick={()=>{unload();setAccess({mode:consent,advanced,synthesis:voice});ask(undefined)}}>I agree · Enable</button>
      </div>
    </Modal>}
    <div className="settings-grid">
      <div className="stack">
        <section className="panel settings-block"><h2 className="row"><Volume2 size={21}/>Pronunciation</h2>
          <Setting title="Target accent"><select aria-label="Target accent" value={prefs.accent} onChange={e=>update({accent:e.target.value as Accent})}>
            {Object.entries(accents).map(([a,label])=><option key={a} value={a}>{label}</option>)}
          </select></Setting>
          <Setting title="Local voice" note="Studio clips use a synthetic voice. Other phrases use local speech synthesis.">
            <select aria-label="Local voice" value={prefs.voice} onChange={e=>update({voice:e.target.value as Preferences['voice']})}>
              <option value="studio">Studio clips</option><option value="browser">Device first</option>
            </select>
          </Setting>
          <Setting title="Curled-tip R" note="Switch from a bunched to a curled tongue for American R.">{toggle('curled','Curled-tip R')}</Setting>
          <Setting title="Show phonetic terms" note="Include place, manner and voicing in lessons.">{toggle('technical','Show phonetic terms')}</Setting>
        </section>
        <section className="panel settings-block"><h2 className="row"><Settings2 size={21}/>Display</h2>
          <Setting title="Appearance"><select aria-label="Appearance" value={prefs.theme} onChange={e=>update({theme:e.target.value as Preferences['theme']})}>
            <option value="light">Light</option><option value="dark">Dark</option><option value="system">System</option>
          </select></Setting>
          <Setting title="Reduce motion" note="Limit extra motion. Playback and correction controls still work.">{toggle('reduced','Reduce motion')}</Setting>
        </section>
      </div>
      <section className="panel settings-block"><h2 className="row"><Database size={21}/>Local data</h2>
        <Setting title="Practice history" note="Save words, phrase text, time and results here. Turning this off stops new entries.">{toggle('history','Practice history')}</Setting>
        <Setting title="Save recordings" note="Keep the audio of new practice attempts in this browser. Anyone with access to this profile may hear it.">{toggle('keepAudio','Save recordings',!prefs.history)}</Setting>
        <Setting title="Stored in this browser" note={error?'Browser storage unavailable.':entries?entries.length+' attempts · '+entries.filter(e=>e.audio).length+' saved recordings':'Reading history…'}><HardDrive size={19}/></Setting>
        <HistoryTools entries={entries??[]}/>
        <p className="muted">Exports include your practice text and feedback. Audio files are excluded.</p>
      </section>
    </div>
  </div>
}
