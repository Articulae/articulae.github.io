import { WASI,File,OpenFile,PreopenDirectory } from '@bjorn3/browser_wasi_shim'

self.onmessage=async({data:text}:MessageEvent<string>)=>{
  try{
    const wasmModule=await WebAssembly.compileStreaming(fetch('/ort/flite.wasm'))
    const out=new File([]),audio=new File([])
    const wasi=new WASI(['flite','-voice','slt','-t',text,'-o','out.wav','-psdur'],[],[
      new OpenFile(new File([])),new OpenFile(out),new OpenFile(new File([])),new PreopenDirectory('.',new Map([['out.wav',audio]]))
    ],{debug:false})
    const instance=await WebAssembly.instantiate(wasmModule,{wasi_snapshot_preview1:wasi.wasiImport})
    const status=wasi.start(instance as WebAssembly.Instance & {exports:{memory:WebAssembly.Memory;_start:()=>void}})
    if(status||audio.data.length<=44)throw new Error()
    const wav=audio.data.slice().buffer
    self.postMessage({wav,markers:new TextDecoder().decode(out.data)}, {transfer:[wav]})
  }catch{self.postMessage(null)}
}
