import {MAT as M,TAU,UP,part,quat,rot,vec} from './common.js'
import {TAG} from './tracks.js'

// Rings to fly or sail through, one after the other. They are light, nothing can
// hit them. The next one is bright, the two behind it show the way.
const PIECES=24,AHEAD=2,SEEN=900
const BRIGHT=0xffb347,PALE=0x4fa9c4
const LEAP=60              // metres between two looks that nobody flies

const hoops=new Map()
function hoop(radius,color){
  const key=radius+':'+color
  let parts=hoops.get(key)
  if(!parts){
    const long=TAU*radius/PIECES*1.03
    parts=Array.from({length:PIECES},(_,i)=>{
      const a=TAU*i/PIECES
      return part(Math.cos(a)*radius,Math.sin(a)*radius,0,.34,long,.34,color,M.GLOW,rot(0,0,a))
    })
    hoops.set(key,parts)
  }
  return parts
}
// Points {x,y,z} become rings that face the way from one to the next.
export function rings(points,radius){
  return points.map((p,i)=>{
    const from=points[Math.max(0,i-1)],to=points[Math.min(points.length-1,i+1)]
    const normal=vec(to.x-from.x,0,to.z-from.z).normalize()
    return {p:vec(p.x,p.y,p.z),radius:p.r??radius,normal,q:quat().setFromAxisAngle(UP,Math.atan2(normal.x,normal.z))}
  })
}

const way=vec(),cross=vec()
export function pass(player,list,text,ride=null){
  const before=player.eye.clone()
  let next=0
  return {
    text:`${text}  0 / ${list.length}`,progress:0,keep:false,failed:'',course:list,
    look(){
      const {eye}=player,ring=list[next]
      if(!ring)return
      if(before.distanceTo(eye)>LEAP){
        this.failed='You left the course'
        return
      }
      const a=way.subVectors(before,ring.p).dot(ring.normal),b=way.subVectors(eye,ring.p).dot(ring.normal)
      if(a*b<=0&&a!==b){
        cross.copy(before).lerp(eye,a/(a-b))
        if(cross.distanceTo(ring.p)<=ring.radius&&(!ride||ride(player.craft))){
          next++
          this.progress=next/list.length
          this.text=`${text}  ${next} / ${list.length}`
          this.passed?.(ring.p,next)
        }
      }
      before.copy(eye)
    },
    marks(add){
      const ring=list[next]
      if(ring)add(ring.p,next+1===list.length?'Finish':'Ring '+(next+1),'info')
    },
    draw(scene){
      const {eye,moving,tracks}=scene
      for(let i=next;i<list.length&&i<=next+AHEAD;i++){
        const {p,q,radius}=list[i],dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z
        if(dx*dx+dy*dy+dz*dz>SEEN*SEEN||!scene.visible(dx,dy,dz,radius+1))continue
        moving.place(scene.model(hoop(radius,i===next?BRIGHT:PALE)),p,q,tracks.follow(list[i],p,q)*TAG)
      }
    }
  }
}
