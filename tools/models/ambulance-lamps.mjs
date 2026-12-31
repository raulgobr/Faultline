import {FINISH as F} from '../../src/game/finishes.js'
import {FRONT} from '../../src/game/ambulance.js'
import {at,bezel,diodes,gather,place} from './ambulance-parts.mjs'
import {bolt,border,box,louvre,plate,rect,screw} from './kit.mjs'

// Warning lamps. Whatever flashes is finish OWN and belongs to a part of its
// own; housings and covers stay dark around it.
export const LED={p:[0,0,0],s:[.27,.13,.05]}
export const led=()=>diodes(LED.s[0],LED.s[1],LED.s[2],5,2)
// Ribbed glass of a tail lamp, seen from the rear.
export const LENS={p:[0,0,0],s:[.075,.2,.03]}
export function lens(){
  const [w,h,d]=LENS.s,n=9,step=h/n,parts=[[F.OWN,plate(rect(w,h,.008),{z0:-d/2,z1:d*.2,bevel:.004})]]
  for(let i=0;i<n;i++)parts.push([F.OWN,box(w*.9,step*.82,d*.3,[0,-h/2+step*(i+.5),d*.34],step*.3)])
  return gather(parts)
}
// The bar above the cab: an extruded case, six framed lamps behind clear
// covers, end caps, cooling ribs and the loudspeaker of the siren.
export function lampBar(){
  const y=2.565,z=FRONT-.09,parts=[[F.ALUMINIUM,box(1.96,.2,.1,[0,y,FRONT-.04],.02)],[F.GLOSS_BLACK,box(1.94,.17,.02,[0,y,z],.006)]]
  for(const s of [-1,1]){
    parts.push([F.PLASTIC,box(.05,.21,.13,[s*.985,y,FRONT-.055],.022)],...place(screw({r:.005}),{at:[s*1.01,y,FRONT-.06],out:[s,0,0]}))
    parts.push([F.DARK_STEEL,box(.06,.07,.09,[s*.62,y-.125,FRONT-.03],.008)],...bolt({r:.01,at:[s*.62,y-.13,FRONT-.076],out:[0,0,-1]}))
  }
  const face={at:[0,y,FRONT-.1],out:[0,0,-1]}
  for(const x of [-.81,-.5,-.2,.2,.5,.81])
    parts.push(...place([...at(bezel(.274,.134,{t:.008,d:.042}),x,0),[F.CLEAR,plate(rect(.274,.134,.006),{z0:.044,z1:.046}).moved(x,0,0)]],face))
  parts.push(...place([...at(louvre({w:.1,h:.13,blades:6,d:.012,frame:.008,finish:F.BLACK}),0,0,.002),[F.CHROME,border(rect(.108,.138,.01),rect(.1,.13,.008),{z1:.018,bevel:.003})]],face))
  for(let i=0;i<24;i++)parts.push([F.ALUMINIUM,box(.03,.012,.07,[-.92+i*.08,y+.104,FRONT-.04],.003)])
  return gather(parts)
}
