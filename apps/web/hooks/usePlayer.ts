import {useEffect,useState,useSyncExternalStore} from 'react'
import {Player} from '@/services/player'
import {useStudio} from '@/stores/studio'

export function usePlayer(){
  const [player]=useState(()=>new Player())
  const snapshot=useSyncExternalStore(player.subscribe,player.get,player.get)
  const speed=useStudio(s=>s.speed)
  const access=useStudio(s=>s.access)
  const accent=useStudio(s=>s.prefs.accent)
  useEffect(()=>{player.setSpeed(speed)},[player,speed])
  useEffect(()=>player.stop,[player,access,accent])
  return {player,...snapshot}
}
