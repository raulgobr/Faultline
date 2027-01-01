import { Vector3, Quaternion, Euler, MathUtils } from 'three'

export const vec = (x=0, y=0, z=0) => new Vector3(x,y,z)
export const quat = () => new Quaternion()
export const rot = (x=0, y=0, z=0) => new Quaternion().setFromEuler(new Euler(x,y,z,'YXZ'))
export const UP = vec(0,1,0)
export const FORWARD = vec(0,0,-1)
export const ID = quat()
export const { clamp, lerp, damp } = MathUtils
export const TAU = Math.PI * 2
export const H = 4, PITCH = 56, SIDE = 4, EDGE = SIDE * PITCH + 12
export const AMBER = 0xffac36
export const ORANGE = 0xff6123
export const CYAN = 0x55e6ff
export const VIOLET = 0xc18aff
export const TOOLS = [
  {name:'Impulse', icon:'impulse', color:AMBER, cooldown:0.54, detail:'Fire explosive bolts into walls or traffic.'},
  {name:'Arc cutter', icon:'cutter', color:0xff4a2a, cooldown:0, detail:'Cuts single legs: cranes, pylons, bridges and Goliath. Three seconds of beam, then it cools for two. It reaches 120 m.'},
  {name:'Gravity well', icon:'well', color:VIOLET, cooldown:4.8, detail:'Pulls in debris, cars and the police. A blue flash signals the final blast.'},
  {name:'Meteor strike', icon:'meteor', color:0xff8247, cooldown:6.5, detail:'Break through rooftops. Hit the same ground again to widen and deepen the crater.'},
  {name:'50 mm machine gun', icon:'auto', color:0xffca69, cooldown:.122, detail:'Hold to fire. Short bursts keep the barrel cool.'},
  {name:'Katana',icon:'katana',color:0x9de7ef,reach:3.4,cooldown:.51,detail:'Hold to cut from the right and from the left.'},
  {name:'Chainsaw',icon:'chainsaw',color:0xffb64a,reach:2.7,cooldown:.12,detail:'Hold and push the bar into what you want to cut.'},
  {name:'Axe',icon:'axe',color:0xff895d,reach:3,cooldown:.93,detail:'One heavy blow from above.'},
  {name:'Pump shotgun',icon:'shotgun',color:0xffa24d,cooldown:.85,detail:'Eighteen heavy pellets per shell. The closer the target, the worse the damage.'},
  {name:'Demolition charges',icon:'charges',color:0xff5b45,cooldown:.2,detail:'Click to stick a charge on a column. Right click sets them off in order, hold it for all at once.'}
]
// A facade panel notes in `glassEdge` which of its edges was torn, 1 to 4, or
// that only its windows are shot out.
export const SHOT_OUT = 5
export const RUN_TIME = 120
export const ARMOR_DELAY = 3.1
export function seeded(seed) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const rand = (a,b) => a + Math.random()*(b-a)
export const pick = arr => arr[Math.floor(Math.random()*arr.length)]
export const direction = () => vec(rand(-1,1),rand(-1,1),rand(-1,1)).normalize()
export const toVec = p => vec(p.x,p.y,p.z)
export const cssColor = n => '#' + n.toString(16).padStart(6,'0')
export const distanceToBox = (p,b,s) => Math.hypot(
  Math.max(Math.abs(p.x-b.x)-s.x/2,0), Math.max(Math.abs(p.y-b.y)-s.y/2,0), Math.max(Math.abs(p.z-b.z)-s.z/2,0))

// Material IDs are shared with the city shader. All gameplay distances are in meters.
export const MAT = {
  PLAIN:0, CONCRETE:1, ROAD:2, PAVING:3, WATER:4, FAR:5, METAL:6, GLOW:7, GLASS:8, TREE:9,
  FACADE:10, ROOF:16, WALL:17, MARK:18, LOUVER:19, CAB:20, TIRE:21, VENT:22,
  DEVICE:23, WIRE:24, PANEL:25, STRIPE:26, BARK:27, BRICK:28, SIGN:29, DECO:30, WOOD:32, GRASS:33,
  PERSON:37, ROOM:40, COVER:45, WOUND:48, SHOP:52
}
export function part(x,y,z,w,h,d,color,mat=0,q=ID,shape='box',param=0) {
  return {p:vec(x,y,z), s:vec(w,h,d), q, color, mat, shape, param}
}
// The two panes of a corner room share one six-by-six floor address. Longer
// buildings begin again after six bays.
// The top two bits orient the second view of a corner.
// Up to 113 buildings fit in 4096 addresses, keeping the packed material
// integers exact in float32. Beyond that number two buildings share theirs: the
// second one stands on another shore, far out of sight of the first.
const ADDRESSES=113
export function suiteAddress(b,i,j,side=false){
  const corner=(i===0||i===b.nx-1)&&(j===0||j===b.nz-1)
  const turn=!corner?0:!side?1:(i===0)===(j===0)?2:3
  return 1+(b.index||0)%ADDRESSES*36+i%6*6+j%6+4096*turn
}
export function link(a,b,width,color,mat=0,shape='rod') {
  const offset=b.clone().sub(a),center=a.clone().lerp(b,.5)
  return part(center.x,center.y,center.z,width,offset.length(),width,color,mat,quat().setFromUnitVectors(UP,offset.normalize()),shape)
}
export function placed(parts,p,q=ID) {
  return parts.map(a=>({...a,p:a.p.clone().applyQuaternion(q).add(p),q:q.clone().multiply(a.q)}))
}
export function seededChoice(rng, list) {return list[Math.floor(rng()*list.length)]}
