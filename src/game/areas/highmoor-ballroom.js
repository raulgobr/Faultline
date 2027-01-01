import {ID,MAT as M,TAU,part,vec} from '../common.js'
import {Kit} from '../furniture-kit.js'
import {box,fine,member,turned} from './hills-carpentry.js'
import {moor} from './highmoor-models.js'
import {lamp,quarter,setts} from './highmoor-square.js'

// The ballroom of the Grand hotel: a hall of its own behind the house, tall windows all
// round, four chandeliers under a flat roof with a lantern of glass, a stage with a
// piano. Its walls carry the roof like those of the chapel, so it falls in quarters.
const BAY=5.6,HIGH=4.6,ALONG=4,ACROSS=3,W=BAY*ALONG,D=BAY*ACROSS,ROOF=.5
const CREAM=0xf1e6cc,SLATE=0x59606a,GOLD=0xb98f45,PARQUET=0xc49a60,RED=0x8f2f2c,EBONY=0x16130f
// A wheel of brass with eight candles, 1.6 m below the roof.
function chandelier(x,z){
  const y=HIGH-1.5,list=[part(x,HIGH-.7,z,.03,1.5,.03,GOLD,M.METAL,ID,'drum'),part(x,y,z,1.5,.07,1.5,GOLD,M.METAL,ID,'barrel'),part(x,y-.16,z,.34,.34,.34,GOLD,M.METAL,ID,'ball')]
  for(let i=0;i<8;i++){
    const a=i*TAU/8
    list.push(fine(part(x+Math.cos(a)*.7,y+.14,z+Math.sin(a)*.7,.07,.2,.07,0xffd79a,M.GLOW,ID,'ball')))
  }
  return list
}
// A quarter of the roof with its cornice, a chandelier and its share of the lantern.
function roof(sx,sz){
  const w=W/2,d=D/2,x=sx*w/2,z=sz*d/2
  const parts=[part(x,HIGH+ROOF/2,z,w,ROOF,d,SLATE,M.ROOF),part(x+sx*.1,HIGH+.12,sz*(d+.12),w+.3,.34,.26,CREAM),part(sx*(w+.12),HIGH+.12,z,.26,.34,d+.3,CREAM),
    part(x,HIGH-.03,z,w-.1,.05,d-.1,0xefe7d6,M.PLAIN),part(sx*1.7,HIGH+ROOF+.55,sz*1.2,3.3,1.1,2.3,0x8fb0bd,M.GLASS),part(sx*1.7,HIGH+ROOF+1.15,sz*1.2,3.6,.12,2.6,SLATE,M.METAL),
    ...chandelier(sx*5.4,sz*3.9)]
  return member('roof'+(sx>0?'R':'L')+(sz>0?'F':'B'),parts,2.6,[box(x,HIGH+ROOF/2,z,w,ROOF,d)],[(sz>0?'front':'back')+(sx>0?2:1),(sz>0?'front':'back')+(sx>0?3:0),(sx>0?'right':'left')+1],{needs:2,hp:70})
}
// The floor lies higher than the blades of the lawn that it is set on.
const FLOOR=.19
function inside(){
  const k=new Kit(FLOOR),list=[part(0,FLOOR/2,0,W-.5,FLOOR,D-.5,PARQUET,M.WOOD),part(0,.35,-D/2+2.1,9,.5,3.4,0x6b4528,M.WOOD)]
  // Tables along the walls leave the middle to those who dance.
  for(const [x,z] of [[-9,-4.5],[-9,0],[-9,4.5],[9,-4.5],[9,0],[9,4.5]]){
    k.at(x,z).model('roundTable',0,0,0,0xf4efe4,{variant:2,wide:1.2,high:.74,deep:1.2})
    for(let i=0;i<3;i++){const a=i*TAU/3+x;k.at(x+Math.sin(a)*.95,z+Math.cos(a)*.95,a+TAU/2).model('chair',0,0,0,RED)}
  }
  // The piano with its lid open, and a stool.
  const y=.6,z=-D/2+2.1
  list.push(part(1.6,y+.72,z,1.5,.34,1.9,EBONY,M.PLAIN),part(1.05,y+1.42,z,.05,1.25,1.8,EBONY,M.PLAIN,vecTilt),part(1.6,y+.68,z+1.05,1.3,.06,.24,0xf2efe6),...[[1,-.8],[2.2,-.8],[1.6,.8]].map(([a,b])=>part(a,y+.28,z+b,.1,.56,.1,EBONY)),part(1.6,y+.24,z+1.6,.6,.48,.36,RED))
  for(const x of [-3,-1.9,-.8])list.push(part(x,y+.55,z+.3,.05,1.1,.05,EBONY,M.METAL),part(x,y+1.16,z+.3,.46,.34,.04,EBONY,M.METAL))
  return member('floor',[...list,...k.parts.map(fine)],1.4,[box(0,.35,z,9,.5,3.4),box(1.6,y+.5,z,1.5,1,1.9)],[],{hp:120})
}
const vecTilt=ID.clone().set(0,0,Math.sin(.34),Math.cos(.34))
// On the inner side of a wall: a mirror in a gilded frame between two curtains.
// One can look through glass, so the mirror has a silver back of its own.
function mirror(){
  const list=[part(0,2.35,-.28,1.7,3,.06,GOLD,M.METAL),part(0,2.35,-.312,1.5,2.8,.01,0xe2e8ea,M.PLAIN),part(0,2.35,-.32,1.5,2.8,.03,0xaebfc6,M.GLASS),part(0,4.02,-.34,3.1,.26,.16,GOLD,M.METAL),part(0,.34,-.27,BAY-.2,.5,.06,0xd9c9a4)]
  for(const s of [-1,1])for(let i=0;i<4;i++)list.push(part(s*(1.02+i*.13),2.25,-.33-(i%2)*.05,.14,3.3,.09,RED,M.PLAIN,ID,'drum'))
  return list.map(fine)
}
export function ballroom(){
  const members=[inside()],wall=(id,k,x,z)=>members.push(member(id,turned([moor('moorNave',CREAM),part(0,.28,.28,BAY,.56,.1,0xb9ad98,M.CONCRETE),...mirror()],k,x,z),2.1,[box(x,HIGH/2,z,k&1?.5:BAY,HIGH,k&1?BAY:.5)],[],{hp:88}))
  for(let i=0;i<ALONG;i++){
    const x=(i+.5-ALONG/2)*BAY
    // The two in the middle of the front are a portal: three columns and a beam.
    if(i===1||i===2)portal(members,'front'+i,x,D/2)
    else wall('front'+i,0,x,D/2)
    wall('back'+i,2,x,-D/2)
  }
  for(let i=0;i<ACROSS;i++){
    const z=(i+.5-ACROSS/2)*BAY
    wall('right'+i,1,W/2,z);wall('left'+i,3,-W/2,z)
  }
  for(const a of [-1,1])for(const b of [-1,1])members.push(roof(a,b))
  return {name:'Ballroom',category:'structure',members}
}
function portal(members,id,x,z){
  const at=[-BAY/2+.35,BAY/2-.35],parts=at.flatMap(a=>[part(x+a,2,z,.5,4,.5,CREAM,M.PLAIN,ID,'drum'),part(x+a,.15,z,.72,.3,.72,CREAM),part(x+a,3.9,z,.72,.24,.72,CREAM)])
  parts.push(part(x,4.3,z,BAY,.62,.6,CREAM),part(x,3.6,z-.3,BAY-1.2,.5,.06,RED,M.PLAIN))
  members.push(member(id,parts,1.6,[...at.map(a=>box(x+a,2,z,.5,4,.5)),box(x,4.3,z,BAY,.6,.6)],[],{hp:80}))
}
// Behind the hotel, with a paved way from its back door, lamps and a name.
export function hall(kit,x,z){
  const house=ballroom(),end=z+D/2,long=-1512-end
  house.members.find(m=>m.id==='front1').parts.push(kit.sign('BALLROOM',0,4.32,D/2+.34,3.6,.42,GOLD))
  kit.structure({...house,x,y:.22,z})
  setts(kit,x,end+long/2,7,long,.262)
  for(const s of [-1,1])lamp(kit,x+s*4.2,end+long/2,s>0?-quarter:quarter)
  kit.place('Ballroom',x,end+3)
}
