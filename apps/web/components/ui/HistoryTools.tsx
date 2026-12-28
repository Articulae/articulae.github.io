'use client'
import {useState} from 'react'
import {Trash2,Download,FileAudio} from 'lucide-react'
import {Modal} from './Common'
import {downloadHistory,clearAudio,clearHistory,type Attempt} from '@/services/history'
export function HistoryTools({entries}:{entries:Attempt[]}){
  const [confirm,set]=useState<'audio'|'all'>(),[error,fail]=useState(false)
  return <>
    <div className="history-tools row wrap-row">
      <button className="btn" disabled={!entries.length} onClick={()=>downloadHistory(entries)}><Download size={16}/> Export history</button>
      <button className="btn" disabled={!entries.some(e=>e.audio)} onClick={()=>set('audio')}><FileAudio size={16}/> Delete recordings</button>
      <button className="btn danger" disabled={!entries.length} onClick={()=>set('all')}><Trash2 size={16}/> Clear history</button>
    </div>
    {confirm&&<Modal title={confirm==='all'?'Clear all practice history?':'Delete saved recordings?'} onClose={()=>set(undefined)}>
      <p>{confirm==='all'?'All attempts, exercise results and recordings saved in this browser will be deleted.':'This deletes audio from every saved attempt. Your progress and practice text will remain.'} This cannot be undone.</p>
      <div className="row"><button className="btn" onClick={()=>set(undefined)}>Cancel</button><button className="btn danger" onClick={async()=>{
        try{await (confirm==='all'?clearHistory():clearAudio());set(undefined)}catch{fail(true)}
      }}>{confirm==='all'?'Clear everything':'Delete all recordings'}</button></div>
      {error&&<p role="alert">The browser could not complete the deletion. Check storage access.</p>}
    </Modal>}
  </>
}
