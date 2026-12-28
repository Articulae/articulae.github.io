'use client'
import { useId, type SVGProps } from 'react'
import {rig,tongueOutline,type ArticulationPose,type Point} from '@articula/phonetics'
import {anatomy, type Part} from './parts'

export interface MouthProps {
  pose:ArticulationPose
  labels?:boolean
  airflow?:boolean
  active?:Part
  select?:(part:Part)=>void
  ghost?:ArticulationPose
  arrows?:boolean
  isolate?:boolean
  comparisonOnly?:boolean
  closeUp?:'mouth'|'voice'
  overlay?:boolean
  compact?:boolean
  zoom?:number
  running?:boolean
}

type Palette = [string,string,string,...string[]]
const gradients:Record<string,Palette>={
  skin:['#f9cfaf','#ffe1c6','#f5b694','#e69e82'],
  neck:['#eaa288','#ffccac','#f6bb9f','#da9980'],
  lining:['#db786f','#f3a294','#f5b695','#d78173'],
  airway:['#5a2c38','#793342','#552536','#371d2d'],
  nose:['#8c4248','#b35c59','#71333b'],
  turbinate:['#fca090','#eb8178','#cb615e'],
  bone:['#fae3c5','#fff3da','#f2cda7','#d6977d'],
  ivory:['#ffe5be','#fffdf1','#fff8e5','#ebc4a3'],
  palate:['#ef9588','#f9b39a','#e3766d','#bc5051'],
  gum:['#e7817e','#ffaba0','#d26d69'],
  lip:['#c44150','#f37476','#f58a7d','#c44a52'],
  lowerLip:['#ff9887','#f17873','#c95158'],
  tongue:['#ff9c91','#fc7e7f','#ee616b','#cb475b','#ac3952'],
  tongueCore:['#ffb2a0','#ff8b83','#f46571','#d74a5b'],
  voice:['#fed9b2','#ed9185','#d96a6b']
}
const ridgePath='M288 161 Q294 173 307 173 C327 174 332 163 351 152 Q393 124 443 149'
const trachea='M457 372 Q501 353 522 363 L526 430 H438Z'

export function SideMouth({pose:p,labels,airflow,active,select,ghost,arrows=true,isolate,comparisonOnly,closeUp,overlay,compact,zoom=1,running}:MouthProps){
  const id='m'+useId().replace(/[^a-zA-Z0-9]/g,'')
  const url=(name:string)=>'url(#'+id+name+')'
  const r=rig(p)
  const {lipX:x,lipTop:top,lipBottom:bottom,drop,advance,incisor}=r
  const {path:tongue,surface}=tongueOutline(p,r)
  const g=ghost?rig(ghost):null
  const v=p.velum, softX=473+60*v, softY=214-56*v
  const lowerX=x-advance+6+27*p.lowerLipRaise
  const lowerY=bottom-9*p.lowerLipRaise
  const jawTransform='translate('+(-advance)+' 0) rotate('+(-drop/4.95)+' 551 202)'
  function hit(part:Part):SVGProps<SVGGElement>{
    if(!select)return {}
    return {tabIndex:labels?undefined:0,role:'button','aria-label':anatomy[part][0],className:'part'+(active===part?' selected':''),
      onClick:()=>select(part),onKeyDown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(part)}}}
  }
  function label(part:Part,ax:number,ay:number,y:number,right=true,caption?:string){
    const rail=right?639:160
    const elbow=right?Math.max(ax+15,579):part==='teeth'?205:Math.min(ax-13,190)
    return <g key={part} className={'leader'+(active===part?' selected':'')}>
      <path d={'M'+ax+' '+ay+' L'+elbow+' '+y+' H'+rail} fill="none" stroke="currentColor" strokeWidth="1.15"/>
      <circle cx={ax} cy={ay} r={4} fill="currentColor" stroke="#fff" strokeWidth="1.5"/>
      <g role={select?'button':undefined} tabIndex={select?0:undefined} onClick={()=>select?.(part)} onKeyDown={e=>{if(select&&(e.key==='Enter'||e.key===' ')){e.preventDefault();select(part)}}}><rect x={right?rail:14} y={y-16} width="148" height="32" fill="transparent"/>
      <text x={rail+(right?10:-10)} y={y+5} textAnchor={right?'start':'end'}>{caption??anatomy[part][0]}</text></g>
    </g>
  }
  const targetColor='#30ce94', estimateColor='#ff846f'
  const voice=closeUp==='voice'
  const crop=closeUp?(voice?'34 94 732 310':'18 92 764 244'):compact?'128 50 510 350':'0 0 800 430'
  const fadeStart=closeUp?voice?94:92:compact?50:0
  const fadeHeight=closeUp?voice?310:244:compact?350:430
  function move(a:Point,b:Point,dy=0){
    const distance=Math.hypot(a.x-b.x,a.y-b.y)
    if(distance<7)return null
    return <g transform={'translate(0 '+dy+')'} className="guide-arrow">
      <path d={'M'+a.x+' '+a.y+' Q'+(a.x+b.x)/2+' '+((a.y+b.y)/2-12)+' '+b.x+' '+b.y} fill="none" stroke="#fff8db" strokeWidth="8"/>
      <path d={'M'+a.x+' '+a.y+' Q'+(a.x+b.x)/2+' '+((a.y+b.y)/2-12)+' '+b.x+' '+b.y} fill="none" stroke="#e99a18" strokeWidth="5" strokeLinecap="round" markerEnd={url('arrow')}/>
    </g>
  }
  return <svg className={'mouth-svg'+(running?' running':'')} viewBox={crop} xmlns="http://www.w3.org/2000/svg" role="group" aria-label="Side view of the mouth and vocal tract">
    <defs>
      {Object.entries(gradients).map(([key,stops])=><linearGradient id={id+key} x1="0%" y1="0%" x2={['tongue','airway','lip','gum','ivory'].includes(key)?'32%':'85%'} y2="100%" key={key}>
        {stops.map((color,i)=><stop key={i} offset={i/(stops.length-1)} stopColor={color}/>)}
      </linearGradient>)}
      <linearGradient id={id+'fade'} x2="0" y2="1">
        <stop offset="0" stopColor="#000"/><stop offset=".085" stopColor="white"/><stop offset=".87" stopColor="white"/><stop offset="1" stopColor="black"/>
      </linearGradient>
      <linearGradient id={id+'rightFade'}>
        <stop offset=".7" stopColor="white"/><stop offset=".87" stopColor="#eee"/><stop offset="1" stopColor="black"/>
      </linearGradient>
      <mask id={id+'edges'} maskUnits="userSpaceOnUse" x="0" y="0" width="800" height="430">
        <rect x="0" y={fadeStart} width="800" height={fadeHeight} fill={url('fade')}/>
      </mask>
      <mask id={id+'nape'} maskUnits="userSpaceOnUse" x="0" y="0" width="800" height="430">
        <rect width="623" height="430" fill={url('rightFade')}/>
      </mask>
      {ghost&&<mask id={id+'difference'} maskUnits="userSpaceOnUse" x="0" y="0" width="800" height="430">
        <rect width="800" height="430" fill="white"/>
        <path d={tongue} fill="#252525"/>
      </mask>}
      <clipPath id={id+'clip'}><path d={tongue}/></clipPath>
      <pattern id={id+'marrow'} width="9" height="10" patternUnits="userSpaceOnUse">
        <path d="M0 3L4 1 8 6 6 10M2 6L4 5" stroke="#bd765e" strokeWidth=".65" fill="none" opacity=".48"/>
      </pattern>
      <marker id={id+'arrow'} viewBox="0 0 10 10" refX="8.8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5 0 10 2 5Z" fill="#e99a18" stroke="#fff8de" strokeWidth=".6"/></marker>
      <marker id={id+'wind'} viewBox="0 0 12 12" refX="9.5" refY="6" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse"><path d="M1 1L10 6 1 11" stroke="var(--air)" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/></marker>
    </defs>
    <g transform={'translate(385 219) scale('+zoom+') translate(-385 -219)'} strokeLinejoin="round" strokeLinecap="round">
      <g mask={url('edges')}><g mask={url('nape')}>
      <g opacity={isolate?.07:1}>
        {/* Soft tissue, profile and posterior wall */}
        <path d={`M299 -6 Q293 15 284 28 C263 56 239 76 208 92 C183 106 188 125 209 131 C223 135 228 132 232 142 Q233 163 ${x+2} 182 L${x+30} ${top-10} L${lowerX+8} ${lowerY+19} C${lowerX+22} ${lowerY+36} ${247-advance} ${257+drop} ${241-advance} ${268+drop} Q${223-advance} ${313+drop} ${274-advance} ${327+drop} C352 ${342+drop} 374 ${320+drop} 384 436 H631 V-6Z`} fill={url('skin')} stroke="#cb826d" strokeWidth="1.7"/>
        <path d="M585 -4 C568 66 584 139 574 223 S548 351 567 444 L637 444 V-4" fill={url('neck')}/>
        <path d="M527 -6 C520 100 584 100 552 248 Q537 343 552 434 H480 L440 113 480 -6" fill={url('lining')}/>
        <path d="M568 21 C560 67 594 102 568 267 Q550 359 560 415" fill="none" stroke="#ffdcc2" strokeWidth="6" opacity=".8"/>
        <path d="M519 98 C571 154 533 230 534 290 C534 358 520 363 532 438 H449 Q464 324 407 252 L445 152Z" fill="#ad5357"/>
        <g {...hit('throat')}>
          <path d="M446 108 C504 100 538 118 540 164 C545 213 512 242 523 304 Q526 328 516 355 Q509 370 517 433 L469 433 Q478 381 455 344 L397 246Z" fill={url('airway')} stroke="#a45751" strokeWidth="3"/>
          <path d="M534 159 C550 221 506 242 519 305 Q525 326 512 347" fill="none" stroke="#c66c69" strokeWidth="3" opacity=".64"/>
        </g>
        <path d={`M${x+24} ${top-3} Q245 176 275 161 L313 157 Q372 90 465 133 L498 161 L485 206 L490 262 L449 314 L302 ${268+drop} L${lowerX+19} ${lowerY+7} Q${x+43} 211 ${x+24} ${top-3}`} fill={url('airway')}/>
        {/* Nasal vestibule, conchae and maxilla */}
        <g {...hit('nose')}>
          <path d="M264 130 Q274 102 299 59 Q322 17 360 12 L473 4 Q501 34 506 69 C512 110 532 112 537 142 L517 151 Q456 104 367 124 Q299 132 264 130Z" fill={url('lining')} stroke="#cc7867" strokeWidth="2"/>
          <path d="M227 133 Q253 102 278 107 C292 67 310 52 336 39 Q373 19 446 33 C489 42 480 85 507 108 Q525 119 533 145 L503 158 Q482 117 419 117 C364 115 328 139 284 123 Q264 117 243 134Z" fill={url('nose')} stroke="#b35655" strokeWidth="2"/>
          <path d="M279 102 C304 81 314 55 360 55 C400 55 445 69 460 54 C473 40 440 30 409 30 Q347 15 306 57Z" fill={url('turbinate')} stroke="#b75555" strokeWidth="1.8"/>
          <path d="M307 86 C333 68 369 65 412 74 C446 79 453 62 470 78 Q484 103 438 98 C399 91 360 84 318 100 Q294 108 307 86Z" fill={url('turbinate')} stroke="#b55252" strokeWidth="1.8"/>
          <path d="M299 113 Q359 87 422 100 C462 106 479 100 493 117 C478 130 460 115 429 113 Q380 107 338 119 Q307 127 299 113Z" fill={url('turbinate')} stroke="#b85553" strokeWidth="1.4"/>
          <path d="M321 82 Q354 68 411 78 T460 78M338 43 Q389 28 444 42M314 111 Q357 94 408 102" stroke="#ffb49e" strokeWidth="3.1" opacity=".65" fill="none"/>
          <path d="M235 121 Q257 83 279 93 C298 104 276 136 249 133" fill={url('skin')} stroke="#d68873" strokeWidth="1.7"/>
          <path d="M213 129 Q222 112 243 119 C257 124 250 135 233 133Z" fill="#713638"/>
          <path d="M204 106 C227 92 249 82 266 65" fill="none" stroke="#ffe5c5" strokeWidth="4"/>
        </g>
        <g {...hit('palate')}>
          <path d="M239 137 C261 119 286 128 311 129 C349 130 379 104 429 119 L452 137 L442 148 C420 139 390 134 358 148 Q324 165 307 169 L275 170Z" fill={url('bone')} stroke="#d58a74" strokeWidth="1.7"/>
          <path d="M250 141 Q278 131 324 134 Q399 110 430 127 L422 134 Q380 126 335 151 L264 157Z" fill={url('marrow')}/>
          <path d="M289 163 Q303 170 326 159 Q400 110 454 142" fill="none" stroke="#fff2d8" strokeWidth="4.5"/>
        </g>
        <g {...hit('ridge')}>
          <path d={ridgePath+' L433 135 C382 111 334 162 311 158 Q302 158 288 147Z'} fill={url('palate')} stroke="#c76359" strokeWidth="1.5"/>
          <path d="M303 170 Q317 173 333 162 Q381 128 424 140" fill="none" stroke="#ffccb8" strokeWidth="2.6"/>
        </g>
        <g {...hit('velum')}>
          <path d={`M417 135 C450 134 ${softX-24} ${softY-50} ${softX} ${softY-23} C${softX+10} ${softY-12} ${softX-3} ${softY-7} ${softX-1} ${softY+8} C${softX+1} ${softY+29} ${softX-23} ${softY+25} ${softX-18} ${softY+4} Q${softX-13} ${softY-4} ${softX-29} ${softY-5} C${softX-42} ${softY-7} 447 144 417 142Z`} fill={url('palate')} stroke="#b65956" strokeWidth="1.7"/>
          <path d={`M437 135 Q${softX-19} ${softY-38} ${softX-8} ${softY-20} L${softX-10} ${softY+6}`} fill="none" stroke="#ffa894" strokeWidth="3.4"/>
        </g>
        <g {...hit('jaw')} transform={jawTransform}>
          <path d="M258 256 Q290 239 318 259 C361 302 411 297 434 345 Q397 333 357 326 C323 314 274 341 257 299 Q248 277 258 256Z" fill={url('lining')} stroke="#d48372" strokeWidth="1.8"/>
          <path d="M268 252 L305 248 C315 281 361 297 391 316 C339 302 298 331 271 299 Q259 281 268 252Z" fill={url('bone')} stroke="#de927b" strokeWidth="2.3"/>
          <path d="M276 263 L297 257 Q316 295 357 307 C285 306 274 307 276 263Z" fill={url('marrow')}/>
          <path d="M273 273 Q277 316 326 307" stroke="#fff4d6" strokeWidth="4" fill="none"/>
        </g>
        <path d={`M292 ${242+drop} C363 ${256+drop} 418 264 459 306 C472 320 447 334 465 368 L453 424 L405 420 Q418 347 358 ${317+drop} Q305 ${287+drop} 292 ${242+drop}Z`} fill={url('lining')}/>
        <path d={`M311 ${266+drop} Q347 ${282+drop} 394 302 Q412 327 451 342 M307 ${272+drop} C333 ${296+drop} 400 321 434 348`} stroke="#ffcfb5" strokeWidth="2" fill="none" opacity=".65"/>
        {/* Epiglottis, larynx, tracheal rings and vocal folds */}
        <path d="M458 345 Q470 333 479 316 C499 283 503 299 493 317 Q483 330 484 355Z" fill={url('palate')} stroke="#d67470" strokeWidth="2"/>
        <path d="M430 347 Q440 334 462 342 L473 360 L467 395 Q448 386 430 347" fill={url('bone')} stroke="#d18b77" strokeWidth="2"/>
        <path d={trachea} fill={url('voice')}/>
        <path d="M474 370 H512 L516 430 H468Z" fill={url('airway')}/>
        {Array.from({length:4},(_,i)=><path key={i} d={`M457 ${386+i*13} l10 2 M520 ${389+i*13} l9 -2`} stroke="#ffebd3" strokeWidth="7" opacity=".75"/>)}
        <g {...hit('folds')}>
          <path d={`M464 347 Q${483+9*p.voicing} 353 ${484+8*p.voicing} 362 Q${480+8*p.voicing} 372 464 375 M522 344 Q${505-9*p.voicing} 350 ${504-8*p.voicing} 362 Q${505-8*p.voicing} 372 522 374`} fill="#eb8982" stroke="#feb6a7" strokeWidth="3"/>
        </g>
      </g>
      {<g {...hit('tongue')}>
        <path d={tongue} fill={comparisonOnly?estimateColor:overlay?targetColor:url('tongue')} fillOpacity={overlay?.82:1} stroke={comparisonOnly?'#cf5546':overlay?'#087552':'#b43b52'} strokeWidth="2.4"/>
        {!overlay&&<g clipPath={url('clip')} pointerEvents="none">
          <path d={surface+' Q454 330 424 272 C382 236 330 231 307 235 L205 222Z'} fill={url('tongueCore')} opacity=".85"/>
          {Array.from({length:19},(_,i)=><path key={i} d={`M341 ${284+drop*.35} Q${347+i*6} ${264-i*1.5} ${309+i*11} ${184+i*.75}`} stroke="#f8a192" strokeWidth="1.3" fill="none" opacity={.1+i%4*.035}/>)}
          <path d={surface} transform="translate(0 4)" fill="none" stroke="#ffc0a9" strokeWidth="3" opacity=".76"/>
          <path d={surface} transform="translate(0 8)" fill="none" stroke="#ffe1ca" strokeDasharray="1 5" strokeWidth="1.7" opacity=".54"/>
          <path d={surface} transform="translate(-1 16)" fill="none" stroke="#c3435a" strokeWidth="1.8" opacity=".3"/>
          <path d="M300 262 Q351 227 425 288 Q472 325 459 348 L287 291Z" fill="#a4334b" opacity=".14"/>
        </g>}
      </g>}
      {ghost&&g&&<>
        <path d={tongueOutline(ghost,g).path} fill={estimateColor} fillOpacity=".79" mask={url('difference')}/>
        <path d={surface} fill="none" stroke="#67efb6" strokeWidth="4"/>
        <path d={tongueOutline(ghost,g).surface} fill="none" stroke="#aa382e" strokeWidth="5.2" strokeDasharray="8 5" opacity=".74"/>
        <path d={tongueOutline(ghost,g).surface} fill="none" stroke="#ff9886" strokeWidth="3.5" strokeDasharray="8 5"/>
      </>}
      <g opacity={isolate?.07:1}>
        <g {...hit('teeth')}>
          <path d="M253 150 Q270 143 289 141 Q307 154 298 175 Q286 186 261 177Z" fill={url('gum')} stroke="#d47e70" strokeWidth="1.4"/>
          <path d="M281 141 C288 132 295 158 294 178 L287 204 Q286 209 272 208 Q265 208 266 201 L270 180 Q278 166 281 141Z" fill={url('ivory')} stroke="#cd9478" strokeWidth="1.6"/>
          <path d="M283 146 Q287 171 274 195" fill="none" stroke="#fff" strokeWidth="3"/>
          <path d="M267 175 Q281 166 293 176" stroke="#ef9789" strokeWidth="5" fill="none"/>
          <g transform={jawTransform}>
            <path d="M266 248 Q289 237 308 244 L316 262 Q282 278 260 261Z" fill={url('gum')} stroke="#d67969" strokeWidth="1.5"/>
            <path d="M289 277 Q295 290 297 260 L295 232 Q294 218 289 214 Q274 211 274 218 Q275 233 279 242Z" fill={url('ivory')} stroke="#c88770" strokeWidth="1.6"/>
            <path d="M279 218 Q281 236 288 248" stroke="#fff" strokeWidth="3" fill="none"/>
            <path d="M272 252 Q289 243 304 249" stroke="#ee9587" strokeWidth="5" fill="none"/>
          </g>
        </g>
        <g {...hit('lips')}>
          <path d={`M232 146 C230 165 ${x-5} 174 ${x-5} ${top-14} Q${x-5} ${top+2} ${x+10} ${top} Q263 ${top-3} 266 188 Q273 144 256 146Z`} fill={url('skin')}/>
          <path d={`M${x+6} 175 C${x-7} 177 ${x-14} ${top-2} ${x+3} ${top} C${x+22} ${top+1} 251 ${top-4} 264 189 C253 182 238 186 ${x+6} 175Z`} fill={url('lip')} stroke="#b94e53" strokeWidth="1.8"/>
          <path d={`M${x-3} 190 Q${x+4} 182 ${x+10} 184`} stroke="#ffc5aa" strokeWidth="3" fill="none"/>
          <path d={`M${lowerX+4} ${lowerY} C${lowerX-12} ${lowerY} ${lowerX-12} ${lowerY+19} ${lowerX+2} ${lowerY+28} Q${252-advance} ${249+drop} ${241-advance} ${268+drop} L${270-advance} ${261+drop} Q${280-advance} ${236+drop} ${lowerX+23} ${lowerY+5}Z`} fill={url('skin')} />
          <path d={`M${lowerX+6} ${lowerY} C${lowerX-10} ${lowerY} ${lowerX-13} ${lowerY+16} ${lowerX+2} ${lowerY+27} Q${lowerX+23} ${lowerY+27} ${lowerX+41-17*p.lowerLipRaise} ${lowerY+10} Q${lowerX+20} ${lowerY} ${lowerX+6} ${lowerY}Z`} fill={url('lowerLip')} stroke="#bc5154" strokeWidth="1.8"/>
          <path d={`M${lowerX} ${lowerY+12} Q${lowerX+6} ${lowerY+18} ${lowerX+17} ${lowerY+15}`} fill="none" stroke="#ffbeb0" strokeWidth="3"/>
        </g>
      </g>
      </g></g>
      {g&&ghost&&!isolate&&<g fill={estimateColor} stroke="#db5946" strokeWidth="2" fillOpacity=".43" strokeDasharray="5 3">
        <path d={`M${g.lipX} ${g.lipTop} q-8 -10 0 -23 l35 12 Q${g.lipX+14} ${g.lipTop+2} ${g.lipX} ${g.lipTop}Z M${g.lipX+4+27*ghost.lowerLipRaise} ${g.lipBottom-14*ghost.lowerLipRaise} q-15 12 3 27 q22 0 32 -16Z`}/>
        <path transform={`translate(${-g.advance} 0) rotate(${-g.drop/4.95} 551 202)`} d="M276 218 Q283 281 337 304" fill="none" strokeWidth="3"/>
      </g>}
      {airflow&&!isolate&&<g {...hit('air')}>
        {p.pressure>.12&&<g opacity={p.pressure} stroke="#8bd4ff" strokeWidth="3" fill="none" className="pressure">
          {Array.from({length:3},(_,i)=><path key={i} d={`M${p.contact==='velum'?488:p.contact==='ridge'?327:302} ${p.contact==='velum'?188:p.contact==='ridge'?179:198} m${i*11} 0q-9 -10 3 -20`}/>)}
        </g>}
        {p.voicing>.2&&<g className="vibration" opacity={p.voicing} stroke="#ffcb54" fill="none" strokeWidth="3.3">
          <path d="M479 358q-4 6 0 12m-7 -17q-9 10 0 21M507 358q4 6 0 12m7 -17q9 10 0 21"/>
        </g>}
        {p.oral>.08&&<g opacity={Math.min(1,p.oral*1.45)} stroke="var(--air)" fill="none">
          <path className="stream" d={`M499 347 Q514 301 509 267 C504 214 537 169 470 ${(r.dorsum.y+154)/2} C422 ${(r.body.y+130)/2} 383 ${(r.body.y+126)/2} ${r.blade.x} ${(r.blade.y+169)/2} Q296 ${Math.max(171,r.tip.y-7)} 285 210 L${x+9} ${top+5}`} strokeWidth="3.2" strokeDasharray="6 10" opacity=".88"/>
          {[-1,0,1].map(n=><g key={n} strokeWidth={n?2.7:3.5}>
            <path d={`M${x+9} ${top+6+n*3} Q180 ${top+8+n*9} ${n?142:109} ${top+7+n*23}`} opacity={n?.84:1} markerEnd={url('wind')}/>
            <path d={`M${x+9} ${top+6+n*3} Q180 ${top+8+n*9} ${n?142:109} ${top+7+n*23}`} stroke="#c9efff" strokeWidth="2" strokeDasharray="5 24" className="stream"/>
          </g>)}
        </g>}
        {p.nasal>.08&&<g opacity={p.nasal} stroke="var(--air)" strokeWidth="3.6" fill="none">
          <path className="stream" d="M498 351 C540 252 463 141 515 137 C488 104 447 107 409 108 Q355 104 274 117 L233 128" strokeDasharray="6 9"/>
          <path d="M231 129Q186 135 163 163M225 125Q180 131 149 147" markerEnd={url('wind')}/>
        </g>}
      </g>}
      {arrows&&g&&ghost&&<>
        {move(g.tip,r.tip,-8)}
        {move(g.body,r.body)}
        {Math.abs(g.dorsum.y-r.dorsum.y)>18&&move(g.dorsum,r.dorsum)}
        {voice&&!isolate&&Math.abs(ghost.voicing-p.voicing)>.1&&<g opacity={Math.abs(ghost.voicing-p.voicing)}>
          <circle cx="495" cy="362" r="24" fill="none" stroke="#ffc353" strokeWidth="3.5"/>
          {move({x:p.voicing?454:483,y:362},{x:p.voicing?483:454,y:362})}
          {move({x:p.voicing?536:507,y:362},{x:p.voicing?507:536,y:362})}
        </g>}
        {!isolate&&move({x:g.lipX+13+27*ghost.lowerLipRaise,y:g.lipBottom-14*ghost.lowerLipRaise},{x:lowerX+7,y:lowerY},4)}
        {!isolate&&move({x:278,y:g.incisor+26},{x:278,y:incisor+26},5)}
      </>}
      {active&&['tip','tongue','teeth','lips','folds','jaw','air','ridge','palate','velum','nose','throat'].includes(active)&&
        <circle {...focusPoint(active,r)} r="13" fill="#f8ae28" fillOpacity=".22" stroke="#fdb836" strokeWidth="2.5"/>}
    </g>
    {labels&&compact&&!isolate&&<g className="pair-caption" fill="var(--text)">
      <text x="374" y="383" textAnchor="middle">{p.voicing>.5?'Voiced':'Voiceless'}</text>
    </g>}
    {labels&&closeUp&&!isolate&&<g className="contrast-labels">
      {label('teeth',278,190,151,false,'Front teeth')}
      {label('tip',r.tip.x+9,r.tip.y+6,268,false)}
      {label('palate',390,138,141)}
      {label('tongue',r.body.x+17,r.body.y+36,239)}
      {voice&&label('folds',494,361,344)}
    </g>}
    {labels&&!compact&&!closeUp&&!isolate&&zoom===1&&<>
      {label('nose',374,81,64,true)}
      {label('palate',385,138,121)}
      {label('velum',softX-22,softY-16,177)}
      {label('tongue',r.body.x+9,r.body.y+37,245)}
      {label('folds',495,362,350)}
      {label('teeth',278,190,112,false,'Upper teeth')}
      {label('lips',x+11,193,171,false)}
      {label('tip',r.tip.x+6,r.tip.y+6,269,false)}
      {label('jaw',301-advance,292+drop,335,false)}
    </>}
  </svg>
}
function focusPoint(part:Part,r:ReturnType<typeof rig>){
  const point={tip:[r.tip.x,r.tip.y],tongue:[r.body.x,r.body.y+19],lips:[r.lipX+8,r.lipBottom],teeth:[278,201],folds:[495,362],jaw:[300,294+r.drop],air:[175,209],ridge:[311,171],palate:[384,139],velum:[463,149],nose:[363,83],throat:[504,254]}[part]
  return {cx:point[0],cy:point[1]}
}
