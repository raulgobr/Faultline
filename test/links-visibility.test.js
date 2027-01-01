import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FORWARD,quat,vec} from '../src/game/common.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {Response} from '../src/game/response.js'
import {Army} from '../src/game/soldiers.js'
import {Power} from '../src/game/power.js'
import {stepSearchlight} from '../src/game/searchlights.js'
import {dustAt,giveAway,lightUp,sightRange,visibility} from '../src/game/visibility.js'

await Physics.ready()

// The middle of a block of the island with one street lamp in the north of it.
const LAMP=vec(28,4,6),BETWEEN=vec(28,1.8,44)
const plume=(more={})=>({kind:'dust',x:28,z:44,r:30,top:50,foot:0,reach:150,far:150,...more})
const near=(a,b,why='')=>assert.ok(Math.abs(a-b)<.011,`${why} ${a} instead of ${b}`)

function scene({look='night',plumes=[],hit=()=>null,...more}={}){
  const events=[]
  const arena={look,time:0,objects:[],city:{towers:[]},ruins:[],lamps:[{p:LAMP.clone()}],score:{multiplier:1},
    physics:{ray:hit,attach(a){a.body={}}},crowd:{smoke:{plumes},armed:[]},
    emit(kind,p,size,dir,obj){events.push({kind,p,size,obj})},...more}
  arena.power=new Power(arena)
  const player={eye:BETWEEN.clone(),dir:FORWARD.clone(),velocity:vec(),yaw:0,weapon:1}
  const r=arena.response=new Response(arena,player)
  r.level=4;r.points=810;r.coolAt=90
  const advance=time=>{arena.time=time;r.updateLevel()}
  return {arena,player,r,advance,events}
}
const tank=(x,z)=>({kind:'tank',hp:200,p:vec(x,1.5,z),s:vec(3,3,7)})

test('by day in the open everybody sees as far as ever, with or without electricity',()=>{
  for(const look of ['day','gold']){
    const {arena,player}=scene({look})
    assert.equal(visibility(arena,player.eye),1)
    arena.power.cut(28,44,200)
    arena.time=1
    assert.equal(visibility(arena,player.eye),1)
    assert.equal(sightRange(arena,player.eye,76),76)
  }
})
test('at night a police car sees 46 m instead of 76, far less without power, and as far as by day under a lamp',()=>{
  const {arena}=scene(),range=p=>sightRange(arena,p,76)
  near(range(BETWEEN),76*.6,'between the lamps')
  near(range(vec(28,1.8,10)),76,'under the lamp')
  near(range(vec(28,60,10)),76*.6,'on a roof above it')
  arena.power.cut(28,44)
  arena.time=1
  near(range(vec(28,1.8,10)),76*.36,'the lamp is out')
  near(range(vec(-700,300,-2000)),76*.36,'no lamps in the hills')
  arena.power.restore()
  arena.lamps[0].active=true
  arena.time=2
  near(range(vec(28,1.8,10)),76*.6,'somebody knocked it over')
})
test('a shot gives the player away for three seconds, a blast beside him for a moment, one far off does not',()=>{
  const {arena,player:{eye}}=scene(),seen=t=>{arena.time=t;return visibility(arena,eye)}
  near(seen(0),.6)
  lightUp(arena,vec(28,2,120),eye)
  near(seen(.1),.6)
  lightUp(arena,vec(28,2,60),eye)
  assert.equal(seen(1),1)
  near(seen(2),.6)
  giveAway(arena)
  assert.equal(seen(4.9),1)
  near(seen(5.4),.6)
})
test('nobody looks further than 25 m into thick dust, smoke and trees hide as well, and it clears again',()=>{
  const cloud=plume(),{arena}=scene({look:'day',plumes:[cloud]}),at=(x,z=44,range=159)=>sightRange(arena,vec(x,1.8,z),range)
  assert.equal(at(28),25)
  assert.equal(at(28,44,20),20*Math.max(.3,.4),'what is close can still be seen')
  assert.ok(at(56)>60&&at(56)<159,'at the edge of it')
  assert.equal(at(90),159)
  assert.equal(at(-200),159)
  cloud.reach=0
  assert.equal(at(28),159)
  assert.equal(dustAt(arena,vec(28,2,44)),0)
  const burning=scene({look:'day',plumes:[plume({kind:'fire',r:8,foot:.5,top:30})]}).arena
  assert.equal(sightRange(burning,vec(29,4,44),159),25)
  const wood=scene({look:'day'}).arena
  wood.forest={trees:{state:[0,0,1,0,2]},near(x,z,r,each){for(let i=0;i<5;i++)each(i)}}
  near(sightRange(wood,vec(-700,2,-300),100),50,'under four trees')
  near(sightRange(wood,vec(-700,60,-300),100),100,'high over them')
  wood.time=1
  wood.wildfire={burning:30,heat:()=>.4}
  assert.equal(sightRange(wood,vec(-700,2,-300),100),25,'in the smoke of the wood')
})
test('the night ends in the beam of a helicopter, and for this helicopter only',()=>{
  const {arena,player,r}=scene(),u={kind:'helicopter',hp:90,band:0,orbit:1,p:vec(40,48,20),q:quat(),s:vec(3,3,9)}
  arena.power.cut(28,44)
  const range=unit=>sightRange(arena,player.eye,207,unit)
  r.searching=true
  stepSearchlight(u,r,arena,dt)
  near(range(u),25,'it looks elsewhere, and the street is dark')
  r.searching=false
  for(let i=0;i<240;i++){arena.time+=dt;stepSearchlight(u,r,arena,dt)}
  assert.equal(range(u),207)
  near(range({...u}),25,'another one')
  // With a lamp of his own, or from a tank, it is as dark as for everybody.
  near(range({...u,kind:'tank'}),207*.36)
})
test('a tank loses the player when the light goes out, the radio says why, and one shot brings it back',()=>{
  const {arena,player,r,advance,events}=scene(),u=tank(28,-25)
  r.units.push(u)
  advance(0)
  assert.ok(!r.searching&&r.canEngage('tank',u.p,u),'69 m away in a lit street')
  arena.power.cut(28,44)
  advance(1)
  assert.ok(!r.canEngage('tank',u.p,u)&&!r.searching)
  advance(3.6)
  assert.ok(r.searching)
  assert.equal(r.label,'Lost in the dark')
  assert.ok(r.lastKnown.distanceTo(player.eye)<.01)
  advance(9.8)
  assert.equal(r.label,'Search expanding')
  r.event('shoot',player.eye,1)
  assert.ok(!r.searching&&events.some(e=>e.kind==='reacquire'))
  advance(10.8)
  assert.ok(r.canEngage('tank',u.p,u)&&!r.searching,'the muzzle flash')
  assert.equal(r.level,4)
})
test('a wall is no darkness: the words stay as they were',()=>{
  const {r,advance}=scene({look:'day',hit:()=>({dist:3})})
  r.units.push(tank(28,0))
  advance(0)
  advance(3)
  assert.equal(r.label,'Searching')
})
test('a soldier who saw the player from 100 m by day does not see him from there at night',()=>{
  for(const [look,sees] of [['day',true],['night',false]]){
    const {arena,player,r}=scene({look})
    const crowd=Object.assign(arena.crowd,{arena,time:0,blocks:new Map(),parked:[],standing:()=>[]}),army=new Army(crowd)
    const a={p:vec(28,0,-56),role:'truck',crouch:0,prone:0,style:{size:1}},s={sees:null,lookAt:0,squad:{}}
    a.soldier=s
    army.men=[a]
    army.look(r)
    assert.equal(s.sees,sees,look)
    assert.ok(player.eye.distanceTo(a.p)<101)
  }
})
test('a firefighter beside the player still reports nothing, an officer there does',()=>{
  const {arena,player,r}=scene({look:'day'}),unit={kind:'engine',hp:90,p:vec(0,1,0)}
  r.units.push(unit)
  for(const [role,sees] of [['engine',false],['ambulance',false],['patrol',true]]){
    unit.kind=role
    arena.crowd.armed=[{unit,role,p:player.eye.clone().add(vec(4,-1.5,0))}]
    assert.equal(r.sighted(),sees,role)
  }
})
