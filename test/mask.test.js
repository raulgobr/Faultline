import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {StepClock} from '../src/game/clock.js'
import {buildUnit} from '../src/game/fleet.js'
import {standUp} from '../src/game/army-truck.js'
import {landerParts} from '../src/game/landing-model.js'
import {Batch} from '../src/game/geometry.js'
import {board,drive,look,alight} from '../src/game/pilot.js'
import {SoftwareRenderer} from '../src/game/software.js'
import {WarmBodies,BODIES,FLAMES,CREW,FLOATS,WEAR} from '../src/game/mask.js'
import {quat,rot,vec} from '../src/game/common.js'

await Physics.ready()
const settings={fov:70,quality:'high',sensitivity:1}
const input=()=>({held:()=>false,consumeFire:()=>false,lookX:0,lookY:0,stickX:0,stickY:0})

test('N puts the mask on and takes it off, tells the city, and every run starts without it',()=>{
  const player=new Player(),heard=[],arena={emit:kind=>heard.push(kind)}
  assert.ok(player.mask===false&&player.view(settings).mask===0)
  player.action('KeyN',arena)
  assert.equal(player.mask,true)
  // A look at the map and another place in town leave it on.
  player.resume(player.stance())
  player.respawn()
  assert.equal(player.mask,true)
  player.action('KeyN',arena)
  assert.equal(player.mask,false)
  assert.deepEqual(heard,['maskOn','maskOff'])
  assert.equal(new Player().mask,false)
})

// What the renderer is told while somebody puts the mask on, 60 times a second.
function wearing(slow){
  const clock=new StepClock(),player=new Player(),seen=[]
  let steps=0
  Object.assign(player,{slow,mask:true})
  for(let i=0;i<30;i++){
    steps+=clock.advance(1/60,player.rate)
    player.look(clock.dt,input(),settings)
    seen.push(player.view(settings).mask)
  }
  return {seen,steps,player}
}
test('It takes a quarter of a second of the player, however slowly the city runs',()=>{
  const normal=wearing(false),slow=wearing(true)
  assert.ok(slow.steps<normal.steps*.4)
  for(const {seen} of [normal,slow]){
    const worn=seen.indexOf(1)/60
    assert.ok(Math.abs(worn-WEAR)<.04,'worn after '+worn)
    assert.ok(seen.every((v,i)=>!i||v>=seen[i-1]))
    // It starts and stops gently.
    assert.ok(seen[1]<.06&&seen.some(v=>v>.94&&v<1))
  }
  const {player}=normal
  player.mask=false
  for(let i=0;i<20;i++)player.look(1/60,input(),settings)
  assert.equal(player.view(settings).mask,0)
})

test('N works in the seat of a tank in slow motion, and its engine is seen',t=>{
  const arena=new Arena(),player=new Player(),tank=buildUnit('tank')
  t.after(()=>arena.dispose())
  const response=arena.response=new Response(arena,player)
  Object.assign(tank,{hp:200,maxHp:200,p:vec(3.6,tank.s.y*.5+.035,44),q:quat(),v:vec()})
  arena.physics.attach(tank,true)
  arena.objects.push(tank)
  response.parked.push(tank)
  player.eye.set(3.6,1.8,50)
  Object.assign(player,{yaw:0,pitch:0,slow:true})
  player.orient()
  assert.ok(board(arena,player)&&player.craft.obj===tank)
  player.action('KeyN',arena)
  for(let i=0;i<20;i++){
    player.look(1/60,input(),settings)
    if(i%4===0)drive(arena,player,input(),stepSize)
  }
  const view=player.view(settings)
  look(arena,player,view,1/60)
  assert.ok(player.mask&&view.mask===1)
  // It left the lists of the army when the player took it.
  assert.ok(![...response.units,...response.parked].includes(tank))
  assert.ok(new WarmBodies().gather(arena,view).bodies.items.includes(tank))
  assert.ok(alight(arena,player))
  assert.ok(player.mask&&player.view(settings).mask===1)
})

const car=(x,z,more)=>({kind:'car',p:vec(x,.8,z),q:quat(),s:vec(1.8,1.5,4.4),speed:0,hp:50,...more})
const view={eye:vec(0,1.8,0),q:quat()}
const list=arena=>new WarmBodies().gather(arena,view)
const holds=(warm,all)=>warm.count===all.length&&all.every((o,i)=>warm.bodies.items[i]===o)

test('Only what runs, burns or was shot up is warm, the nearest first',()=>{
  const near=car(0,-20,{occupied:true}),far=car(3,-60,{speed:8,velocity:8}),wreck=car(-3,-40,{wrecked:true})
  const parked=car(0,-10),gone=car(0,-300,{occupied:true}),behind=car(0,30,{occupied:true})
  const sunk=car(0,-15,{wrecked:true,submerged:true})
  assert.ok(holds(list({cars:[far,parked,gone,behind,wreck,sunk,near]}),[near,wreck,far]))
})
test('Soldiers, landing craft, moored ships and wrecks of the army are listed, sunk ones are not',()=>{
  const hull=(x,z,more)=>({kind:'boat',p:vec(x,0,z),q:quat(),s:vec(29,3.4,9),radius:17.5,hp:900,...more})
  const truck={...car(0,-70),kind:'army truck',military:true},ambulance={...car(4,-60),kind:'ambulance'}
  const wreck={...car(0,-90),kind:'tank',wrecked:true},ship=hull(-60,-90,{moored:true}),craft=hull(40,-80),sunk=hull(0,-50,{under:true})
  const warm=list({cars:[],response:{units:[truck,ambulance],wrecks:[{u:wreck}]},boats:[ship,sunk],landings:[craft]})
  assert.equal(warm.count,5)
  assert.ok([truck,ambulance,wreck,ship,craft].every(o=>warm.bodies.items.includes(o)))
  assert.ok(warm.data.every(Number.isFinite))
})
test('A city may lack any of these parts',()=>{
  for(const arena of [{},{cars:[]},{response:{}},{response:{units:[],wrecks:[]},fx:{}},{physics:{driven:null},fx:{fires:[]}}]){
    const warm=list(arena)
    assert.ok(warm.count===0&&warm.burning===0)
  }
})
test('In heavy traffic the nearest twenty count, and whoever left the list is let go',()=>{
  const cars=Array.from({length:60},(_,i)=>car(0,-200+i*3,{occupied:true})),warm=new WarmBodies(),{data}=warm
  warm.gather({cars},view)
  assert.ok(holds(warm,cars.slice(-BODIES).reverse()))
  warm.gather({cars:cars.slice(0,2)},view)
  assert.ok(warm.count===2&&warm.bodies.items.slice(2).every(o=>o===null)&&warm.data===data)
})

test('All cars of the city are asked four times a second, and at once after a jump or in a new city',()=>{
  const near=car(0,-20,{occupied:true}),far=car(0,-900,{occupied:true}),cars=[near,far],warm=new WarmBodies()
  let asked=0
  Object.defineProperty(far,'p',{get(){asked++;return vec(0,.8,-900)}})
  for(let i=0;i<15;i++)warm.gather({cars,time:i/60},view)
  assert.ok(asked<=2&&holds(warm,[near]))
  warm.gather({cars,time:.3},view)
  assert.ok(asked>2&&holds(warm,[near]))
  warm.gather({cars,time:.31},{...view,eye:vec(0,1.8,-890)})
  assert.ok(holds(warm,[far]))
  warm.gather({cars:[near],time:0},view)
  assert.ok(holds(warm,[near]))
})

// A point of the world as the shader sees it from the first body.
const local=({data},p)=>[0,4,8].map(o=>data[o]*p.x+data[o+1]*p.y+data[o+2]*p.z+data[o+3])
const [HALF,WARMTH,ALONG,RADIUS,FIRST,LAST,WHEELS]=[14,15,17,20,21,22,23]
test('Engines are in front in cars, in the back of tanks and at the stern of ships',()=>{
  const turn=rot(0,.7,0),at=(s,more)=>({p:vec(4,1,-30),q:turn,s,hp:50,occupied:true,...more})
  const front=(o,x,z)=>vec(x,0,z).applyQuaternion(turn).add(o.p)
  const sedan=at(vec(1.8,1.5,4.4),{kind:'car'}),tank=at(vec(3.6,3,7.4),{kind:'tank',military:true})
  const ship=at(vec(42,6,10),{kind:'boat'}),skiff=at(vec(8.2,1.6,2.6),{kind:'boat'})
  for(const [o,nose,behind] of [[sedan,front(sedan,0,-2.2),false],[tank,front(tank,0,-3.7),true],[ship,front(ship,21,0),true],[skiff,front(skiff,4.1,0),true]]){
    const warm=list({cars:[o]}),[x,y,z]=local(warm,nose)
    assert.ok(Math.hypot(x,y)<1e-4&&Math.abs(z+Math.max(o.s.x,o.s.z)*.5)<1e-4,o.kind+' points the wrong way')
    assert.equal(warm.data[ALONG]>0,behind,o.kind)
    // The shader skips whatever is outside of the box around the body.
    assert.ok(Math.abs(warm.data[ALONG])<warm.data[HALF],o.kind+' has its engine outside')
  }
  assert.ok(FLOATS===24&&list({cars:[tank]}).data[WARMTH]>0&&list({cars:[sedan]}).data[WARMTH]===0)
})
test('Wheels glow where the model has them, and only what drives has any',()=>{
  const at=(kind,more)=>({...(buildUnit(kind)),p:vec(0,1,-30),q:quat(),v:vec(0,0,-9),hp:100,military:true,...more})
  const gear=o=>{const {data}=list({response:{units:[o]}});return [RADIUS,FIRST,LAST].map(i=>data[i])}
  const [radius,first,last]=gear(at('ambulance')),axles=buildUnit('ambulance').wheels.map(w=>w.origin.z)
  assert.ok(radius>.3&&Math.abs(first-Math.min(...axles))<1e-4&&Math.abs(last-Math.max(...axles))<1e-4)
  // Tracks and rows of wheels are one long belt.
  assert.ok(['engine','truck','apc','tank'].every(kind=>gear(at(kind))[0]<-.3))
  assert.ok([at('helicopter'),at('fighter'),car(0,-30,{kind:'boat',s:vec(10,3,10.4)})].every(o=>gear(o)[0]===0))
  // A model that keeps its wheels in another way does no harm.
  for(const wheels of [[],[{}],[{radius:.5}],null])assert.ok(gear(at('tank',{kind:'walker',wheels})).every(Number.isFinite))
  const {data}=list({response:{units:[at('tank',{aboard:{}})]}}),{data:rolling}=list({response:{units:[at('tank')]}})
  assert.ok(data[WHEELS]<rolling[WHEELS],'the belts of a tank on a ferry are cold')
})
test('A squad on its truck and the crew of a landing craft are warm as long as they are there to be seen',()=>{
  const turn=rot(0,.7,0),at=o=>Object.assign(o,{p:vec(6,1.5,-30),q:turn,v:vec(),hp:100,military:true})
  const truck=at(buildUnit('truck')),craft=at({kind:'boat',craft:'lander',s:vec(30,6,9),radius:17.5,parts:landerParts()})
  const seen=o=>{const warm=list({response:{units:[o]}});return Array.from({length:warm.crew},(_,i)=>vec().fromArray(warm.chests,i*4))}
  const squad=seen(truck)
  assert.equal(squad.length,8)
  // Each one glows around the chest, below the head and inside of the canvas.
  for(const {p} of truck.seated.map(seat=>seat[1])){
    const head=p.clone().applyQuaternion(turn).add(truck.p)
    assert.ok(squad.some(a=>Math.hypot(a.x-head.x,a.z-head.z)<1e-4&&head.y-a.y>.3&&head.y-a.y<.7))
  }
  standUp(truck)
  assert.equal(seen(truck).length,7)
  // Far away the truck is drawn without them.
  assert.equal(seen(Object.assign(truck,{parts:truck.distant})).length,0)
  assert.equal(seen(craft).length,2)
  assert.equal(seen(at(buildUnit('tank'))).length,0)
  const convoy=Array.from({length:5},()=>at(buildUnit('truck'))),warm=list({response:{units:convoy}})
  assert.ok(warm.crew===CREW&&warm.chests.length===CREW*4)
  // Canvas and thin sheet metal are cold, armour is not.
  const hull=kind=>list({response:{units:[at(buildUnit(kind))]}}).data[WARMTH]
  assert.ok(['truck','ambulance','patrol','engine'].every(kind=>hull(kind)===0)&&hull('apc')>.1&&hull('tank')>.1)
})
test('Rolling heats the wheels, fire heats everything, and the nearest flames count',()=>{
  const slow=car(0,-20,{occupied:true}),quick=car(0,-20,{occupied:true,velocity:9})
  assert.ok(list({cars:[quick]}).data[WHEELS]>list({cars:[slow]}).data[WHEELS]*2)
  const wreck=car(0,-20,{wrecked:true}),flame=z=>({p:vec(0,1,z),r:2,obj:null})
  assert.ok(list({cars:[wreck]}).data[WARMTH]<.5)
  const fires=[...Array.from({length:12},(_,i)=>flame(-120+i*8)),{...flame(-20),obj:wreck}],warm=list({cars:[wreck],fx:{fires}})
  assert.equal(warm.data[WARMTH],1)
  assert.ok(warm.burning===FLAMES&&warm.flames[2]===-20&&warm.flames[6]===-32&&warm.flames[7]>2)
})

test('The canvas fallback thins smoke and dust, and leaves sparks alone',()=>{
  const drawn=mask=>{
    const seen=new Map(),alpha=new Batch(),glow=new Batch()
    const canvas=Object.assign(Object.create(SoftwareRenderer.prototype),
      {imageAt(c,p,s,q,color,mat,spin,alpha){seen.set(mat,alpha)}})
    alpha.add('billboard',vec(),vec(1,1,1),undefined,0xffffff,40,0,.5)
    glow.add('rod',vec(),vec(1,1,1),undefined,0xffffff,31,0,.5)
    canvas.sprites({save(){},restore(){}},{alpha,glow},{mask})
    return seen
  }
  const bare=drawn(undefined),worn=drawn(1)
  assert.ok(bare.get(40)===.5&&bare.get(31)===.5&&worn.get(31)===.5)
  assert.ok(worn.get(40)>=.5*.05&&worn.get(40)<=.5*.08)
})

test('The mask forgets who was warm when a city is over',()=>{
  const car={kind:'car',occupied:true,p:vec(4,1,0),s:vec(2,1,4),q:quat(),parts:[]}
  const warm=list({cars:[car]})
  assert.equal(warm.count,1)
  warm.forget()
  assert.equal(warm.count+warm.burning+warm.crew,0)
  assert.ok(warm.bodies.items.every(o=>o===null)&&warm.fires.items.every(o=>o===null))
})
