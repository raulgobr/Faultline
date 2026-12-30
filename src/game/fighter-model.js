import {MAT as M,ID,vec,part,rot,clamp} from './common.js'
import {fighterPieces,marks,along} from './fighter-mesh.js'

// The jet of the city's air wing and its missiles, put together from the
// meshes in fighter-mesh.js. fleet.js calls fighter() like the builders of the
// other units, and poseFighter() on every step.
const TOP=0x5b6165,SIDE=0x82888b,BELOW=0x989da0,RADOME=0x6f7579,CAP=0x17617a
const STEEL=0x57524d,SOOT=0x0c0e10,SEAM=0x4a5359,TINT=0x2b353b,DART=0xd9dbd6,BAND=0xb98a1e
const RED=0xff2a20,GREEN=0x2dff86,CLEAR=0xfff1da
const HALF_HEIGHT=2.44,X=vec(1,0,0),NONE=vec(),ALONG=rot(Math.PI*.5)
const sides=[1,-1]
// Enough of the shape for a clean shadow.
const casters=['jetNose','jetTop','jetSides','jetUnder','jetPods','jetTailTop','jetTailTopL','jetFlapTop','jetFlapTopL','jetRudder']

// Where the missiles hang, measured from the centre of the unit, in the order
// in which they leave: the outer pair first, one side after the other.
export const RAILS=[[-3.99,2.92],[3.99,2.92],[-3.05,2.3],[3.05,2.3]].map(([x,z])=>vec(x,1.8-HALF_HEIGHT,z))
// The end of the nozzle and the wing tips, from the centre of the unit.
const centred=([x,y,z])=>vec(x,y-HALF_HEIGHT,z)
export const NOZZLE=centred(marks.nozzle)
export const TIPS=[-1,1].map(side=>centred([side*marks.tip[0],marks.tip[1],marks.tip[2]]))
export const ROOTS=[-1,1].map(side=>centred([side*.95,2.5,along(7)]))
export const LIGHTS=[[-4.86,2.25,along(9.62),RED],[4.86,2.25,along(9.62),GREEN],[0,2.74,along(14.02),CLEAR]]
  .map(([x,y,z,color])=>({p:centred([x,y,z]),color}))

// A part that comes and goes keeps its size aside. Nothing with no size is drawn.
const sized=a=>{a.size=a.s.clone();return a}
const show=(a,on)=>a.s.copy(on?a.size:NONE)

const dart=(make,x,y,z)=>{
  const at=(name,c,m)=>{
    const {p,s}=fighterPieces()[name].box
    return sized(make(x+p[0],y+p[1],z+p[2],...s,c,m,ID,name))
  }
  const bands=at('dartBands',BAND,M.PLAIN)
  bands.near=true
  return [at('dartBody',DART,M.PLAIN),at('dartFins',DART,M.PLAIN),bands]
}

export function fighter({u,box,hull,joint,muzzle,flash}){
  const piece=(name,c,m=M.PLAIN)=>{
    const {p,s}=fighterPieces()[name].box
    return box(...p,...s,c,m,ID,name)
  }
  const fine=(...a)=>{const made=piece(...a);made.near=true;return made}
  body(hull)
  piece('jetNose',RADOME)
  piece('jetTop',TOP)
  piece('jetFinTop',CAP)
  piece('jetSides',SIDE)
  piece('jetUnder',BELOW)
  piece('jetPods',SIDE)
  piece('jetMouth',BELOW)
  piece('jetDark',SOOT)
  piece('jetPetals',STEEL,M.METAL)
  cockpit(box,piece)
  piece('jetMarks',CAP)
  fine('jetBow',TOP)
  fine('jetSeams',SEAM)
  fine('jetProbe',0xb9bcb8,M.METAL)
  surfaces({u,joint,piece})
  u.casters=casters.map(name=>u.parts.find(a=>a.shape===name))
  u.plain=plainFighter()
  u.darts=RAILS.map(r=>{
    const stick=sized(part(r.x,r.y,r.z,.24,2.9,.24,DART,M.PLAIN,ALONG,'drum'))
    u.plain.push(stick)
    return [...dart(box,r.x,r.y+HALF_HEIGHT,r.z),stick]
  })
  // Hot metal around the flame, seen only from behind.
  u.ember=sized(box(0,marks.nozzle[1],marks.nozzle[2]-.35,.86,.04,.86,0xffa050,M.GLOW,ALONG,'barrel'))
  for(const {p,color} of LIGHTS)box(p.x,p.y+HALF_HEIGHT,p.z,.09,.08,.2,color,M.GLOW)
  flash(0,4.93,along(14.4),.05,.07,.22,RED,2)
  flash(0,1.5,along(7.4),.12,.05,.2,RED,3)
  muzzle(-.8,2.36,along(4.9))
}
// Close by, effects-jets.js draws the canopy as clear glass over the pilot.
// Farther away the same shape is a plain dark pane.
function cockpit(box,piece){
  piece('jetCanopy',TINT,M.GLASS).far=true
  const inside=(y,s,sx,sy,sz,c,shape='ball',m=M.PLAIN,q=ID)=>{box(0,y,along(s),sx,sy,sz,c,m,q,shape).near=true}
  inside(3.02,4.72,.27,.29,.31,0xb9beb9)
  inside(3,4.62,.225,.13,.17,0x15191c,'ball',M.GLASS)
  inside(2.68,4.8,.46,.44,.27,0x59614c,'trim',M.PLAIN,rot(.22))
  inside(2.84,5.06,.34,.62,.14,0x22262a,'trim',M.PLAIN,rot(.32))
  inside(2.6,3.98,.5,.2,.42,0x1b1f22,'trim',M.PLAIN,rot(.2))
  inside(2.83,4.02,.17,.24,.012,0x3c6a5c,'box',M.GLASS,rot(.5))
}
// What other bodies hit. The fuselage, then wings, tail, fin and tanks.
function body(hull){
  hull(0,2.12,-4.9,.9,1.05,5.2,20)
  hull(0,2,2.1,1.62,1.9,9.1,62)
  hull(0,2.25,2.6,6.4,.34,3.2,9)
  for(const side of sides){
    hull(side*3.9,2.25,3.1,1.9,.2,2.2,2.4)
    hull(side*1.95,2.02,6.3,1.75,.24,2,1.6)
    hull(side*1.81,1.42,1.45,.64,.9,5,4)
  }
  hull(0,3.8,6.3,.16,2.2,2,2.4,rot(-.4))
}
function surfaces({u,joint,piece}){
  const move=u.surfaces={pitch:0,roll:0,flaps:[],tails:[]}
  for(const side of sides){
    const tag=side>0?'':'L',at=p=>[side*p[0],p[1],p[2]]
    const flap=joint(...at(marks.hinge),()=>{piece('jetFlapTop'+tag,TOP);piece('jetFlapLow'+tag,BELOW)})
    // The hinge follows the swept line of three quarters of the wing.
    flap.axis=vec(1,0,side*.18).normalize()
    const tail=joint(...at(marks.pivot),()=>{piece('jetTailTop'+tag,TOP);piece('jetTailLow'+tag,BELOW)})
    tail.axis=X
    flap.side=tail.side=side
    move.flaps.push(flap)
    move.tails.push(tail)
  }
  move.rudder=joint(...marks.rudder,()=>piece('jetRudder',SIDE))
  move.rudder.axis=vec(0,1,.24).normalize()
}

// Control surfaces, flame and stores. stick.pitch above zero lifts the nose,
// stick.roll above zero banks to the right.
export function poseFighter(u,dt){
  const move=u.surfaces,ease=1-Math.exp(-dt*11)
  move.pitch+=(clamp(u.stick?.pitch||0,-1,1)-move.pitch)*ease
  move.roll+=(clamp(u.stick?.roll||0,-1,1)-move.roll)*ease
  for(const j of move.flaps)j.rotation.setFromAxisAngle(j.axis,-j.side*move.roll*.37)
  for(const j of move.tails)j.rotation.setFromAxisAngle(j.axis,-move.pitch*.4-j.side*move.roll*.12)
  move.rudder.rotation.setFromAxisAngle(move.rudder.axis,move.roll*.13)
  const gone=4-(u.stores??4),alive=!(u.hp<=0)
  u.darts.forEach((parts,k)=>{for(const a of parts)show(a,k>=gone)})
  show(u.ember,alive&&(u.burner||0)>.04)
}

// --- Missile ----------------------------------------------------------------
export function buildMissile(){
  const parts=[],make=(x,y,z,sx,sy,sz,c,m,q,shape)=>{
    const a=part(x,y,z,sx,sy,sz,c,m,q,shape)
    parts.push(a)
    return a
  }
  dart(make,0,0,0)
  const flame=sized(make(0,0,1.86,.17,.17,.74,0xffe2a8,M.GLOW,ID,'plume'))
  const m={kind:'missile',s:vec(.46,.46,3),parts,full:parts,distant:parts.filter(a=>!a.near),flame,plain:plainMissile()}
  poseMissile(m)
  return m
}
export function poseMissile(m){
  show(m.flame,!!m.burning)
}

// --- The same two in the few shapes of the simple renderer ------------------
function plainFighter(){
  const list=[],add=(x,y,z,sx,sy,sz,c,q=ID,shape='box',m=M.PLAIN)=>{
    const a=part(x,y-HALF_HEIGHT,z,sx,sy,sz,c,m,q,shape)
    list.push(a)
    return a
  }
  add(0,2.06,-5.6,.78,2.6,.78,RADOME,rot(-Math.PI*.5),'cone')
  add(0,2.1,-3.4,1,2,1.05,SIDE,ALONG,'drum')
  add(0,2.05,2.1,1.5,9.2,1.62,SIDE,ALONG,'drum')
  add(0,1.4,-.2,1.3,.7,4.6,BELOW)
  add(0,2.72,-3.1,.76,2.3,1.04,TINT,ALONG,'drum',M.GLASS)
  add(0,2.1,6.75,1.1,1,1.1,STEEL,ALONG,'drum',M.METAL)
  for(const side of sides){
    add(side*1.75,2.25,2.35,1.9,.16,3.7,TOP)
    add(side*3.6,2.25,3.05,2.2,.11,2.3,TOP)
    add(side*1.95,2.02,6.2,1.7,.09,1.7,TOP)
    add(side*1.81,1.42,1.4,.62,4.6,.62,SIDE,ALONG,'drum')
  }
  add(0,3.7,6.1,.12,2.3,1.9,TOP,rot(-.42))
  add(0,4.7,6.55,.13,.4,1.4,CAP)
  return list
}
function plainMissile(){
  return [part(0,0,0,.18,3,.18,DART,M.PLAIN,ALONG,'drum'),part(0,0,1.24,.5,.03,.4,DART),part(0,0,1.24,.03,.5,.4,DART)]
}
