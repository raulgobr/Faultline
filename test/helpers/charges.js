import {Arena} from '../../src/game/arena.js'
import {Physics,stepSize} from '../../src/game/physics.js'
import {createSystems,hearSystems} from '../../src/game/systems.js'
import {TOOLS,vec} from '../../src/game/common.js'
import {SLOT} from '../../src/game/charges.js'

await Physics.ready()
export const dt=stepSize

// A city with a player who has the charges in hand. `heard` keeps what the
// city reports of them.
export function demolition({perks=null,areas=false}={}){
  const heard=[],player={weapon:SLOT,craft:null,eye:vec(0,1.67,20),dir:vec(0,0,-1),velocity:vec()}
  const arena=new Arena('free',(kind,p,size,dir,obj)=>{
    if(/^charge/.test(kind))heard.push({kind,p:p.clone(),size,at:arena.time,obj})
    if(arena?.listeners)hearSystems(arena,kind,p,size,dir,obj)
  },false,{areas})
  createSystems(arena,player)
  if(perks)arena.perks=perks
  const {charges}=arena
  const live=(steps,each=null,fire=false)=>{
    for(let i=0;i<steps;i++){
      arena.step(dt,{origin:player.eye,dir:player.dir,weapon:player.weapon,fire,rate:1})
      if(each?.(i)===false)return
    }
  }
  // One click from `eye` at `at`, with whatever tool is in hand.
  const click=(eye,at)=>{
    player.eye.copy(eye)
    player.dir.subVectors(at,eye).normalize()
    live(1,null,true)
    live(Math.ceil(TOOLS[player.weapon].cooldown/dt)+1)
    // The list is in the order in which they go off.
    return charges.list.reduce((last,c)=>!last||c.n>last.n?c:last,undefined)
  }
  return {arena,charges,player,heard,live,click}
}
// Charges by hand on bays of a storey, from the middle of the street side.
export function lay({charges,click},b,cells,f=0){
  return cells.map(([i,j])=>{
    const tile=b.rows[f].tiles[i*b.nz+j],post=tile.parts.find(a=>a.pillar&&!a.cutFrom)
    const at=post?.p.clone()??tile.p.clone()
    at.y=b.base+f*4+1.4
    const inner=tile.strength===2,out=inner?vec(1.4,0,.2):vec(Math.sign(Math.round((tile.p.x-b.x)*2/b.w-.0)),0,0)
    if(!inner&&!out.x)out.set(0,0,Math.sign(tile.p.z-b.z))
    const eye=inner?at.clone().add(out):at.clone().addScaledVector(out,2.6)
    const before=charges.list.length,c=click(eye,at)
    if(charges.list.length!==before+1)throw Error(`no charge on bay ${i},${j}`)
    return c
  })
}
export const inner=b=>({west:[[1,1],[1,b.nz-2]],east:[[b.nx-2,1],[b.nx-2,b.nz-2]],south:[[1,b.nz-2],[b.nx-2,b.nz-2]],north:[[1,1],[b.nx-2,1]]})
