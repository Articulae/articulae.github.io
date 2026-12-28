import { interpolate,smooth,type ArticulationPose,type Control } from './pose'
import {soundFor,type Focus,type Step} from './sounds'

export type Lesson = { heading:string; steps:Step[]; target:string; other:string }
export type Demo = { word:string; alternative:string; target:string; other:string }
export const demos:Demo[] = [
  {word:'think',alternative:'sink',target:'θ',other:'s'},
  {word:'ship',alternative:'sheep',target:'ɪ',other:'i'},
  {word:'right',alternative:'light',target:'ɹ',other:'l'},
  {word:'vest',alternative:'west',target:'v',other:'w'},
  {word:'fan',alternative:'van',target:'f',other:'v'}
]
type Cue=[string,Focus,string]
const cues:Record<string,Cue>={
  'θ/s':['Bring your tongue forward','tongue','Move the tip forward from the ridge until it rests lightly between your front teeth.'],
  'θ/f':['Move the contact to your tongue','lips','Lower your bottom lip away from your teeth. Let your tongue take its place.'],
  'θ/t':['Keep the air moving','air','Leave a narrow gap at your front teeth so the air can keep flowing.'],
  'ð/d':['Soften the contact','tongue','Move your tongue tip forward to your teeth. Relax the seal and keep the buzz.'],
  'ɹ/l':['Lift the tip away from the ridge','tongue','Release the tip. Bunch the middle of your tongue up and back without touching the roof.'],
  'l/ɹ':['Touch the ridge','tongue','Bring the tip forward to touch the ridge. Let air pass around the sides.'],
  'v/w':['Bring your lower lip up','lips','Unround your lips. Lightly touch your lower lip to your top front teeth.'],
  'w/v':['Make a small circle','lips','Release your lower lip from your teeth and round both lips forward.'],
  'b/p':['Reduce the puff of air','air','Release your lips with less air. Start your voice close to the release.'],
  'p/b':['Try a little more air','air','For an initial stressed P, release your lips with a puff before you start the vowel.'],
  's/ʃ':['Bring the hiss forward','tongue','Move your tongue blade nearer the ridge and narrow the channel down the middle.'],
  'ʃ/s':['Move the hiss back','tongue','Draw the tongue blade just behind the ridge and soften the hiss.'],
  'z/s':['Add a gentle buzz','voice','Keep your S shape and add vibration in your throat.'],
  's/z':['Turn the buzz off','voice','Keep the same narrow gap. Let the air hiss without throat vibration.'],
  'ɪ/i':['Relax your tongue','tongue','Lower the front of your tongue a little and let it move slightly back.'],
  'i/ɪ':['Lift the front of your tongue','tongue','Raise the front of your tongue closer to the roof. Keep your tip down.'],
  'æ/ɛ':['Open your jaw a little more','jaw','Lower your jaw without pulling your tongue back.'],
  'ʊ/u':['Relax the lip rounding','lips','Bring the corners back slightly and make a looser oval.'],
  'tʃ/ʃ':['Start with a brief stop','tongue','Touch the roof just behind the ridge before releasing into SH.'],
  'ŋ/n':['Lift the back of your tongue','tongue','Lower the tip and move the closure to the soft palate at the back.'],
  'f/v':['Switch off the buzz','voice','Keep the light lip contact. Let air through without vibrating your throat.'],
  'v/f':['Add vibration to the airflow','voice','Hold the F shape and start a gentle buzz in your throat.']
}
export const partControls:Record<Focus,Control[]>={
  tongue:['tipX','tipY','bladeX','bladeY','bodyX','bodyY','dorsumX','dorsumY','rootX','rootY','curl','groove','lateral','constriction'],
  lips:['lipRound','lipClosure','lipProtrusion','lipSpread','lipOpen','lowerLipRaise'],
  air:['velum','oral','nasal','pressure'],voice:['voicing'],jaw:['jawOpen','jawAdvance']
}
export function coach(target:string,other:string):Lesson {
  const wanted=soundFor(target), source=soundFor(other)
  const diff=(part:Focus)=>Math.max(...partControls[part].map(k=>Math.abs(wanted.pose[k]-source.pose[k])))
  const primary=(Object.keys(partControls) as Focus[]).sort((a,b)=>diff(b)-diff(a))[0]
  const general={tongue:'Adjust your tongue position',lips:'Reshape your lips',air:'Change the airflow',voice:wanted.voiced?'Add a gentle buzz':'Keep your voice off',jaw:wanted.pose.jawOpen>source.pose.jawOpen?'Open your jaw a little':'Raise your jaw a little'}
  const [heading,part,text]=cues[target+'/'+other]??[general[primary],primary,wanted.steps.find(s=>s.part===primary)?.text??general[primary]]
  const steps:Step[]=[{part,text}]
  for(const step of wanted.steps)if(step.part!==part)steps.push(step)
  return {heading,steps,target,other}
}
export function guidedPose(lesson:Lesson,step:number,amount:number,start=soundFor(lesson.other).pose,finish=soundFor(lesson.target).pose):ArticulationPose {
  let p={...start}
  for(let i=0;i<=step&&i<lesson.steps.length;i++){
    const part=lesson.steps[i].part
    const keys=[...partControls[part]]
    if(part==='tongue'&&!lesson.steps.some(s=>s.part==='jaw'))keys.push(...partControls.jaw)
    const t=i===step?smooth(amount):1
    const q=interpolate(p,finish,t,keys)
    q.contact=(part==='tongue'||part==='lips')&&t>=.5?finish.contact:p.contact
    q.location=part==='tongue'&&t>=.5?finish.location:p.location
    q.airflow=part==='air'&&t>=.5?finish.airflow:p.airflow
    p=q
  }
  return p
}
