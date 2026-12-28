/** Unitless teaching rig. All numeric controls are in [0, 1]. X increases
 * towards the lips. Y increases towards the palate, relative to the local
 * mouth opening. Velum=1 closes the nasal passage. These are not distances. */
export interface ArticulationPose {
  jawOpen: number
  jawAdvance: number
  lipOpen: number
  lipClosure: number
  lipRound: number
  lipProtrusion: number
  lipSpread: number
  lowerLipRaise: number
  tipX: number
  tipY: number
  bladeX: number
  bladeY: number
  bodyX: number
  bodyY: number
  dorsumX: number
  dorsumY: number
  rootX: number
  rootY: number
  curl: number
  groove: number
  lateral: number
  velum: number
  voicing: number
  oral: number
  nasal: number
  constriction: number
  pressure: number
  location: Place
  contact: 'none'|'lips'|'teeth'|'ridge'|'velum'|'lip-teeth'|'palate'
  airflow: 'oral'|'nasal'|'lateral'|'held'
}
export type Place = 'bilabial'|'labiodental'|'dental'|'alveolar'|'postalveolar'|'palatal'|'velar'|'labial-velar'|'glottal'|'front'|'central'|'back'|'rhotic'
export const rest: ArticulationPose = {
  jawOpen:.23,jawAdvance:.5,lipOpen:.27,lipClosure:0,lipRound:0,lipProtrusion:0,lipSpread:.24,lowerLipRaise:0,
  tipX:.46,tipY:.22,bladeX:.53,bladeY:.36,bodyX:.53,bodyY:.5,dorsumX:.53,dorsumY:.5,rootX:.46,rootY:.47,
  curl:0,groove:0,lateral:0,velum:1,voicing:0,oral:0,nasal:0,constriction:0,pressure:0,
  location:'central',contact:'none',airflow:'oral',
}
export type Control = {[K in keyof ArticulationPose]: ArticulationPose[K] extends number ? K : never}[keyof ArticulationPose]
const controls = Object.keys(rest).filter(k=>typeof rest[k as keyof ArticulationPose]==='number') as Control[]
export const unit = (v:number)=>Math.min(1,Math.max(0,v))
export const smooth = (t:number)=>unit(t)**2 * (3-2*unit(t))
export function interpolate(a:ArticulationPose,b:ArticulationPose,t:number,keys=controls):ArticulationPose{
  // A partial gesture (e.g. anticipatory rounding) must leave every other
  // channel alone, including when its weight passes the half-way point.
  const result = {...(keys===controls && t>=.5 ? b : a)}
  for(const k of keys) result[k] = a[k] + (b[k] - a[k])*unit(t)
  return result
}
export function validPose(pose:ArticulationPose){
  return controls.every(k=>Number.isFinite(pose[k])&&pose[k]>=0&&pose[k]<=1)
}

export type Point = { x:number; y:number }
export interface ArticulatoryFrame{
  timestampMs:number
  tongueTip:Point
  tongueBody:Point
  tongueDorsum:Point
  upperLip:Point
  lowerLip:Point
  jaw:Point
}
/** Transfer calibrated sparse points to rig controls. Unobserved structures
 * retain the teaching pose. Do not infer voicing or velum from EMA points. */
export function fromFrame(p:ArticulationPose,f:ArticulatoryFrame):ArticulationPose{
  const lipOpen = unit(f.upperLip.y - f.lowerLip.y)
  return {...p,tipX:f.tongueTip.x,tipY:f.tongueTip.y,bodyX:f.tongueBody.x,bodyY:f.tongueBody.y,
    bladeX:unit((f.tongueTip.x+f.tongueBody.x)/2),bladeY:unit((f.tongueTip.y+f.tongueBody.y)/2),
    dorsumX:f.tongueDorsum.x,dorsumY:f.tongueDorsum.y,jawOpen:1-f.jaw.y,jawAdvance:f.jaw.x,
    lipOpen,lipClosure:unit(1-lipOpen*10),lipProtrusion:unit((f.upperLip.x+f.lowerLip.x)/2),
    lowerLipRaise:unit((f.lowerLip.y-.45)*3)}
}

export type Manner = 'Plosives'|'Fricatives'|'Affricates'|'Nasals'|'Approximants'|'Lateral approximants'|'Vowels'|'Diphthongs'

const round = (amount:number)=>({lipProtrusion:amount*.85,lipRound:amount,lipSpread:(1-amount)*.24})
const post = {...round(.48),tipX:.29,tipY:.69,bladeX:.43,bladeY:.94,bodyX:.67,bodyY:.76,groove:.45,lipOpen:.28}
const rhotic = {...round(.43),tipX:.26,tipY:.44,bladeX:.36,bladeY:.69,bodyX:.69,bodyY:.88,dorsumY:.62,rootX:.18,groove:.25}
export const retroflex = {tipX:.22,tipY:.89,bladeX:.31,bladeY:.63,bodyX:.56,bodyY:.55,curl:.95}
const ridge = {tipX:.4,tipY:1,bladeX:.62,bladeY:.97,bodyX:.58,bodyY:.6,contact:'ridge' as const}
const velar = {tipX:.43,tipY:.24,bladeY:.43,bodyX:.36,bodyY:.78,dorsumX:.52,dorsumY:1,contact:'velum' as const}
const sealed = {contact:'lips' as const,lipClosure:1,lipOpen:0,jawOpen:.13}
const pair = (a:string,b:string,p:Partial<ArticulationPose>)=>({[a]:p,[b]:p})
function vowel(height:number,front:number,rounding:number,spread=.3):Partial<ArticulationPose>{
  const jawOpen = 1 - height*.92
  return {...round(rounding),jawOpen,lipSpread:spread,lipOpen:unit(.17+jawOpen*.76-rounding*.11),
    tipX:.36+front*.16,tipY:.13+height*.14,bladeX:.36+.26*front,bladeY:.08+height*(.16+.48*front),
    bodyX:.25+.67*front,bodyY:.18+height*(.4+.36*front),dorsumX:.27+.48*front,dorsumY:.21+height*(.72-.39*front),
    rootX:.15+front*.66,rootY:.38+height*.19,constriction:height*.55}
}
const shapes:Record<string,Partial<ArticulationPose>> = {
  ...pair('p','b',sealed),m:sealed,...pair('t','d',ridge),n:ridge,...pair('k','ɡ',velar),ŋ:velar,
  ...pair('f','v',{lowerLipRaise:1,lipOpen:.11,jawOpen:.23,contact:'lip-teeth',lipSpread:.38}),
  ...pair('θ','ð',{tipX:.96,tipY:.93,bladeX:.9,bladeY:.58,bodyX:.64,bodyY:.59,dorsumX:.64,dorsumY:.56,rootX:.56,
    lipOpen:.36,jawOpen:.26,jawAdvance:.62,lipSpread:.25,contact:'teeth'}),
  ...pair('s','z',{tipX:.44,tipY:.85,bladeX:.62,bladeY:.94,bodyX:.67,bodyY:.64,jawOpen:.09,groove:.91,lipSpread:.63,lipOpen:.19}),
  ...pair('ʃ','ʒ',post),...pair('tʃ','dʒ',{...post,bladeY:1,tipY:.96,contact:'palate',pressure:.54}),
  h:{...vowel(.49,.48,.05),constriction:.28},
  l:{...ridge,bladeY:.74,bodyY:.42,dorsumY:.45,lateral:1,airflow:'lateral'},
  ɹ:rhotic,j:{...vowel(.99,.98,0,.61),bodyY:.96,bladeY:.84},w:{...vowel(.96,.15,.98,.01),lipOpen:.11,lipProtrusion:1},
  i:vowel(.96,.99,0,.87),ɪ:vowel(.75,.87,.02,.44),ɛ:vowel(.49,.95,0,.54),æ:vowel(.22,.96,0,.51),
  ɑ:vowel(.06,.11,0,.22),ɔ:vowel(.42,.05,.64,.06),ʊ:vowel(.74,.28,.46,.16),u:vowel(.98,.19,.96,.03),
  ʌ:vowel(.38,.39,.02,.26),ə:vowel(.58,.5,.02,.2),ɝ:{...rhotic,jawOpen:.39,lipOpen:.35},ɚ:{...rhotic,bodyY:.76,lipRound:.21},
  eɪ:vowel(.65,.95,0,.58),aɪ:vowel(.11,.62,0,.35),ɔɪ:vowel(.42,.04,.73,.07),aʊ:vowel(.12,.57,.08,.32),oʊ:vowel(.62,.1,.76,.09)
}
export function poseFor(ipa:string,location:Place,manner:Manner,voiced:boolean): ArticulationPose {
  if(!shapes[ipa]) throw new Error('Missing mouth pose for '+ipa)
  const stop=manner==='Plosives', nasal=manner==='Nasals', fricative=manner==='Fricatives'
  return {...rest,location,voicing:voiced?1:0,oral:stop||nasal?0:fricative?.95:.62,
    nasal:nasal?.95:0,airflow:stop?'held':nasal?'nasal':'oral',velum:nasal?0:1,pressure:stop?1:0,
    constriction:stop||nasal?1:fricative?.91:.56,...shapes[ipa]}
}

/** Sample validated estimates in the recording's own time base. Frames may
 * be irregular and either 50 or 100 Hz. Nothing is measured in rig units. */
export function estimatedPose(frames:ArticulatoryFrame[],ms:number){
  if(!frames.length)return rest
  let a=0,b=frames.length-1
  if(ms<=frames[0].timestampMs)return fromFrame(rest,frames[0])
  if(ms>=frames[b].timestampMs)return fromFrame(rest,frames[b])
  while(a+1<b){
    const mid=(a+b)>>1
    if(frames[mid].timestampMs<=ms)a=mid
    else b=mid
  }
  const phase=(ms-frames[a].timestampMs)/Math.max(.001,frames[b].timestampMs-frames[a].timestampMs)
  return interpolate(fromFrame(rest,frames[a]),fromFrame(rest,frames[b]),phase)
}
