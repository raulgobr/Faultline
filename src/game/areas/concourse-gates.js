import {rot,vec} from '../common.js'
import {DECK,GATES,PIER} from './concourse-plan.js'
import {stand} from './concourse-shapes.js'
import {NAVY,SAFETY,TEAL,quarter} from './airport-parts.js'
import {shopParts} from './concourse-shops.js'
import {UP,back,gateDesk,label,planter,seats} from './concourse-things.js'

// The upper floor of a pier: a desk with two glass gates at every way to a plane, seats
// on both sides of it, a cafe in the middle.
const DESK=8.7,COLORS={A:TEAL,B:SAFETY}
// The structure of a pier that carries its cafe, and the side of it without a gate.
const CAFE={A:{group:2,side:1,z:0,trade:'cafe',name:'CAFE',paint:0x7a4a2c},B:{group:1,side:-1,z:0,trade:'bakery',name:'BAKERY',paint:0xc27a2c}}
export function cafe(kit,add,plan,n){
  const c=CAFE[plan.id]
  if(c?.group!==n)return
  // It looks towards the middle of the pier.
  const o={p:vec(c.side*(PIER.half-3.9),DECK+.012,c.z),q:rot(0,c.side*quarter)}
  const front=vec(0,3.48,-3.575).applyQuaternion(o.q).add(o.p)
  const shell=[stand('cncShop',o.p.x,o.p.y,o.p.z,c.paint,{q:o.q}),label(kit,c.name,front.x,front.y,front.z,c.name.length*.42,.5,0xfff4e0,o.q.clone().multiply(back))]
  const {parts,hulls}=shopParts(shell,c.trade,n+(c.side>0?21:33),o),k=n*3+1
  add('shop',4,110,parts,['deck'+k],{hulls,whole:true,brittle:true,joint:.5})
}
export function gates(kit,plan){
  const color=COLORS[plan.id]??TEAL
  for(const g of GATES.filter(g=>g.pier===plan.id)){
    const s=g.out,x=plan.x+s*DESK
    gateDesk(kit,x,g.z-s*4,-s*quarter,color,UP,g.id)
    for(const v of [-15,-11.4,8,11.6])for(const u of [6.1,9.4])if(free(plan,plan.x+s*u,g.z+s*v))seats(kit,plan.x+s*u,g.z+s*v,quarter,u>7?NAVY:color)
    kit.place('Gate '+g.id,x,g.z,'gate')
  }
  for(const k of [5,10])for(const s of [-1,1])planter(kit,plan.x+s*6.7,plan.z0+(k+.5)*PIER.long,0,0xe9e6df,UP,k)
}
// Not where the cafe stands, and not beyond the ends.
function free(plan,x,z){
  const c=CAFE[plan.id],at=plan.z0+(c.group+.5)*3*PIER.long
  return z>plan.z0+3&&z<plan.z1-3&&!(Math.sign(x-plan.x)===c.side&&Math.abs(z-at)<7.2)
}
