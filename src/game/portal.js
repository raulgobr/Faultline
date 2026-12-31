import {H,MAT as M,ID,part,rot,vec} from './common.js'
import {closeUps,loaded} from './close-ups.js'
import {entrances} from './floor-plan.js'
import {RIGHT_HALF,closeEntrance} from './close-bays.js'

// The street doors of the towers near the player: a front of bronze, steel or
// wood with a canopy, lamps, a door station and a house number, and leaves that
// swing or slide. Models: tools/models/lobby*.mjs, in the frame of the doorway.
// What one can hit, break and walk through are still the plain parts that
// makeTower() and cutGate() note in `entry`:
//   front   the closed glazing with its post and handles
//   frame   posts and transom of the open doorway
//   canopy  roof and board, strip its line of light
const BRASS=0xb58d4c, STEEL=0xb9bdc0, PANE=0x9db4bb
const LOOKS={
  Deco:{wall:0x3f352c,board:0x2b2622,metal:BRASS,swing:1,number:[2.4,2.24,.25],panes:[.5,.4,2.13]},
  Modern:{wall:0xc9c3b6,board:0x26323a,metal:STEEL,swing:0,number:[2.44,2.5,.247],panes:[.78,.14,2.49]},
  House:{wall:0x24372e,board:0x27443a,metal:BRASS,swing:1,number:[2.4,2.96,.252],panes:[.66,.99,2.41]}
}
// Doors and awnings of the old houses, in paint and in cloth.
const PAINTS=[[0x24372e,0x27443a],[0x5a1f1c,0x6d2623],[0x1f2f47,0x233a5c],[0x1b1b1c,0x2b2b2d],[0x4a2f1b,0x6a4a22]]
const LEAF=.9,HEAD=2.6,GLAZING=.24    // the glazed front stands so far before the wall
const WIDE_OPEN=1.42                  // how far a leaf swings in, in radians
const DIGIT=.13                       // from one digit to the next, metres

export const lookOf=b=>b.residential?'House':b.style===2||b.style===4?'Deco':'Modern'
// The simple renderer has no baked models and empties the list of close-ups.
const drawn=shape=>closeUps.size>0&&loaded.names.has(shape)
const ready=name=>drawn('portal'+name)
const paintOf=b=>PAINTS[(b.index*7+3)%PAINTS.length]
const wallOf=(b,name)=>name==='House'?paintOf(b)[0]:LOOKS[name].wall
export const houseNumber=b=>String(12+(b.index*2*13)%880)

const pane=(x,y,z,w,h)=>part(x,y,z,w,h,.014,PANE,M.GLASS)
// The leaves are drawn around the middle of their lower edge: [left, right].
const leaves=new Map()
function leavesOf(name,color){
  const key=name+color
  if(!leaves.has(key)){
    const [w,low,high]=LOOKS[name].panes
    leaves.set(key,['leafLeft','leafRight'].map(shape=>[
      part(0,0,0,1,1,1,color,M.METAL,ID,shape+name),pane(0,(low+high)/2,0,w,high-low)]))
  }
  return leaves.get(key)
}
// Both leaves for a door that stands open by `gap`, from 0 to 1. put(parts,p,q)
// gets their place, measured from the foot of the glazed front.
const spot=vec(),turned=rot(0),LIFT=vec(0,-H/2,GLAZING)
export function closeLeaves(b,gap,put){
  const name=lookOf(b)
  if(!ready(name))return false
  const pair=leavesOf(name,wallOf(b,name)),{swing}=LOOKS[name]
  for(const [k,side] of [-1,1].entries()){
    const angle=swing*gap*WIDE_OPEN,edge=LEAF-.012*swing
    // It turns about its outer edge, or runs behind the light beside it.
    if(swing)spot.set(side*(edge-LEAF/2*Math.cos(angle)),.012,-.045-LEAF/2*Math.sin(angle))
    else spot.set(side*(LEAF/2+gap*(LEAF-.06)),.012,-.045)
    turned.set(0,Math.sin(-side*angle/2),0,Math.cos(-side*angle/2))
    put(pair[k],spot,turned)
  }
  return true
}

function number(b,look){
  const [x,y,z]=look.number,digits=[...houseNumber(b)]
  return digits.map((d,i)=>part(x+(i-(digits.length-1)/2)*DIGIT,y-2,z,1,1,1,look.metal,M.METAL,ID,'houseDigit'+d))
}
// The lights beside and above the door. An open doorway has the lower ones.
const lights=open=>[pane(0,3.03-2,.24,3.2,.66),...open?[]:[-1,1].map(s=>pane(s*1.28,HEAD/2+.1-2,.27,.64,HEAD-.2))]

// How far a part stands beside the middle of its bay.
const beside=({p,normal:[x,z]},a)=>Math.abs((a.p.x-p.x)*z-(a.p.z-p.z)*x)

// The parts of a bay with a street door, in place of the usual ones, or null.
// Houses of other builders have no `entry` marks and keep their own fronts.
export function doorway(site){
  const {b,usual,pane:wall}=site,name=lookOf(b),look=LOOKS[name]
  const glazed=usual.some(a=>a.mat===M.GLASS&&a.param===3),own=usual.some(a=>a.entry&&a.entry!=='frame')
  if(!glazed||!own||!ready(name))return null
  const open=wall.shape&&wall.shape!=='box',old=name==='House',out=[]
  let roof=false
  for(const a of usual){
    // The portal is the wall of the bay. What its glass shows is a painted hall
    // on the flat panel, until the real one is there: streetHall() of the shader.
    if(a===wall)out.push({...a,shape:'box',glassEdge:RIGHT_HALF})
    else if(a.entry==='canopy')roof=true
    else if(a.entry==='front'||a.entry==='frame'||a.entry==='strip'&&old)continue
    else if(!(a.pillar&&beside(site,a)<.12))out.push(a)
  }
  const at=(shape,color,mat)=>part(0,-2,0,1,1,1,color,mat,ID,shape+name)
  const parts=[at('portal',wallOf(b,name),M.CONCRETE),...number(b,look),...lights(open)]
  if(roof)parts.push(at('canopy',old?paintOf(b)[1]:look.board,old?M.PLAIN:M.METAL))
  if(!open)closeLeaves(b,0,(leaf,p)=>parts.push(...leaf.map(a=>({...a,p:a.p.clone().add(p).add(LIFT)}))))
  out.push(...site.place(parts))
  return out
}
// Two of three lots of an office tower are its lobby and the others are shops,
// as facade-street.js paints them.
const isLobby=({b,pane:wall})=>!b.residential&&Math.floor((wall.suite%4096-1)/36)%3!==0
// The lobby has a revolving door in the bay beside the street door.
export function revolvingDoor(site){
  const {b,usual,pane:wall,side,n,at}=site,name=lookOf(b),shape='revolving'+name
  if(!drawn(shape)||n<4||wall.shape&&wall.shape!=='box'||!isLobby(site))return null
  const door=entrances(b).find(d=>d.side===side)
  if(!door)return null
  const from=[door.i,b.nz-1-door.j,b.nx-1-door.i,door.j][side]
  if(at!==(from+1<n-1?from+1:from-1))return null
  return [...usual.filter(a=>!(a.pillar&&beside(site,a)<.12)),...site.place([part(0,-2,0,1,1,1,LOOKS[name].board,M.METAL,ID,shape)])]
}
export const streetDoors=site=>doorway(site)??revolvingDoor(site)
closeEntrance(streetDoors)
