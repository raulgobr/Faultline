import {ID,MAT as M,link,part,placed,quat,rot,vec} from './common.js'
import {displayed} from './motion.js'
import {CHARRED} from './finishes.js'
import {TAG} from './tracks.js'
import {PIECES,RAMP} from './ramp-boxes.js'
import {FLOOR} from './ramp-plan.js'

// What moves on the vehicles of the apron: bands, decks, lifting boxes, the cannon of a
// tender, loads. The bodies are cars and are drawn as such.
const SHADE=70,FAR=260,LAMP=vec(.3,.26,.3)
const PAINT={apronBand:0xe8b52a,apronDeck:0xe9ebe8,apronStage:0xe9ebe8,apronGalley:0xe9ebe8,apronPlatform:0xe9ebe8,apronBoom:0xe07a24,apronBasket:0xe9ebe8,
  apronCannon:0xe9ebe8,apronUld:0xb9bfc2,apronBags:0x23394d,apronSign:0x15181c,apronBar:0x15181c,apronChock:0xe8b52a,apronHydrant:0xe8b52a,apronWand:0x15181c}
const lists=new Map()
export const pieceOf=(name,burnt=false)=>{
  const key=burnt?name+'!':name
  let list=lists.get(key)
  if(!list){
    const [p,s]=PIECES[name],a=part(...p,...s,burnt?0x2c2825:PAINT[name],M.CAB,ID,name)
    if(burnt)a.coverage=CHARRED
    lists.set(key,list=[a])
  }
  return list
}
const p=vec(),q=quat(),tip=quat(),spin=quat(),RIGHT=vec(1),UP=vec(0,1)
// One piece at (x,y,z) of the car, y over the ground, tipped by `pitch` after `yaw`.
let scene=null,into=null,cast=false,tag=0,base=null,burnt=false,floor=0
function put(name,x,y,z,pitch=0,yaw=0){
  p.set(x,y-floor,z).applyQuaternion(base.q).add(base.p)
  q.copy(base.q)
  if(yaw)q.multiply(spin.setFromAxisAngle(UP,yaw))
  if(pitch)q.multiply(tip.setFromAxisAngle(RIGHT,pitch))
  const model=scene.model(pieceOf(name,burnt))
  if(cast)scene.shadowObjects.place(model,p,q)
  if(into)into.place(model,p,q,tag)
}
// A plain bar between two places of the car.
const from=vec(),to=vec(),mid=vec(),dir=vec(),turned=quat(),size=vec()
function bar(ax,ay,az,bx,by,bz,w,color,mat=M.METAL,shape='box'){
  if(!into)return
  from.set(ax,ay-floor,az).applyQuaternion(base.q);to.set(bx,by-floor,bz).applyQuaternion(base.q)
  mid.addVectors(from,to).multiplyScalar(.5).add(base.p)
  dir.subVectors(to,from)
  const long=dir.length()
  turned.setFromUnitVectors(UP,dir.multiplyScalar(1/long))
  into.add(shape,mid,size.set(w,long,w),turned,burnt?0x2c2825:color,mat+tag)
}
// Crossed legs under something that rises: `x` to both sides, between z0 and z1.
function scissors(x,z0,z1,low,high,color=0x3a444a){
  for(const s of [-1,1]){
    bar(s*x,low,z0,s*x,high,z1,.13,color)
    bar(s*(x-.14),low,z1,s*(x-.14),high,z0,.13,color)
  }
}
const lean=(hold)=>Math.asin(Math.max(-.2,Math.min(.62,(hold-.12-1.5)/3.3)))
export const DECK=1.12              // the lift of the container loader at its lowest
const drawn={
  beltloader(u){put('apronBand',.3,1.5,.4,.05+(lean(u.hold??2)-.05)*u.lift)},
  highloader(u){
    const y=DECK+Math.max(0,(u.liftTop??2.7)-DECK-.05)*u.lift,front=DECK+Math.max(0,(u.liftTop??2.7)-DECK-.05)*Math.min(1,u.lift*1.6)
    put('apronDeck',0,y,.35)
    put('apronStage',0,front,-3.45)
    scissors(1.05,-1.9,2.6,.95,y-.16);scissors(.95,-4.1,-2.6,.95,front-.2)
    if(u.cargo)for(const c of u.cargo)if(c.on)put('apronUld',0,(c.z<-2.3?front:y)+.06,c.z,0,Math.PI/2)
  },
  catering(u){
    const y=1.1+(u.liftTop??2.3)*u.lift,out=Math.max(0,Math.min(1,(u.lift-.62)*2.7))
    put('apronGalley',0,y,1.1)
    if(u.lift>.6)put('apronPlatform',0,y,1.1+1.9-3.6*out)
    if(u.lift>.02)scissors(.8,-.4,3.6,1.1,y)
  },
  deicer(u){
    const up=u.boom?.up??-.06,yaw=u.boom?.yaw??Math.PI
    put('apronBoom',0,2.9,-1.3,up,yaw)
    const z=-5.4*Math.cos(up)
    put('apronBasket',Math.sin(yaw)*z,2.9+5.4*Math.sin(up)-.1,-1.3+Math.cos(yaw)*z,0,yaw)
  },
  crashtender(u){
    put('apronCannon',0,3.62,-1.7,u.aim?.pitch??.06,u.aim?.yaw??0)
    if(into&&u.siren&&!burnt)for(const s of [-1,1])for(const z of [-4.4,4.7]){
      const on=(u.flash+(s>0?2:0)+(z>0?1:0))%4<1
      p.set(s*(z<0?.9:1.25),3.42-floor,z).applyQuaternion(base.q).add(base.p)
      if(on)into.add('ball',p,LAMP,base.q,0x3a7cff,M.GLOW+tag)
    }
  },
  bagcart(u){if(u.load)put('apronBags',0,.49,0)},
  dolly(u){if(u.load)put('apronUld',0,.5,0,0,u.turned?Math.PI/2:Math.PI/2)},
  suv(u){put('apronSign',0,u.car.s.y,.2)},
  car(u){put('apronBar',0,u.car.s.y-.02,.1)}
}
export function drawUnits(view,list,where,shadows){
  scene=where
  const {eye,moving,tracks}=scene
  for(const u of list){
    const {car}=u,make=drawn[u.kind]
    if(!make||!car.body||car.submerged)continue
    const shown=displayed(car,view),dx=shown.p.x-eye.x,dy=shown.p.y-eye.y,dz=shown.p.z-eye.z,d2=dx*dx+dy*dy+dz*dz
    if(d2>FAR*FAR)continue
    cast=shadows&&d2<SHADE*SHADE
    into=scene.visible(dx,dy,dz,7)?scene.closeTo(d2,4)?moving.close:moving:null
    if(!into&&!cast)continue
    base=shown
    burnt=car.wrecked
    floor=RAMP[u.kind]?car.s.y*.5:car.s.y*.5
    tag=tracks.follow(car,shown.p,shown.q)*TAG
    make(u)
  }
  // Or the last scene would keep its whole city in memory.
  scene=into=base=null
}

// ---- what crews lay out ----
// Cones, chocks, hoses and cables around one plane, in world space, once per visit.
const CONE=[part(0,.03,0,.42,.05,.42,0x14171a),part(0,.38,0,.3,.68,.3,0xe5521b,M.PLAIN,ID,'cone'),part(0,.42,0,.17,.1,.17,0xf2f1ea,M.PLAIN,ID,'drum')]
export function layOut({cones,chocks,lines,carts}){
  const parts=[]
  for(const [x,z] of cones)parts.push(...placed(CONE,vec(x,FLOOR,z)))
  for(const [x,z,yaw] of chocks)parts.push(...placed(pieceOf('apronChock'),vec(x,FLOOR,z),rot(0,yaw)))
  for(const [x,z,yaw] of carts)parts.push(...placed(pieceOf('apronHydrant'),vec(x,FLOOR,z),rot(0,yaw)))
  for(const {points,w,color} of lines)for(let i=1;i<points.length;i++)parts.push(link(points[i-1],points[i],w,color,M.PLAIN))
  return parts
}
export function drawGear(where,gear,shadows){
  const {eye,moving,shadowObjects}=where,dx=gear.p.x-eye.x,dz=gear.p.z-eye.z,d2=dx*dx+dz*dz+eye.y*eye.y
  if(d2>150*150)return
  if(shadows&&d2<SHADE*SHADE)shadowObjects.place(where.model(gear.parts),ORIGIN,ID)
  if(where.visible(dx,-eye.y,dz,44))(d2<56*56?moving.close:moving).place(where.model(gear.parts),ORIGIN,ID,TAG)
}
const ORIGIN=vec()
