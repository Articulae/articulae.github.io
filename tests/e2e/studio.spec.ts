import {test,expect,button,open,hear,record,media} from './helpers'
import {networkInterfaces} from 'node:os'
import {buildTimeline,pronounce} from '@articula/phonetics'
import {normalizeAzure} from '@articula/speech'

test('local practice records, replays and compares two takes without uploading or retaining audio',async({page})=>{
 const uploads:string[]=[]
 page.on('request',r=>{if(r.method()==='POST'||/api\/(assessment|synthesis|articulation)/.test(r.url()))uploads.push(r.url())})
 await open(page)
 await page.getByLabel('Practice phrase').fill('I think so.')
 await button(page,'Sound /θ/ in think').click()
 await record(page)
 await expect(page.getByText(/Automatic assessment is off/)).toBeVisible()
 await hear(page,()=>button(page,'Play recording').click())
 await record(page)
 await expect(page.getByLabel('Choose attempt')).toBeVisible()
 const n=(await media(page)).length
 await button(page,'Last two takes').click()
 await expect.poll(async()=>(await media(page)).filter((v,i)=>i>=n&&v.time>.1).length).toBe(2)
 await page.getByRole('link',{name:'Progress',exact:true}).click()
 await expect(page.locator('.attempt')).toHaveCount(2)
 await expect(button(page,'Play saved recording')).toHaveCount(0)
 await button(page,'Delete attempt').first().click()
 await page.getByRole('dialog').getByRole('button',{name:/delete/i}).click()
 await expect(page.locator('.attempt')).toHaveCount(1)
 await button(page,'Clear history').click()
 await button(page,'Clear everything').click()
 await expect(page.getByText('Your first session starts here')).toBeVisible()
 expect(uploads).toEqual([])
})
test('saving audio is opt-in and audio deletion keeps the attempt',async({page})=>{
 await open(page,'/settings')
 await page.getByRole('switch',{name:'Save recordings'}).click()
 await page.getByRole('link',{name:'Practice',exact:true}).click()
 await record(page)
 await page.getByRole('link',{name:'Progress',exact:true}).click()
 await hear(page,()=>button(page,'Play saved recording').click())
 await button(page,'Delete recordings').click()
 await button(page,'Delete all recordings').click()
 await expect(button(page,'Play saved recording')).toHaveCount(0)
 await expect(page.locator('.attempt')).toHaveCount(1)
 await page.reload()
 await expect(page.locator('.attempt')).toHaveCount(1)
 await expect(button(page,'Play saved recording')).toHaveCount(0)
})
test('no permission prompt until asked, then denial, retry and cancel',async({page})=>{
 await page.addInitScript(()=>{
  const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
  navigator.mediaDevices.getUserMedia=async constraints=>{
   if(!sessionStorage.getItem('requested')){
    sessionStorage.setItem('requested','1')
    throw new DOMException('Denied','NotAllowedError')
   }
   const stream=await original(constraints)
   Object.assign(window,{lastStream:stream})
   return stream
  }
 })
 await open(page)
 expect(await page.evaluate(()=>sessionStorage.getItem('requested'))).toBeNull()
 await button(page,'Record').click()
 await expect(page.locator('.recorder [role=alert]')).toContainText('blocked')
 await button(page,'Try again').click()
 await expect(button(page,'Stop')).toBeVisible()
 await button(page,'Cancel').click()
 await expect(button(page,'Record')).toBeVisible()
 await expect(button(page,'Play recording')).toHaveCount(0)
 expect(await page.evaluate(()=>Reflect.get(window,'lastStream').active)).toBe(false)
})
test('cloud analysis requires two decisions and an evidenced contrast opens real feedback',async({page})=>{
 const text='I think so.'
 const requests:unknown[]=[]
 await page.route('**/api/capabilities',r=>r.fulfill({json:{azure:true,calliphon:false,articulation:false}}))
 await page.route('**/api/assessment',r=>{
   requests.push(r.request().postDataJSON())
   const line=buildTimeline(pronounce(text))
   const result=normalizeAzure({NBest:[{Lexical:'i sink so',Words:line.words.map(w=>({
    Word:w.word,Phonemes:w.phones.map(Phoneme=>({Phoneme,PronunciationAssessment:Phoneme==='θ'?{
      AccuracyScore:40,NBestPhonemes:[{Phoneme:'s',Score:93},{Phoneme:'θ',Score:30}]
    }:{AccuracyScore:88}}))
   }))}]},text)
   return r.fulfill({json:result})
 })
 await open(page,'/settings')
 await button(page,'Cloud assessment').click()
 await button(page,'Review').first().click()
 await button(page,'Cancel').click()
 await expect(page.locator('.status').first()).toContainText('Local practice')
 await button(page,'Review').first().click()
 await button(page,'I agree · Enable').click()
 await page.getByRole('link',{name:'Practice',exact:true}).click()
 await page.getByLabel('Practice phrase').fill(text)
 await record(page)
 expect(requests).toHaveLength(0)
 await button(page,'Send to Azure for analysis').click()
 await expect(page.locator('.analysis')).toContainText('Bring your tongue forward')
 expect(requests).toEqual([{text,wav:expect.stringMatching(/^UklGR/),provider:'azure',consent:true}])
 await button(page,'Compare /s/ and /θ/').click()
 await expect(page.locator('.guide-arrow').first()).toBeVisible()
 await expect(page.getByText('Typical positions · detected sound')).toBeVisible()
 await expect(page.getByText('Demonstration example')).toHaveCount(0)
 await page.reload()
 await expect(button(page,'Local practice')).toBeVisible()
})
test('3D mouth mounts, moves, changes layers and releases its canvas',async({page})=>{
 await open(page)
 await button(page,'3D view').click()
 await expect(page.locator('canvas')).toBeVisible({timeout:30000})
 await page.getByLabel('Camera position').selectOption('Side')
 await button(page,'3D layers').click()
 await page.getByRole('switch',{name:'Isolate tongue'}).click()
 await button(page,'3D layers').click()
 await button(page,'Reset camera').click()
 await expect(page.getByLabel('Camera position')).toHaveValue('Angle')
 await button(page,'Step forward').click()
 await expect(page.locator('.symbol[aria-pressed=true]')).toHaveText('ɪ')
 await button(page,'Side view').click()
 await expect(page.locator('canvas')).toHaveCount(0)
})
test('WebGL fallback keeps the animated side view usable',async({page})=>{
 await page.addInitScript(()=>{
  const original=HTMLCanvasElement.prototype.getContext
  Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{value:function(type:string,...args:unknown[]){
   if(type==='webgl2')return null
   return Reflect.apply(original,this,[type,...args])
  }})
 })
 await open(page)
 await button(page,'3D view').click()
 await expect(page.getByText(/WebGL unavailable/)).toBeVisible()
 await expect(page.locator('.mouth-svg')).toBeVisible()
})
test('listening exercise accepts an answer and continues to the next pair',async({page})=>{
 await open(page,'/exercises')
 await page.getByRole('button',{name:/Listening challenge/}).click()
 await hear(page,()=>button(page,'Play a word').click())
 await button(page,'think').click()
 await expect(page.locator('.ear-trainer')).toContainText('Listen for')
 await button(page,'Next pair').click()
 await expect(button(page,'thin')).toBeDisabled()
 await page.getByRole('link',{name:'Progress',exact:true}).click()
 await expect(page.locator('.attempt')).toHaveCount(1)
})
const localIP=Object.values(networkInterfaces()).flat().find(i=>i?.family==='IPv4'&&/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(i.address))?.address
if(localIP&&process.env.ARTICULA_BUILD!=='1'){
 test('Next dev network URL hydrates, plays audio and explains browser microphone restrictions',async({page,baseURL})=>{
  const url=new URL(baseURL!)
  url.hostname=localIP
  await open(page,url.href)
  await hear(page,()=>button(page,'Listen to reference').click())
  await button(page,'Front view').click()
  await expect(page.locator('.front-mouth')).toBeVisible()
  await expect(page.getByText('Microphone needs a secure connection')).toBeVisible()
  await expect(page.getByRole('link',{name:'open localhost'})).toHaveAttribute('href','http://localhost:'+url.port+'/')
 })
}
for(const [width,height] of [[1440,900],[1280,800],[768,1024],[390,844]]){
 test('studio and comparison layout at '+width+' by '+height,async({page})=>{
  await page.setViewportSize({width,height})
  await open(page)
  await page.evaluate(()=>document.fonts.ready)
  const overflow=()=>page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)
  expect(await overflow()).toBeLessThanOrEqual(1)
  for(const what of ['Listen to reference','Front view','Compare','Play','Record']){
    const element=button(page,what)
    await expect(element).toBeVisible()
    const box=await element.boundingBox()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x+box!.width).toBeLessThanOrEqual(width)
    if(width>=1200||width<=400)expect(box!.y+box!.height).toBeLessThanOrEqual(height)
  }
  await button(page,'Compare').click()
  await expect(button(page,'Play correction')).toBeVisible()
  expect(await overflow()).toBeLessThanOrEqual(1)
 })
}
