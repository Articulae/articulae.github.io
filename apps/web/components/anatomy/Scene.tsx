'use client'
import {useRef,useLayoutEffect,useMemo,useState,useEffect} from 'react'
import {Canvas,useThree} from '@react-three/fiber'
import {OrbitControls} from '@react-three/drei'
import {DoubleSide,Plane,Vector3} from 'three'
import {SlidersHorizontal,RotateCcw,X} from 'lucide-react'
import {useReducedMotion} from 'motion/react'
import {useStudio} from '@/stores/studio'
import {Labels3D,ProjectAnchors,type Pin} from './Labels3D'
import {MovingAir} from './MovingAir'
import {rig} from '@articula/phonetics'
import {IconButton,Toggle} from '@/components/ui/Common'
import {grid,reshape,tongue,lip,wall,gingiva,palate,velum,tooth,toothFrame,pharynx,floor,type Surface} from './mesh'
import type {ThreeProps} from './ThreeMouth'
import {type Part} from './parts'

const cameras={Angle:[6.85,2.14,9.75],Front:[0,.25,12.6],Side:[12.45,.48,.12],Interior:[0,9.6,6.78]} satisfies Record<string,[number,number,number]>
type Angle=keyof typeof cameras
const clipping=[new Plane(new Vector3(-1,0,0),0)]
type ShapeProps={surface:Surface;color:string;opacity?:number;part:Part;select?:ThreeProps['select'];cut?:boolean;cols?:number;rows?:number}
function Shape({surface,color,opacity=1,part,select,cut,cols=48,rows=20}:ShapeProps){
  const geometry=useMemo(()=>grid(cols,rows),[cols,rows])
  const invalidate=useThree(s=>s.invalidate)
  useLayoutEffect(()=>{reshape(geometry,cols,rows,surface);invalidate()},[surface,geometry,cols,rows,invalidate])
  useEffect(()=>()=>geometry.dispose(),[geometry])
  return <mesh geometry={geometry} onClick={e=>{if(e.delta<4&&opacity>.32){e.stopPropagation();select?.(part)}}}>
    <meshStandardMaterial side={DoubleSide} color={color} roughness={part==='teeth'?.27:.46} transparent={opacity<1} depthWrite={opacity===1} opacity={opacity} clippingPlanes={cut?clipping:[]}/>
  </mesh>
}
function Jaw({upper,teeth,cut,select}:{upper:boolean;teeth:boolean;cut:boolean;select:ThreeProps['select']}){
  const surface=useMemo(()=>gingiva(upper),[upper])
  const teethList=useMemo(()=>[-1,1].flatMap(sign=>Array.from({length:8},(_,i)=>{
    const {x,z,tangent}=toothFrame(i,sign)
    return {x,z,a:tangent,shape:tooth(i,upper)}
  })),[upper])
  return <>
    <Shape surface={surface} part="jaw" color="#d98480" cut={cut} select={select} cols={96}/>
    {teeth&&teethList.map(({x,z,a,shape},i)=><group key={i} position={[x,0,z-(upper?0:.13)]} rotation={[0,a,0]}><Shape surface={shape} part="teeth" color="#fff6df" cut={cut} select={select} rows={18} cols={24}/></group>)}
  </>
}
function Camera({angle}:{angle:Angle}){
  const camera=useThree(s=>s.camera)
  const aspect=useThree(s=>s.size.width/Math.max(1,s.size.height))
  const invalidate=useThree(s=>s.invalidate)
  useLayoutEffect(()=>{
    if('fov' in camera){const field=Math.max(angle==='Interior'?34:27,42/aspect);camera.setFocalLength(.5*camera.getFilmHeight()/Math.tan(Math.PI*field/360));invalidate()}
  },[aspect,angle,camera,invalidate])
  useLayoutEffect(()=>{camera.position.set(...cameras[angle]);camera.lookAt(0,0,0);camera.updateProjectionMatrix()},[angle,camera])
  return <OrbitControls makeDefault enableDamping target={[0,-.23,.25]} minDistance={3.3} maxDistance={23} />
}
const base={lips:true,cheeks:true,teeth:true,cut:false,tongue:false}
export default function Scene({pose:p,labels,airflow,select,visible,isolate,reset,active}:ThreeProps){
  const speed=useStudio(s=>s.speed)
  const systemMotion=useReducedMotion()
  const reduced=useStudio(s=>s.prefs.reduced)||!!systemMotion
  const annotations=useRef<HTMLDivElement>(null)
  const [angle,setAngle]=useState<Angle>('Angle'),[opts,options]=useState(base),[menu,show]=useState(false),[cameraId,resetCamera]=useState(0)
  const cut=opts.cut
  const only=isolate||opts.tongue
  const shared={cut,select}
  const r=rig(p)
  const top=angle==='Interior'
  const pins:Pin[]=[]
  if(labels){
    if(!only){
      if(!top&&angle!=='Front')pins.push({part:'palate',target:[0,1.42,.12],right:false,y:.2})
      if(opts.teeth)pins.push({part:'teeth',target:[-1.16,top?-.36-p.jawOpen:.48,1.94],right:false,y:top?.54:.42})
    }
    pins.push({part:'tongue',target:angle==='Front'?[.65,-.025,1.55]:[cut?0:.65,(210-r.body.y)/50-.31,(400-r.body.x)/50],right:true,y:.56})
    pins.push({part:'tip',target:[0,(210-r.tip.y)/50,(400-r.tip.x)/50],right:false,y:top?.85:.78})
    if(!only&&!top)pins.push({part:'jaw',target:[cut?0:1.5,-1.22-.62*p.jawOpen,cut?2.34:1.5],right:true,y:.82})
  }
  return <div className="mesh-view" onKeyDown={e=>{if(e.key==='Escape')show(false)}}>
    <Canvas gl={{antialias:true,alpha:true,localClippingEnabled:true}} dpr={[1,1.55]} camera={{position:cameras.Angle,fov:27}} frameloop={visible?'demand':'never'}>
      <Camera key={angle+reset+':'+cameraId} angle={angle}/>
      <hemisphereLight intensity={.94} color="#fff7ed" groundColor="#ecc3ba"/>
      <directionalLight position={[4,7,6]} intensity={1.55} color="#fff8f0"/>
      <directionalLight position={[-5,3,-3]} color="#d6e8ff" intensity={1.53}/>
      <directionalLight position={[-3,-2,6]} color="#ffddd5" intensity={.72}/>
      <pointLight position={[0,.12,3.56]} intensity={1.29} decay={1.33} color="#ffe8d7"/>
      {!only&&<>
        {!top&&<Shape {...shared} part="throat" surface={wall(p)} color="#bd6f66" opacity={opts.cheeks?.1:1}/>}
        <Shape {...shared} part="throat" surface={pharynx} color="#8a3847"/>
        {!top&&<>
          <Shape {...shared} part="palate" surface={palate} color={active==='palate'?'#ffa04a':'#ef9c91'}/>
          <Jaw {...shared} upper teeth={opts.teeth}/>
        </>}
        <Shape {...shared} part="velum" surface={velum(p)} color={active==='velum'?'#ffae58':'#de8583'}/>
        <group position={[0,0,-3]} rotation={[p.jawOpen*.177,0,0]}><group position={[0,0,3+r.advance/50]}>
          <Jaw {...shared} upper={false} teeth={opts.teeth}/>
          <Shape {...shared} part="jaw" surface={floor} color={active==='jaw'?'#ffad5b':'#d57673'}/>
        </group></group>
        {!top&&[true,false].map(upper=><Shape {...shared} key={String(upper)} part="lips" surface={lip(p,upper)} color={active==='lips'?'#ffb342':upper?'#c44250':'#ea6969'} opacity={opts.lips?.32:1} cols={64}/>)}
      </>}
      <Shape {...shared} part="tongue" surface={tongue(p)} color={active==='tongue'||active==='tip'?'#ff9270':'#ee626f'} cols={48} rows={60}/>
      {labels&&<ProjectAnchors pins={pins} element={annotations}/>}
      {airflow&&!only&&<MovingAir pose={p} visible={visible} reduced={reduced} speed={speed}/>}
    </Canvas>
    {labels&&<Labels3D pins={pins} element={annotations} select={select}/>}
    <div className="mesh-tools">
      <select aria-label="Camera position" value={angle} onChange={e=>{setAngle(e.target.value as Angle);options({...opts,cut:e.target.value==='Side'});resetCamera(n=>n+1)}}>{Object.keys(cameras).map(a=><option key={a} value={a}>{a==='Angle'?'Three-quarter':a}</option>)}</select>
      <IconButton label="Reset camera" className="view-btn" onClick={()=>{options(base);setAngle('Angle');resetCamera(n=>n+1)}}><RotateCcw size={16}/></IconButton>
      <IconButton label="3D layers" className="view-btn" aria-expanded={menu} onClick={()=>show(!menu)}>{menu?<X size={16}/>:<SlidersHorizontal size={16}/>}</IconButton>
      {menu&&<div className="popover mesh-pop">
        {Object.entries({lips:'Transparent lips',cheeks:'Transparent cheeks',teeth:'Show teeth',cut:'Cross-section',tongue:'Isolate tongue'}).map(([k,label])=><Toggle key={k} checked={k==='cut'?cut:opts[k as keyof typeof opts]} disabled={top&&['cheeks','lips'].includes(k)} onChange={v=>options({...opts,[k]:v})}>{label}</Toggle>)}
      </div>}
    </div>
  </div>
}
