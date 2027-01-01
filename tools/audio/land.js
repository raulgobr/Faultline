// Scenes of the larger world of version 0.14: airport, open country, animals,
// forest fire, cable car, dam and the end of the nuclear power station. Their
// systems are moved by hand here, as in city.js.
import {parade} from './arsenal.js'
import {groundAt} from '/src/game/world.js'
import {RESERVOIR,BIOME,biomeAt} from '/src/game/terrain.js'

const once=(at,action)=>({at,action})
const vec=(x,y,z)=>({x,y,z})
const north=[0,0,-1]
const EAST={x:0,y:-Math.SQRT1_2,z:0,w:Math.SQRT1_2},LEVEL={x:0,y:0,z:0,w:1}
const kinds=['rooster','pigeon','hind','stag','boar','wolf','bear','fox','cow','sheep','horse','hen','dog','cat','crow','goose','duck','eagle','dolphin','seal','whale']

// Every new event as the game sends it: [name, size, metres away, object].
export const TABLE={
  airport:[['planeHit',2,60,{type:'narrow'}],['planeFall',8,90,{type:'wide'}],['planeSunk',12,80,{type:'wide'}],['terminalAlarm',3,12],['touchdown',1,60,{type:'narrow'}],['touchdown',1,120,{type:'heavy'}],['takeoff',1,90,{type:'wide'}],['flightCall',1,9],['planeCrash',20,90,{type:'wide'}]],
  woods:[['timberFire',2,12],['timberFalls',3,14],['townSiren',1,70],['treeCrack',14,15],['treeFall',3,15],['treeCrack',28,30],['treeFall',7,30],['treeFall',4,110],['treeBurn',14,25],['forestFire',30,60],['waterDrop',40,40],['sap',1,20]],
  birds:[['birdsRise',14,8,{kind:'pigeon'}],['birdsRise',60,30,{kind:'starling'}],['birdsRise',9,40,{kind:'goose'}],['birdSong',1,20],['cuckoo',1,120],['owl',1,60],['woodpecker',1,60],['cowbell',1,80],['howl',1,300]],
  works:[['logsRoll',5,14],['grainPour',5,14],['glassRain',6,20],['cableStart',1,8],['cableTower',1,12],['cableStop',1,20],['cableSnap',3,40],['damGroan',1,90],['damCrack',8,90],['damBreak',1,120],['quarryHorn',1,120],['quarryHorn',3,120],['quarryBlast',30,120],['quarryFall',6,60],['quarryTip',5,30],['quarryDust',6,20],['sawdustBlast',10,60],['avalanche',2,200],['avalanche',1.9,120]],
  animals:kinds.map(kind=>['animalCall',1,10,{kind}]),
  flight:['hind','cow','sheep','horse','hen','boar'].map(kind=>['animalFlee',1,14,{kind}])
}
const LONG={airport:7,woods:5,birds:5,works:8,animals:3.5}
const parades=Object.fromEntries(Object.entries(TABLE).map(([name,list])=>['land-'+name,parade(list,LONG[name]??4)]))

const scene=(seconds,eye,state,extra={})=>({seconds,eye,look:north,event:1,state,
  probe:m=>({lufs:Object.fromEntries(Array.from({length:Math.floor(seconds/2)},(_,i)=>[i*2,m.loud(i*2,i*2+1.9)])),peak:m.peak(.5,seconds-.2),centre:m.centre(seconds*.4,seconds*.6)}),...extra})
const wind=x=>({wind:vec(x,0,-.8),rain:0,gust:0,storm:x>8?1:0})

// One plane on the northern runway, from its place at a time in seconds.
const flight=(type,course,seconds,eye=[0,1.8,1230],extra)=>scene(seconds,eye,(t,s)=>{
  s.arena.airtraffic??={planes:[{id:1,type,p:vec(0,0,1064),q:EAST,state:'',speed:0}]}
  const [plane]=s.arena.airtraffic.planes,[x,y,state]=course(t)
  Object.assign(plane.p,{x,y})
  plane.state=state
},extra)
const starts=t=>{const roll=Math.max(0,t-2),x=-900+1.55*roll*roll,air=Math.max(0,roll-26);return [Math.min(x,148+80*air),3+air*7,t<2?'lineup':air?'climb':'takeoff']}
const lands=t=>{const v=70,down=9;return t<down?[-900+v*t,3+(down-t)*3.6,'approach']:[-900+v*down+v*(t-down)-Math.min(2.6*(t-down)**2*.5,1e3),3,'landed']}

// Somewhere among the trees, on ground of a certain height.
function clearing(low,high,biome=BIOME.WOOD){
  for(let z=-900;z>-2200;z-=20)for(let x=-1200;x<1200;x+=20){
    const y=groundAt(x,z)
    if(y>low&&y<high&&[[0,0],[50,0],[-50,0],[0,50],[0,-50]].every(([a,b])=>biomeAt(x+a,z+b)===biome))return [x,y+1.8,z]
  }
  return [0,1.8,-900]
}
const country=(eye,look,blow=3,seconds=18)=>scene(seconds,eye,(t,s)=>{s.arena.look=look;s.arena.weather=wind(blow)})
const wood=clearing(8,50),{dam}=RESERVOIR,below=[dam.x+46,groundAt(dam.x+46,dam.z+80)+1.8,dam.z+80]

// The power station from `far` metres: alarm, countdown, flash, front.
const CORE=vec(560,8,40)
const meltdown=(far,seconds=62)=>{
  const at={alarm:1,critical:9,blast:17},front=t=>170*(t-at.blast)
  return scene(seconds,[CORE.x-far,1.8,CORE.z],(t,s)=>{
    const state=t<at.alarm?'running':t<at.critical?'alarm':t<at.blast?'critical':t<at.blast+9?'blast':'after'
    s.arena.reactor={state,heat:Math.min(1,t/at.critical),left:at.blast-t,p:CORE,front:Math.max(0,front(t))}
  },{script:[once(at.alarm,g=>g.play('reactorAlarm',[CORE.x,8,CORE.z],1)),once(at.critical,g=>g.play('reactorCritical',[CORE.x,8,CORE.z],1)),once(at.blast,g=>g.play('reactorBlast',[CORE.x,8,CORE.z],1))],
    probe:m=>({alarm:m.loud(3,8),critical:m.loud(10,16),still:m.loud(at.blast+.6,at.blast+far/170-2.4),boom:m.momentary(at.blast+far/170-.5,at.blast+far/170+4),peak:m.peak(at.blast,seconds-1),
      after:Object.fromEntries([6,12,20,30,40].map(k=>[k,m.loud(at.blast+far/170+k,at.blast+far/170+k+2)]))})})
}

export const land={...parades,
  'jet-takeoff':flight('wide',starts,46),
  'jet-landing':flight('narrow',lands,24),
  'jet-heavy':flight('heavy',starts,46,[300,1.8,1200]),
  'prop-landing':flight('regional',lands,24),
  'gate':scene(14,[20,1.8,1000],(t,s)=>{s.arena.airtraffic??={planes:[{id:1,type:'wide',p:vec(34,0,980),q:LEVEL,state:t<20?'docked':'',speed:0}]}}),
  'terminal':scene(30,[600,1.8,668],()=>{}),
  'woods-day':country(wood,'day'),'woods-night':country(wood,'night',3,40),'woods-storm':country(wood,'day',17),
  'summit':country([-60,groundAt(-60,-1955)+1.8,-1955],'day',5),
  'brook':country([-372,groundAt(-372,-1132)+1.8,-1132],'day'),
  'dam':scene(34,below,(t,s)=>{
    s.arena.weather=wind(3)
    s.arena.reservoir={level:26,broken:t>14,depthAt:()=>Math.max(0,t<15?0:t<30?7:7-(t-30)*3)}
  },{script:[once(6,g=>g.play('damCrack',[dam.x,20,dam.z],8)),once(14,g=>g.play('damBreak',[dam.x,16,dam.z],1))]}),
  'cable-car':scene(14,[60,groundAt(60,-1680)+1.8,-1680],(t,s)=>{
    s.arena.cableway??={cabins:[{p:vec(60,groundAt(60,-1690)+12,-1640),v:7,way:0,towers:[50]}]}
    const [cabin]=s.arena.cableway.cabins
    cabin.way=7*t
    cabin.p.z=-1640-7*t
  }),
  'forest-fire':scene(24,wood,(t,s)=>{
    const near=90-3*t,size=30+4*t
    s.arena.wildfire={burning:Math.floor(size*size/60),heat:(x,z)=>Math.hypot(x-wood[0]-near-size,z-wood[2])<size?1:0}
  }),
  'meltdown-near':meltdown(420),'meltdown-far':meltdown(1500,66)
}
