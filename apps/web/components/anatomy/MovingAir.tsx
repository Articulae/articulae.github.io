'use client'
import {useEffect,useMemo,useRef} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import {CatmullRomCurve3,Object3D,Vector3,type InstancedMesh} from 'three'
import {rig,type ArticulationPose} from '@articula/phonetics'

const forward=new Vector3(0,0,1)
const streams=12
export function MovingAir({pose:p,visible,reduced,speed}:{pose:ArticulationPose;visible:boolean;reduced:boolean;speed:number}){
  const mesh=useRef<InstancedMesh>(null)
  const phase=useRef(0)
  const invalidate=useThree(s=>s.invalidate)
  const instance=useRef(new Object3D())
  const nasal=p.nasal>p.oral
  const strength=Math.max(p.oral,p.nasal)
  const flow=useMemo(()=>{
    const r=rig(p)
    const center=(y:number,ceiling:number)=>(210-(y+ceiling)/2)/50
    const high=nasal?[
      [0,-1.22,-2.5],[0,.22,-2.12],[0,1.56,-2.43],[0,1.79,-1.2],[0,1.92,1.27],[0,1.73,2.84],[0,1.42,3.67]
    ]:[
      [0,-1.05,-2.39],[0,.37,-2.13],[0,center(r.dorsum.y,144),(400-r.dorsum.x)/50],
      [0,center(r.body.y,130),(400-r.body.x)/50],[p.lateral*.97,center(r.blade.y,171),1.64],
      [p.lateral*.4,-.045,2.5],[0,(210-r.lipTop-4)/50,3.35+p.lipRound*.4],[0,-.16,4.48]
    ]
    return new CatmullRomCurve3(high.map(v=>new Vector3(...v)))
  },[p,nasal])
  const animate=visible&&!reduced&&strength>.12
  useEffect(()=>{
    if(animate){
      const id=window.setInterval(invalidate,1000/30)
      return ()=>window.clearInterval(id)
    }
  },[invalidate,animate])
  useFrame((_,delta)=>{
    if(!mesh.current)return
    const marker=instance.current
    if(!reduced)phase.current=(phase.current+Math.min(delta,.075)*.64*speed)%1
    for(let i=0;i<streams*3;i++){
      const t=(i%streams/streams+phase.current)%1
      const side=Math.floor(i/streams)-1
      flow.getPointAt(t,marker.position)
      const tangent=flow.getTangentAt(t)
      const spread=Math.max(0,t-.77)
      marker.position.x+=side*(.088+spread*1.58)
      marker.position.y+=side*spread*.71
      marker.quaternion.setFromUnitVectors(forward,tangent)
      const radius=(side?.022:.037)*Math.min(1,strength*1.45)
      marker.scale.set(radius,radius,.106)
      marker.updateMatrix()
      mesh.current.setMatrixAt(i,marker.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate=true
  })
  return <instancedMesh args={[undefined,undefined,streams*3]} ref={mesh} frustumCulled={false} visible={strength>.12}>
    <sphereGeometry args={[1,8,5]}/><meshBasicMaterial color="#228fee" transparent opacity={.9} depthWrite={false}/>
  </instancedMesh>
}
