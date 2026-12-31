import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat,TOOLS} from '../src/game/common.js'
import {Device} from '../src/game/device.js'
import {geometry} from '../src/game/geometry.js'
import {SLOT} from '../src/game/shotgun.js'
import {MUZZLE,cycle,onScreen} from '../src/game/shotgun-model.js'

const LENS=Math.tan(57*Math.PI/360),dt=1/60

// The hands as the game submits them, `at` seconds after a shot. The change of
// tools is over and the breath is held.
function hands(aspect=16/9){
  const device=new Device(),player={weapon:SLOT,velocity:vec(),dx:0,dy:0},arena={time:10,shotgun:{firedAt:-9}}
  device.last=SLOT
  const draw=(step=dt)=>device.update(step,0,aspect,player,arena)
  draw()
  return {arena,player,draw,at(seconds){
    arena.shotgun.firedAt=arena.time-seconds
    return draw()
  }}
}
function instances(batch){
  const result=[]
  for(const [shape,{count,array:a}] of batch.shapes)for(let i=0;i<count*16;i+=16)
    result.push({shape,p:vec().fromArray(a,i),s:vec().fromArray(a,i+4),q:quat().fromArray(a,i+8)})
  return result
}
const gloves=all=>all.filter(a=>a.shape==='hand').sort((a,b)=>a.p.x-b.p.x)

test('the model uses known shapes, few instances and both hands',()=>{
  const shapes=geometry(),all=instances(hands().draw())
  assert.ok(all.length>60&&all.length<400,all.length+' instances')
  for(const a of all){
    assert.ok(shapes[a.shape],a.shape)
    for(const v of [...a.p.toArray(),...a.s.toArray(),...a.q.toArray()])assert.ok(Number.isFinite(v),a.shape)
    assert.ok(a.s.x>0&&a.s.y>0&&a.s.z>0)
  }
  assert.equal(gloves(all).length,2)
})

test('the gun stays in the picture and clear of the sight on wide and narrow screens',()=>{
  for(const aspect of [1879/922,1366/650,16/9,.56])for(const seconds of [9,0,.03,.4]){
    const view=hands(aspect),all=instances(view.at(seconds))
    for(const a of all)assert.ok(a.p.z<-.065,a.shape+' in front of the lens at '+seconds)
    const muzzle=onScreen(MUZZLE,seconds,aspect,57,vec())
    const x=muzzle.x/(-muzzle.z*LENS*aspect),y=muzzle.y/(-muzzle.z*LENS)
    // Shares of half the height. The sight itself is about .04 wide.
    assert.ok(Math.hypot(x*aspect,y)>.045&&Math.abs(x)<.6&&y<.12&&y>-.9,aspect.toFixed(2)+' '+seconds+': '+x.toFixed(3)+' '+y.toFixed(3))
  }
})

test('the pump moves back and forth once, and the left hand goes with it',()=>{
  const travel=[0,.2,.3,.36,.42,.5,.58,.84].map(t=>cycle(t).slide)
  assert.deepEqual([travel[0],travel[1],travel[2],travel.at(-2),travel.at(-1)],[0,0,0,0,0])
  assert.ok(travel[3]>.2&&travel[4]>.95&&travel[5]>0&&travel[5]<1)
  const view=hands(),rest=gloves(instances(view.at(9))),open=gloves(instances(view.at(.43)))
  // The view has its own small sway of the whole gun: compare both hands.
  const apart=pair=>pair[0].p.distanceTo(pair[1].p)
  assert.ok(apart(rest)-apart(open)>.05,(apart(rest)-apart(open)).toFixed(3))
})

test('slow motion slows the pump, a pause holds it',()=>{
  const view=hands(),slide=()=>gloves(instances(view.draw(0)))[0].p.clone()
  view.arena.shotgun.firedAt=view.arena.time
  view.draw()
  const start=slide()
  // Time stands still in the simulation, pictures go on.
  view.player.rate=0
  for(let i=0;i<40;i++)view.draw()
  assert.ok(slide().distanceTo(start)<.004)
  view.player.rate=.2
  for(let i=0;i<5*26;i++){view.arena.time+=dt*.2;view.draw()}
  assert.ok(view.arena.time-view.arena.shotgun.firedAt>.4)
  assert.ok(slide().distanceTo(start)>.04)
})

test('the tool bar has an icon and a slot for every tool',async()=>{
  const {readFileSync}=await import('node:fs')
  const ui=readFileSync(new URL('../src/hud-icons.js',import.meta.url),'utf8'),css=readFileSync(new URL('../src/style.css',import.meta.url),'utf8')
  for(const {icon} of TOOLS)assert.match(ui,new RegExp(`\\b${icon}: *'<`),icon)
  // The page sets the number of slots itself, and has it as the value to start with.
  const slots=`var\\(--slots,${TOOLS.length}\\)`
  assert.match(css,new RegExp(`#hud #tools \\{[^}]*repeat\\(${slots},`))
  assert.match(css,new RegExp(`max-width: calc\\(var\\(--box\\) \\* ${slots} \\+ var\\(--slot-gap\\) \\* \\(${slots} - 1\\)\\)`))
})
