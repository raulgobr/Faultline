import {MAT as M,ID,part,rot,vec} from '../common.js'
import {archHulls} from './airport-terminal.js'
import {CHALK,FLOOR,SIDES,TEAL,WHITE_LIGHT,hull,lamp,member,piece,trim} from './airport-parts.js'

// The hangars under their barrel roofs, open to the south. Every bay of wall and roof
// is one baked model, see tools/models/airport-hangar.mjs: it is made for a hangar 40 m
// wide, 8.4 m high at the eaves and 6 m higher at the crown, and scaled for others.
const MODEL={wide:40,roof:40.5,spring:8.4,rise:6,third:13.33}
// What stands along the back wall, from left to right.
const STORES=['hangarStores','hangarBench','hangarShelves']

export function hangar(kit,x,z,{name,wide=MODEL.wide,bays=4,bay=8,spring=MODEL.spring,rise=MODEL.rise,skin=0xc8cfd0,band=TEAL}){
  const deep=bays*bay,members=[],half=wide/2,ky=spring/MODEL.spring,kx=(wide+.5)/MODEL.roof
  for(let k=0;k<bays;k++){
    const at=-deep*.5+(k+.5)*bay
    for(const s of SIDES)members.push(member((s<0?'l':'r')+k,7,150,[
      piece('hangarWall',skin,M.PLAIN,{x:s*half,z:at,ky,q:s>0?ID:rot(0,Math.PI)}),
      trim(part(s*(half+.2),spring-1.1,at,.05,1.3*ky,bay-.02,band,M.PLAIN))],[],
    {brittle:true,hulls:[hull(s*half,spring*.5,at,.6,spring,bay-.04)]}))
    members.push(member('t'+k,11,130,[piece(k===bays-1?'hangarRoofEnd':'hangarRoof',skin,M.PLAIN,{y:spring,z:at,kx,ky:rise/MODEL.rise}),
      ...SIDES.map(s=>lamp(s*7*kx,spring+rise*.72,at,.5,.1,3.2,WHITE_LIGHT))],['l'+k,'r'+k],
    {needs:2,hulls:archHulls(0,at,wide,spring,rise,bay-.06,.07,.45,6)}))
  }
  const back=-deep*.5+.15,third=wide/3
  for(const i of [-1,0,1]){
    const high=spring+rise*.93*(1-(Math.abs(i)*.72)**2)
    members.push(member('b'+i,5,120,[piece('hangarBack',skin,M.PLAIN,{x:i*third,z:back,kx:third/MODEL.third,ky}),
      piece(STORES[i+1],skin,M.PLAIN,{x:i*third,z:back+.12})],[],{brittle:true,hulls:[hull(i*third,(i?spring:high)*.5,back,third-.04,i?spring:high,.4)]}))
  }
  members.push(member('gable',3.6,90,[piece('fieldLunette',skin,M.LOUVER,{y:spring,z:back,kx:wide-.6,ky:rise*.93,kz:.2})],['b-1','b0','b1'],
    {needs:2,hulls:[hull(0,spring+rise*.36,back,wide*.62,rise*.74,.3)]}))
  // A band above the opening carries the name; the leaves of the door are pushed aside.
  const front=deep*.5
  members.push(member('front',3.4,100,[piece('hangarFront',band,M.PLAIN,{y:spring,z:front+.05,kx:wide/MODEL.wide}),trim(kit.sign(name,0,spring+.72,front+.33,name.length*1.02,1.25,CHALK)),
    ...SIDES.map(s=>lamp(s*9*kx,spring-.47,front+.14,2.4,.1,.3,WHITE_LIGHT))],['l'+(bays-1),'r'+(bays-1)],
  {needs:2,hulls:[hull(0,spring+.6,front+.05,wide,2,.5)]}))
  for(const s of SIDES)members.push(member('door'+(s<0?'L':'R'),2.4,90,[piece('hangarDoor',band,M.PLAIN,{x:s*(half-2.95),z:front+.66,ky})],[],
    {hulls:[hull(s*(half-3),spring*.5-.2,front+.66,4.8,spring-.4,.6)]}))
  return kit.structure({name:name,category:'structure',x,y:FLOOR,z,yaw:0,members})
}
// What stands on the floor of a hangar: a stand around a tail, an engine on its trolley.
const loose=(kit,kind,x,z,size,parts,yaw,mass)=>Object.assign(kit.prop(kind,x,z,vec(...size),parts,rot(0,yaw),null,FLOOR),{mass})
export const dock=(kit,x,z,yaw)=>loose(kit,'stairs',x,z,[5,4,2.6],[piece('hangarDock',0xf0b722,M.PLAIN)],yaw,2.2)
export const spareEngine=(kit,x,z,yaw,color)=>loose(kit,'crate',x,z,[2.2,2.8,4.6],[piece('hangarStand',color)],yaw,2.6)
