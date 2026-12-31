// Machines and loose things of the harbour. Everything here is a prop: one body
// that goes flying in one piece. Long things lie along Z, their front at -Z.
import {TRUCK_BOXES} from '../truck-boxes.js'
import {ID,MAT as M,TAU,link,part,placed,rot,vec} from '../common.js'
import {cabShapes} from '../automotive-cab.js'
import {gear,steel} from './docks-models.js'
import {BOX,container,stack} from './docks-stacks.js'
import {TOP} from './docks-plan.js'

const OCHRE=0xa57f35,DARK=0x2e3437,half=TAU/4
const box=(x,y,z,w,h,d,color,mat=M.METAL,q=ID,shape='box')=>part(x,y,z,w,h,d,color,mat,q,shape)
const hull=(x,y,z,w,h,d,weight)=>({p:vec(x,y,z),s:vec(w,h,d),q:ID,weight})
const paint=a=>Object.assign(a,{cosmetic:true})

function stand(kit,kind,x,z,[w,h,d],mass,parts,{q=ID,hulls,detail,floor=TOP}={}){
  const o=kit.prop(kind,x,z,vec(w,h,d),parts,q,detail??null,floor)
  o.mass=mass
  if(hulls)o.hulls=placed(hulls,vec(0,-h*.5,0))
  return o
}

const FLAT=1.18
export function wagon(kit,x,z){
  const parts=[steel('portWagon',0,0,0,0x5b3a26)]
  const o=stand(kit,'wagon',x,z,[2.6,FLAT,13.9],18,parts,{floor:TOP+.03})
  o.hold=40
  o.floor=TOP+.03+FLAT
  return o
}
// A shunting engine: a cab between two bonnets, in the colours of the port.
export function shunter(kit,x,z){
  const parts=[steel('portShunter',0,0,0,0x7d4335)]
  for(const s of [-1,1])parts.push(box(s*.8,1.42,-4.5,.24,.24,.03,0xffe2ae,M.GLOW),paint(kit.sign('IRONSIDE',s*1.3,2.25,.55,1.9,.42,0xd8d2c2,rot(0,s*half))))
  return stand(kit,'shunter',x,z,[2.8,4.3,9.2],44,parts,{hulls:[hull(0,1.6,0,2.7,2.3,8.9,3),hull(0,3.4,.55,2.6,1.7,2.1,1)]})
}

// The tractor of a lorry uses the cab of the fuel tankers, see automotive-truck.js.
let cab=null
function tractor(color){
  cab??=cabShapes()
  const parts=[],piece=(name,color,mat,param=0)=>{
    const {p,s}=cab['truck'+name].box
    parts.push(part(p[0],p[1],p[2]+2.3,...s,color,mat,ID,'truck'+name,param))
  }
  piece('Cab',color,M.CAB)
  // Bumper and wind shield are parts of their own, because lorries can lose them.
  for(const name of ['truckBumper','truckSpoiler']){
    const {p,s}=TRUCK_BOXES[name]
    parts.push(part(p[0],p[1],p[2]+2.3,...s,color,M.CAB,ID,name))
  }
  piece('Glass',0x15232c,M.GLASS,2)
  piece('Trim',0x14171b,M.PLAIN)
  piece('Bright',0x9c9d9a,M.METAL)
  parts.push(gear('portTractor',0,0,0,DARK))
  return parts
}
const liveries=[0x8c3a2a,0x31566d,0xb4b0a4,0x45604a,0xa67a2e]
// A lorry with its trailer, and a box on top or not.
export function lorry(kit,x,z,turn=0,{loaded=true,color=null}={}){
  const {rng}=kit,q=rot(0,turn*half),ahead=vec(0,0,-7.4).applyQuaternion(q)
  const livery=color??liveries[Math.floor(rng()*liveries.length)]
  stand(kit,'lorry',x+ahead.x,z+ahead.z,[2.5,3.2,6.6],8.4,tractor(livery),{q,hulls:[hull(0,1.95,-1.9,2.4,2.4,2.4,2),hull(0,.72,0,2.2,.8,6.2,2)]}).hold=12
  return trailer(kit,x,z,turn,loaded)
}
// The bed reaches over the tractor, so only its wheels touch the ground.
export function trailer(kit,x,z,turn=0,loaded=true){
  const q=rot(0,turn*half),parts=[steel('portTrailer',0,0,0,0x59402c)]
  for(const s of [-1,1])parts.push(box(s*.94,.86,6.815,.19,.13,.01,0xc62a18,M.GLOW))
  const bed=stand(kit,'trailer',x,z,[2.5,1.32,13.4],6.2,parts,{q,hulls:[hull(0,1.23,0,2.4,.18,13.4,1),hull(0,.57,4.4,2.3,1.12,4.4,2),hull(0,.57,-3.1,1.8,1.12,.3,.3)]})
  const load=vec(0,0,.6).applyQuaternion(q)
  bed.hold=12
  if(loaded)bed.above=stack(kit,x+load.x,z+load.z,[container(kit)],1-turn%2,TOP+1.32)
  return bed
}

// Straddle carriers walk over the stacks on eight legs of wheels, twelve metres high.
export function straddler(kit,x,z,turn=0,full=true){
  const parts=[steel('portStraddler',0,0,0,OCHRE)],hulls=[]
  for(const s of [-1,1]){
    hulls.push(hull(s*2.25,1.1,0,.7,2.2,9.6,3),hull(s*2.25,11.4,0,.6,.9,9,1))
    for(const d of [-3.6,3.6])hulls.push(hull(s*2.25,6.6,d,.62,9,.72,1))
    parts.push(paint(kit.sign('IRONSIDE',s*2.57,1.68,0,4.4,.5,DARK,rot(0,s*half))))
  }
  hulls.push(hull(0,12.2,1.2,4.9,1.3,3.6,2),hull(1.5,10.1,-4.7,1.9,2,1.7,.4))
  const low=full?4.2:7.4
  parts.push(steel('portSpreader',0,low+BOX.high,0,OCHRE))
  for(const s of [-1,1])for(const d of [-1.1,1.1])parts.push(link(vec(s*.5,low+BOX.high+1.5,d),vec(s*1.6,11.2,d*1.4),.07,DARK,M.METAL))
  if(full){
    parts.push(...placed(container(kit).parts,vec(0,low+BOX.high*.5,0),rot(0,half)))
    hulls.push(hull(0,low+BOX.high*.5,0,2.44,BOX.high,12.1,2))
  }
  const o=stand(kit,'straddler',x,z,[5.2,12.9,12.2],full?74:62,parts,{q:rot(0,turn*half),hulls})
  o.hold=60
  return o
}
// A reach stacker holds a box out in front of its cab with one long arm.
export function stacker(kit,x,z,turn=0,full=false){
  const lift=full?3.4:2.2,parts=[steel(full?'portStackerHigh':'portStacker',0,0,0,0x8a4434)]
  const hulls=[hull(0,1.7,1,2.7,1.9,6.6,5),hull(0,2.9,1,1.5,1.6,1.8,.5),hull(0,lift+2.75,-5.1,11.6,.6,.8,.7)]
  if(full){
    parts.push(...placed(container(kit).parts,vec(0,lift+1.15,-5.1)))
    hulls.push(hull(0,lift+1.15,-5.1,12.1,BOX.high,2.44,2))
  }
  const o=stand(kit,'stacker',x,z,[12.1,lift+3.3,12.4],full?86:70,parts,{q:rot(0,turn*half),hulls})
  o.hold=60
  return o
}
export function forklift(kit,x,z,yaw=0,loaded=true){
  const parts=[gear('portForklift',0,0,0,OCHRE)]
  if(loaded)parts.push(...pallet(0,.22,-1.45,2))
  return stand(kit,'forklift',x,z,[1.25,2.3,3.2],2.9,parts,{q:rot(0,yaw),hulls:[hull(0,.8,.4,1.15,1.3,1.9,4),hull(0,1.1,-.9,1,2,1.3,1)]})
}

const wood=0x86694a,card=[0x9a7a52,0xb7b0a0,0x566a72,0x7d5a3a]
// One pallet with `rows` layers of goods on it.
function pallet(x,y,z,rows,kind=0){
  const out=[gear('portPallet',x,y,z,wood,M.WOOD)]
  for(let i=0;i<rows;i++)out.push(gear('portCarton',x+(i%2)*.03,y+.36+i*.44,z,card[(kind+i*(kind%2))%4],kind===2?M.PLAIN:M.WOOD))
  return out
}
export function pallets(kit,x,z,rows,kind=0,yaw=0,floor=TOP){
  const h=.15+rows*.44
  return stand(kit,'crate',x,z,[1.2,h,1],.12+rows*.16,pallet(0,0,0,rows,kind),{q:rot(0,yaw),floor})
}
export function barrels(kit,x,z,yaw=0){
  const parts=[gear('portPallet',0,0,0,wood,M.WOOD)]
  for(let i=0;i<4;i++)parts.push(gear('steelDrum',(i%2-.5)*.6,.144,(i>>1)*.6-.3,[0x35566b,0x7e3a26,0x35566b,0xa8842f][i],M.METAL,rot(0,i*1.9)))
  return stand(kit,'barrel',x,z,[1.24,1.02,1.24],.72,parts,{q:rot(0,yaw)})
}
// Cable drums lie on their side or stand on end, as tall as a man.
export function reel(kit,x,z,yaw=0){
  const parts=[gear('portReel',0,0,0,wood,M.WOOD,rot(0,yaw))]
  return stand(kit,'reel',x,z,[1.5,1.9,1.5],1.9,parts)
}
// Concrete blocks with a stripe that keep the lorries on their lane.
export function barrier(kit,x,z,turn=0){
  const parts=[gear('portBarrier',0,0,0,0xa9a59b,M.CONCRETE)]
  return stand(kit,'barrier',x,z,[.62,.86,2.4],2.1,parts,{q:rot(0,turn*half)})
}
// Fish boxes with ice, and the counters of the stalls.
export function fishBoxes(kit,x,z,yaw=0,rows=3){
  const parts=[]
  for(let i=0;i<rows;i++)parts.push(gear('portFishBox',(i%2)*.05,.005+i*.26,0,[0x4d7f93,0x9fb0b2,0xc2662f][i%3],M.PLAIN))
  parts.push(gear('portCatch',((rows-1)%2)*.05,rows*.26-.03,0,0xd9e2e4,M.PLAIN))
  return stand(kit,'crate',x,z,[.9,rows*.26+.05,.6],.05+rows*.03,parts,{q:rot(0,yaw)})
}
export function stall(kit,x,z,turn=0,color=0x39738a){
  const parts=[gear('portStall',0,0,0,color,M.PLAIN)]
  return stand(kit,'stall',x,z,[3.9,2.75,2.5],.42,parts,{q:rot(0,turn*half),hulls:[hull(0,.5,0,3.4,1,1.2,4),hull(0,2.55,.2,3.9,.2,2.5,1)]})
}
