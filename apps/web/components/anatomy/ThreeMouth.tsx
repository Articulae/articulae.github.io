'use client'
import dynamic from 'next/dynamic'
import {Component,useSyncExternalStore,type ReactNode} from 'react'
import {SideMouth,type MouthProps} from './SideMouth'
export type ThreeProps=MouthProps&{reset:number;visible:boolean}
const Scene=dynamic(()=>import('./Scene'),{ssr:false,loading:()=> <div className="loading" role="status">Loading the 3D mouth…</div>})
class WebGLGuard extends Component<{children:ReactNode;fallback:ReactNode},{failed:boolean}>{
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?this.props.fallback:this.props.children}
}
const subscribe=()=>()=>{}
let webgl:boolean|undefined
function detectWebGL(){
  if(webgl===undefined){
    const canvas=document.createElement('canvas')
    const gl=canvas.getContext('webgl2')
    webgl=!!gl
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  }
  return webgl
}
export function ThreeMouth(props:ThreeProps){
  const supported=useSyncExternalStore(subscribe,detectWebGL,()=>undefined)
  const fallback=<><SideMouth {...props}/><span className="model-alert" role="status">WebGL unavailable. Showing the side view.</span></>
  return supported===false?fallback:supported?<WebGLGuard fallback={fallback}><Scene {...props}/></WebGLGuard>:null
}
