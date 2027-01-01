import {vec,rot,part,ID,TAU,MAT as M} from '../common.js'
import {BROKEN,piece} from './quarry-models.js'
import {hull} from './quarry-plant.js'
import {BAYS,FLOOR,STOCK} from './quarry-plan.js'

// What waits in the pit for its buyers. Squared blocks lie in rows, two high, with halves
// of the holes along which they were split from the rock and a number in red paint. Sand
// and chippings lie in bays between walls of concrete blocks: their heaps belong to
// quarry-heaps.js and slide like the others.
const ROCK=[0x8f8b83,0x999489,0x86837d,0xa09a8d],WALL=[0xa39e92,0x98948a,0xaba597],HOLE=0x6b675f
const SIDES=[-1,1],quarter=TAU/4

function squared(kit,id,x,y,z,number,on){
  const {rng}=kit,w=1.44+rng()*.3,h=STOCK.high-.03,d=2.3+rng()*.6,q=rot(0,(rng()-.5)*.24),at=vec(x+(rng()-.5)*.2,y+h/2,z)
  const own=(dx,dy,dz,a,b,c,color,mat,turn=ID,shape='box',param=0)=>part(...vec(dx,dy,dz).applyQuaternion(q).add(at).toArray(),a,b,c,color,mat,q.clone().multiply(turn),shape,param)
  const parts=[own(0,0,0,w,h,d,ROCK[number%4],M.CONCRETE,ID,'box',BROKEN)]
  // Not every hole went all the way through.
  for(const s of SIDES)for(let i=0;i<7;i++){
    const long=(h-.06)*(rng()<.4?.45+rng()*.3:1)
    parts.push(Object.assign(own(s*(w/2-.012),(h-long)/2,(i/6-.5)*(d-.3),.055,long,.055,HOLE,M.CONCRETE,ID,'drum',BROKEN),{fine:true}))
  }
  const end=vec(0,.05,d/2+.012).applyQuaternion(q).add(at)
  parts.push(kit.sign(String(number%6+1),end.x,end.y,end.z,.34,.46,0xb03a2c,q))
  return {id,parts,hulls:[hull(at.x,at.y,at.z,w,h,d,q)],mass:w*h*d*2.6,hp:170,on,whole:true,joint:0}
}
function blocks(kit){
  const {x,z,rows,count,apart,pitch,high}=STOCK,members=[]
  for(let r=0;r<rows;r++)for(let i=0;i<count;i++){
    const id=`r${r}-${i}`,number=r*count*2+i*2
    members.push(squared(kit,id,r*apart,0,i*pitch,number,[]))
    // The last ones of a row have been sold already.
    if(i<count-1-r%2)members.push(squared(kit,id+'-up',r*apart,high,i*pitch+(kit.rng()-.5)*.2,number+1,[id]))
  }
  kit.structure({name:'Stone block',category:'structure',role:'blocks',key:'blocks',x,y:FLOOR,z,yaw:0,members})
}

// A wall of blocks without mortar from (x0,z0) to (x1,z1), three courses high.
function wall(kit,id,x0,z0,x1,z1){
  const long=Math.hypot(x1-x0,z1-z0),n=Math.round(long/1.6),q=rot(0,Math.atan2(x1-x0,z1-z0)),course=BAYS.high/3,parts=[]
  for(let k=0;k<3;k++)for(let i=0;i<n;i++){
    const t=(i+.5)/n
    parts.push(part(x0+(x1-x0)*t,(k+.5)*course,z0+(z1-z0)*t,.78+kit.rng()*.05,course-.025,long/n-.03,WALL[Math.floor(kit.rng()*3)],M.CONCRETE,q))
  }
  return {id,parts,hulls:[hull((x0+x1)/2,BAYS.high/2,(z0+z1)/2,.8,BAYS.high,long,q)],mass:long*3.6,hp:240,on:[],burst:'cement'}
}
function bays(kit){
  const {x,z,wide,deep,count,high}=BAYS,members=[]
  for(let i=0;i<=count;i++){
    const side=wall(kit,'side'+i,i*wide,.4,i*wide,deep)
    // The number of the bay on the head of the wall to its right.
    if(i)side.parts.push(part(i*wide,high*.5,deep+.03,.74,.74,.03,0xc8952c,M.METAL),kit.sign(String(i),i*wide,high*.5,deep+.055,.34,.5,0x1d1c1a))
    members.push(side)
    if(i<count)members.push(wall(kit,'back'+i,i*wide+.02,0,(i+1)*wide-.02,0))
  }
  // The loader that fills lorries here, its shovel in the heap.
  const at=vec((count-1.45)*wide,0,deep+5.4),q=rot(0,.16),box=(a,b,c,w,h,d)=>{const p=vec(a,b,c).applyQuaternion(q).add(at);return hull(p.x,p.y,p.z,w,h,d,q)}
  members.push({id:'loader',on:[],whole:true,joint:0,mass:26,hp:190,parts:[piece('qrLoader',0xc7962c,{x:at.x,y:at.y,z:at.z,q})],
    hulls:[box(0,1.6,.6,2.9,2.4,5.6),box(0,3,.4,1.7,1.9,1.8),box(0,.8,-4,3.3,1.5,1.5)]})
  kit.structure({name:'Gravel bay',category:'structure',role:'bays',key:'bays',x,y:FLOOR,z,yaw:0,members})
}
export function stock(kit){
  blocks(kit)
  bays(kit)
  kit.place('Stone yard',882,-1438,'crowd')
}
