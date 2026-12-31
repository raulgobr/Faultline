import {MAT as M,ID,part,rot,vec,clamp} from './common.js'
import {styleOf,models} from './automotive-parts.js'
import {specs} from './automotive-specs.js'

// The leaf stands open at the angle where a real check strap holds it.
const angle=1.08,sin=Math.sin(angle),cos=Math.cos(angle)
// How far the hinges sit inside the widest line of the body.
const INSET=.03
const doors=new Map()

// The front door as the drawing of each body splits it from the side: from
// the hinge to the pillar behind it, from the sill to the belt and the roof.
// The cab of a tanker is not drawn that way. Its driver shuts the door again.
function doorOf(name){
  if(!specs[name])return null
  if(doors.has(name))return doors.get(name)
  const {lines:[front,rear],plan,house}=specs[name]
  const hinge=Math.min(...front.map(p=>p[0])),length=rear[0][0]-hinge
  const pillar=house.ring.find(r=>r[0][0]==='z')
  const door={hinge,length,sill:front.at(-1)[1],belt:front[0][1],
    half:plan.find(p=>p[1]>hinge+length*.5)[0],
    roof:Math.max(...house.ring.map(r=>r[1][1]))-.03,
    slope:clamp(pillar[1][2]-hinge,.2,length*.7)}
  doors.set(name,door)
  return door
}
// Boxes of the leaf, its pane and the opening on the right of a shut car. The
// models in tools/models/cars-door.mjs are made for them.
export function doorBoxes(name){
  const {hinge,length,sill,belt,half,roof,slope}=doorOf(name),tall=belt-sill,y=(sill+belt)*.5,z=hinge+length*.5
  return {
    Door:{p:[half-INSET,y,z],s:[.06,tall-.03,length]},
    Pane:{p:[half-INSET,(belt+roof)*.5,hinge+(slope+length)*.5],s:[.014,roof-belt,length-slope]},
    Hollow:{p:[half+.004,y,z],s:[.02,tall-.12,length-.05]}
  }
}

export function openDoor(car,side){
  car.door=side
  const name=models[car.kind],drawn=doorOf(name)
  if(!drawn)return
  const {hinge,length,sill,belt,half}=drawn,{base}=styleOf(car.kind),{Door,Pane,Hollow}=doorBoxes(name)
  const q=rot(0,side*angle),hand=side>0?'R':'L'
  // Distance along the leaf and out from its face, both from the hinge.
  const at=(along,out,y)=>vec(side*(half-INSET+along*sin+out*cos),y-base,hinge+along*cos-out*sin)
  const leaf=({p:[,y,z],s:[w,h,d]},color,mat,shape)=>{
    const p=at(z-hinge,0,y)
    return part(p.x,p.y,p.z,w,h,d,color,mat,q,shape&&name+shape+hand)
  }
  // Two hinges and the strap that holds the leaf stay on the pillar.
  const iron=(y,h,d)=>part(side*(half-.028),y-base,hinge+.035,.05,h,d,0x3a3d40,M.METAL,rot(0,side*angle*.5))
  const door=[
    // The closed door underneath disappears behind a dark opening.
    part(side*Hollow.p[0],Hollow.p[1]-base,Hollow.p[2],...Hollow.s,0x101317,M.PLAIN,ID,name+'Hollow'+hand),
    leaf(Door,car.paint,M.CAB,'Door'),leaf(Pane,0x1a2a33,M.GLASS,'Pane'),
    iron(sill+.14,.06,.09),iron(belt-.12,.06,.09),iron((sill+belt)*.5,.03,.16)
  ]
  // The trimmed model must exist first. Its spokes are looked up by index.
  car.leaf=door
  car.full=car.full.concat(door)
  car.bodyParts=car.bodyParts.concat(door)
  car.parts=car.detailed?car.full:car.bodyParts
}

export function closeDoor(car){
  const {leaf}=car
  car.door=0
  if(!leaf)return
  const without=parts=>parts.filter(a=>!leaf.includes(a))
  car.leaf=null
  car.full=without(car.full)
  car.bodyParts=without(car.bodyParts)
  car.parts=car.detailed?car.full:car.bodyParts
}
