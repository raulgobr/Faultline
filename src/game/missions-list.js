import {difficultyOf} from './difficulty.js'
import {CENTRAL} from './world.js'
import {GONE,MISSING,absent,all,around,boat,bridges,building,crowded,ferrisWheel,openBridge,parked,station,structure,tanks,towerTarget} from './missions-targets.js'
import {blackout,board,chain,charges,craftOf,destroy,happens,harmless,hunt,kills,last,reach,spare,stars,unbroken} from './missions-goals.js'
import {convoy} from './missions-convoy.js'
import {pass,rings} from './missions-gates.js'
import {AIRPORT} from './operations-airport.js'
import {COUNTRY} from './operations-country.js'
import {QUARTER} from './operations-quarter.js'

// All missions. A mission is data and three short functions:
//   id, title, text   what the player reads, one or two plain sentences
//   brief             what there is to do in 48 characters, for the news at its start
//   place             where it is, for the list
//   find(arena)       its targets, or MISSING or GONE, see missions-targets.js
//   scene(found)      where the player starts: {x,y,z,mode,look}
//   goals(found,arena,player)  see missions-goals.js
//   stars, tools, onFoot       see missions-terms.js
//   time              seconds. `late:'won'` when holding out is enough
//   medals            {silver,gold}: seconds at most, or with `by` at least so many
//   reward            points for a bronze medal, half as much more for each better one
const CHARGE=9,BLADES=[5,6,7]
const TANKS=8
const BYSTANDERS=2        // people who may run into the blade
const CLOSE=30            // metres to the buildings that a falling one could reach
const flying=craftOf('helicopter'),sailing=craftOf('motorboat','launch','tug','cutter','ferry','freighter')
const facing=(target,dx,dz,y=26)=>({x:target.at.x+dx,y,z:target.at.z+dz,look:{x:target.at.x,y:target.at.y*.5,z:target.at.z}})
// Whoever starts something at a place that a strand of the city may lack asks here.
const needs=(thing,found)=>thing?found():MISSING
const list=found=>absent(found)?found:{list:found}
const one=found=>absent(found)?found:{target:found}
const ring=(x,y,z,r)=>({x,y,z,r})

// North through the city and over the bridge, between hotel and hospital, across the water and back over the
// other bridge. A test keeps it clear of whatever is built there.
export const FLIGHT=[ring(0,30,140),ring(0,26,28),ring(0,30,-112),ring(56,30,-112),ring(56,15,-292,6.4),ring(56,15,-406,6.4),
  ring(56,28,-560),ring(196,22,-560),ring(244,28,-560),ring(340,40,-420),ring(430,44,-250),ring(530,38,-124),ring(504,22,-56),
  ring(406,15,-56,6.4),ring(292,15,-56,6.4),ring(168,28,-56),ring(0,28,-56),ring(0,26,56)]
export const SLALOM=[ring(-60,-1,268),ring(-150,-1,300),ring(-230,-1,268),ring(-300,-1,320),ring(-340,-1,240),ring(-290,-1,160),
  ring(-350,-1,110),ring(-400,-1,200),ring(-350,-1,330),ring(-230,-1,340),ring(-90,-1,290)].map(p=>({...p,r:9}))

export const MISSIONS=[
  {id:'neighbor',title:'Good neighbor',place:'Northbank',
    brief:'Bring down the Ferry House, spare the hospital',
    text:'Bring down the Ferry House hotel. Union Hospital right next to it must not lose a single floor.',
    find:a=>all({hotel:building(a,'FERRY HOUSE'),hospital:building(a,'UNION HOSPITAL')}),
    scene:({hotel})=>facing(hotel,-46,34),
    goals:({hotel,hospital})=>[destroy([hotel],'Bring down the Ferry House'),spare([hospital],'Union Hospital must stay whole')],
    time:240,medals:{silver:100,gold:45},reward:1500},
  {id:'convoy',title:'Cut the convoy',place:'West Harbor Bridge',
    brief:'Stop the army trucks before they reach the city',
    text:'Three army trucks and their escort are coming over the bridge. Stop every truck before it reaches the city.',
    find:a=>needs(a.response,()=>one(openBridge(a))),
    scene:({target:{at}})=>Math.abs(at.x)>Math.abs(at.z)?{x:at.x*.62,y:26,z:at.z+24,look:{x:at.x*1.3,y:0,z:at.z}}:
      {x:at.x+24,y:26,z:at.z*.62,look:{x:at.x,y:0,z:at.z*1.3}},
    goals:({target},a)=>[convoy(a,target,'Stop the trucks')],
    stars:3,time:240,late:'won',medals:{silver:60,gold:45},reward:2500},
  {id:'siege',title:'Five minutes at six stars',place:'Anywhere',
    brief:'Stay alive, your armor must not break',
    text:'The whole army is after you. Stay alive for five minutes without your armor breaking. More medals for more losses on their side.',
    find:a=>needs(a.response,()=>({})),
    scene:()=>({x:3,y:66,z:96,look:{x:40,y:20,z:-60}}),
    goals:(_,a,player)=>[last(player,300,'Stay alive'),unbroken()],
    stars:6,medals:{by:'enemies',silver:8,gold:16},reward:5000},
  {id:'clean',title:'Clean cut',place:'Breakwater',
    brief:'One tower, six charges, no other building hurt',
    text:'Demolition by the book: bring down the marked tower with six charges at most. None of the buildings around it may lose a floor.',
    find:a=>needs(a.charges,()=>one(crowded(a,[9,16],CLOSE,CENTRAL))),
    scene:({target:b})=>({x:b.x+b.w*.5+9,z:b.z+b.d*.5+9,mode:'street',look:{x:b.x,y:6,z:b.z}}),
    goals:({target:b},a)=>[destroy([towerTarget(b,'The tower')],'Bring down the tower'),
      spare(around(a,b,CLOSE).map(o=>towerTarget(o)),'No other building may lose a floor','Another building was hit'),
      charges(6)],
    stars:0,tools:[CHARGE],onFoot:true,time:300,medals:{silver:120,gold:60},reward:2500},
  {id:'tanks',title:'Tank farm',place:'Cinder Point',
    brief:'Blow up the tanks of the refinery',
    text:'Set the storage tanks of the refinery on fire and let them take each other along.',
    find:a=>list(tanks(a,TANKS)),
    scene:({list:[t]})=>facing(t,-70,58,30),
    goals:({list})=>[destroy(list,'Blow up the tanks',TANKS)],
    time:240,medals:{silver:90,gold:40},reward:2000},
  {id:'freighter',title:'Heavy cargo',place:'South Quay',
    brief:'Sink the container ship at the south quay',
    text:'The container ship at the south quay must not sail again. Send it to the bottom.',
    find:a=>one(boat(a,'freighter','Container ship')),
    scene:({target})=>facing(target,40,74,22),
    goals:({target})=>[destroy([target],'Sink the container ship')],
    time:240,medals:{silver:100,gold:50},reward:2000},
  {id:'train',title:'End of the line',place:'Loop Line',
    brief:'Make a train of the elevated line derail',
    text:'Make a train of the elevated line leave its track. How is up to you.',
    find:a=>needs(a.train?.trains?.length,()=>one(a.train.trains.find(t=>!t.derailed)??GONE)),
    scene:({target:{p}})=>({x:p.x+30,y:26,z:p.z+30,look:p}),
    // The coaster of Brightwater Pier leaves its track with the same event, and no car.
    goals:(_,a)=>[happens('trainDerail','Derail a train',{of:car=>!!car,marks:add=>{
      for(const t of a.train.trains)if(!t.derailed)add(t.p,t.name,'warn')
    }})],
    time:240,medals:{silver:90,gold:40},reward:2000},
  {id:'dark',title:'Lights out',place:'Dynamo Flats',
    brief:'Cut the power, but spare the reactor domes',
    text:'Turn off the whole city. Its current comes from the nuclear power station: take away the turbine halls or the switchyard, and spare the domes.',
    find:a=>one(station(a)),
    scene:({target})=>facing(target,-90,74,34),
    goals:(_,a)=>[blackout(a.power,'Blocks without power')],
    time:300,medals:{silver:120,gold:60},reward:3000},
  {id:'fort',title:'Out of the fort',place:'Fort Calder',
    brief:'Steal a helicopter, fly it to Breakwater Field',
    text:'Take a helicopter from the army base and fly it to Breakwater Field. Everybody there will object.',
    find:a=>one(parked(a,['helicopter'],'fort')),
    scene:({target:{at}})=>({x:at.x+16,z:at.z+22,mode:'street',look:at}),
    goals:({target},a,player)=>[board(player,flying,'Get into the helicopter',target),
      reach(player,{name:'Breakwater Field',x:0,y:20,z:616},'Fly to Breakwater Field',{radius:90,ride:flying})],
    stars:5,time:300,medals:{silver:130,gold:80},reward:3500},
  {id:'aces',title:'Two aces',place:'Over the harbor',
    brief:'Shoot down two F-16s',
    text:'Six stars bring the F-16s. Shoot down two of them.',
    // Of those that stood at the fort none comes any more once they have burned there, and
    // on Easy that is all of them, see lifelines.js.
    find:a=>needs(a.response?.lines,()=>a.response.lines.left('fighter',difficultyOf(a.difficulty).fighter)?{}:GONE),
    scene:()=>({x:3,y:66,z:96,look:{x:-60,y:90,z:-40}}),
    goals:(_,a)=>[kills(a,'fighter',2,'F-16s shot down')],
    stars:6,time:420,medals:{silver:200,gold:110},reward:3500},
  {id:'wheel',title:'Roll the wheel',place:'Brightwater Pier',
    brief:'Break the Ferris wheel off its axle',
    text:'Knock a leg of the Ferris wheel away, so that it leaves its axle and goes for a walk.',
    find:a=>one(ferrisWheel(a)),
    scene:({target})=>({...facing(target,-56,46,24),look:target.at}),
    goals:({target})=>[destroy([target],'Break the Ferris wheel loose')],
    time:240,medals:{silver:90,gold:40},reward:2000},
  // It has a card and a marker of its own, see boss.js.
  {id:'walker',title:'The seventh star',place:'Anywhere',
    brief:'Goliath is coming: bring it down',
    text:'They have built something for people like you. It walks, it is taller than a house and it knows where you are. Bring it down.',
    find:a=>needs(a.boss,()=>a.boss.alive||a.boss.state==='away'?{}:GONE),
    scene:()=>({x:3,y:66,z:96,look:{x:0,y:20,z:-60}}),
    goals:(_,a)=>[hunt(a,a.boss)],
    stars:7,time:900,medals:{silver:420,gold:240},reward:8000},
  {id:'cooling',title:'Cooling off',place:'Dynamo Flats',
    brief:'Bring down one of the three cooling towers',
    text:'Bring down one of the three cooling towers of the nuclear power station. The reactors can do with two.',
    find:a=>one(structure(a,{area:'power',name:/cooling/i},'Cooling tower')),
    scene:({target})=>facing(target,-80,62,30),
    goals:({target})=>[destroy([target],'Bring down the cooling tower')],
    time:240,medals:{silver:90,gold:40},reward:2000},
  {id:'island',title:'No way in',place:'All bridges',
    brief:'Destroy every bridge, then sink a landing craft',
    text:'Destroy every bridge of the island, so that the army has to come by boat. Then sink its first landing craft.',
    find:a=>needs(a.response,()=>list(bridges(a,1))),
    scene:({list:[b]})=>facing(b,b.at.x*-.3,b.at.z*-.3||30,40),
    goals:({list:spans},a)=>[destroy(spans,'Destroy the bridges'),
      kills(a,'landing',1,'Sink a landing craft',add=>{for(const o of a.landings??[])if(o.afloat)add(o.p,'Landing craft','warn')})],
    stars:4,time:720,medals:{silver:330,gold:200},reward:5000},
  {id:'rings',title:'Ring run',place:'Breakwater and Northbank',
    brief:'Fly through every ring',
    text:'Fly through every ring: down the streets, along two bridges and between hotel and hospital. The police take the day off.',
    find:()=>({}),
    scene:()=>({x:0,y:32,z:196,look:{x:0,y:30,z:0}}),
    goals:(_,a,player)=>[pass(player,rings(FLIGHT,8),'Rings')],
    stars:0,time:180,medals:{silver:90,gold:65},reward:1500},
  {id:'slalom',title:'Harbor slalom',place:'South Quay',
    brief:'Steer the motor boat through every gate',
    text:'Take the motor boat at the south quay and steer it through every gate.',
    find:a=>one(boat(a,'motorboat','Motor boat')),
    scene:({target:{at}})=>({x:at.x,z:at.z-9,mode:'street',look:{x:at.x,y:-2,z:at.z}}),
    goals:({target},a,player)=>[board(player,sailing,'Take the helm of the motor boat',target),
      pass(player,rings(SLALOM,9),'Gates',sailing)],
    stars:0,time:240,medals:{silver:130,gold:95},reward:1500},
  {id:'domino',title:'Domino',place:'Anywhere',
    brief:'Make one building knock down the next',
    text:'Make a building take the next one along when it falls. Charges on the side of its neighbor tip it that way.',
    find:a=>needs(crowded(a,[14,40],CLOSE,CENTRAL)!==MISSING,()=>one(crowded(a,[14,40],CLOSE,CENTRAL))),
    scene:({target:b})=>({x:b.x+52,y:44,z:b.z+44,look:{x:b.x,y:20,z:b.z}}),
    goals:(_,a)=>[chain(a,2,'Buildings in one chain')],
    time:420,medals:{silver:180,gold:80},reward:3000},
  {id:'blades',title:'Sharp work',place:'Anywhere',
    brief:'Destroy four police cars, with blades only',
    text:'Take four police cars apart with nothing but katana, chainsaw and axe. Keep the blades away from civilians.',
    find:a=>needs(a.response,()=>({})),
    scene:()=>({x:3,z:56,mode:'street',look:{x:60,y:1,z:56}}),
    goals:(_,a)=>[kills(a,'patrol',4,'Police cars'),harmless(BYSTANDERS)],
    stars:2,tools:BLADES,onFoot:true,time:420,medals:{silver:240,gold:150},reward:2500},
  {id:'fame',title:'Public enemy',place:'Anywhere',
    brief:'Reach five stars and hold them for 20 seconds',
    text:'From nobody to five stars, as fast as you can. Then hold them for twenty seconds.',
    find:a=>needs(a.response,()=>({})),
    scene:()=>({x:3,y:66,z:96,look:{x:40,y:10,z:-20}}),
    goals:(_,a)=>[stars(a.response,5,20,'Stars')],
    // Five stars take at least 115 seconds from the first report, see LASTS in
    // response.js, unless the reactor blows up.
    time:360,medals:{silver:190,gold:165},reward:2500},
  ...AIRPORT,...COUNTRY,...QUARTER
]
export const missionOf=id=>MISSIONS.find(m=>m.id===id)
