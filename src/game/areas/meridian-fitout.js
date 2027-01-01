import {H,MAT as M,TAU,part,rot,seeded,vec} from '../common.js'
import {model} from './meridian-models.js'

// What stands in the storeys of the towers: offices, lounges and, in a hotel, rooms
// with beds. A group of furniture is one shape, see tools/models/meridian-rooms.mjs,
// and keeps clear of the stairs and of the way round them.
const CELL={x:6.3,z:5.4}
const ROUND=1.5                  // metres of free way round the walls of the stairs
const SLAB=.32,LAMP=0xfff0d2
const CARPETS={office:[0x59636d,0x6e695c,0x4c5f5a,0x5f5b50],hotel:[0x6b3d39,0x4f4760]},CEILING=0xe9e5da,PANEL=0x8f6b48
const KINDS={
  office:['mdDesks','mdDesks','mdDesks','mdMeet','mdLounge','mdShelves'],
  hotel:['mdBed','mdBed','mdBed','mdLounge']
}
// What one bumps into: width, height and depth of a box on the floor.
const SOLID={mdDesks:[3.6,.75,1.8],mdMeet:[3.4,.75,1.25],mdLounge:[2.4,.5,.9],mdBed:[2,.6,2.1],mdShelves:[4.6,.94,.5],mdReception:[4.4,1.1,.8]}
const THERE={mdLounge:[0,-1.35],mdBed:[0,-.5],mdReception:[0,.9]}

// `a` is the floor {x,z,w,d,yaw}, `well` the middle of the stairs on it, `core` their
// size. Parts go to `out.rooms`, what one bumps into to `out.solids`.
export function fitOut({a,f,y,well,core,kind,out}){
  const add=(p,solid)=>{out.rooms.push(p);out.solids.push(solid)}
  const rng=seeded(f*977+Math.round(a.w*31+a.d*17)+(kind==='hotel'?5:0)),names=KINDS[kind]??KINDS.office
  out.rooms.push(flight(a,f,y,well),...surfaces(a,f,y,well,core,CARPETS[kind]??CARPETS.office))
  const nx=Math.floor((a.w-1.6)/CELL.x),nz=Math.floor((a.d-1.6)/CELL.z)
  for(let i=0;i<nx;i++)for(let k=0;k<nz;k++){
    const x=(i-(nx-1)/2)*(a.w-1.6)/nx,z=(k-(nz-1)/2)*(a.d-1.6)/nz
    const name=names[Math.floor(rng()*names.length)],turn=rng()<.5?0:TAU/2
    const [w,,d]=SOLID[name]
    if(Math.abs(x-well.x)<(core.x+w)/2+ROUND&&Math.abs(z-well.z)<(core.z+d)/2+ROUND||rng()<.16)continue
    put({a,y,x,z,turn,name,add})
    out.rooms.push(flat(a,x,y+H-SLAB-.05,z,2.6,.05,.2,LAMP,M.GLOW))
  }
}
// The steps on the slope of floor() in meridian-towers-plates.js: one flight goes up to
// the front, the next one to the back.
export function flight(a,f,y,well){
  const way=f%2?-1:1,turn=rot(0,a.yaw??0),at=vec(well.x-way*.75,0,well.z).applyQuaternion(turn).add(vec(a.x??0,y,a.z??0))
  return model('mdStairs',0xffffff,M.PLAIN,{at,q:rot(0,(a.yaw??0)+(way>0?0:TAU/2))})
}
// The hall at the street, two storeys high behind glass that stands `SET` metres back:
// a floor of stone, lamps in rows and sofas in the corners. It is seen from the street,
// so it is always there.
const SET=1.8,STONE=[0x7d766c],CORNER=2.9
export function hallRoom(a,f,y,well,core,out){
  const inner={...a,w:a.w-2*SET,d:a.d-2*SET},w=inner.w/2,d=inner.d/2,parts=surfaces(inner,f,y,well,core,STONE)
  for(const s of [-1,1])for(let i=-1;i<=1;i++)parts.push(flat(a,i*w*.58,y+H-SLAB-.05,s*(d-2.2),w*.42,.05,.24,LAMP,M.GLOW))
  for(const p of parts)out.parts.push(Object.assign(p,{fine:true}))
  if(f||w<8)return
  const desk=deskOf(a,well,core)
  for(const s of [-1,1])for(const e of [-1,1]){
    const x=e*(w-CORNER),z=s*(d-CORNER)
    if(Math.abs(x-desk.x)<6&&Math.abs(z-desk.z)<4.2||Math.abs(x-well.x)<core.x/2+2.8&&Math.abs(z-well.z)<core.z/2+2.6)continue
    put({a,y,x,z,turn:s>0?TAU/2:0,name:'mdLounge',add:into(out)})
  }
}
const into=out=>(p,solid)=>{out.parts.push(p);out.hulls.push(solid)}
// Where the desk of the hall has room: beside the door of the stairs, or before it in a
// narrow house.
function deskOf(a,well,core){
  const front=well.z+core.z/2+3.4<a.d/2-3?1:-1,room=a.w/2-SET-3.3
  if(room<5)return {x:well.x,z:well.z+front*(core.z/2+5),front}
  const side=Math.abs(well.x-front*6.4)<=room?-front:front
  return {x:well.x+side*6.4,z:well.z+front*(core.z/2+1),front}
}
export function reception(a,y,well,core,out){
  const {x,z,front}=deskOf(a,well,core)
  put({a,y,x,z,turn:front>0?0:TAU/2,name:'mdReception',add:into(out)})
}
// Carpet and a light ceiling around the walls of the stairs, timber on those walls.
function surfaces(a,f,y,well,core,colors){
  const parts=[],w=a.w/2-.4,d=a.d/2-.4,u=core.x/2,v=core.z/2,color=colors[Math.floor(f/3)%colors.length]
  for(const [x0,x1,z0,z1] of [[-w,well.x-u,-d,d],[well.x+u,w,-d,d],[well.x-u,well.x+u,-d,well.z-v],[well.x-u,well.x+u,well.z+v,d]]){
    if(x1-x0<.3||z1-z0<.3)continue
    const x=(x0+x1)/2,z=(z0+z1)/2
    parts.push(flat(a,x,y+.008,z,x1-x0,.02,z1-z0,color,M.PLAIN),flat(a,x,y+H-SLAB-.02,z,x1-x0,.03,z1-z0,CEILING,M.PLAIN))
  }
  for(const s of [-1,1])parts.push(flat(a,well.x+s*(u+.17),y+1.5,well.z,.05,2.9,core.z*.86,PANEL,M.WOOD))
  return parts
}
// A lamp under the ceiling, a rug: flat boxes that turn with the floor.
function flat(a,x,y,z,w,h,d,color,mat){
  const turn=rot(0,a.yaw??0),p=vec(x,0,z).applyQuaternion(turn).add(vec(a.x??0,y,a.z??0))
  return part(p.x,p.y,p.z,w,h,d,color,mat,turn)
}
export function put({a,y,x,z,turn,name,add}){
  const q=rot(0,(a.yaw??0)+turn),at=vec(x,0,z).applyQuaternion(rot(0,a.yaw??0)).add(vec(a.x??0,y,a.z??0))
  const [w,h,d]=SOLID[name],[u,v]=THERE[name]??[0,0]
  add(model(name,0xffffff,M.PLAIN,{at,q}),{p:vec(u,h/2,v).applyQuaternion(q).add(at),s:vec(w,h,d),q})
}
