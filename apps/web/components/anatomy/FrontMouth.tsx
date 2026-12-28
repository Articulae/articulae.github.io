'use client'
import {useId} from 'react'
import type {MouthProps} from './SideMouth'

export function FrontMouth({pose:p,labels,airflow,select,zoom=1}:MouthProps){
  const id='front'+useId().replace(/[^a-zA-Z0-9]/g,'')
  const paint=(s:string)=>'url(#'+id+s+')'
  const w=177+p.lipSpread*52-p.lipRound*101
  const gap=(1-p.lipClosure)*(10+105*p.lipOpen)
  const top=210-gap*.37,bot=top+gap-25*p.lowerLipRaise
  const rise=p.tipY*60+p.tipX*84
  const hole=`M${400-w} 211 C${400-w*.56} 207 ${400-w*.4} ${top-6} 400 ${top} C${400+w*.4} ${top-6} ${400+w*.56} 207 ${400+w} 211 C${400+w*.57} ${213+gap*.17} ${400+w*.47} ${bot} 400 ${bot} C${400-w*.47} ${bot} ${400-w*.57} ${213+gap*.17} ${400-w} 211Z`
  const teeth=(lower:boolean)=><g transform={lower?'translate(0 '+(424+p.jawOpen*61)+') scale(1 -1)':undefined} onClick={()=>select?.('teeth')}>
    {[-1,1].map(sign=><g key={sign} transform={'translate(400 0) scale('+sign+' 1)'}>
      {Array.from({length:6},(_,i)=>{
        const index=5-i, start=[0,44,80,110,134,150][index],width=[44,36,30,24,16,14][index]
        return <path key={i} transform={'translate('+start+' '+(index*-3)+')'} d={`M0 202 Q1 160 ${width*.5} 159 Q${width} 160 ${width} 200 Q${width} 208 ${width-5} 209 H6 Q0 209 0 202Z`} fill={paint('tooth')} stroke="#c9937b" strokeWidth="1.4"/>
      })}
    </g>)}
  </g>
  return <svg className="mouth-svg front-mouth" viewBox="0 0 800 430" role="img" aria-label="Front view of the lips, teeth and tongue">
    <defs>
      {Object.entries({upper:['#cc535c','#ec7572','#a83749'],lower:['#ba404b','#fa8e83','#d45360'],tooth:['#e7b595','#fffdf2','#f8e9dc'],tongue:['#ff9089','#ec5666','#b7374d']}).map(([name,stops])=><linearGradient id={id+name} key={name} x2="0" y2="1">{stops.map((c,i)=><stop key={i} stopColor={c} offset={i/2}/>)}</linearGradient>)}
      <radialGradient id={id+'skin'}><stop stopColor="#edaf91"/><stop offset=".62" stopColor="#f9cdae"/><stop offset="1" stopColor="#ffdabd" stopOpacity="0"/></radialGradient>
      <clipPath id={id+'inside'}><path d={hole}/></clipPath>
    </defs>
    <g transform={'translate(400 215) scale('+zoom+') translate(-400 -215)'}>
      <ellipse cx="400" cy="212" rx="300" ry="224" fill={paint('skin')}/>
      <path d="M309 91 C338 71 362 104 400 102 C438 104 462 71 491 91 Q457 85 441 104 Q400 135 359 104 Q343 85 309 91" fill="#aa564d" opacity=".65"/>
      <path d="M379 119Q378 145 366 160M421 119Q422 145 434 160" fill="none" stroke="#e1a283" strokeWidth="5" strokeLinecap="round"/>
      <path d={`M${400-w} 211 Q${400-w*.34} ${top-58} 400 ${top-25} Q${400+w*.34} ${top-58} ${400+w} 211 C${400+w*.42} ${bot+40} ${400-w*.42} ${bot+40} ${400-w} 211`} fill="#742939"/>
      <g clipPath={paint('inside')}>
        <path d={hole} fill="#461e29"/>
        <path d={`M260 292 Q400 ${273-73*p.bodyY} 540 292 L525 320 H275Z`} fill={paint('tongue')}/>
        {teeth(true)}
        <path onClick={()=>select?.('tip')} d={`M298 308 Q${330-p.tipX*8} ${332-rise} 400 ${328-rise+p.groove*20} Q${470+p.tipX*8} ${332-rise} 502 308`} fill={paint('tongue')}/>
        <path d={`M400 ${337-rise} Q396 275 400 310`} stroke="#bc4c55" strokeWidth="3" fill="none"/>
        {teeth(false)}
      </g>
      <g onClick={()=>select?.('lips')} stroke="#ab384c" strokeWidth="1.8">
        <path d={`M${400-w} 211 C${400-w*.56} 207 ${400-w*.4} ${top-6} 400 ${top} C${400+w*.4} ${top-6} ${400+w*.56} 207 ${400+w} 211 C${400+w*.65} 196 ${400+w*.42} ${top-66} 400 ${top-38} C${400-w*.42} ${top-66} ${400-w*.65} 196 ${400-w} 211`} fill={paint('upper')}/>
        <path d={`M${400+w} 211 C${400+w*.57} ${213+gap*.17} ${400+w*.47} ${bot} 400 ${bot} C${400-w*.47} ${bot} ${400-w*.57} ${213+gap*.17} ${400-w} 211 C${400-w*.7} ${246+gap*.5} ${400-w*.61} ${bot+51} 400 ${bot+51} C${400+w*.61} ${bot+51} ${400+w*.7} ${246+gap*.5} ${400+w} 211`} fill={paint('lower')}/>
      </g>
      <path d={`M${400-w*.32} ${bot+14} Q400 ${bot+28} ${400+w*.32} ${bot+14}`} fill="none" stroke="#ffb7a8" opacity=".72" strokeLinecap="round" strokeWidth="5"/>
      {airflow&&p.oral>.1&&[-1,0,1].map(i=><path key={i} className="stream" d={`M${400+i*20} 219 Q${400+i*60} 248 ${400+i*103} 353`} stroke="var(--air)" strokeWidth="5" fill="none" strokeDasharray="9 11" strokeLinecap="round" opacity=".8"/>)}
      {labels&&<g className="leader" fill="none" stroke="currentColor">
        <path d={`M${400-w*.32} ${top-21} L240 110H164 M${400+w*.31} ${bot+19} L568 313H633`}/>
        <text x="153" y="115" stroke="none" textAnchor="end">Upper lip</text>
        <text x="642" y="318" stroke="none">Lower lip</text>
      </g>}
    </g>
  </svg>
}
