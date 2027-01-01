import {ID,MAT as M,part,rot,vec} from '../common.js'
import {freight} from './cargo-models.js'
import {AMBER,CHALK,FLOOR,SIDES,WHITE_LIGHT,hull,lamp,member,trim} from './airport-parts.js'
import {HALL} from './cargo-plan.js'

// The freight halls. A bay of 15 m has a front with three docks towards the road, one
// with a wide gate towards the apron, a pillar in the middle and two halves of a roof.
// A half needs its front and one pillar at least; without them it comes down.
const {z0,z1,bay,deep,high}=HALL,back=rot(0,Math.PI),middle=(z0+z1)/2

export function freightHall(kit,{name,x0,bays,skin,band},{shut=()=>false}={}){
  const members=[],long=bays*bay,at=k=>-long/2+(k+.5)*bay,look={mat:M.PLAIN}
  const sheet=(shape,o)=>freight(shape,skin,{...look,...o})
  for(let k=0;k<=bays;k++)members.push(member('p'+k,5,190,[freight('frtColumn',0x59646a,{at:vec(-long/2+k*bay,0,0)})],[],{hulls:[hull(-long/2+k*bay,high/2,0,.7,high,.7)]}))
  for(let k=0;k<bays;k++){
    const u=at(k)
    members.push(member('d'+k,19,210,[sheet('frtDock',{at:vec(u,0,-deep)}),part(u,7.6,-deep-.2,bay,1.4,.14,band,M.PLAIN),part(u,5.76,-deep-1.45,bay,.14,2.55,band,M.PLAIN),...[-5,5].map(o=>lamp(u+o,high-3.2,-deep+.6,2.6,.06,.4,AMBER))],[],{hulls:dockHulls(u)}),
      member('g'+k,13,190,[sheet('frtGate',{at:vec(u,0,deep)}),part(u,8.6,deep+.2,bay,1.4,.14,band,M.PLAIN),part(u,7.72,deep+.8,10.6,.16,1.3,band,M.PLAIN)],[],{hulls:gateHulls(u)}))
    if(shut(k))members.push(member('s'+k,1.6,70,[freight('frtShut',band,{at:vec(u,0,deep-.45)})],['g'+k],{hulls:[hull(u,3.6,deep-.45,9,7.2,.24)]}))
    for(const [id,s,front] of [['n',-1,'d'],['a',1,'g']])
      members.push(member(id+k,21,170,[sheet('frtRoof',{at:vec(u,high,s*deep),q:s<0?ID:back}),...[7,18].map(v=>lamp(u,high-.64,s*(deep-v),2.5,.05,.5,WHITE_LIGHT))],[front+k,'p'+k,'p'+(k+1)],
        {needs:2,hulls:[hull(u,high+.95,s*deep/2,bay-.05,.36,deep),hull(u-s*-7.3,high-.7,s*deep/2,.4,2.6,deep-.5)]}))
  }
  for(const s of SIDES)for(const [id,q,v] of [['n',s>0?ID:back,s>0?-deep:0],['a',s>0?ID:back,s>0?0:deep]])
    members.push(member('e'+id+s,15,200,[sheet('frtEnd',{at:vec(s*long/2,0,v),q}),part(s*(long/2+.2),7.6,v+(s>0?1:-1)*deep/2,.14,1.4,deep,band,M.PLAIN)],[],{hulls:[hull(s*(long/2),high/2,v+(s>0?1:-1)*deep/2,.5,high,deep-.05)]}))
  // The names, over the docks and over the gates.
  const wide=name.length*2.3
  members.push(member('nameN',.8,60,[trim(kit.sign(name,0,high+1.7,-deep-.1,wide,2.6,band,back)),...sticks(wide,-deep+.15)],['d'+(bays>>1)],{hulls:[hull(0,high+1.7,-deep,wide,2.6,.3)]}),
    member('nameS',.8,60,[trim(kit.sign(name,0,high+1.7,deep+.1,wide,2.6,band)),...sticks(wide,deep-.15)],['g'+(bays>>1)],{hulls:[hull(0,high+1.7,deep,wide,2.6,.3)]}))
  return kit.structure({name,category:'structure',x:x0+long/2,y:FLOOR,z:middle,yaw:0,members,hall:true})
}
function sticks(wide,z){
  return [-.4,0,.4].map(k=>lamp(k*wide,high+.2,z,.5,.12,.3,CHALK))
}
const dockHulls=u=>[hull(u,9.1,-deep,bay-.04,9.7,.4),...[-5,5].map(x=>hull(u+x,2.1,-deep,5,4.2,.36)),...SIDES.map(s=>hull(u+s*1.98,2.7,-deep,1.06,3,.36)),hull(u,5.65,-deep-1.4,bay-.1,.3,2.4)]
const gateHulls=u=>[hull(u,(high+7.3)/2,deep,bay-.04,high-7.3,.5),...SIDES.map(s=>hull(u+s*6,3.65,deep,2.98,7.3,.5))]
