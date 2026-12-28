import {interpolate,rest,smooth,unit,type ArticulationPose,type Control} from './pose'
import {soundFor} from './sounds'
import {segmentAt,type Timeline} from './pronounce'

export const speeds = [.25,.5,.75,1,1.25]
export function targetPose(ipa:string,curled=false){
  const s=soundFor(ipa)
  return (curled?s.alternatives[0]?.pose:null)??s.pose
}

type Key = {time:number;pose:ArticulationPose}
const tracks=[new WeakMap<Timeline,Key[]>(),new WeakMap<Timeline,Key[]>()]
const tongue:Control[]=['tipX','tipY','bladeX','bladeY','bodyX','bodyY','dorsumX','dorsumY','rootX','rootY','curl','groove']
const body:Control[]=['rootX','rootY','bodyX','bodyY','dorsumX','dorsumY']
const rounding:Control[]=['lipRound','lipProtrusion']
const jaw:Control[]=['jawOpen','jawAdvance']

/**
 * Place an articulatory nucleus near the centre of each acoustic interval.
 * The interval between successive nuclei is one continuous transition.
 * A bilabial closure leaves the tongue free to prepare the next vowel.
 * Preserve the active constriction while allowing neighbouring gestures
 * to influence the jaw and the less constrained parts of the tongue.
 */
function prepare(line:Timeline,curled:boolean){
  const cache=tracks[Number(curled)]
  const saved=cache.get(line)
  if(saved)return saved
  const keys:Key[]=[{time:0,pose:rest}]
  const poses=line.segments.map(s=>targetPose(s.ipa,curled))
  for(const {ipa,startMs,durationMs,index} of line.segments){
    const s=soundFor(ipa),prev=poses[index-1]??poses[index],next=poses[index+1]??poses[index]
    const context=interpolate(prev,next,.55)
    const free=s.place==='bilabial'||s.place==='labiodental'||s.place==='glottal'
    const stop=s.manner==='Plosives'
    const affricate=s.manner==='Affricates'
    const brief=unit((155-durationMs)/135)
    const solo=poses.length===1
    let pose=poses[index]
    if(!solo){
      if(free)pose=interpolate(pose,context,.82,tongue)
      else if(['alveolar','postalveolar','dental'].includes(s.place))
        pose=interpolate(pose,context,.15+.25*brief,body)
      else if(s.place==='velar')pose=interpolate(pose,context,.35,['tipX','tipY'])
      else if(s.manner==='Vowels')pose=interpolate(pose,context,.22*brief,tongue)
      if(!free&&s.place!=='dental')pose=interpolate(pose,context,brief*.24,jaw)
      if(!free&&s.manner!=='Vowels'&&next.lipRound>.5)
        pose=interpolate(pose,next,.28,rounding)
    }
    // Long sustained sounds need a plateau. Short sounds need the time for
    // continuous travel. Stops keep a distinct seal and brief release burst.
    const approach=solo?.19:Math.min(stop||affricate?.31:.47,115/durationMs)
    const depart=solo?.78:Math.max(stop?.61:.53,1-115/durationMs)
    const add=(t:number,p:ArticulationPose)=>keys.push({time:startMs+t*durationMs,pose:p})
    if(s.glideTo){
      add(Math.min(.22,approach),pose)
      add(Math.max(depart,.76),targetPose(s.glideTo,curled))
    }else if(affricate){
      add(Math.min(.24,approach),{...pose,oral:0,airflow:'held'})
      const hiss=targetPose(ipa==='tʃ'?'ʃ':'ʒ')
      add(.56,hiss)
      add(.75,hiss)
    }else{
      add(approach,pose)
      add(stop?Math.min(.64,depart):depart,pose)
    }
  }
  keys.push({time:line.durationMs,pose:rest})
  cache.set(line,keys)
  return keys
}

function gesture(line:Timeline,ms:number,curled:boolean): ArticulationPose{
  if(!line.segments.length||ms<=0||ms>=line.durationMs)return rest
  const keys=prepare(line,curled)
  let lo=0,hi=keys.length-1
  while(hi-lo>1){
    const mid=(lo+hi)>>1
    if(keys[mid].time<=ms)lo=mid
    else hi=mid
  }
  const a=keys[lo],b=keys[hi]
  const t=unit((ms-a.time)/(b.time-a.time))
  let pose=interpolate(a.pose,b.pose,smooth(t))
  // Begin rounding and opening the nasal port ahead of the main transition.
  if(b.pose.lipRound>a.pose.lipRound)pose=interpolate(pose,b.pose,.32*Math.sin(Math.PI*t),rounding)
  if(b.pose.nasal>a.pose.nasal)pose=interpolate(pose,b.pose,.25*Math.sin(Math.PI*t),['velum','nasal'])
  const s=segmentAt(line,ms)
  const phase=(ms-s.startMs)/s.durationMs
  const manner=soundFor(s.ipa).manner
  if(manner==='Plosives'){
    const burst=unit((phase-.64)/.36)
    pose.oral=unit(pose.oral+.73*Math.sin(Math.PI*burst))
    pose.pressure=smooth(phase/.32)*(1-smooth(burst))
  }else pose.pressure=manner==='Affricates'?smooth(phase/.2)*(1-smooth((phase-.25)/.31)):0
  return pose
}

// Speech often contains intervals far shorter than the travel time of the
// tongue. Use a symmetric window around the *audio time*, with extra weight
// on constriction targets. This is independent of frame rate, has no causal
// lag and yields exactly the same pose after a seek as during continuous play.
// Lip seals, stop bursts, voicing and airflow keep their own timing.
const linked:Control[]=[...tongue,...jaw,...rounding,'lipOpen','lipSpread','lowerLipRaise']
const taps=[-54,-42,-30,-18,-9,0,9,18,30,42,54].map(dt=>({dt,w:Math.exp(-.5*(dt/23)**2)}))
export function sample(line:Timeline,ms:number,curled=false):ArticulationPose{
  const exact=gesture(line,ms,curled)
  if(ms<=0||ms>=line.durationMs||line.segments.length<2)return exact
  const samples=taps.map(({dt,w})=>{
    const time=ms+dt
    return {pose:dt===0?exact:gesture(line,time,curled),w}
  })
  const pose={...exact}
  const edge=smooth(Math.min(ms,line.durationMs-ms)/58)
  for(const key of linked){
    let sum=0,total=0
    for(const {pose:p,w} of samples){
      let weight=w
      if(key==='tipX'||key==='tipY'){
        // The tongue tip is comparatively free during a vowel or lip seal.
        weight*=1+2*smooth((p.tipY-.78)/.22)+2*smooth((p.tipX-.72)/.2)
      }else if(key==='dorsumY')weight*=1+2*smooth((p.dorsumY-.78)/.22)
      sum+=p[key]*weight
      total+=weight
    }
    pose[key]=rest[key]+edge*(sum/total-rest[key])
  }
  // Keep a brief seal visible at the alveolar ridge and the soft palate.
  let ridge=0,back=0,weight=0
  for(const {pose:p,w} of samples){
    ridge+=w*smooth((p.tipY-.88)/.12)
    back+=w*smooth((p.dorsumY-.94)/.06)
    weight+=w
  }
  pose.tipY=unit(pose.tipY+.115*smooth((pose.tipY-.52)/.39)*unit(ridge/weight*1.6))
  pose.dorsumY=unit(pose.dorsumY+.075*smooth((pose.dorsumY-.59)/.35)*unit(back/weight*1.6))
  return pose
}

export type Viseme = {id:number;startMs:number}
const visemeMap=['','ə','ɑ','ɔ','ɛ','ɝ','i','u','oʊ','aʊ','ɔɪ','aɪ','h','ɹ','l','s','ʃ','ð','f','t','k','p']
export function applyVisemes(p:ArticulationPose,events:Viseme[],ms:number){
  const i=events.findLastIndex(e=>e.startMs<=ms)
  if(i<0)return p
  const get=(index:number)=>visemeMap[events[index]?.id]?targetPose(visemeMap[events[index].id]):rest
  const v=interpolate(get(i-1),get(i),smooth((ms-events[i].startMs)/45))
  return interpolate(p,v,.62,['lipClosure','lipOpen','lipRound','lipSpread','lipProtrusion','lowerLipRaise'])
}
