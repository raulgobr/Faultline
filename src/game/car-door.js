import {MAT as M,part,link,rot,vec,clamp} from './common.js'
import {styleOf,models} from './automotive-parts.js'
import {specs} from './automotive-specs.js'

// The leaf stands open at the angle where a real check strap holds it.
const angle=1.08,sin=Math.sin(angle),cos=Math.cos(angle)
const doors=new Map()

// The front door as the drawing of each body splits it from the side: from
// the hinge to the pillar behind it, from the sill to the belt and the roof.
// The cab of a tanker is not drawn that way. Its driver shuts the door again.
function doorOf(kind){
  const name=models[kind]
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

export function openDoor(car,side){
  car.door=side
  const drawn=doorOf(car.kind)
  if(!drawn)return
  const {hinge,length,sill,belt,half,roof,slope}=drawn,{base}=styleOf(car.kind)
  const q=rot(0,side*angle),tall=belt-sill
  // Distance along the leaf and out from its face, both from the hinge.
  const at=(along,out,y)=>vec(side*(half-.03+along*sin+out*cos),y-base,hinge+along*cos-out*sin)
  const leaf=(along,out,y,w,h,d,color,mat)=>{
    const p=at(along,out,y)
    return part(p.x,p.y,p.z,w,h,d,color,mat,q)
  }
  const frame=(from,to)=>link(at(from[0],0,from[1]),at(to[0],0,to[1]),.04,0x1b1d20,M.PLAIN,'box')
  const door=[
    // The closed door underneath disappears behind a dark opening.
    part(side*(half+.004),(sill+belt)*.5-base,hinge+length*.5,.02,tall-.12,length-.05,0x101317),
    leaf(length*.5,0,(sill+belt)*.5,.06,tall-.03,length,car.paint,M.CAB),
    leaf(length*.5,-.036,(sill+belt)*.5,.02,tall-.13,length-.12,0x24282d),
    leaf((slope+length)*.5,0,(belt+roof)*.5,.014,roof-belt,length-slope,0x1a2a33,M.GLASS),
    frame([.03,belt],[slope,roof]),frame([slope,roof],[length-.02,roof]),frame([length-.02,roof],[length-.02,belt]),
    leaf(length-.13,.035,belt-.12,.02,.03,.17,0x1b1d20)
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
