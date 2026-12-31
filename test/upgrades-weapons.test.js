import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {UPGRADES,createUpgrades,valueAt} from '../src/game/upgrades.js'
import {RANGE} from '../src/game/shotgun.js'
import {strikeCraft} from '../src/game/pilot.js'
import {ARMOR_DELAY,TOOLS,rot,vec} from '../src/game/common.js'
import {tankRun} from './helpers/tank.js'

await Physics.ready()

// What the cards promise is what the weapons do: each number is measured in the city
// and then looked for in the sentence, with nothing bought and with everything.
const FULL=20,LEVELS=[0,FULL]
function bought(level){
  const perks=createUpgrades({career:{active:()=>level},score:{total:0}},null)
  perks.refresh()
  return perks
}
function promises(id,level,...parts){
  const u=UPGRADES.find(u=>u.id===id),text=u.effect(valueAt(u,level)).replaceAll('\u00a0',' ')
  for(const part of parts)assert.ok(text.includes(part),`${part} was measured, but the card says: ${text}`)
}
const metres=m=>+m.toFixed(1)+' m'

function city(t){
  const seen=[],arena=new Arena('free',(type,p,size)=>{seen.push({type,size})})
  t.after(()=>arena.dispose())
  const count=type=>seen.filter(e=>e.type===type).length
  const step=(seconds,controls={})=>{
    for(let i=0;i<Math.round(seconds/dt);i++)arena.step(dt,{origin:vec(2,40,96),dir:vec(0,-1,0),weapon:0,fire:false,...controls})
  }
  return {arena,seen,count,step}
}

test('bolts, meteors and gravity wells reach as far as their cards say',t=>{
  const {arena,step}=city(t),radii={},{blast}=arena
  // Cars that blow up nearby have blasts of their own, all of them smaller.
  arena.blast=function(p,radius,dir,hit,source,shot){
    const kind=shot?.kind??(radius>20?'well':'car')
    ;(radii[kind]??=[]).push(metres(radius))
    return blast.call(this,p,radius,dir,hit,source,shot)
  }
  for(const level of LEVELS){
    arena.perks=bought(level)
    arena.cooldowns.fill(0)
    for(const [id,weapon,seconds,blasts] of [['impulse',0,.6,1],['meteor',3,5,6],['well',2,3.5,1]]){
      radii[id]=[]
      step(dt,{weapon,fire:true})
      step(seconds)
      assert.equal(radii[id].length,blasts,id)
      promises(id,level,...radii[id])
    }
  }
})

test('the gun, the shells and the cutter do in the city what their cards say',t=>{
  const {arena,count,step,seen}=city(t),lost=[]
  const eye=vec(3,66,96),dir=vec(-.32,-.27,-.9).normalize()
  for(const level of LEVELS){
    arena.perks=bought(level)
    arena.heat=arena.overheat=0
    arena.cooldowns.fill(0)
    seen.length=0
    for(let i=0;i<900&&!arena.overheat;i++)step(dt,{weapon:4,fire:true})
    promises('barrel',level,count('auto')+' rounds')
    let pellets=0
    const {ray}=arena.physics
    arena.physics.ray=(from,way,reach,...more)=>{pellets+=reach===RANGE;return ray.call(arena.physics,from,way,reach,...more)}
    step(dt,{weapon:8,fire:true})
    arena.physics.ray=ray
    promises('shells',level,pellets+' heavy pellets')
    // One pulse of the beam into a side that is still whole.
    const hit=arena.physics.ray(eye,dir.clone().setX(level?-.5:-.28).normalize(),300),b=hit.obj
    assert.equal(b.kind,'tower')
    const bays=()=>b.rows.reduce((n,row)=>n+row.tiles.filter(tile=>tile.alive).length,0),before=bays()
    arena.cut(hit,dir)
    lost.push(before-bays())
    promises('cutter',level,`${arena.perks.cutter} ${level?'bays':'bay'}`)
    step(1)
  }
  assert.ok(lost[0]>0&&lost[1]>=lost[0]*2.5,'bays per pulse: '+lost)
})

test('flight, grapple, armor and repair keep what their cards say',t=>{
  const {arena,step}=city(t),keys=new Set(),input={stickX:0,stickY:0,held:key=>keys.has(key)}
  const player=new Player(),said=[],ui={notify:text=>said.push(text)},audio={play(){}}
  const response=arena.response=new Response(arena,player)
  const fly=(seconds,...held)=>{
    keys.clear()
    for(const key of held)keys.add(key)
    for(let i=0;i<seconds/dt;i++)player.move(dt,input,arena)
    return player.velocity.length()
  }
  for(const level of LEVELS){
    arena.perks=bought(level)
    player.flying=true
    player.arrival=0
    player.eye.set(2,200,100)
    player.yaw=0;player.pitch=0;player.orient()
    promises('flight',level,metres(fly(2,'KeyW'))+'/s in flight',metres(fly(2,'KeyW','ShiftLeft'))+'/s with Shift')
    // Straight down onto the street.
    player.eye.set(2,200,100)
    player.pitch=-1.546;player.orient()
    const {ray}=arena.physics
    let range=0
    arena.physics.ray=(from,way,reach,...more)=>{range=reach;return ray.call(arena.physics,from,way,reach,...more)}
    player.action('KeyQ',arena,ui,audio)
    arena.physics.ray=ray
    assert.ok(player.tether)
    promises('grapple',level,Math.round(range)+' m away',`pulls at ${Math.round(fly(1,'KeyQ'))} m/s`)
    fly(.1)
    // A blow that takes half of the armor without the plates.
    response.hp=100
    arena.time+=9
    response.hurt({v:vec(0,0,1),power:50})
    const share=(100-response.hp)/50
    if(level)promises('armor',level,Math.round(100-100*share)+'% less')
    else assert.equal(share,1)
    arena.time+=ARMOR_DELAY+.1
    const hp=response.hp=30
    for(let i=0;i<60;i++)response.step(dt)
    promises('repair',level,Math.round(response.hp-hp)+'% a second')
  }
  step(dt)
})

test('a tank loads faster and takes more, as the cards of the vehicles say',t=>{
  const run=tankRun(t,{x:0,z:100}),{arena,player,keys}=run
  run.start()
  run.face(0,.02)
  run.step(1)
  for(const level of LEVELS){
    arena.perks=bought(level)
    run.step(3)
    const {length}=run.seen('tankShot'),at=[]
    keys.add('Fire')
    run.step(7,()=>{if(run.seen('tankShot').length>length+at.length)at.push(arena.time)})
    keys.delete('Fire')
    promises('loader',level,`every ${(Math.floor((at[1]-at[0])*10+.35)/10).toFixed(1)} s`)
    // In portions, so that the last one does not blow it up.
    const {craft}=player,full=craft.hp
    let taken=0
    while(craft.hp>40){strikeCraft(arena,player,20,player.eye);taken+=20}
    const all=taken/(full-craft.hp)*full
    promises('hull',level,Math.round(all)+' points')
    craft.hp=full
  }
})

test('longer blades hit what was out of reach',t=>{
  const {arena,count}=city(t),wall=arena.physics.ray(vec(3,20,96),vec(-.3,0,-1).normalize(),200)
  assert.equal(wall.obj.kind,'tower')
  const way=wall.normal.clone().negate()
  for(const level of LEVELS){
    arena.perks=bought(level)
    TOOLS.forEach((tool,weapon)=>{
      if(!tool.reach)return
      const reach=+(tool.reach*(level?1.5:1)).toFixed(2)
      promises('blades',level,`${tool.name.toLowerCase().replace('katana','Katana')} ${reach} m`)
      // Between the old reach and the new one.
      const origin=wall.p.clone().addScaledVector(way,-tool.reach*1.25),before=count('bladeHit')
      arena.melee=null
      arena.cooldowns.fill(0)
      for(let i=0;i<50;i++)arena.step(dt,{origin,dir:way,weapon,fire:i<(tool.icon==='chainsaw'?40:1)})
      assert.equal(count('bladeHit')>before,!!level,tool.name+' at level '+level)
    })
  }
})

// The same shots into the same tower, at first with nothing bought. One city for each.
const broken=[]
for(const level of LEVELS)test(level?'at full level a bolt and a well break clearly more than before':'a bolt and a well into a tower, with nothing bought',t=>{
  const {arena,step}=city(t),origin=vec(3,66,96),dir=vec(0,0,-1).applyQuaternion(rot(-.28,-.335))
  arena.perks=bought(level)
  const b=arena.physics.ray(origin,dir,300).obj
  assert.equal(b.kind,'tower')
  const bays=()=>b.rows.reduce((n,row)=>n+row.tiles.filter(tile=>tile.alive).length,0),whole=bays(),lost=[]
  step(dt,{origin,dir,fire:true})
  step(.5)
  lost.push(whole-bays())
  step(dt,{origin,dir,weapon:2,fire:true})
  step(3.4)
  lost.push(whole-bays())
  broken.push(lost)
  if(!level)return
  // The well leaves little of the tower either way.
  const [[bolt,both],[strong,all]]=broken
  assert.ok(strong>bolt*1.5&&all>both,`bays lost to the bolt, and with the well: ${broken.join(', now ')}`)
})
