import {audioKey,buildTimeline,wordRange} from '@articula/phonetics'
import type {PhonemeAlignmentProvider} from './types'

export const wordAlignment:PhonemeAlignmentProvider={
  align(words,markers,durationMs){
    const line=buildTimeline(words)
    if(markers.length!==words.length||markers.some((m,i)=>audioKey(m.text)!==audioKey(words[i].word)||
      m.startMs<0||m.startMs>=durationMs||i>0&&markers[i-1].startMs>=m.startMs))return line
    const spans=words.map((_,i)=>wordRange(line,i))
    return buildTimeline(words,line.segments.map(s=>{
      const [a,b]=spans[s.wordIndex]
      const start=s.wordIndex?markers[s.wordIndex].startMs:0,end=markers[s.wordIndex+1]?.startMs??durationMs
      return s.durationMs*(end-start)/(b-a)
    }),'word-boundaries')
  }
}
