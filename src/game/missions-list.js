import {vec} from './common.js'
import {CENTRAL} from './world.js'
import {MISSING,absent,all,around,boat,bridges,building,crowded,ferrisWheel,openBridge,parked,station,structures,tanks,towerTarget} from './missions-targets.js'
import {blackout,board,charges,craftOf,destroy,either,kills,reach,spare} from './missions-goals.js'
import {convoy} from './missions-convoy.js'
import {AIRPORT} from './operations-airport.js'
import {COUNTRY} from './operations-country.js'
import {QUARTER} from './operations-quarter.js'

// All operations. Each belongs to a district and offers itself near its place, see
// missions.js. It is data and a few short functions:
//   id, title         the id is also the key of the medal in the career
//   district          an id of districts-list.js, null for the four bridges
//   brief             what there is to do, one line that begins with a verb
//   find(arena)       its targets, or MISSING or GONE, see missions-targets.js
//   spot(found,arena) where it offers itself, a point or a list of them. Without it the
//                     place is that of the first target that has one
//   goals(found,arena,player)  see missions-goals.js
//   reward            points for bronze. Silver pays half as much more, gold twice as much
//   few, dead         attacks for silver, 3 unless it says so, and how many people may die
//                     for gold where nobody can be let out first, see missions-medals.js
//   medal(run,arena)  optional: judges for itself, 1 to 3. `run` holds `found`, `goals`,
//                     `causes` (attacks), `escaped` and `died` (people) and `begun`.
//                     `silver` and `gold` then say what those ask for: "Silver: ..."
// None of them has a clock.
const TANKS=8
const CLOSE=30            // metres to the buildings that a falling one could reach
const CHARGES=6
const flying=craftOf('helicopter')
const FIELD={name:'Breakwater Field',x:-100,y:6,z:642}        // between its two pads
// Whoever needs a part of the game that may be missing asks here.
const needs=(thing,found)=>thing?found():MISSING
const list=found=>absent(found)?found:{list:found}
const one=found=>absent(found)?found:{target:found}
const cooling=a=>{
  const found=structures(a,{area:'power',name:/^cooling tower/i},'Cooling tower')
  return absent(found)?[]:found
}

export const MISSIONS=[
  {id:'clean',district:'central',title:'Clean cut',brief:'Fell the marked tower with six charges',
    find:a=>needs(a.charges,()=>one(crowded(a,[9,16],CLOSE,CENTRAL))),
    spot:({target:b})=>vec(b.x,b.top+5,b.z),
    goals:({target:b},a)=>[destroy([towerTarget(b,'the tower')],'Bring down the tower',1,{by:'charge'}),
      spare(around(a,b,CLOSE).map(o=>towerTarget(o)),'No other building may lose a floor','Another building was hit'),
      charges(CHARGES,a.charges.list?.length)],
    reward:2500},
  {id:'neighbor',district:'north',title:'Good neighbor',brief:'Bring down the Ferry House and spare the hospital',
    find:a=>all({hotel:building(a,'FERRY HOUSE'),hospital:building(a,'UNION HOSPITAL')}),
    goals:({hotel,hospital})=>[destroy([hotel],'Bring down the Ferry House'),spare([hospital],'Union Hospital must stay whole')],
    reward:1500},
  {id:'fort',district:'fort',title:'Out of the fort',brief:'Steal a helicopter and land it at Breakwater Field',
    find:a=>one(parked(a,['helicopter'],'fort')),
    spot:({target})=>target.places,
    goals:({target},a,player)=>[board(player,flying,'Get into the helicopter',target),
      reach(player,FIELD,'Land at Breakwater Field',{radius:90,ride:flying,landed:true})],
    // Half of its armor is silver, nearly all of it gold.
    medal({goals:[,{craft}]}){
      const left=craft?craft.hp/craft.maxHp:0
      return left>.9?3:left>.5?2:1
    },
    silver:'Silver: land it with half its armor left',gold:'Gold: land it without a scratch',reward:3500},
  {id:'convoy',district:'docks',title:'Cut the convoy',brief:'Stop three army trucks on the West Harbor Bridge',
    find:a=>needs(a.response,()=>one(openBridge(a,[1]))),
    spot:({target})=>target.far,
    goals:({target},a)=>[convoy(a,target,'Stop the trucks')],
    dead:4,reward:2500},
  {id:'tanks',district:'refinery',title:'Tank farm',brief:'Blow up eight tanks of the refinery',
    find:a=>list(tanks(a,TANKS)),
    goals:({list})=>[destroy(list,'Blow up the tanks',TANKS)],
    reward:2000},
  {id:'dark',district:'power',title:'Lights out',brief:'Cut the power or bring down a cooling tower',
    find:a=>{
      const found=one(station(a))
      return absent(found)?found:{...found,towers:cooling(a)}
    },
    spot:({target,towers})=>[target.at,...towers.map(t=>t.at)],
    goals({target,towers},a){
      const dark=Object.assign(blackout(a.power,'Blocks without power'),{targets:[target]})
      return [towers.length?either(dark,destroy(towers,'Bring down a cooling tower',1)):dark]
    },
    reward:3000},
  {id:'wheel',district:'pier',title:'Roll the wheel',brief:'Break the Ferris wheel off its axle',
    find:a=>one(ferrisWheel(a)),
    goals:({target})=>[destroy([target],'Break the Ferris wheel loose')],
    reward:2000},
  {id:'island',district:null,title:'No way in',brief:'Destroy every bridge, then stop the army at sea',
    find:a=>needs(a.response,()=>list(bridges(a,1))),
    spot:({list})=>list.map(b=>b.shore),
    goals({list:spans},a){
      const afloat=()=>(a.landings??[]).filter(o=>o.afloat)
      const craft=kills(a,'landing',1,'Sink a landing craft',add=>{for(const o of afloat())add(o.p,'Landing craft','warn')})
      craft.targets=[{near:(p,r)=>afloat().some(o=>Math.hypot(p.x-o.p.x,p.z-o.p.z)<r+6)}]
      const ship=boat(a,'freighter','Container ship')
      return [destroy(spans,'Destroy the bridges'),absent(ship)?craft:either(craft,destroy([ship],'Sink the container ship'))]
    },
    few:5,dead:8,reward:5000},
  ...AIRPORT,...COUNTRY,...QUARTER
]
export const missionOf=id=>MISSIONS.find(m=>m.id===id)
