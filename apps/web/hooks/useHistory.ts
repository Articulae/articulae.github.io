import {useEffect,useState} from 'react'
import {listAttempts,type Attempt} from '@/services/history'
import {useStudio} from '@/stores/studio'
export function useHistory(){
  const version=useStudio(s=>s.version)
  const [entries,set]=useState<Attempt[]>(),[error,fail]=useState(false)
  useEffect(()=>{
    let live=true
    listAttempts().then(a=>{if(live)set(a)}).catch(()=>{if(live)fail(true)})
    return ()=>{live=false}
  },[version])
  return {entries,error}
}
