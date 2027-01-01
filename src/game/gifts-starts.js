import {clamp,vec} from './common.js'
import {CENTRAL,landAt} from './world.js'
import {destination,relocate} from './navigation.js'
import {NEEDLE} from './areas/meridian-models.js'

// Where a run may begin besides the plaza, each the gift of a district, see gifts.js:
//   spot(arena)  a place as navigation.js gives it, or null
//   look         what the player sees first
//   tool         what he has in hand, a number in TOOLS
const CHARGES=9
const CITY={x:0,y:20,z:0}
const FIRST={x:84,y:20,z:28}         // the first target, see first-target.js
const APART=70                       // metres to it: a roof right beside it may fall with it
const ROOFS=[30,120],TRIES=8         // metres of a roof with a view, and how many are looked at
const STEEP=1.2
const EYE=1.735                      // metres above the floor, as in navigation.js
const DECK=11.2                      // metres from the middle of the Needle, between benches and telescopes
const down=vec(0,-1,0)

// Another one in every run.
function roof(arena){
  const list=arena.city.towers.filter(b=>b.rows.length&&b.top>ROOFS[0]&&b.top<ROOFS[1]&&landAt(b.x,b.z)===CENTRAL&&
    Math.hypot(b.x-FIRST.x,b.z-FIRST.z)>APART)
  for(let i=0;i<TRIES&&list.length;i++){
    const [b]=list.splice(Math.floor(Math.random()*list.length),1),spot=destination(arena,b.x,b.z,'roof')
    if(spot?.mode==='roof')return spot
  }
  return null
}
// On the side of the deck that looks at the city.
function deck(arena){
  const needle=arena.structures?.list.find(s=>s.def?.role==='needle')
  if(!needle)return null
  const p=vec(needle.p.x-DECK,needle.p.y+NEEDLE.pod+3.4,needle.p.z),hit=arena.physics.ray(p,down,4,null,true)
  return hit?{p:p.setY(hit.p.y+EYE),mode:'roof'}:null
}
const street=(x,z)=>arena=>destination(arena,x,z,'street')

export const STARTS=[
  {id:'plaza',name:'Fountain Plaza'},
  {id:'central',name:'Island roof',spot:roof,look:FIRST},
  {id:'north',name:'Northbank, charges in hand',spot:street(-40,-504),look:{x:-66,y:3,z:-480},tool:CHARGES},
  {id:'hills',name:'Quiet street in Fernhill',spot:street(-250,-900),look:{x:-150,y:3,z:-910}},
  {id:'highmoor',name:'Highmoor summit',spot:street(-60,-1929),look:CITY},
  {id:'meridian',name:'Deck of the Needle',spot:deck,look:CITY}
]
export function beginAt(arena,player,{spot,look:{x,y,z},tool}){
  const target=spot(arena)
  if(!target||!relocate(arena,player,target))return false
  const dx=x-player.eye.x,dy=y-player.eye.y,dz=z-player.eye.z
  player.yaw=Math.atan2(-dx,-dz)
  player.pitch=clamp(Math.atan2(dy,Math.hypot(dx,dz)),-STEEP,STEEP)
  player.orient()
  if(tool!==undefined)player.weapon=tool
  return true
}
