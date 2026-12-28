'use client'
import {type RefObject} from 'react'
import {useFrame} from '@react-three/fiber'
import {Vector3} from 'three'
import {anatomy, type Part} from './parts'
import type {ThreeProps} from './ThreeMouth'

export type Pin={part:Part;target:[number,number,number];right:boolean;y:number}
type Overlay={element:RefObject<HTMLDivElement|null>;pins:Pin[]}

// Project the anchor coordinates after OrbitControls updates the camera.
// Keep all labels under the page's React root, with no per-label subroots.
export function ProjectAnchors({element,pins}:Overlay){
  useFrame(({camera,size})=>{
    const node=element.current
    if(!node)return
    pins.forEach(({target,right,y},i)=>{
      const anchor=new Vector3(...target).project(camera)
      const group=node.querySelector<SVGGElement>('[data-pin="'+i+'"]')
      if(!group)return
      const x=(anchor.x+1)*size.width/2
      const end=(1-anchor.y)*size.height/2
      const start=(right?.78:.22)*size.width
      const knee=(right?.715:.285)*size.width
      group.setAttribute('visibility',Math.abs(anchor.x)<=1&&Math.abs(anchor.y)<=1?'visible':'hidden')
      group.children[0].setAttribute('d','M '+start+' '+size.height*y+' H '+knee+' L '+x+' '+end)
      group.children[1].setAttribute('cx',String(x))
      group.children[1].setAttribute('cy',String(end))
    })
  })
  return null
}

export function Labels3D({element,pins,select}:Overlay & {select:ThreeProps['select']}){
  return <div className="mesh-annotations" ref={element}>
    <svg width="100%" height="100%" aria-hidden="true">
      {pins.map(({part},i)=><g key={part} data-pin={i} visibility="hidden">
        <path stroke="currentColor" strokeWidth="1" fill="none"/>
        <circle r="3" fill="currentColor" stroke="var(--paper)" strokeWidth="1.5"/>
      </g>)}
    </svg>
    {pins.map(({part,right,y})=><button key={part} onClick={()=>select?.(part)}
      className="mesh-label" style={{[right?'left':'right']:'77%',top:(y*100)+'%'}}>{anatomy[part][0]}</button>)}
  </div>
}
