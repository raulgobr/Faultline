import {ID,MAT,clamp} from './common.js'
import {Frame,PartPool,CLOTH} from './crowd-rig.js'
import {manner} from './crowd-manner.js'
import {HAUL} from './crowd-haul.js'

// Cases, trolleys, skis and bags: in the hands of people, and on the ground where
// somebody has let go of them.
const STEEL=0xaab0b5,DARK=0x17191c,RUBBER=0x1b1d20,PAPER=0xe9e4d6
// One thing is a few pieces: x (to the side of the hand that holds it), y, z ahead,
// width, height, depth, colour, shape and finish. Colour 1 is that of its owner, 2 and
// 3 belong to the cases beside it. The first `plain` pieces do for the distance.
const OWN=1,SECOND=2,THIRD=3
const thing=(plain,...pieces)=>({plain,pieces})
const metal=(x,y,z,w,h,d,colour=STEEL,shape='trim')=>[x,y,z,w,h,d,colour,shape,0,MAT.METAL]
const cloth=(x,y,z,w,h,d,colour=OWN,shape='trim')=>[x,y,z,w,h,d,colour,shape,CLOTH,MAT.PERSON]
const THINGS=[null,
  // Upright on its wheels, with the handle pulled out.
  thing(1,cloth(0,.36,0,.42,.6,.25),...[-.13,0,.13].map(x=>cloth(x,.36,.128,.05,.55,.012,SECOND)),
    cloth(0,.36,0,.428,.022,.258,DARK),metal(-.1,.8,-.07,.018,.32,.018,STEEL,'rod'),metal(.1,.8,-.07,.018,.32,.018,STEEL,'rod'),
    cloth(0,.965,-.07,.25,.032,.036,DARK),cloth(-.17,.035,-.08,.045,.07,.07,RUBBER),cloth(.17,.035,-.08,.045,.07,.07,RUBBER)),
  // The trolley stands ahead of the hands, with the bar at the height of the hips.
  thing(4,metal(0,.17,.8,.5,.035,.8),cloth(0,.35,.82,.46,.31,.68),cloth(.02,.62,.8,.42,.22,.6,SECOND),metal(0,.93,.36,.54,.045,.045,DARK),
    cloth(-.03,.81,.78,.34,.17,.46,THIRD),metal(-.25,.55,.4,.032,.78,.032,STEEL,'rod'),metal(.25,.55,.4,.032,.78,.032,STEEL,'rod'),
    metal(0,.42,.42,.5,.02,.02),metal(0,.66,.4,.5,.02,.02),cloth(0,.35,1.165,.2,.03,.014,DARK),cloth(0,.62,1.105,.18,.028,.014,DARK),
    cloth(-.21,.065,.5,.045,.13,.13,RUBBER),cloth(.21,.065,.5,.045,.13,.13,RUBBER),cloth(0,.065,1.12,.045,.13,.13,RUBBER)),
  // A pair of skis, sole against sole, along their own z. The tips bend apart.
  thing(1,cloth(0,0,-.03,.076,.03,1.56,OWN),cloth(0,.028,.8,.074,.012,.13,OWN),cloth(0,-.028,.8,.074,.012,.13,OWN),
    cloth(0,.034,-.1,.056,.04,.11,DARK),cloth(0,.034,-.34,.056,.05,.09,DARK),cloth(0,-.034,-.1,.056,.04,.11,DARK),cloth(0,-.034,-.34,.056,.05,.09,DARK),
    cloth(0,.017,.4,.05,.004,.42,PAPER)),
  // A briefcase and a paper bag hang from the hand.
  thing(1,cloth(0,-.2,0,.09,.29,.4),cloth(0,-.04,0,.026,.022,.13,DARK),cloth(0,-.1,.0,.096,.014,.404,DARK),metal(.048,-.12,.12,.008,.03,.03),metal(.048,-.12,-.12,.008,.03,.03)),
  thing(1,cloth(0,-.31,0,.15,.34,.3),cloth(-.045,-.07,0,.008,.14,.15,PAPER,'rod'),cloth(.045,-.07,0,.008,.14,.15,PAPER,'rod'),cloth(0,-.3,.152,.09,.09,.006,PAPER))
]
const shade=(colour,k)=>((colour>>16&255)*k&255)<<16|((colour>>8&255)*k&255)<<8|(colour&255)*k&255
const mixed=colour=>(colour>>16&255)*.45+40<<16|(colour>>8&255)*.5+34<<8|(colour&255)*.6+22
const tone=(colour,own)=>colour===OWN?own:colour===SECOND?shade(own,.72):colour===THIRD?mixed(own):colour
function put(rig,frame,{plain,pieces},own,side,lod){
  const n=lod>1?plain:pieces.length,part=rig.bodyPart
  rig.bodyPart=null
  for(let i=0;i<n;i++){
    const a=pieces[i]
    rig.put(frame,a[0]*side,a[1],a[2],a[3],a[4],a[5],tone(a[6],own),a[7],a[8],a[9])
  }
  rig.bodyPart=part
  return n
}

export const hauls=a=>a.tow!==0&&a.style.haul>0&&!a.dead&&!a.ragdoll
export const haulParts=(a,lod)=>{
  if(!hauls(a))return 0
  const {plain,pieces}=THINGS[a.style.haul]
  return lod>1?plain:pieces.length
}
const frame=new Frame()
// Out from the middle of the body, up from the ground and ahead, where a thing is held.
const GRIP=.24,HANG=.76,WHEELS=-.8,BESIDE=-.36,LEANING=.7,SHOULDER=[.19,1.5,-.12],SLOPE=.2
// Everything goes with the feet and the heading of its owner. A case that is pulled
// leans on the hand. At rest it stands upright.
export function haul(rig,a,pose,lod){
  const {style}=a,{haul:kind,size}=style,{hand}=manner(style),{x,z}=pose.face,{p}=pose
  let out=0,up=0,ahead=0,pitch=0
  if(kind===HAUL.CASE){
    const roll=clamp((pose.speed??a.speed)*2.2,0,1)
    out=GRIP;ahead=BESIDE+(WHEELS-BESIDE)*roll;pitch=LEANING*roll
  }else if(kind===HAUL.SKIS){
    [out,up,ahead]=SHOULDER;pitch=SLOPE
  }else if(kind>HAUL.SKIS){out=GRIP;up=HANG}
  const s=hand*out
  frame.size=size
  frame.heading(x,z,0,pitch)
  // Right is (-z,x) seen from above, and x counts to the left.
  frame.p.set(p.x+size*(s*z+ahead*x),p.y+size*up,p.z+size*(-s*x+ahead*z))
  return put(rig,frame,THINGS[kind],style.tint||DARK,hand,lod)
}

// What people have dropped. They let go of it when they run, fall or are hurt.
const MOST=48,REACH=60,STRIDE=8
const lost=a=>a.panic>0||a.dead||a.airborne||a.down>0||a.injury!==null
class Baggage{
  constructor(arena){
    this.name='baggage'
    this.arena=arena
    this.tick=0
    this.dropped=[]
    this.next=0
    this.pool=new PartPool()
  }
  // Every one of them is looked at eight times a second.
  step(){
    const people=this.arena.crowd?.people
    if(!people)return
    for(let i=this.tick++%STRIDE;i<people.length;i+=STRIDE){
      const a=people[i]
      if(a.tow!==0&&a.style.haul>0&&lost(a))this.drop(a)
    }
  }
  drop(a){
    const {style,p,face,phase}=a,{haul:kind,size,tint}=style,{hand}=manner(style)
    a.tow=0
    const item=this.dropped[this.next]??={kind:0,tint:0,x:0,y:0,z:0,sin:0,cos:1,pitch:0,size:1}
    this.next=(this.next+1)%MOST
    // It rolls on or falls over, and points somewhere else than its owner did.
    const turn=Math.sin(phase*7+a.id)*.9,s=Math.sin(turn),c=Math.cos(turn),flat=kind===HAUL.CASE&&a.id%3>0
    const side=hand*(kind===HAUL.CART?0:.35),ahead=kind===HAUL.CART?.3:-.3
    item.kind=kind
    item.tint=tint||DARK
    item.size=size
    item.sin=face.x*c+face.z*s
    item.cos=face.z*c-face.x*s
    item.x=p.x+side*face.z+ahead*face.x
    item.z=p.z-side*face.x+ahead*face.z
    item.pitch=flat?Math.PI/2:0
    item.y=p.y+(flat?.13:kind===HAUL.SKIS?.02:kind===HAUL.BRIEF?.345:kind===HAUL.SHOPPING?.48:0)*size
  }
  draw(scene){
    const {dropped,pool}=this,{eye}=scene
    if(!dropped.length)return
    pool.begin()
    for(const o of dropped){
      const dx=o.x-eye.x,dy=o.y-eye.y,dz=o.z-eye.z,d2=dx*dx+dy*dy+dz*dz
      if(d2>REACH*REACH||!scene.visible(dx,dy,dz,1.4))continue
      frame.size=o.size
      frame.heading(o.sin,o.cos,0,o.pitch)
      frame.p.set(o.x,o.y,o.z)
      put(pool,frame,THINGS[o.kind],o.tint,1,d2>400?2:0)
    }
    if(pool.count)scene.moving.parts(pool.list,null,ID,0,0,pool.count)
  }
  dispose(){this.dropped.length=0}
}
export const createBaggage=arena=>new Baggage(arena)
