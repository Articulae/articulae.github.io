import { smooth, type ArticulationPose, type Point } from "./pose"
// Coordinates in the shared midsagittal drawing plane. One SVG unit has
// no physical meaning. The tooth edge and ridge split the roof envelope.
export function roof(x:number) {
  if(x<291)return 208
  if(x<=300)return 208-(34/9)*(x-291)
  if(x<=322)return 174-(x-300)*3/22
  if(x<=392)return 171-34*Math.sin((x-322)/70*Math.PI/2)
  if(x<=443)return 137+12*((x-392)/51)**2
  return 149+.24*(x-443)
}
function aboveFloor(x:number,h:number,pose:ArticulationPose){
  const top=roof(x)
  const base=255+pose.jawOpen*17
  return top+(1-h)*(base-top)
}
export function rig(p:ArticulationPose){
  const advance=(p.jawAdvance-.5)*18, drop=49*p.jawOpen
  const incisor=213+drop
  const closed=1-p.lipClosure
  const gap=(6+44*p.lipOpen)*closed
  const lipX=219-p.lipProtrusion*15+p.lipSpread*9
  const lipTop=209-gap*.34
  const lipBottom=lipTop+gap
  const topX=365-130*p.tipX
  // Curve down the ridge before the incisors. Keep the lowest points of
  // the two incisors clear while the tongue is advancing into a dental.
  const dental=smooth((313-topX)/21)
  const ridgeHeight=aboveFloor(Math.max(topX,304),p.tipY,p)
  const gapHeight=Math.max(210,Math.min(aboveFloor(270,p.tipY,p),incisor-9))
  const tip={x:topX,y:ridgeHeight+(gapHeight-ridgeHeight)*dental}
  const bladeX=Math.max(tip.x+16,390-96*p.bladeX)
  const bodyX=Math.max(bladeX+22,453-97*p.bodyX)
  const dorsumX=Math.max(bodyX+28,502-76*p.dorsumX)
  const blade={x:bladeX,y:aboveFloor(bladeX,p.bladeY,p)}
  const body={x:bodyX,y:aboveFloor(bodyX,p.bodyY,p)}
  const dorsum={x:dorsumX,y:Math.min(246,aboveFloor(dorsumX,p.dorsumY,p))}
  const root={x:Math.max(dorsumX+4,507-38*p.rootX),y:307-40*p.rootY}
  return {advance,drop,incisor,gap,lipX,lipTop,lipBottom,tip,blade,body,dorsum,root}
}
export type Rig = ReturnType<typeof rig>
function xy(point:Point){return point.x+','+point.y}
export function tongueOutline(p:ArticulationPose,r=rig(p)){
  const {tip:t,blade:b,body:c,dorsum:d,root:q,drop}=r
  const tx=t.x,ty=t.y
  const width=b.x-tx, curl=p.curl*13
  const front=smooth((314-tx)/26)
  const under=Math.max(ty+8,Math.min(238+drop*.4,ty+42-front*19))
  const surface = [
    'M',xy(t),
    'C',tx+width*.18,ty-3-curl,tx+width*.7,b.y+front*(ty-3-b.y),xy(b),
    'C',b.x+(c.x-b.x)*.35,b.y,c.x-(c.x-b.x)*.52,c.y,xy(c),
    'C',c.x+(d.x-c.x)*.35,c.y,d.x-(d.x-c.x)*.39,d.y,xy(d),
    'C',Math.min(q.x+9,d.x+30),d.y+5,q.x+11,Math.max(q.y-32,d.y+14),xy(q),
  ].join(' ')
  const bottom=[
    'C',q.x-9,q.y+24,464,306,468,329,
    'C',431,339,367,300+drop*.52,332,277+drop*.7,
    'C',312,263+drop*.55,301,248+drop*.58,307,236+drop*.45,
    'Q',311,223+drop*.45,Math.max(316,tx+16),under,
    'C',Math.max(tx+15,309),Math.min(under+2,ty+29-front*22),tx-13,ty+18-front*4,tx,ty,
    'Z'
  ].join(' ')
  return {surface,path:surface+' '+bottom}
}
