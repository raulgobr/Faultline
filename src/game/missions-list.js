import {CENTRAL} from './world.js'
import {MISSING,absent,all,around,boat,bridges,building,crowded,openBridge,parked,structure,structures,towerTarget} from './missions-targets.js'
import {atMost,blackout,board,chain,craftOf,destroy,happens,kills,last,more,reach,spare,stars,unbroken,unharmed} from './missions-goals.js'
import {convoy} from './missions-convoy.js'
import {pass,rings} from './missions-gates.js'

// All missions. A mission is data and three short functions:
//   id, title, text   what the player reads, one or two plain sentences
//   place             where it is, for the list
//   find(arena)       its targets, or MISSING or GONE, see missions-targets.js
//   scene(found)      where the player starts: {x,y,z,mode,look}
//   goals(found,arena,player)  see missions-goals.js
//   stars, tools, onFoot       see missions-terms.js
//   time              seconds. `late:'won'` when holding out is enough
//   medals            {silver,gold}: seconds at most, or with `by` at least so many
//   reward            points for a bronze medal, half as much more for each better one
const CHARGE=9,BLADES=[5,6,7]
const CLOSE=30            // metres to the buildings that a falling one could reach
const flying=craftOf('helicopter'),sailing=craftOf('motorboat','launch','tug','cutter','ferry','freighter')
const facing=(target,dx,dz,y=26)=>({x:target.at.x+dx,y,z:target.at.z+dz,look:{x:target.at.x,y:target.at.y*.5,z:target.at.z}})
// Whoever starts something at a place that a strand of the city may lack asks here.
const needs=(thing,found)=>thing?found():MISSING
const list=found=>absent(found)?found:{list:found}
const one=found=>absent(found)?found:{target:found}
const ring=(x,y,z,r)=>({x,y,z,r})

const FLIGHT=[ring(0,30,140),ring(0,26,28),ring(28,30,-56),ring(56,34,-140),ring(56,15,-292,6.4),ring(56,15,-406,6.4),
  ring(56,30,-532),ring(-28,42,-560),ring(-90,40,-430),ring(-190,34,-300),ring(-292,30,-120),ring(-349,15,56,6.4),
  ring(-292,15,56,6.4),ring(-140,30,56),ring(-28,30,84)]
const SLALOM=[ring(-60,-1,268),ring(-150,-1,300),ring(-230,-1,268),ring(-300,-1,320),ring(-340,-1,240),ring(-290,-1,160),
  ring(-350,-1,110),ring(-400,-1,200),ring(-350,-1,330),ring(-230,-1,340),ring(-90,-1,290)].map(p=>({...p,r:9}))

export const MISSIONS=[
  {id:'neighbor',title:'Good neighbor',place:'Northbank',
    text:'Bring down the Ferry House hotel. Union Hospital right next to it must not lose a single floor.',
    find:a=>all({hotel:building(a,'FERRY HOUSE'),hospital:building(a,'UNION HOSPITAL')}),
    scene:({hotel})=>facing(hotel,-46,34),
    goals:({hotel,hospital})=>[destroy([hotel],'Bring down the Ferry House'),spare([hospital],'Union Hospital must stay whole')],
    time:240,medals:{silver:100,gold:45},reward:1500},
  {id:'convoy',title:'Cut the convoy',place:'West Harbor Bridge',
    text:'Three army trucks and their escort are coming over the bridge. Stop every truck before it reaches the city.',
    find:a=>needs(a.response,()=>one(openBridge(a))),
    scene:({target:{at}})=>Math.abs(at.x)>Math.abs(at.z)?{x:at.x*.62,y:26,z:at.z+24,look:{x:at.x*1.3,y:0,z:at.z}}:
      {x:at.x+24,y:26,z:at.z*.62,look:{x:at.x,y:0,z:at.z*1.3}},
    goals:({target},a)=>[convoy(a,target,'Stop the trucks')],
    stars:3,time:240,late:'won',medals:{silver:75,gold:45},reward:2500},
  {id:'siege',title:'Five minutes at six stars',place:'Anywhere',
    text:'The whole army is after you. Stay alive for five minutes without your armor breaking. More medals for more losses on their side.',
    find:a=>needs(a.response,()=>({})),
    scene:()=>({x:3,y:66,z:96,look:{x:40,y:20,z:-60}}),
    goals:(_,a,player)=>[last(player,300,'Stay alive'),unbroken()],
    stars:6,medals:{by:'enemies',silver:8,gold:16},reward:5000},
  {id:'clean',title:'Clean cut',place:'Crown Heights',
    text:'Demolition by the book: bring down the marked tower with eight charges at most. No other building may lose a floor.',
    find:a=>needs(a.charges,()=>one(crowded(a,[9,16],CLOSE,CENTRAL))),
    scene:({target:b})=>({x:b.x+b.w*.5+9,z:b.z+b.d*.5+9,mode:'street',look:{x:b.x,y:6,z:b.z}}),
    goals:({target:b},a)=>[destroy([towerTarget(b,'The tower')],'Bring down the tower'),
      spare(around(a,b,CLOSE).map(o=>towerTarget(o)),'No other building may lose a floor','Another building was hit'),
      atMost(8,'chargeSet','Charges:','You set more than eight charges')],
    stars:0,tools:[CHARGE],onFoot:true,time:300,medals:{silver:120,gold:60},reward:2500},
  {id:'tanks',title:'Tank farm',place:'Cinder Point',
    text:'Set the storage tanks of the refinery on fire and let them take each other along.',
    find:a=>list(structures(a,{area:'refinery',category:'tank'},'Storage tank')),
    scene:({list:[t]})=>facing(t,-70,58,30),
    goals:({list:tanks})=>[destroy(tanks,'Blow up the tanks',Math.min(4,tanks.length))],
    time:240,medals:{silver:90,gold:40},reward:2000},
  {id:'freighter',title:'Heavy cargo',place:'South Quay',
    text:'The container ship at the south quay must not sail again. Send it to the bottom.',
    find:a=>one(boat(a,'freighter','Container ship')),
    scene:({target})=>facing(target,40,74,22),
    goals:({target})=>[destroy([target],'Sink the container ship')],
    time:240,medals:{silver:100,gold:50},reward:2000},
  {id:'train',title:'End of the line',place:'Elevated line',
    text:'Make a train of the elevated line leave its track. How is up to you.',
    find:a=>needs(a.train?.trains?.length,()=>({})),
    scene:(_,a)=>{
      const {p}=a.train.trains[0].cars?.[0]??a.train.trains[0]
      return {x:p.x+30,y:26,z:p.z+30,look:p}
    },
    goals:(_,a)=>[happens('trainDerail','Derail a train',{marks:add=>{
      for(const t of a.train?.trains??[]){
        const p=t.cars?.[0]?.p??t.p
        if(p)add(p,'Train','warn')
      }
    }})],
    time:240,medals:{silver:90,gold:40},reward:2000},
  {id:'dark',title:'Lights out',place:'Dynamo Flats',
    text:'Turn off the whole city. The power station feeds every block, the substations a quarter each.',
    find:a=>needs(a.power?.cells&&a.power.sources?.some(s=>s.alive&&s.kind!=='cabinet'),()=>({})),
    scene:(_,a)=>{
      const {p}=a.power.sources.find(s=>s.alive&&s.kind==='station')??a.power.sources.find(s=>s.alive)
      return {x:p.x-70,y:34,z:p.z+50,look:{x:p.x,y:8,z:p.z}}
    },
    goals:(_,a)=>[blackout(a.power,'Blocks without power')],
    time:360,medals:{silver:150,gold:70},reward:3000},
  {id:'fort',title:'Out of the fort',place:'Fort Calder',
    text:'Take a helicopter from the army base and fly it to Breakwater Field. Everybody there will object.',
    find:a=>one(parked(a,['helicopter'],'fort')),
    scene:({target:{at}})=>({x:at.x+16,z:at.z+22,mode:'street',look:at}),
    goals:({target},a,player)=>[board(player,flying,'Get into the helicopter',target),
      reach(player,{name:'Breakwater Field',x:0,y:20,z:616},'Fly to Breakwater Field',{radius:90,ride:flying})],
    stars:5,time:300,medals:{silver:130,gold:80},reward:3500},
  {id:'aces',title:'Two aces',place:'Over the harbor',
    text:'Six stars bring the F-16s. Shoot down two of them.',
    find:a=>needs(a.response,()=>({})),
    scene:()=>({x:3,y:66,z:96,look:{x:-60,y:90,z:-40}}),
    goals:(_,a)=>[kills(a,'fighter',2,'F-16s shot down')],
    stars:6,time:420,medals:{silver:200,gold:110},reward:3500},
  {id:'wheel',title:'Roll the wheel',place:'Brightwater Pier',
    text:'Cut the Ferris wheel loose from its axle and let it go for a walk.',
    find:a=>one(structure(a,{area:'pier',name:/wheel/i},'Ferris wheel')),
    scene:({target})=>facing(target,-52,40,20),
    goals:({target})=>[destroy([target],'Break the Ferris wheel loose')],
    time:240,medals:{silver:90,gold:40},reward:2000},
  {id:'walker',title:'The seventh star',place:'Anywhere',
    text:'They have built something for people like you. It walks, it is as tall as a house and it knows where you are. Bring it down.',
    find:a=>needs(a.boss||a.systems?.some(s=>/boss/.test(s.name)),()=>({})),
    scene:()=>({x:3,y:66,z:96,look:{x:0,y:20,z:-60}}),
    goals:(_,a)=>[happens('bossFall','Bring down the walker',{marks:add=>{if(a.boss?.p)add(a.boss.p,a.boss.title??'Walker','bad')}})],
    stars:7,time:900,medals:{silver:420,gold:240},reward:8000},
  {id:'cooling',title:'Cooling off',place:'Dynamo Flats',
    text:'Bring down one of the cooling towers of the power station.',
    find:a=>one(structure(a,{area:'power',name:/cooling/i},'Cooling tower')),
    scene:({target})=>facing(target,-80,62,30),
    goals:({target})=>[destroy([target],'Bring down the cooling tower')],
    time:240,medals:{silver:90,gold:40},reward:2000},
  {id:'island',title:'No way in',place:'All bridges',
    text:'Destroy every bridge of the island, so that the army has to come by boat. Then sink its first landing craft.',
    find:a=>needs(a.response,()=>list(bridges(a,1))),
    scene:({list:[b]})=>facing(b,b.at.x*-.3,b.at.z*-.3||30,40),
    goals:({list:spans},a)=>[destroy(spans,'Destroy the bridges'),
      kills(a,'landing',1,'Sink a landing craft')],
    stars:4,time:720,medals:{silver:330,gold:200},reward:5000},
  {id:'rings',title:'Ring run',place:'Breakwater and Northbank',
    text:'Fly through every ring, over the streets and between the pylons of two bridges. The police take the day off.',
    find:()=>({}),
    scene:()=>({x:0,y:32,z:196,look:{x:0,y:30,z:0}}),
    goals:(_,a,player)=>[pass(player,rings(FLIGHT,8),'Rings')],
    stars:0,time:150,medals:{silver:75,gold:52},reward:1500},
  {id:'slalom',title:'Harbor slalom',place:'South Quay',
    text:'Take the motor boat at the south quay and steer it through every gate.',
    find:a=>one(boat(a,'motorboat','Motor boat')),
    scene:({target:{at}})=>({x:at.x,z:at.z-9,mode:'street',look:{x:at.x,y:-2,z:at.z}}),
    goals:({target},a,player)=>[board(player,sailing,'Take the helm of the motor boat',target),
      pass(player,rings(SLALOM,9),'Gates',sailing)],
    stars:0,time:240,medals:{silver:130,gold:95},reward:1500},
  {id:'domino',title:'Domino',place:'Anywhere',
    text:'Make three buildings fall in one chain reaction. The first one has to take the next one along.',
    find:a=>needs(crowded(a,[14,40],CLOSE,CENTRAL)!==MISSING,()=>one(crowded(a,[14,40],CLOSE,CENTRAL))),
    scene:({target:b})=>({x:b.x+52,y:44,z:b.z+44,look:{x:b.x,y:20,z:b.z}}),
    goals:(_,a)=>[chain(a.score,3,'Buildings in one chain')],
    time:420,medals:{silver:180,gold:80},reward:3000},
  {id:'blades',title:'Sharp work',place:'Anywhere',
    text:'Take six police cars apart with nothing but katana, chainsaw and axe. No civilian may die.',
    find:a=>needs(a.response,()=>({})),
    scene:()=>({x:3,z:56,mode:'street',look:{x:60,y:1,z:56}}),
    goals:(_,a)=>[kills(a,'patrol',6,'Police cars'),unharmed(a)],
    stars:2,tools:BLADES,onFoot:true,time:420,medals:{silver:240,gold:150},reward:2500},
  {id:'fame',title:'Public enemy',place:'Anywhere',
    text:'From nobody to five stars, as fast as you can. Then hold them for twenty seconds.',
    find:a=>needs(a.response,()=>({})),
    scene:()=>({x:3,y:66,z:96,look:{x:40,y:10,z:-20}}),
    goals:(_,a)=>[stars(a.response,5,20,'Stars')],
    time:360,medals:{silver:190,gold:130},reward:2500}
]
export const missionOf=id=>MISSIONS.find(m=>m.id===id)
