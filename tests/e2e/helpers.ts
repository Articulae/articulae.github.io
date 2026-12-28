import {test as base,expect,type Page} from '@playwright/test'
export {expect}
export const test=base.extend({
 page:async({page},runTest)=>{
   const errors:string[]=[]
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{
    if(m.type()==='error'&&/hydrat|synchronously unmount|maximum update depth|Each child|unexpected server|HMR.*failed/i.test(m.text()))errors.push(m.text().slice(0,180))
   })
   await page.addInitScript(()=>{
     const played:{mime:string;time:number;rate:number;volume:number}[]=[]
     Object.assign(window,{played})
     const play=HTMLMediaElement.prototype.play
     HTMLMediaElement.prototype.play=function(){
       const record={mime:this.currentSrc.split(':')[0],time:0,rate:this.playbackRate,volume:this.muted?0:this.volume}
       played.push(record)
       this.addEventListener('timeupdate',()=>{record.time=Math.max(record.time,this.currentTime)})
       this.addEventListener('ratechange',()=>{record.rate=this.playbackRate})
       return play.call(this)
     }
   })
   await runTest(page)
   expect(errors).toEqual([])
 }
})
export const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})
export async function open(page:Page,path='/'){
 await page.goto(path)
 await expect(page.locator('html')).toHaveAttribute('data-theme',/light|dark/)
}
export async function media(page:Page){
 return page.evaluate(()=>(window as Window & {played?:{time:number;rate:number;volume:number}[]}).played??[])
}
export async function hear(page:Page,action:()=>Promise<unknown>){
 const n=(await media(page)).length
 await action()
 await expect.poll(async()=>(await media(page))[n]?.time??0,{timeout:20000}).toBeGreaterThan(.045)
 expect((await media(page))[n].volume).toBeGreaterThan(0)
}
export async function record(page:Page){
 await page.getByRole('button',{name:/^Record( again)?$/}).click()
 await expect(button(page,'Stop')).toBeVisible()
 await expect(page.locator('.recorder .timer')).toHaveText(/0:0[1-9]/)
 await expect(page.locator('.waveform line').first()).toBeAttached()
 await button(page,'Stop').click()
 await expect(button(page,'Play recording')).toBeVisible()
}
