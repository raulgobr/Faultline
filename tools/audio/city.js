// Scenes with the weather, disasters, railway, aircraft, Goliath and districts
// of version 0.11. The state that the game keeps for them is moved by hand here,
// so a scene shows the sound and not the simulation.
import {parade} from './arsenal.js'
import {AREAS} from '/src/game/world.js'
import {PITCH} from '/src/game/common.js'

const once=(at,action)=>({at,action})
const vec=(x,y,z)=>({x,y,z})
const round=(x,n=1)=>+x.toFixed(n)
const corner=[0,1.8,20],north=[0,0,-1]

// Every new event as the game sends it: [name, size, metres away, object].
export const TABLE={
  charges:[['chargeSet',1,1.5],['chargeBeep',1,4],['chargeBlow',1,12],['steelGroan',5,30],['steelBreak',5,30],['trackBreak',5,20]],
  fires:[['ignite',2,12],['blazeRoar',8,30],['floorCave',12,30],['tankRupture',16,70],['petrolBlast',12,70]],
  mains:[['hydrantBurst',1,10],['gasJet',1,10],['gasBurst',2.4,25],['transformerBlow',1,12],['transformerBlow',6,90],['powerDown',8,40],['powerUp',8,40]],
  storm:[['thunder',1,60],['thunder',.9,260],['thunder',.6,900]],
  calamity:[['quakeStart',1,40,{echo:false}],['quakeStart',.45,40,{echo:true}],['quakeEnd',1,40],['tornadoStart',26,260],['tornadoEnd',26,260],['floodWarning',1,20],['floodWave',7,1],['floodHit',14,30],['floodHit',7,90],['thrown',1,0]],
  railway:[['trainHorn',1,40],['trainBrake',1,25],['trainBrake',2,25],['trainScrape',10,25],['trainDerail',7,40]],
  aircraft:[['rotorStart',1,6],['jetStart',1,8],['rocketFire',1,3],['rocketFire',1.8,3],['bombDrop',1,4],['sonicBoom',1,120],['sonicBoom',1,4]],
  goliath:[['bossArrive',1,160],['bossStep',1,15],['bossStep',1,70],['bossStep',1,220],['bossCharge',1,60],['bossFire',1,60],['bossFall',1,80],['bossFall',2,80],['bossFall',3,80]],
  armour:[['bossHit',3,40],['bossHit',250,40],['bossHit',600,40,{vent:true}],['bossKnee',1,40],['bossStep',.6,40],['enemyShot',1,60,{kind:'boss'}]],
  messages:[['missionStart'],['missionWon',3],['missionLost'],['upgrade'],['notice',1,0,{tone:'info'}],['notice',1,0,{tone:'good'}],['notice',1,0,{tone:'warn'}],['notice',1,0,{tone:'bad'}]]
}
const LONG={storm:9,calamity:8,goliath:6,railway:6,aircraft:6}
const parades=Object.fromEntries(Object.entries(TABLE).map(([name,list])=>['new-'+name,parade(list,LONG[name]??4)]))

// A place where nothing but the state of the scene is heard.
const scene=(seconds,state,extra={})=>({seconds,eye:corner,look:north,event:1,state,
  probe:m=>({lufs:Object.fromEntries(Array.from({length:Math.floor(seconds/2)},(_,i)=>[i*2,m.loud(i*2,i*2+1.9)])),centre:m.centre(seconds*.4,seconds*.6),
    peak:m.peak(1,seconds-.5)}),...extra})
const sky=(rain,gust,storm=1)=>({wind:vec(9.5*storm+10*gust*storm+2.7*(1-storm),0,-.8),rain,gust,storm})
const weather=(rain,gust,change)=>scene(12,(t,s)=>{
  s.arena.weather=t<1?null:sky(rain,gust+.3*Math.sin(t))
  change?.(t,s)
})
const calamity=(kind,extra)=>(t,s)=>{
  const p=extra.p(t)
  s.arena.disasters={active:t<1||t>extra.until?null:{kind,p,power:1,left:extra.until-t,seconds:extra.until-1},run:{r:26}}
}
// Two trains of four cars. One runs over the street that the listener stands in.
const train=(speed,near=9,at=t=>-90+speed*t)=>(t,s)=>{
  const head=at(t)
  if(!s.arena.train?.shown)s.arena.train={shown:true,stations:[],rakes:[{v:0,doors:0,cars:[0,1,2,3].map(()=>({p:vec(0,9,0)}))}]}
  const [rake]=s.arena.train.rakes
  rake.v=speed
  rake.cars.forEach((car,i)=>Object.assign(car.p,{x:head-i*16.4,y:9,z:corner[2]-near}))
}
// The player's machine. `course` gives [metres a second, height, throttle, load].
const pilot=(kind,course,seconds=16)=>{
  let craft=null
  return scene(seconds,(t,{player,eye})=>{
    if(t<.5){player.craft=null;return}
    craft??={obj:{kind,p:eye,s:vec(3,2,12),rotorPower:0,burner:0,load:1},hp:100,maxHp:100,name:kind,flight:{started:true,power:0,ground:true,down:true}}
    const [speed,height,throttle,load=1,burner=0,warning='',blades=4]=course(t-.5),{obj,flight}=craft
    eye.y=2+height
    Object.assign(craft,{speed,throttle,warning})
    Object.assign(obj,{burner,load,rotorPower:Math.min(1,(t-.5)/3.4)})
    Object.assign(flight,{power:kind==='jet'?throttle:obj.rotorPower,ground:height<.3,down:height<.3,blades})
    player.craft=craft
  },{eye:[0,2,0],fly:t=>t<.5?0:course(t-.5)[0]})
}
const walker=distance=>scene(14,(t,s)=>{
  const x=-distance+t*4.2
  s.arena.boss=t<.5?null:{p:vec(x,0,corner[2]-distance*.7),alive:true,hp:900,maxHp:1000}
},{script:Array.from({length:9},(_,i)=>once(1+i*1.35,g=>g.play('bossStep',[-distance+(1+i*1.35)*4.2,0,corner[2]-distance*.7],1)))})

// Each district from its middle, by day and at night.
const district=(id,night)=>{
  const a=AREAS.find(a=>a.id===id),x=(a.left+a.right)*.5*PITCH,z=(a.top+a.bottom)*.5*PITCH
  return scene(16,(t,s)=>{
    s.arena.look=night?'night':'day'
    s.arena.crowd.people=id==='oldtown'||id==='pier'?Array.from({length:18},(_,i)=>({p:vec(x+i%5*4-8,1,z+Math.floor(i/5)*4-6),panic:0,hp:1})):[]
  },{eye:[x,1.8,z]})
}
const districts=Object.fromEntries(AREAS.flatMap(a=>[['area-'+a.id,district(a.id,false)],['area-'+a.id+'-night',district(a.id,true)]]))
const everything=(t,s)=>{
  s.arena.weather=sky(1,.7)
  train(12)(t,s)
  calamity('tornado',{until:18,p:()=>vec(90-t*8,0,-90)})(t,s)
  s.arena.boss={alive:true,p:vec(-60+4*t,0,-50),hp:400,maxHp:1000}
  s.arena.blaze={fires:[{eye:vec(24,30,-20),count:30},{eye:vec(-40,20,10),count:14}]}
}

export const news={...parades,...districts,
  'rain-street':weather(1,.6),
  'rain-drizzle':weather(.3,0,(t,s)=>{if(t>=1)s.arena.weather=sky(.3,0,0)}),
  'rain-roof':weather(1,.6,(t,s)=>{if(t<=1/60)s.arena.physics=Object.create(s.arena.physics,{ray:{value:(from,dir)=>dir.y>.9?{t:3}:null}})}),
  'rain-car':weather(1,.6,(t,s)=>{s.player.craft={obj:{kind:'sedan',p:s.eye,s:vec(2,1.5,4.6)},hp:100,maxHp:100,speed:0,throttle:0}}),
  'quake':scene(16,calamity('quake',{until:11,p:()=>vec(0,0,0)}),{script:[once(1,g=>g.play('quakeStart',[0,0,0],1,{echo:false}))]}),
  'tornado-pass':scene(24,calamity('tornado',{until:25,p:t=>vec(-260+22*t,0,corner[2]-70)}),{script:[once(1,g=>g.play('tornadoStart',[-240,0,-50],26))]}),
  'flood':scene(26,(t,s)=>{
    const front=260-14*(t-1),wet=Math.max(0,Math.min(2.2,(t-19.5)*.6))
    s.arena.flood={active:t>1,phase:t<19.5?'wave':'standing',front,due:19.5-t,field:{dx:0,dz:-1},depthAt:()=>wet,flowAt:(x,z,out)=>out.set(0,0,-7)}
  },{script:[once(1,g=>g.play('floodWarning',[0,2,0],1)),once(9,g=>g.play('floodWave',corner,7))]}),
  'train-pass':scene(20,train(12),{script:[once(4.2,g=>g.play('trainHorn',[-40,9,11],1))]}),
  'train-station':scene(12,(t,s)=>{const left=Math.max(0,8-t);train(left,9,()=>24-left*left*.5)(t,s);Object.assign(s.arena.train,{stations:[{s:0}],at:()=>vec(0,0,12)}).rakes[0].doors=t>8.6&&t<11?1:0},{eye:[0,9.8,20]}),
  'pilot-rotor':pilot('helicopter',t=>t<4?[0,0,.12]:t<8?[8,(t-4)*4,.8,1.2]:t<11?[50,16,.5,1]:t<13?[40,14,.5,2.1]:[30,30-(t-13)*8,.5,1,0,'Rotor damaged',t<14.6?3:0]),
  'pilot-jet':pilot('jet',t=>t<2?[0,0,.1]:t<6?[(t-2)*20,0,1,1,1]:t<11?[80+(t-6)*30,(t-6)*20,1,3,1]:t<13?[150,90,.3,1]:[52,80,.4,1,0,'Stall']),
  'pilot-pullup':pilot('jet',t=>[180,70-t*3,.6,1,.1,t>4?'Pull up':'']),
  'goliath-near':walker(40),'goliath-far':walker(200),
  'blaze-near':scene(10,(t,s)=>{s.arena.blaze={fires:t<1?[]:[{eye:vec(8,18,-6),count:26}]}}),
  'fair':scene(20,(t,s)=>{
    const near=(x,y,z)=>vec(x,y,corner[2]+z),climbs=t<8,v=climbs?4.4:6+13*Math.abs(Math.sin((t-8)*.6))
    s.arena.rides??={wheel:{p:near(35,24,-50),home:near(35,24,-50),state:'turning'},spinners:[{kind:'carousel',p:near(-14,3,-10),speed:.8},{kind:'swings',p:near(-30,6,-34),speed:.6}],
      train:{cars:[{p:near(20,10,-20)},{p:near(20,10,-23)}],lift:80}}
    Object.assign(s.arena.rides.train,{at:climbs?20:200,v})
    s.arena.power=t>16?{lit:()=>false}:null
  }),
  'everything':scene(18,everything)
}
