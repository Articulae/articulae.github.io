import { BufferGeometry, Float32BufferAttribute,Vector3,CatmullRomCurve3 } from 'three'
import {rig,smooth,type ArticulationPose} from '@articula/phonetics'
export type Surface=(u:number,v:number)=>[number,number,number]
export const tau=2*Math.PI
export function grid(columns:number,rows:number){
  const geometry=new BufferGeometry()
  const indices:number[]=[]
  for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){
    const a=x+(columns+1)*y,b=a+columns+1
    indices.push(a,b,a+1,b,b+1,a+1)
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position',new Float32BufferAttribute(new Float32Array((columns+1)*(rows+1)*3),3))
  return geometry
}
export function reshape(geometry:BufferGeometry,columns:number,rows:number,point:Surface){
  const p=geometry.getAttribute('position')
  for(let y=0;y<=rows;y++)for(let x=0;x<=columns;x++){
    const [a,b,c]=point(x/columns,y/rows)
    p.setXYZ(y*(columns+1)+x,a,b,c)
  }
  p.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere()
}
const pow=(x:number,n:number)=>Math.sign(x)*Math.abs(x)**n
// Every surface uses the same coordinate system. The lips face +Z, and
// the occlusal plane is close to y=0. One unit spans 50 SVG drawing units.
export const arch=(a:number)=>[2.34*Math.sin(a),3.78*Math.cos(a)-1.33]
export const edges=[0,.274,.502,.706,.92,1.116,1.31,1.515,1.721]
export function toothFrame(i:number,side:number){
  const a=side*(edges[i]+edges[i+1])/2
  const [x,z]=arch(a)
  const tangent=Math.atan2(3.78*Math.sin(a),2.34*Math.cos(a))
  const [u,v]=arch(edges[i]),[w,q]=arch(edges[i+1])
  return {x,z,tangent,width:Math.hypot(w-u,q-v)}
}

export function tooth(i:number,upper:boolean):Surface{
  const front=i<2,canine=i===2
  const w=toothFrame(i,1).width*.495
  const depth=front?.174:canine?.247:i<5?.295:.34
  return (u,v)=>{
    const t=u*tau,h=(1-Math.cos(v*Math.PI))*.5
    // Broad incisal edge, gently tapering neck; flank cusps on molars.
    const shape=Math.max(0,Math.sin(v*Math.PI))**.17
    const x=pow(Math.sin(t),front?.48:.58)*w*shape*(1.09-.23*h)
    const z=pow(Math.cos(t),.59)*depth*shape*(front?.57+.66*h:1)
    const cusp=canine?.135*(x/w)**2:front?.023*(x/w)**2:.032*Math.cos(x*12)*Math.cos(z*11)
    const y=.033+Math.min(i,4)*.021+h*(front?1.04:canine?1:.88)+cusp*(1-h)**3
    return [x,(upper?1:-1)*y,z+(front?.065*(1-h):0)]
  }
}

export const gingiva=(upper:boolean):Surface=>(u,v)=>{
  const a=(u-.5)*3.76,t=v*tau
  const [x,z]=arch(a)
  const w=.35+.12*Math.abs(a)
  const across=pow(Math.cos(t),.77)
  const y=1.074+.335*pow(Math.sin(t),.85)+.025*Math.cos(a*25)*(.52-.48*Math.sin(t))+.04*Math.abs(a)
  return [x+(w*across)*Math.sin(a),y*(upper?1:-1),z+(w*across)*Math.cos(a)]
}

function vaultHeight(z:number,side:number){
  const angle=Math.min(1,Math.max(0,(z+1.27)/3.58))
  const vault=.72*Math.sqrt(Math.max(0,1-side**2))*(1-angle**4)
  return .77+vault+.022*angle*Math.cos(angle*56)
}
export const palate:Surface=(u,v)=>{
  const a=(u-.5)*Math.PI
  const z=3.58*v-1.27
  const x=Math.sin(a)*2.29*Math.sqrt(Math.max(0,1-((z+1.33)/3.78)**2))
  return [x,vaultHeight(z,Math.sin(a)),z]
}
export const floor:Surface=(u,v)=>{
  const a=(u-.5)*Math.PI
  const z=5.35*v-3.02
  const width=2.33*Math.sqrt(Math.max(0,1-((z+1.33)/3.78)**2))
  return [Math.sin(a)*width,-1.09-.39*Math.cos(a),z]
}
export const velum=(p:ArticulationPose):Surface=>(u,v)=>{
  const a=(u-.5)*Math.PI
  return [2.29*Math.sin(a)*(1-.38*v),.77+.72*Math.cos(a)-v*(.51+(1-p.velum)*.84)-.4*v**6*Math.exp(-27*a*a),-1.27-v*(1.06+p.velum*.48)]
}
export const pharynx:Surface=(u,v)=>{
  const a=(u-.5)*Math.PI
  return [Math.sin(a)*1.92,1.22-v*3.16,-1.56-1.49*Math.cos(a)+.21*Math.sin(v*Math.PI)]
}
export function tongue(p:ArticulationPose):Surface{
  const {tip,blade,body,dorsum,root}=rig(p)
  const to3D=({x,y}:{x:number;y:number})=>new Vector3(0,(210-y)/50,(400-x)/50)
  const back=to3D(root)
  back.y=Math.max(-1.12-p.jawOpen*.45,back.y)
  back.z=Math.min(-1.57,back.z)
  const control=[to3D(tip),to3D(blade),to3D(body),to3D(dorsum),back]
  control[0].y+=p.curl*.12
  // A dental has to pass beneath the cutting edge before the blade rises.
  const dental=smooth((312-tip.x)/24)
  {
    const below=control[0].clone().lerp(control[1],.49)
    below.y+=(Math.min(-.064,below.y)-below.y)*dental
    control.splice(1,0,below)
  }
  const center=new CatmullRomCurve3(control)
  const sections=new Map<number,Vector3>()
  const base=-1.34-p.jawOpen*.53
  return (u,v)=>{
    let c=sections.get(v)
    if(!c){
      // Parameterise by arc length to keep width changes continuous
      // when a temporary control point passes the teeth.
      c=center.getPointAt(v)
      sections.set(v,c)
    }
    const t=tau*u,top=Math.max(0,Math.cos(t)),sx=Math.sin(t)
    const inside=1.83*Math.sqrt(Math.max(0,1-((c.z+1.33)/3.48)**2))
    const limit=Math.max(.54,inside)
    const taper=Math.sqrt(1-Math.max(0,1-v/.15)**2)
    const width=Math.min(.64+1.31*smooth(v/.52),limit)*(1-.35*smooth((v-.7)/.3))*taper
    const depth=Math.min(Math.max(.09,(c.y-base)*.5),.125+1.04*smooth((2.42-c.z)/2.6))*taper
    const channel=(.033+.178*p.groove)*Math.exp(-sx*sx*12)*(1-v)*top*taper
    const dip=.42*p.lateral*sx*sx*(1-v)*taper
    const y=c.y-depth*(1-pow(Math.cos(t),.7))-channel-dip+.03*top*taper
    const tipCurl=p.curl*.13*(1-v)**8
    const nearTeeth=smooth((c.z-1.78)/.43)
    const roof=Math.min(vaultHeight(c.z,sx*.82),c.z>1.73?.76-.79*nearTeeth:1.6)
    return [sx*width,Math.min(roof,Math.max(base,y)),c.z-.10*sx*sx*taper-tipCurl]
  }
}

export function lip(p:ArticulationPose,upper:boolean):Surface{
  const width=2.57+.26*p.lipSpread-.84*p.lipRound
  const gap=(.13+1.15*p.lipOpen)*(1-p.lipClosure)
  return (u,v)=>{
    const x=2*u-1,t=tau*v,fade=Math.sqrt(Math.max(0,1-x*x))
    const bow=.079*Math.exp(-((Math.abs(x)-.23)**2)*52)-.043*Math.exp(-x*x*80)
    const thick=fade*((upper?.302+bow:.324)+.087*p.lipRound)
    const y=upper?(gap*.37*fade+thick*(1+Math.sin(t))):(-gap*.63*fade-thick*(1+Math.sin(t))+.164*p.lowerLipRaise*fade)
    const z=3.11-1.45*x*x+.65*p.lipProtrusion*fade+(.29+.06*p.lipRound)*Math.cos(t)*fade-(upper?0:.39*p.lowerLipRaise)
    return [x*width,y,z]
  }
}
export function wall(p:ArticulationPose):Surface{
  return (u,v)=>{
    const a=.95+u*(tau-1.9)
    return [2.75*Math.sin(a)*(1.04-.095*(2*v-1)**2),1.36-v*(2.75+p.jawOpen*.64),3.22*Math.cos(a)-.21]
  }
}
