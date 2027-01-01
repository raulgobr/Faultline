import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Effects} from '../src/game/effects.js'
import {reactorEffects,setAge} from '../src/game/effects-reactor.js'
import {launch,fly,gust} from '../src/game/effects-reactor-throw.js'
import {GroundMap,GROUND} from '../src/render/nuke-ground.js'
import {frontWind} from '../src/render/nuke-wind.js'
import {cloudAt,flashAt,frontAt,gainAt,hueAt,lightAt,FIREBALL,FRONT,LAST,REACH} from '../src/game/effects-reactor-plan.js'
import {vec} from '../src/game/common.js'
import {declarations,reachable,count} from './helpers/glsl.js'
import {alive} from './helpers/webgl.js'
import {smallArena,smallEffects,smallRenderer,smallView} from './helpers/scene.js'

const site=()=>vec(575,14,-430)
const complaints=gl=>{
  const all=[...new Set([...gl.errors,...gl.empty.map(name=>name+' has no texture')])]
  gl.errors.length=gl.empty.length=0
  return all
}
const seconds=(from,to,step)=>Array.from({length:Math.round((to-from)/step)+1},(_,i)=>from+i*step)
// The simulation as far as the picture reads it.
const plant=(state,more={})=>({name:'reactor',state,heat:1,left:0,front:0,p:site(),...more})
function play(arena,fx,ticks){
  for(let i=0;i<ticks;i++){
    arena.time+=1/60
    fx.time+=1/60
    reactorEffects.step(fx,1/60,arena)
  }
  return fx.nuke
}

test('The ball grows to 160 m, rolls up into a ring, and the head stands at 450 to 700 m for three minutes',()=>{
  const widest=Math.max(...seconds(0,8,.1).map(t=>cloudAt(t).tube))
  assert.ok(widest>FIREBALL*.93&&widest<=FIREBALL,'radius '+widest)
  assert.equal(cloudAt(1).ring,0)
  assert.ok(cloudAt(20).ring>90&&cloudAt(20).tube<100)
  for(const t of [45,90,180]){
    const c=cloudAt(t)
    assert.ok(c.high>450&&c.high+c.tube<=705,t+' s: '+c.high+' + '+c.tube)
    assert.ok(c.torn<.5&&c.left===1,'still solid after '+t+' s')
  }
  assert.equal(cloudAt(LAST).left,0,'nothing pops out at the end')
  let last=0
  for(const t of seconds(0,LAST,1)){const {high}=cloudAt(t);assert.ok(high>=last-1e-9);last=high}
})
test('The flash is one soft swell and the light after it only ever fades',()=>{
  const turns=f=>{
    const list=seconds(0,30,1/120).map(f)
    return list.filter((v,i)=>i&&i<list.length-1&&v>list[i-1]&&v>=list[i+1]).length
  }
  assert.equal(turns(flashAt),1)
  assert.equal(turns(lightAt),1)
  assert.ok(flashAt(1/60)<.6*Math.max(...seconds(0,1,1/120).map(flashAt)),'comes up over some pictures')
  assert.ok(flashAt(1.5)<.01,'gone after a second and a half')
  assert.ok(gainAt(.6)<.6&&gainAt(25)>.99,'the eye closes and opens again')
  const [,green]=hueAt(.1),[,later,blue]=hueAt(30)
  assert.ok(green>.85&&later<.55&&blue<.1,'white turns to red')
  assert.ok(frontAt(0)===1&&frontAt(REACH)===0)
})
test('Whoever asked the system for less motion gets a faint flash',()=>{
  const fx=new Effects()
  reactorEffects.cues.reactorAlarm(fx,site())
  assert.ok(fx.nuke.calm===false)
  reactorEffects.cues.reactorBlast(fx,site())
  setAge(fx.nuke,.12)
  const full=fx.nuke.flash
  fx.nuke.calm=true
  setAge(fx.nuke,.12)
  assert.ok(fx.nuke.flash<full*.05&&fx.nuke.flash>0)
})
test('Nothing exists while the station runs, and the whole blast follows from its state',()=>{
  const fx=new Effects(),arena=smallArena({reactor:plant('running'),viewer:vec(100,2,-400)})
  play(arena,fx,30)
  assert.equal(fx.nuke??null,null)
  arena.reactor.state='alarm'
  assert.ok(play(arena,fx,2)&&!fx.nuke.on)
  arena.reactor.state='critical'
  const before=fx.sprites.length
  play(arena,fx,90)
  assert.ok(fx.sprites.length>before+10,'steam and dust')
  // No event at all, as after a jump: the state alone is enough.
  arena.reactor.state='blast'
  play(arena,fx,60*12)
  assert.ok(fx.nuke.on&&Math.abs(fx.nuke.age-12)<.1)
  assert.ok(fx.nuke.drift.x>20&&fx.nuke.drift.z<0,'the wind takes it along')
  assert.ok(Math.abs(fx.nuke.front-170*fx.nuke.age)<20)
  // The simulation stops its front where it hurts nobody any more.
  Object.assign(arena.reactor,{state:'after',front:720})
  play(arena,fx,60*8)
  assert.ok(fx.nuke.front>3000,'the wave runs on over land and sea')
  assert.ok(fx.nuke.ash>.5,'ash 480 m away')
  // It ends once, and the ruin does not blow up again.
  fx.nuke.start=fx.time-LAST+.1
  play(arena,fx,30)
  assert.equal(fx.nuke,null)
})
test('Burning pieces fly out of the ball, draw soot, and come down',()=>{
  const fx=new Effects()
  fx.eye.set(300,2,-300)
  const list=launch(fx,{site:vec(575,0,-430),cloud:cloudAt(.9)}),{ring}=fx.streamers,from=ring.next
  assert.equal(list.length,26)
  let high=0
  for(let i=0;i<60*40&&list.length;i++){
    fx.time+=1/60
    fly(fx,list,1/60)
    for(const c of list)high=Math.max(high,c.p.y)
  }
  assert.equal(list.length,0,'all of them have landed')
  assert.ok(high>200&&high<1300,'highest '+high)
  const pieces=(ring.next-from+ring.capacity)%ring.capacity
  assert.ok(pieces>60&&pieces<600,pieces+' pieces of trail leave room for rockets')
})
test('The front throws dust at the player once, in the moment in which it passes',()=>{
  const fx=new Effects(),n={site:vec(575,0,-430),front:0,frontMass:.8},eye=vec(200,2,-300),d=Math.hypot(375,130)
  n.front=d-60;gust(fx,n,eye,1/60)
  assert.equal(fx.sprites.length,0)
  for(let i=0;i<40;i++){n.front=d+i*2.8;gust(fx,n,eye,1/60)}
  const passed=fx.sprites.length
  assert.ok(passed>20&&passed<120,passed+' sprites')
  const [s]=fx.sprites
  assert.ok(s.v.x<-10&&s.v.z>0,'away from the blast')
  n.front=d+400;gust(fx,n,eye,1/60)
  assert.equal(fx.sprites.length,passed)
})
test('The map of the ground knows the bay, the flat land and the mountains',()=>{
  const rows=[],gl=new Proxy({},{get:(_,k)=>k==='createTexture'?()=>({}):k==='texSubImage2D'?(...a)=>rows.push([a[3],a[8].filter((_,i)=>i%2===0)]):
    typeof k==='string'&&k===k.toUpperCase()?1:()=>{}})
  const map=new GroundMap({gl})
  let pictures=0
  while(!map.grow())pictures++
  assert.ok(pictures>100,'spread over many pictures')
  const at=(x,z)=>{
    const i=Math.round((x-GROUND.left)/GROUND.cell),j=Math.round((z-GROUND.top)/GROUND.cell),[from,list]=rows.find(([y,l])=>j>=y&&j<y+l.length/GROUND.wide)
    return list[(j-from)*GROUND.wide+i]
  }
  assert.ok(at(330,-240)<-3,'water of the bay')
  assert.ok(Math.abs(at(570,-430))<1,'the station stands on flat ground')
  assert.ok(at(-60,-1950)>350,'the summit')
})
test('The card is prepared while the alarm sounds, costs nothing before, and gives everything back',()=>{
  const {gl,renderer}=smallRenderer(),arena=smallArena(),fx=smallEffects(),view=smallView()
  const draw=(quality='high')=>{arena.time+=.02;renderer.render(arena,smallView({...view,quality}),fx)}
  draw();draw()
  const held=()=>({...alive(gl),Shader:0,Program:0}),before=held(),programs=alive(gl).Program,calls=gl.draws.length
  draw()
  const usual=gl.draws.length-calls
  const own=new Effects()
  reactorEffects.cues.reactorAlarm(own,site())
  fx.nuke=own.nuke
  let most=0
  for(let i=0;i<300&&renderer.nuke.tried<0;i++){
    const had=alive(gl).Program
    draw()
    most=Math.max(most,alive(gl).Program-had)
  }
  assert.equal(renderer.nuke.tried,2,'tried once before the blast')
  assert.equal(most,1,'one program per picture')
  assert.deepEqual(complaints(gl),[])
  const prepared=alive(gl).Program,from=gl.draws.length
  draw()
  assert.equal(gl.draws.length-from,usual,'an alarm draws nothing more')
  reactorEffects.cues.reactorBlast(own,site())
  for(const age of [.05,2,15,60,200]){
    setAge(own.nuke,age)
    own.nuke.front=170*age;own.nuke.frontMass=frontAt(own.nuke.front);own.nuke.ash=1
    draw()
    assert.deepEqual(complaints(gl),[],age+' s')
  }
  assert.equal(alive(gl).Program,prepared,'nothing is compiled at the moment of the blast')
  assert.ok(prepared>programs)
  // Other qualities bring shaders of their own. The cloud stays while they compile.
  for(const [quality,level] of [['medium',1],['low',0]]){
    for(let i=0;i<8;i++){
      draw(quality)
      assert.ok(renderer.nuke.shown,'no cloud in picture '+i+' after the change to '+quality)
    }
    assert.equal(renderer.nuke.tried,level,quality)
    assert.deepEqual(complaints(gl),[],quality)
  }
  fx.nuke=null
  draw()
  const after=held()
  assert.ok(after.Texture<=before.Texture+2&&after.Framebuffer<=before.Framebuffer+6,JSON.stringify([before,after]))
  assert.deepEqual(complaints(gl),[])
})
test('The blue shaft costs one draw in the last minute, and only the cloud covers smoke behind it',()=>{
  const {gl,renderer}=smallRenderer(),arena=smallArena({reactor:plant('alarm')}),fx=smallEffects(),own=new Effects()
  const draw=()=>{arena.time+=.02;renderer.render(arena,smallView(),fx)}
  const used=()=>{const from=gl.draws.length;draw();return gl.draws.length-from}
  play(arena,own,2)
  fx.nuke=own.nuke
  for(let i=0;i<300&&renderer.nuke.tried<0;i++)draw()
  draw()
  const before=used(),g=renderer.geometry.buffers
  arena.reactor.state='critical'
  play(arena,own,60)
  assert.ok(own.nuke.glow>.2,'glow '+own.nuke.glow)
  assert.equal(used()-before,1)
  assert.ok(renderer.nuke.behind(g)===g)
  arena.reactor.state='blast'
  play(arena,own,120)
  draw()
  const covered=renderer.nuke.behind(g)
  assert.ok(covered!==g&&covered.depth!==g.depth&&covered.normal===g.normal)
  assert.equal(own.nuke.glow,0)
  fx.nuke=null
  draw()
  assert.ok(renderer.nuke.behind(g)===g)
  assert.deepEqual(complaints(gl),[])
})
test('Trees hear of the front while it runs, and are left alone otherwise',()=>{
  const {gl,renderer}=smallRenderer(),arena=smallArena(),fx=smallEffects(),own=new Effects()
  const shock=()=>[...frontWind(fx.nuke)]
  assert.deepEqual(shock(),[0,0,0,0])
  arena.reactor=plant('blast')
  play(arena,own,60)
  fx.nuke=own.nuke
  const [x,z,front,on]=shock()
  assert.deepEqual([x,z,on],[own.nuke.site.x,own.nuke.site.z,1])
  assert.ok(front>=FRONT*.9&&Math.abs(front-own.nuke.front)<.01,'front '+front)
  // The value reaches the program that draws the trees.
  const program=renderer.geometry.surface,set=program.set,seen=[]
  program.set=function(name,...rest){if(name==='shock')seen.push([...rest[0]]);return set.call(this,name,...rest)}
  arena.time+=.02
  renderer.render(arena,smallView(),fx)
  assert.deepEqual(seen,[[x,z,front,1]])
  own.nuke.front=REACH+20*FRONT
  assert.deepEqual(shock(),[0,0,0,0])
  assert.deepEqual(complaints(gl),[])
})
test('Every shader of the blast keeps to sixteen textures and declares no name twice',()=>{
  const {gl,renderer}=smallRenderer(),arena=smallArena(),fx=smallEffects(),own=new Effects()
  reactorEffects.cues.reactorBlast(own,site())
  fx.nuke=own.nuke
  const all=new Set()
  for(const quality of ['high','medium','low'])for(let i=0;i<130;i++){
    arena.time+=.02
    renderer.render(arena,smallView({quality}),fx)
    if(renderer.nuke.tried==={high:2,medium:1,low:0}[quality])break
  }
  for(const p of renderer.nuke.programs.values())all.add(p.id)
  assert.equal(all.size,11)
  for(const p of all)for(const {source} of p.shaders){
    const list=declarations(source),live=reachable(list),seen=new Set()
    const total=list.filter(d=>d.kind==='uniform'&&/sampler/.test(d.type)&&live.has(d.name)).reduce((n,d)=>n+count(d,list),0)
    assert.ok(total<=16,total+' textures')
    for(const d of list){
      if(d.kind==='prototype')continue
      const key=d.kind==='function'?d.name+'('+d.signature+')':d.name
      assert.ok(!seen.has(key),key+' is declared twice')
      seen.add(key)
    }
    assert.ok(!/undefined|NaN|null|\[object/.test(source.replace(/\/\/.*$/gm,'')))
  }
})
