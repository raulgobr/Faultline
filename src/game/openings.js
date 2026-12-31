// Ways into a tower and through it: glazed entrances that slide open, the
// well of the stairs in every floor, and the house over the stairs on the roof.
// A closed tower keeps the shell it was built with. Opening changes a few
// parts of four ground floor bays and the floor slabs, and nothing else.
import {H,ID,MAT as M,part,placed,rot,vec} from './common.js'
import {entrances,floorPlan} from './floor-plan.js'
import {Well,carveBox,stairHead} from './stairs.js'
import {isPane} from './window-holes.js'
import {closeLeaves} from './portal.js'
import {NORMALS,looks} from './roof-looks.js'

const frame=0x2c3438, pane=0x9db4bb, metal=0x636c6d
const quarter=a=>Math.abs(a.q.x)+Math.abs(a.q.z)<1e-6

// The bays with a street door, found once. Their parts have a collider of
// their own, so a door can open without meshing the whole front again.
export function gatesOf(b){
  if(b.gates)return b.gates
  b.gates=new Map()
  for(const door of entrances(b)){
    const tile=b.rows[0]?.tiles[door.i*b.nz+door.j],along=door.side%2?'z':'x',out=door.side%2?'x':'z'
    if(!tile)continue
    const hole={y0:b.base-.1,y1:b.base+door.height}
    hole[along+0]=door.p[along]-door.width/2
    hole[along+1]=door.p[along]+door.width/2
    const deep=door.p[out]-door.dir[out]*1.4,wide=door.p[out]+door.dir[out]*1.7
    hole[out+0]=Math.min(deep,wide)
    hole[out+1]=Math.max(deep,wide)
    // The end bays of narrow houses hold two panes, and one of them a door.
    const front=a=>isPane(a)&&Math.abs(a.p[out]-door.p[out])<.3&&Math.abs(a.p[along]-door.p[along])<.4
    b.gates.set(tile,{door,tile,hole,front,closed:null,gap:0,wide:0})
  }
  return b.gates
}

// The parts of an entrance with its passage cut free, and the two leaves.
// Notes for each of them which part of the closed bay it was made from.
function cutGate(gate){
  const {tile,hole,door}=gate,parts=[],origin=gate.origin=new Map()
  const add=(from,...made)=>{for(const a of made){origin.set(a,from);parts.push(a)}}
  const glazing=tile.parts.find(a=>a.mat===M.GLASS&&a.param===3&&
    (door.side%2?Math.abs(a.p.z-door.p.z)<.3&&Math.sign(a.p.x-tile.p.x)===door.dir.x:Math.abs(a.p.x-door.p.x)<.3&&Math.sign(a.p.z-tile.p.z)===door.dir.z))
  for(const a of tile.parts){
    if(a===glazing)continue
    const pieces=a.shape==='box'&&quarter(a)?carveBox(a,hole):null
    if(!pieces)add(a,a)
    else if(gate.front(a)){
      const shift=(door.side%2?door.p.z-a.p.z:door.p.x-a.p.x)*(door.side===0||door.side===3?1:-1)
      add(a,{...a,shape:Math.abs(shift)<.05?'gate':shift>0?'gateA':'gateB',solids:pieces})
    }else if(!a.cosmetic&&!a.detail)add(a,...pieces.map(c=>({...c,entry:'frame'})))
  }
  if(!glazing)return parts
  // Posts, transom and side lights stay. The leaves move behind the lights.
  const {s,p,q}=glazing,w=s.x,half=door.width/2,high=door.height
  // `entry` marks what the close-up of portal.js brings along.
  const post=(...a)=>({...part(...a,frame,M.METAL),entry:'frame'})
  const local=[
    post(-w/2+.04,s.y/2,0,.08,s.y,.13),post(w/2-.04,s.y/2,0,.08,s.y,.13),
    post(0,s.y-.04,0,w,.08,.13),post(0,high+.05,0,w,.1,.17),
    post(-half-.03,high/2,.03,.05,high,.07),post(half+.03,high/2,.03,.05,high,.07)
  ]
  const light=w/2-half-.1
  if(light>.2)for(const s of [-1,1])local.push(part(s*(half+.05+light/2),high/2,.03,light,high,.03,pane,M.GLASS))
  // The light in front of a door is found by this number, see ground-light.js.
  if(s.y-high>.3)local.push({...part(0,(s.y+high)/2,0,w-.1,s.y-high-.1,.03,pane,M.GLASS,ID,'box',3),entry:'frame'})
  gate.foot=vec(p.x,p.y-s.y/2,p.z)
  gate.q=q
  add(glazing,...placed(local,gate.foot,q))
  return parts
}
// The closed bay again. What happened to it while it stood open stays: windows
// without glass, torn edges, pits, and columns that were shot to pieces.
function sealed({tile,closed,origin}){
  const cut=new Set(origin.values()),left=new Map()
  for(const a of tile.parts)if(origin.has(a))left.set(origin.get(a),a)
  const whole=closed.filter(a=>left.has(a)||!cut.has(a)).map(a=>{
    const glassEdge=left.get(a)?.glassEdge
    return glassEdge===a.glassEdge||glassEdge===undefined?a:{...a,glassEdge}
  })
  return whole.concat(tile.parts.filter(a=>!origin.has(a)))
}

// One leaf, drawn around the middle of its lower edge.
const leafParts=(width,high)=>[
  part(0,high/2,0,width-.08,high-.1,.03,pane,M.GLASS),
  part(-width/2+.03,high/2,0,.06,high,.05,metal,M.METAL),part(width/2-.03,high/2,0,.06,high,.05,metal,M.METAL),
  part(0,.05,0,width,.1,.05,metal,M.METAL),part(0,high-.03,0,width,.06,.05,metal,M.METAL),
  part(0,1.05,.04,width-.1,.05,.03,0xc6bb9d,M.METAL)
]
const leaf=leafParts(.9,2.58)
const shift=vec()
// Both leaves of a gate where they are now. `put(parts,p,q)` draws one.
const spot=vec(),turned=rot(0)
export function drawLeaves(b,gate,put){
  if(!gate.foot)return
  if(closeLeaves(b,gate.gap,(parts,p,q)=>put(parts,spot.copy(p).applyQuaternion(gate.q).add(gate.foot),turned.multiplyQuaternions(gate.q,q))))return
  const half=gate.door.width/2,slide=gate.gap*(half-.06)
  for(const side of [-1,1]){
    shift.set(side*(half/2+slide),.01,-.045).applyQuaternion(gate.q).add(gate.foot)
    put(leaf,shift,gate.q)
  }
}

// A floor slab with the stairwell left out.
const EPS=.02
export function slabPieces(slab,well,p=slab.p,s=slab.s){
  if(!well)return null
  const x0=p.x-s.x/2,x1=p.x+s.x/2,z0=p.z-s.z/2,z1=p.z+s.z/2
  const hole={x0:well.x0,x1:well.x1,z0:well.z0,z1:well.z1,y0:-1e3,y1:1e3}
  if(hole.x0>=x1-EPS||hole.x1<=x0+EPS||hole.z0>=z1-EPS||hole.z1<=z0+EPS)return null
  return carveBox({...slab,p,s,q:ID},hole)
}

// The last storey with a flight of stairs. It leads onto the roof when a stair
// house stands there, and up to the top floor otherwise.
export const lastFlight=b=>floorPlan(b).storeys-(b.head?1:2)
// Every floor above a flight has a hole, also one that is a roof only since
// the storeys above it came down.
export const pierced=(b,row)=>!!b.well&&row.f<=lastFlight(b)

// The house over the stairs is built with the roof. Whatever stood in its
// room or before its door gives way. A pitched roof has no way out.
export function fitRoof(b){
  if(b.landmark||b.pitched||b.crown.some(a=>a.mat===M.MARK&&a.shape==='box'&&a.s.z>8))return
  const plan=floorPlan(b),well=new Well(plan.core)
  // A tank on legs would stand in the doorway of the narrowest houses.
  if(Math.min(b.nx,b.nz)<4&&Math.max(b.nx,b.nz)<5)b.crown=b.crown.filter(a=>!a.tankAssembly)
  const free=box=>!b.crown.some(a=>!a.cosmetic&&a.s.y>.3&&quarter(a)&&a.p.y-a.s.y/2<b.top+1.9&&carveBox(a,box))
  let reach=1.4,head
  for(;reach<9;reach+=.6){
    head=stairHead(well,b.top,reach)
    if(head.exits.some(free))break
  }
  const kept=[]
  for(const a of b.crown){
    const small=Math.max(a.s.x,a.s.y,a.s.z)<.6
    let list=[a]
    for(const room of [head.inside,head.way]){
      list=list.flatMap(c=>{
        const pieces=carveBox(c,room)
        if(!pieces)return [c]
        return quarter(c)&&c.shape==='box'&&!small?pieces:[]
      })
    }
    kept.push(...list)
  }
  head.leaf.leaf=true
  const {dir}=head.door,turn=NORMALS.findIndex(([x,z])=>Math.round(dir.x)===x&&Math.round(dir.z)===z)
  // The model of the lid has the door at its left end, that of the leaf in front.
  looks(head.parts.find(a=>a.mat===M.METAL),'stairTop',(turn+1)%4)
  looks(head.leaf,'roofDoor',turn)
  b.crown=[...kept,...head.parts,head.leaf]
  b.head=head
}

// Leaves the parts of a bay as they were built, for closing it again.
export function openTower(b){
  const plan=floorPlan(b),well=new Well(plan.core)
  b.well={...well.opening(),stairs:well}
  for(const gate of gatesOf(b).values()){
    if(!gate.tile.alive||b.rows[0]?.tiles[gate.door.i*b.nz+gate.door.j]!==gate.tile)continue
    gate.closed=gate.tile.parts
    gate.tile.parts=cutGate(gate)
  }
  const at=b.head?b.crown.indexOf(b.head.leaf):-1
  if(at>=0){
    b.crown=b.crown.filter(a=>a!==b.head.leaf)
    b.roofRevision=(b.roofRevision||0)+1
    b.head.open=true
  }
  b.gateRevision=(b.gateRevision||0)+1
}
export function closeTower(b){
  b.well=null
  for(const gate of gatesOf(b).values()){
    // A bay that has fallen out keeps what it has now.
    if(gate.closed&&gate.tile.alive)gate.tile.parts=sealed(gate)
    gate.closed=gate.origin=null
    gate.gap=gate.wide=0
  }
  if(b.head?.open){
    b.head.open=false
    const {storeys,core:{i,j}}=floorPlan(b),row=b.rows[storeys-1]
    if(row?.tiles[i*b.nz+j].alive){
      b.crown=[...b.crown,b.head.leaf]
      b.roofRevision=(b.roofRevision||0)+1
    }
  }
  b.gateRevision=(b.gateRevision||0)+1
}

// A wall panel with a doorway in it: the shapes 'gate', and for the end bays
// 'gateA' and 'gateB' with the doorway off the middle. Same faces and texture
// coordinates as a box, so every facade material works on it.
export function gateShapes(){
  const build=(width,shift)=>{
    const a=shift/width-.9/width,b=shift/width+.9/width,t=2.6/H-.5,data=[]
    const quad=(p,n,uv)=>{for(const k of [0,1,2,0,2,3])data.push(...p[k],...n,...uv(p[k]))}
    const face=(x0,x1,y0,y1)=>{
      if(x1-x0<1e-6)return
      quad([[x0,y0,.5],[x1,y0,.5],[x1,y1,.5],[x0,y1,.5]],[0,0,1],([x,y])=>[x+.5,y+.5])
      quad([[x1,y0,-.5],[x0,y0,-.5],[x0,y1,-.5],[x1,y1,-.5]],[0,0,-1],([x,y])=>[.5-x,y+.5])
    }
    face(-.5,a,-.5,.5);face(b,.5,-.5,.5);face(a,b,t,.5)
    const side=(x,sign,y0,y1)=>{
      const p=[[x,y0,.5],[x,y0,-.5],[x,y1,-.5],[x,y1,.5]]
      quad(sign>0?p:p.reverse(),[sign,0,0],([,y,z])=>[z+.5,y+.5])
    }
    side(.5,1,-.5,.5);side(-.5,-1,-.5,.5);side(a,1,-.5,t);side(b,-1,-.5,t)
    const flat=(y,sign,x0,x1)=>{
      const p=[[x0,y,.5],[x1,y,.5],[x1,y,-.5],[x0,y,-.5]]
      quad(sign>0?p:p.reverse(),[0,sign,0],([x,,z])=>[x+.5,z+.5])
    }
    flat(.5,1,-.5,.5);flat(-.5,-1,-.5,a);flat(-.5,-1,b,.5);flat(t,-1,a,b)
    return new Float32Array(data)
  }
  return {gate:build(5.2,0),gateA:build(4.84,.18),gateB:build(4.84,-.18)}
}
