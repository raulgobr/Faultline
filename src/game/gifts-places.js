import {vec} from './common.js'
import {areaAt} from './world.js'
import {rupture} from './petrol.js'
import {BOX} from './areas/docks-stacks.js'

// The gifts that have a place in the city or change something that stands in it, for
// gifts.js. Each one is given once, in a step of its own.
const MORE_CHARGES=3
const ONE_IN=12
const NEAR=70,FAR=260                // metres from which a container and an aircraft are pointed at
const OPENED=120                     // metres to whoever gets what was in a container
const SLOW=8                         // m/s up to which an aircraft counts as parked
const SOON=.35                       // seconds until the tanks below a pump go up
const AIRPORT=new Set(['airport','concourse','cargo','airfield'])
// The jet stands at the end of the taxiway that no airliner uses, with a kilometre ahead.
const PADS={
  fort:{kind:'helicopter',x:28,z:93.4,yaw:Math.PI/2,paint:'captured',text:'Your helicopter'},
  concourse:{kind:'helicopter',x:914,z:634,yaw:0,paint:'civil',text:'Your helicopter'},
  airfield:{kind:'jet',x:-885,z:1204,yaw:-Math.PI/2,text:'Your F-16'}
}

function park(gifts,id){
  const {text,...pad}=PADS[id],obj=gifts.arena.hangar?.add(pad)
  if(obj)gifts.place(obj.p,text,FAR,obj)
}

// ---- containers ----
// What lies in this one is his as soon as it breaks loose, see single() in areas/docks-stacks.js.
function hide(gifts,{stack,tier},text,open){
  const {p,s,tiers}=stack,at=vec(p.x,p.y-s.y*.5+(tier+.5)*BOX.high,p.z),place=gifts.place(at,text,NEAR)
  tiers[tier].gift=()=>{
    if(place.gone)return
    place.gone=true
    if(gifts.player.eye.distanceTo(at)<OPENED)open(at)
  }
}
const containers=({arena},id)=>(arena.city.stacks??[]).filter(o=>areaAt(o.p.x,o.p.z)?.id===id)
  .flatMap(stack=>stack.tiers.map((_,tier)=>({stack,tier})))
// Whether he had any use for it. One blast may open two of them.
function mend({response}){
  const spent=response?.hp<100
  if(spent)response.hp=100
  return spent
}
function armor(gifts){
  const list=containers(gifts,'docks')
  for(let i=Math.floor(Math.random()*ONE_IN);i<list.length;i+=ONE_IN)hide(gifts,list[i],'Armor',p=>{
    if(mend(gifts.arena))gifts.tell(p,'Armor full','It was in the container')
  })
}
function supplies(gifts){
  const {arena,player}=gifts,list=containers(gifts,'cargo')
  if(list.length)hide(gifts,list[Math.floor(Math.random()*list.length)],'Supplies',p=>{
    mend(arena)
    arena.heat=arena.overheat=0
    arena.cooldowns.fill(0)
    if(player.slowMost>0)player.slowLeft=player.slowMost
    gifts.tell(p,'Supplies','Armor full, tools cold, slow motion full')
  })
}

// ---- what happens by itself ----
// Whoever sets down at the airport gets a whole machine with full racks, once per landing.
export function service(gifts){
  const {arena,player:{craft}}=gifts,{flight}=craft??{},down=!!craft?.wings&&(craft.wings==='jet'?flight.ground:flight.down)
  if(!down)gifts.served=false
  if(!down||gifts.served||craft.v.length()>SLOW||!gifts.has('airport'))return
  const {p}=craft.obj,spent=craft.weapons.filter(w=>w.left<w.count)
  if(!AIRPORT.has(areaAt(p.x,p.z)?.id)||craft.hp>=craft.maxHp&&!spent.length)return
  gifts.served=true
  craft.hp=craft.maxHp
  for(const w of spent)Object.assign(w,{left:w.count,fill:0,wait:0})
  Object.assign(craft.flares,{ready:1,wait:0})
  gifts.tell(p,'Rearmed and repaired','Ready to take off')
}
// A pump that burns does not burn for long.
export function lightPump(arena,station){
  if(!arena.unpaid)rupture(arena,station,SOON)
}

export const HANDOUTS=[
  {id:'fort',give:gifts=>park(gifts,'fort')},
  {id:'quarry',give({arena:{charges}}){if(charges)charges.extra=(charges.extra??0)+MORE_CHARGES}},
  {id:'pier',give({arena:{rides}}){if(rides?.wheel)rides.wheel.frail=true}},
  {id:'docks',give:armor},
  {id:'cargo',give:supplies},
  {id:'concourse',give:gifts=>park(gifts,'concourse')},
  {id:'airfield',give:gifts=>park(gifts,'airfield')}
]
