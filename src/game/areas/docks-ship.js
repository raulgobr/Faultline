// The ship under the cranes of Ironside Docks: the freighter that boats.js knows,
// in the colours of a line of its own and with loose containers on deck. The quay
// ties it up like a boat at the south quay, so it can be boarded, holed and sunk,
// but it has no way in: once it is gone the berth stays empty.
import {ID,MAT as M,link,placed,rot,vec} from '../common.js'
import {PLACED,afloat,crafts,enlist,settle} from '../fleet-motion.js'
import {vesselParts} from '../vessels.js'
import {BOX,container} from './docks-stacks.js'
import {EDGE,berth} from './docks-plan.js'

const HULL=0x2f4a43,KEEL=0x6e2f22,DECK=0x5a4034,PALE=0xcfc8b6,ROPE=0x8f8064
const WATERLINE=3.6                          // metres from the water up to the street
const shades={shipKeel:KEEL,shipSide:HULL,shipDeck:DECK}

// The columns of the freighter as single containers, the outer ones with names.
function cargo(kit,column){
  const foot=column.p.y-column.s.y*.5,parts=[]
  for(let i=0;i<column.crate;i++){
    const made=placed(container(kit).parts,vec(column.p.x,foot+(i+.5)*BOX.high,column.p.z))
    // Nobody reads what faces the next column.
    parts.push(Object.assign(made[0],{crate:1,solid:true}),...made.slice(1).filter(a=>Math.abs(a.p.z)>4.9).map(a=>Object.assign(a,{shell:true})))
  }
  return parts
}
// From the ship to the bollards of the quay, which stand on its port side.
function lines(kit){
  const shore=kit.city.fixed.filter(a=>a.shape==='drum'&&a.s.x===.62&&Math.abs(a.p.x-EDGE+2.3)<.2),out=[]
  for(const [x,side,to] of [[37,4.4,52],[-41,5.4,-54],[19,6.9,4],[-27,6.9,-8]]){
    const post=shore.reduce((a,b)=>!a||Math.abs(berth.z-b.p.z-to)<Math.abs(berth.z-a.p.z-to)?b:a,null)
    if(!post)continue
    const from=vec(x,4.6,-side),end=vec(berth.z-post.p.z,post.p.y+WATERLINE,post.p.x-berth.x),sag=from.clone().lerp(end,.5).add(vec(0,-.35))
    out.push(link(from,sag,.12,ROPE,M.METAL,'rod'),link(sag,end,.12,ROPE,M.METAL,'rod'))
  }
  // The gangway beside the deckhouse. Like the lines it stays when the ship leaves.
  const way=link(vec(-24.5,4.9,-6.4),vec(-24.5,WATERLINE+.36,-9.9),1,0x8b8f8d,M.VENT,'box')
  way.s.z=.12
  out.push(way)
  for(const a of out){
    a.rope=true
    a.box=vec(.5,.5,.5)
  }
  return out
}
export function layShip(kit){
  const parts=vesselParts({kind:'freighter',yaw:0}).filter(a=>!a.rope).flatMap(a=>{
    if(a.crate)return cargo(kit,a)
    if(a.shell)a.color=shades[a.shape]??a.color
    return [a]
  })
  for(const s of [-1,1])parts.push(Object.assign(kit.sign('MERROWLINE',-10.5,2.45,s*7.03,27,2.3,PALE,s<0?rot(0,Math.PI):ID),{shell:true}))
  parts.push(...lines(kit))
  for(const a of parts)if(a.mat===M.FAR)a.coverage=PLACED
  ;(kit.city.berthed??=[]).push({craft:'freighter',parts,berth:{...berth,yaw:Math.PI/2,from:berth.x,lane:berth.z,time:1}})
}

// Puts the ships of the plan into the water, once the fleet is there. Only a boat
// on a course is drawn by the graphics card, this one is `loose` from the start.
export function createBerths(arena){
  for(const {craft,parts,berth} of arena.city.berthed??[]){
    const make=crafts[craft],ship=Object.assign(afloat({craft,parts,size:make.size,beat:1.7}),{
      index:arena.boats.length,mass:make.mass,hp:make.hp,maxHp:make.hp,radius:make.size[0]*.5+3,clock:berth.time,way:1,pace:0,
      engine:true,afloat:true,loose:true,broken:false,gone:false,unpaid:false,scare:0,rush:1,free:null,moored:true,lookout:0,
      giveWay:false,yaw:berth.yaw})
    // Whoever has no course is not replaced, see relieve() in fleet-motion.js.
    Object.defineProperty(ship,'course',{get:()=>ship.gone?null:berth})
    ship.p.set(berth.x,ship.p.y,berth.z)
    settle(ship,arena.time)
    arena.boats.push(ship)
    arena.physics.attach(ship,true)
    enlist(arena,ship)
  }
  return null
}
