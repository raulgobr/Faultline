import {EDGE,ID,MAT as M,PITCH,part,placed,quat,vec} from './common.js'
import {roads} from './harbor.js'
import {AREAS,CENTRAL,LINKS,NORTH,WATER} from './world.js'
import {overlaps,survey} from './corridor.js'

// Streets that end at the water, where a landing craft can put its ramp down.
// A slip lies on the land's edge in the middle of the street:
//   x, z    the place      dx, dz  the way inland
//   rise    height of the quay, `rim` metres deep before the street begins
//   sill    how far the hard standing for the ramp reaches out over the water
// The corner streets have no water of their own, and a bridge needs its place.
const SILL=1.7
const inland=[{dx:0,dz:1},{dx:1,dz:0},{dx:0,dz:-1},{dx:-1,dz:0}]
function layout(){
  const out=[]
  const add=(x,z,k,land,rise,rim,sill)=>out.push({id:out.length,x,z,...inland[k],land,rise,rim,sill})
  for(let k=0;k<4;k++)for(let i=-3;i<=3;i++){
    if(roads[k]!==null&&i*PITCH===(k===1?1:k===3?-1:1)*Math.abs(roads[k]))continue
    if(k%2)add(k===1?-EDGE:EDGE,i*PITCH,k,CENTRAL,.03,0,SILL)
    else add(i*PITCH,k?EDGE:-EDGE,k,CENTRAL,.03,0,SILL)
  }
  for(const z of [-560,-616,-672]){
    add(NORTH.left,z,1,NORTH,.22,4.5,0)
    add(NORTH.right,z,3,NORTH,.22,4.5,0)
  }
  // On the new shores the lanes to the water are bare asphalt, see LINKS.
  for(const {area,axis,line,low,high,to} of LINKS)if(to==='slip'){
    const {land}=AREAS.find(a=>a.id===area),west=high===land.right
    add(west?high:low,line*PITCH,west?3:1,land,.03,0,SILL)
    Object.assign(out.at(-1),{area,axis})
  }
  return out
}
export const harborSlips=layout()

// Height of the quay under a wheel, `d` metres inland from the edge. The
// ledge of a kerb takes a tyre a little way to climb.
export function quayHeight(slip,d){
  if(!slip.rim)return d<1.5?slip.rise:slip.rise*Math.max(0,1-(d-1.5)/3)
  return d<slip.rim?slip.rise:slip.rise*Math.max(0,1-(d-slip.rim)/.35)
}

// --- the opening in the parapet ----------------------------------------------

const GAP=4.6
const STEEL=0x555b5d,STONE=0x8f8a80,PAINT=0xc9a64a,WOOD=0x4b3a2b
// One opening, seen from the water: x runs along the quay, z points inland.
function opening(){
  const out=[
    part(0,-.24,-.35,9,.5,2.9,STONE,M.CONCRETE),
    part(0,-.02,-1.68,9.1,.13,.3,STEEL,M.METAL)
  ]
  for(const s of [-1,1]){
    out.push(part(s*GAP,.32,.42,.5,.9,.8,STONE,M.CONCRETE),
      part(s*GAP,.7,.42,.52,.16,.82,PAINT,M.STRIPE),
      part(s*(GAP+.2),-1.7,-1.95,.46,5.2,.46,WOOD,M.BARK,ID,'drum'),
      part(s*(GAP-.75),.3,1.7,.34,.56,.34,STEEL,M.METAL,ID,'drum'),
      part(s*(GAP-.75),.6,1.7,.46,.1,.46,STEEL,M.METAL,ID,'drum'))
    // Two lanes of paint that keep the hard standing free.
    out.push(part(s*(GAP-1.5),.012,3.1,.14,.02,3.2,PAINT,M.MARK))
  }
  out.push(part(0,.012,4.7,2*(GAP-1.5)+.14,.02,.14,PAINT,M.MARK))
  return out
}
// The same at the end of a lane on one of the new shores, whose quay is open there.
export const slipParts=({x,z,dx,dz})=>placed(opening(),vec(x,0,z),facing(dx,dz))
const facing=(dx,dz)=>dz<0?quat().set(0,1,0,0):quat().setFromUnitVectors(vec(0,0,1),vec(dx,0,dz))
// The parapet runs in pieces of one block, each with a street in its middle.
// Replace that piece by two shorter ones and the slipway between them.
export function openSlips(city){
  const {fixed}=city,parts=opening()
  for(const {x,z,dx,dz,sill,area} of harborSlips){
    if(!sill||area)continue
    const i=fixed.findIndex(a=>a.mat===M.CONCRETE&&a.s.y===.65&&Math.abs(a.p.x-x)<.6&&Math.abs(a.p.z-z)<.6)
    if(i<0)continue
    const wall=fixed[i],axis=dx?'z':'x',length=wall.s[axis]*.5-GAP
    const halves=[-1,1].map(s=>{
      const a={...wall,p:wall.p.clone(),s:wall.s.clone()}
      a.p[axis]+=s*(GAP+length*.5)
      a.s[axis]=length
      return a
    })
    fixed.splice(i,1,...halves,...placed(parts,vec(x,0,z),facing(dx,dz)))
  }
}

// --- which of them can be used -------------------------------------------------

// Metres of street behind the edge that have to be free, and half the width.
const DEPTH=27,WIDTH=2.05,MARGIN=.3
const lane={x:0,z:0,fx:0,fz:0},probes=[[.6,0],[.6,-2.4],[.6,2.4],[5,0],[5,-2],[5,2],[11,0],[18,0],[25,0]]
function undamaged({craters},{x,z,dx,dz}){
  if(!craters?.list?.length)return true
  return probes.every(([d,side])=>{
    const h=craters.heightAt(x+dx*d-dz*side,z+dz*d+dx*side)
    return h==null||Math.abs(h)<.2
  })
}
function unobstructed(arena,{x,z,dx,dz}){
  const half=DEPTH*.5
  lane.x=x+dx*half
  lane.z=z+dz*half
  lane.fx=dx
  lane.fz=dz
  // Traffic moves on. What stands there on its own account does not.
  return !survey(arena).list.some(h=>!h.moving&&!h.a.aboard&&h.bottom<2.6&&
    (!h.a.vehicle||h.a.wrecked||h.a.abandoned||h.a.active)&&overlaps(lane,half,WIDTH,h,MARGIN))
}
// Somebody stands on the hard or in the mouth of the street.
function occupied(arena,{x,z,dx,dz}){
  const player=arena.response?.player??arena.trafficGrid?.player,eye=player?.eye
  if(!eye||player.vanished||eye.y>3.4||eye.y<WATER)return false
  const px=eye.x-x,pz=eye.z-z,d=px*dx+pz*dz
  return d>-8&&d<9&&Math.abs(px*dz-pz*dx)<4.6
}
// A ship that has made fast or was left there. Those on their courses move on.
const HOLD=14
function berthed(arena,{x,z,dx,dz}){
  return (arena.boats??[]).some(b=>{
    if(!b.body||b.course?.rate&&!b.free)return false
    const px=x-dx*HOLD-b.p.x,pz=z-dz*HOLD-b.p.z,cos=Math.cos(b.yaw),sin=Math.sin(b.yaw)
    return Math.abs(px*cos-pz*sin)<b.s.x*.5+7&&Math.abs(px*sin+pz*cos)<b.s.z*.5+12
  })
}
// The hard standing itself will do, and nobody is in the way of the ramp.
export const sound=(arena,slip)=>undamaged(arena,slip)&&!occupied(arena,slip)
export const passable=(arena,slip)=>sound(arena,slip)&&!berthed(arena,slip)&&unobstructed(arena,slip)

// A craft swings out into the water of the slips next to its own.
const BESIDE=90
const taken=(arena,{x,z},self)=>(arena.landings??[]).some(o=>o!==self&&o.afloat&&!o.away&&
  Math.hypot(o.slip.x-x,o.slip.z-z)<BESIDE)
const built=({expanded,areas},{land,area})=>area?!!areas?.some(a=>a.id===area):expanded||land===CENTRAL
// All slips that a craft could use right now.
export function slips(arena,self=null){
  return harborSlips.filter(a=>built(arena.city,a)&&!taken(arena,a,self)&&passable(arena,a))
}
