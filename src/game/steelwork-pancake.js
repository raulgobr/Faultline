import {MAT as M,SHOT_OUT,UP,clamp,part,toVec,vec} from './common.js'
import {blame} from './score.js'
import {groups,launch,wreckOf} from './steelwork-fall.js'

// How a tower of floors comes down. It does not land like a crate: the storeys that
// touch first are crushed to their slabs, and what was above them falls on, until the
// next ones touch. Only a structure with `snaps` in its definition does so, and there
// only the members whose `lumps` are floors, see areas/meridian-towers-plates.js.
const THIN=.5          // metres, thinner lumps are floors
const LOSS=.93         // share of its speed that the rest keeps
const AGAIN=.1         // seconds until it may touch again
const PANELS=2         // pieces of the front that come to rest on the heap
const LAYER=.55        // metres between two slabs of the heap
const TALL=12,SAG=.8   // members, and seconds that so many hold still before they give way
const STILL=1.2        // m/s
const GREY=0x8f897f,IRON=0x5b4a3e
const spare=vec()

const floorsOf=m=>m.lumps?.filter(a=>a.s.y<THIN)??[]
// How high a member of a piece is now.
const heightOf=(w,m)=>spare.copy(m.c).sub(w.com).applyQuaternion(w.q).y+w.p.y
export function footOf(w){
  let foot=null,low=Infinity
  for(const m of w.members){
    if(!m.lumps||!floorsOf(m).length)continue
    const y=heightOf(w,m)
    if(y<low){low=y;foot=m}
  }
  return foot
}
// A whole tower begins to lean: the crowd, the drivers, the police and the orchestra
// take it for what it is, the end of a building.
export function herald(sys,w,p){
  const foot=w.members.length>=TALL&&footOf(w)
  if(!foot)return
  const at=p.clone().setY(heightOf(w,foot)),floors=w.members.filter(m=>m.lumps).length
  // People run out of the strip that it will fall on.
  const tower={x:at.x,z:at.z,w:foot.s.x,d:foot.s.z,top:at.y+w.s.y}
  sys.arena.emit('collapse',at,clamp(foot.s.x*.5,8,16),w.hinge?.dir??UP,{kind:'structure',tower,p:w.p,s:w.s,materialVolume:w.mass*.3,materialMass:w.mass,layers:{length:floors}})
}
// Takes the lowest storeys out of a piece. False if it has no floors.
export function pancake(sys,w){
  const foot=w.body&&footOf(w)
  if(!foot)return false
  const {arena}=sys,glass=foot.holds.filter(m=>!m.lumps?.some(a=>a.s.y<THIN)&&w.members.includes(m)&&m.on.length===1),gone=new Set([foot,...glass])
  const v=toVec(w.beforeV??w.body.linvel()).multiplyScalar(LOSS),spin=toVec(w.beforeW??w.body.angvel()),{p,q,com,structure}=w
  const world=a=>a.clone().sub(com).applyQuaternion(q).add(p)
  sys.discard(w)
  blame(arena,w.unpaid,()=>{
    for(const members of groups(w.members.filter(m=>!gone.has(m)))){
      const piece=wreckOf(structure,members),at=world(piece.com)
      launch(sys,piece,at,q,vec().crossVectors(spin,spare.subVectors(at,p)).add(v),spin.clone())
      piece.armAt=arena.time+AGAIN
    }
    slabs(arena,w,foot,world(foot.c),v)
    panels(arena,w,glass,world,v)
  })
  const at=world(foot.c),{x:width,z:depth}=foot.s,storeys=floorsOf(foot).length
  arena.emit('steelBreak',at,clamp(Math.sqrt(foot.mass)*.4,3,9),UP,foot)
  // The air between the floors leaves with their dust.
  arena.emit('crushFront',at.clone(),width*.5,UP,{width,depth,storeys,volume:width*depth*storeys*.22,speed:v.length()})
  return true
}
// A tower that hangs on the last of its columns does not stay there: the storeys at
// its foot give way after a moment.
export function sag(sys,w,dt){
  if(w.members.length<TALL||!w.body)return
  const v=w.body.linvel()
  if(v.x*v.x+v.y*v.y+v.z*v.z>STILL*STILL){w.still=0;return}
  w.still=(w.still??0)+dt
  if(w.still>SAG)pancake(sys,w)
}
// Every floor lies there in quarters, close above the next one.
function slabs(arena,w,foot,at,v){
  const floors=floorsOf(foot),low=at.y-foot.s.y*.5
  floors.forEach((a,i)=>{
    const q=w.q.clone().multiply(a.q),s=vec(a.s.x*.5-.12,a.s.y,a.s.z*.5-.12),middle=spare.copy(a.p).sub(foot.c).applyQuaternion(w.q)
    const x=at.x+middle.x,z=at.z+middle.z
    for(const u of [-1,1])for(const k of [-1,1]){
      const p=vec(u*a.s.x*.25,0,k*a.s.z*.25).applyQuaternion(q).add(vec(x,low+.3+i*LAYER,z))
      const parts=[part(0,0,0,s.x,s.y,s.z,GREY,M.CONCRETE),part(u*s.x*.3,s.y*.5+.55,k*s.z*.2,.7,1.1,.7,GREY,M.CONCRETE),
        part(-u*s.x*.5,0,0,.5,.06,s.z*.8,IRON,M.METAL)]
      // What stood on it is flat.
      const room=foot.rooms?.[(i*4+u+k*2+8)%(foot.rooms.length||1)]
      if(room&&(i+u+k)%2)parts.push({...room,p:vec(0,s.y*.5+room.s.y*.17,0),s:room.s.clone().setY(room.s.y*.35),q:q.clone().identity()})
      arena.addRubble({kind:'rubble',active:true,rubble:true,crushed:true,p,q:q.clone(),s:s.clone(),hulls:[{p:vec(),s:s.clone(),q:q.clone().identity()}],parts,
        mass:foot.mass*.06,originTower:w.structure,breakUntil:arena.time+.2},arena.scatter(1.6).addScaledVector(v,.2).setY(.5),arena.scatter(.35))
    }
  })
}
// Most of the glass goes to dust, a few pieces of the front stay whole enough to lie
// on the heap.
function panels(arena,w,glass,world,v){
  glass.forEach((m,i)=>{
    const p=world(m.c)
    if(i<PANELS+1)arena.emit('shatter',p.clone(),6,UP.clone(),{glazing:1})
    if(i%3||i/3>=PANELS)return
    const parts=m.parts.map(a=>({...a,p:a.p.clone().sub(m.c),glassEdge:a.mat>=M.FACADE&&a.mat<M.ROOF?SHOT_OUT:a.glassEdge}))
    const way=p.clone().sub(w.p).setY(0).normalize().multiplyScalar(5)
    arena.addRubble({kind:'rubble',active:true,rubble:true,crushed:true,p,q:w.q.clone(),s:m.s.clone(),hulls:m.hulls,parts,mass:m.mass,
      originTower:w.structure,breakUntil:arena.time+.4},way.addScaledVector(v,.5),arena.scatter(1.2))
  })
}
