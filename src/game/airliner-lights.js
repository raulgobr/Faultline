import {vec} from './common.js'
import {TYPES} from './airliner-types.js'
import {section,shapeOf,stationAt} from './airliner-shape.js'

// The lamps of the airliners: red, green and white ones for the position, flashes at
// the wing tips, a red beacon while the engines run, white beams for landing, and a
// warm one on each side of the tail for the emblem. effects-airport.js lights them.
const SIDES=[-1,1],RED=0xff2b16,GREEN=0x2cff7a,WHITE=0xf4f8ff,WARM=0xfff2d8
const lists=new Map()
export function lampsOf(type){
  if(lists.has(type))return lists.get(type)
  const t=TYPES[type],{wing,fin,stabiliser}=shapeOf(type),[xt,zt,ct,yt]=wing.at(-1),x=wing[1][0]+t.r*.26,[,z,,y]=stationAt(wing,x),{yc,up,down}=section(type,-t.long*.04)
  const lamp=(kind,color,x,y,z)=>({kind,color,p:vec(x,y,z)})
  const list=[
    ...SIDES.flatMap(s=>[lamp('nav',s<0?RED:GREEN,s*(xt+.2),yt+.12,zt+ct*.08),lamp('strobe',WHITE,s*(xt+.24),yt+.12,zt+ct*.3),lamp('landing',WARM,s*x,y,z-.06),
      lamp('logo',WARM,s*stabiliser[1][0]*.6,stationAt(stabiliser,stabiliser[1][0]*.6)[3]+.2,stabiliser[1][1])]),
    lamp('beacon',RED,0,yc+up+.16,-t.long*.04),lamp('beacon',RED,0,yc-down-t.r*.18,t.long*.04),
    lamp('nav',WHITE,0,shapeOf(type).tail[1]+.1,t.tail+.12),lamp('strobe',WHITE,0,fin[1][3]+.06,fin[1][1]+fin[1][2]),
    ...SIDES.map(s=>lamp('taxi',WARM,s*.17,t.gear.tyre[0]*3.6,t.gear.nose-.24))
  ]
  lists.set(type,list)
  return list
}
