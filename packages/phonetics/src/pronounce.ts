import {byIPA,soundFor} from './sounds'

export const defaultPhrase = 'I think this is really interesting.'
export const phrases = [
  defaultPhrase,'I think so.','Three things to think about.','She sells seashells by the sea.',
  'Would you like a cup of coffee?', 'Turn right at the red light.', 'The blue ship is full.',
  'We visited a very windy valley.', 'Please bring the green tea.', 'How are you today?',
  'The quick brown fox jumps over the lazy dog.', 'Hello world.', 'Thank you.', 'Good morning.'
]
export const pairs = [
  ['think','sink','θ','s'],['thin','fin','θ','f'],['ship','sheep','ɪ','i'],['light','right','l','ɹ'],
  ['fan','van','f','v'],['vest','west','v','w'],['full','fool','ʊ','u'],['bat','bet','æ','ɛ'],
  ['sip','zip','s','z'],['cheap','sheep','tʃ','ʃ'],['tin','thin','t','θ'],['rice','lice','ɹ','l'],
] as const
export type Accent = 'general'|'merged'
export const accents:Record<Accent,string>={general:'General American',merged:'American · cot–caught merged'}
export type Dictionary = Record<string,string>
export const arpabet:Record<string,string> = {
  P:'p', B:'b',T:'t',D:'d',K:'k',G:'ɡ',F:'f',V:'v',TH:'θ',DH:'ð',S:'s',Z:'z',SH:'ʃ',ZH:'ʒ',HH:'h',
  CH:'tʃ',JH:'dʒ',M:'m',N:'n',NG:'ŋ',L:'l',R:'ɹ',Y:'j',W:'w',IY:'i',IH:'ɪ',EH:'ɛ',AE:'æ',
  AA:'ɑ',AO:'ɔ',UH:'ʊ',UW:'u',AH:'ʌ',AH0:'ə',ER:'ɝ',ER0:'ɚ',EY:'eɪ',AY:'aɪ',OY:'ɔɪ',AW:'aʊ',OW:'oʊ',
}
export function fromArpa(token:string):string|undefined{
  return arpabet[token]??arpabet[token.replace(/[012]$/,'')]
}
export function normalizeIPA(symbol:string) {
  return symbol.normalize('NFC').replace(/[ːˈˌ\/\[\]͜͡]/gu,'').replace(/g/g,'ɡ').replace(/r/g,'ɹ').replace('ɜɹ','ɝ').replace('əɹ','ɚ').trim()
}
const multi = [...byIPA.keys()].filter(i=>i.length>1)
export function parseIPA(str:string): string[]{
  const result:string[]=[]
  let value=normalizeIPA(str).replace(/[.\s]/gu,'')
  while(value) {
    const ipa=multi.find(s=>value.startsWith(s))??value[0]
    if(!byIPA.has(ipa))throw new Error('Unknown IPA symbol '+ipa)
    result.push(ipa)
    value=value.slice(ipa.length)
  }
  return result
}
const firstWords:Dictionary = {articula:'AA0 R T IH1 K Y AH0 L AH0',i:'AY1',think:'TH IH1 NG K',this:'DH IH1 S',is:'IH1 Z',really:'R IH1 L IY0',interesting:'IH1 N T R AH0 S T IH0 NG',so:'S OW1',the:'DH AH0',a:'AH0',you:'Y UW1',hello:'HH AH0 L OW1',world:'W ER1 L D',right:'R AY1 T',light:'L AY1 T',ship:'SH IH1 P',sheep:'SH IY1 P',sink:'S IH1 NG K',vest:'V EH1 S T',west:'W EH1 S T',fan:'F AE1 N',van:'V AE1 N'}
const digits = 'zero one two three four five six seven eight nine'.split(' ')
export function wordsOf(text:string){
  return text.replace(/[0-9]/g,d=>' '+digits[+d]+' ').replace(/[‘’]/g,"'").normalize('NFKD').replace(/\p{M}/gu,'').match(/[a-zA-Z]+(?:'[a-zA-Z]+)*/g)??[]
}
export const audioKey=(text:string)=>wordsOf(text).join(' ').toLowerCase()
const endings:Record<string,string> = {tion:'SH AH0 N',tch:'CH',dge:'JH',igh:'AY1',ear:'IH1 R',th:'TH',ng:'NG',sh:'SH',ch:'CH',ph:'F',ck:'K',qu:'K W',ee:'IY1',ea:'IY1',ai:'EY1',ay:'EY1',oo:'UW1',oa:'OW1',ow:'OW1',ou:'AW1',oy:'OY1',oi:'OY1',er:'ER0',ar:'AA1 R',or:'AO1 R',wh:'W',a:'AE1',b:'B',c:'K',d:'D',e:'EH1',f:'F',g:'G',h:'HH',i:'IH1',j:'JH',k:'K',l:'L',m:'M',n:'N',o:'AA1',p:'P',q:'K',r:'R',s:'S',t:'T',u:'AH1',v:'V',w:'W',x:'K S',y:'Y',z:'Z'}
function guess(word:string){
  const units:string[]=[]
  const chars=word.replaceAll("'","").replace(/([^aeiou])\1/g,'$1')
  for(let i=0;i<chars.length;){
    const key=Object.keys(endings).find(k=>chars.startsWith(k,i))!
    if(key==='e' && i===chars.length-1 && chars.length>2) break
    units.push(endings[key])
    i+=key.length
  }
  return units.join(' ')
}
export interface SpokenWord {
  word:string; phones:string[]; stress:number[]; variants:string[][]; guessed:boolean
}
export function pronounce(text:string,dict:Dictionary=firstWords, accent:Accent='general'):SpokenWord[]{
  const words=wordsOf(text)
  return words.map((word,index)=>{
    const raw=word.toLowerCase(), prev=words[index-1]?.toLowerCase(), next=words[index+1]?.toLowerCase()
    const pron=Object.hasOwn(dict,raw)?dict[raw]:Object.hasOwn(firstWords,raw)?firstWords[raw]:undefined
    const options=(pron||guess(raw)).split('|')
    let main=options[0]
    if(raw==='the' && /^[aeiou]/.test(next??'')&&!/^(one|us[eu]|uni)/.test(next))main='DH IY0'
    if(raw==='read')main=['have','has','had','already','just'].includes(prev)||words.some(w=>/^(yesterday|ago)$/i.test(w))?'R EH1 D':'R IY1 D'
    if(raw==='live')main=['music','show','stream','concert'].includes(next)?'L AY1 V':'L IH1 V'
    if(raw==='lead')main=next==='pipe'||next==='paint'?'L EH1 D':'L IY1 D'
    if(raw==='wind')main=next==='up'?'W AY1 N D':'W IH1 N D'
    if(raw==='record')main=prev==='to'||prev==='please'?'R AH0 K AO1 R D':'R EH1 K ER0 D'
    const decode=(p:string)=>p.split(' ').map((s,i,all)=>accent==='merged' && s.startsWith('AO')&&all[i+1]!=='R'?'ɑ':fromArpa(s)).filter((s):s is string=>!!s)
    return {word,phones:decode(main),stress:main.split(' ').map(s=>Number(s.match(/\d/)?.[0]??0)),variants:options.map(decode),guessed:!pron}
  }).filter(w=>w.phones.length)
}
export interface Segment {
  ipa:string;wordIndex:number;startMs:number;durationMs:number;index:number
}
export type Timing = 'teaching'|'synthesizer'|'word-boundaries'|'assessment'
export interface Timeline {words:SpokenWord[];segments:Segment[];durationMs:number;timing:Timing}
export function buildTimeline(words:SpokenWord[], durations?:number[], timing:Timing='teaching'): Timeline {
  let cursor=0
  const segments:Segment[]=[]
  words.forEach((word,wordIndex)=>word.phones.forEach((ipa,p)=>{
    const manner=soundFor(ipa).manner
    const base=manner==='Diphthongs'?190:manner==='Vowels'?122:manner==='Plosives'?84:manner==='Fricatives'||manner==='Affricates'?138:92
    const durationMs=durations?.[segments.length]??(base+(word.stress[p]?18:0)+(p===word.phones.length-1?20:0))
    segments.push({ipa,index:segments.length,wordIndex,startMs:cursor,durationMs})
    cursor+=durationMs
  }))
  return {words,segments,durationMs:cursor,timing}
}
export function isolated(ipa:string):Timeline{
  return buildTimeline([{word:soundFor(ipa).name,phones:[ipa],stress:[1],variants:[],guessed:false}],[1050])
}
export function segmentAt(line:Timeline,ms:number){
  const a=line.segments
  let l=0,r=a.length-1
  while(l<r){const m=Math.ceil((l+r)/2);if(a[m].startMs<=ms)l=m;else r=m-1}
  return a[l]
}
export function wordRange(line:Timeline,index:number){
  const group=line.segments.filter(s=>s.wordIndex===index)
  return [group[0]?.startMs??0,group.at(-1)?endOf(group.at(-1)!):line.durationMs] as const
}
export const endOf=(s:Segment)=>s.startMs+s.durationMs
/** Monotone piecewise-linear transfer between a selection and its audio. */
export function mapClock(ms:number,from:Timeline,to:Timeline){
  const a=segmentAt(from,ms), b=to.segments[a?.index]
  if(!a||!b||from.segments.length!==to.segments.length)return ms*to.durationMs/Math.max(1,from.durationMs)
  return b.startMs+Math.max(0,Math.min(1,(ms-a.startMs)/a.durationMs))*b.durationMs
}

/** A teaching contrast reuses the original timing, including all neighbours. */
export function contrastLine(line:Timeline,index:number,other:string):Timeline{
  const focus=line.segments[index]
  if(!focus||focus.ipa===other)return line
  const localIndex=index-line.segments.findIndex(s=>s.wordIndex===focus.wordIndex)
  const words=line.words.map((w,i)=>i===focus.wordIndex?{
    ...w,phones:w.phones.map((ipa,j)=>j===localIndex?other:ipa)
  }:w)
  return buildTimeline(words,line.segments.map(s=>s.durationMs),line.timing)
}
