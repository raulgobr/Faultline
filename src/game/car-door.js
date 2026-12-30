import {MAT as M,part,rot} from './common.js'

// The leaf hangs on the front pillar and stands open at the angle where a
// real check strap holds it. A dark panel covers the closed door underneath.
const hinge=-.93,length=1.13,angle=1.08,base=.81

export function openDoor(car,side){
  const paint=car.paint,q=rot(0,side*angle)
  const sin=Math.sin(angle),cos=Math.cos(angle)
  // Distance along the leaf and out from its face, both from the hinge.
  const leaf=(along,out,y,w,h,d,color,mat)=>part(
    side*(.985+along*sin+out*cos),y-base,hinge+along*cos-out*sin,w,h,d,color,mat,q)
  const door=[
    part(side*1.006,.7-base,hinge+length*.5,.03,.6,length,0x101317),
    leaf(length*.5,0,.68,.06,.56,length,paint,M.CAB),
    leaf(length*.5,-.036,.66,.02,.46,length-.12,0x24282d),
    leaf(length*.54,0,1.165,.018,.42,.84,0x1a2a33,M.GLASS),
    leaf(length*.54,0,1.39,.04,.04,.9,0x1b1d20),
    leaf(length-.09,0,1.17,.04,.44,.05,0x1b1d20),
    leaf(length-.1,.04,.84,.03,.035,.17,0xb9bcc0,M.METAL)
  ]
  // The trimmed model must exist first. Its spokes are looked up by index.
  car.full=car.full.concat(door)
  car.bodyParts=car.bodyParts.concat(door)
  car.parts=car.detailed?car.full:car.bodyParts
  car.door=side
}
