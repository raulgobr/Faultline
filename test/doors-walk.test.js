import test,{before} from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/game/physics.js'
import {Arena} from '../src/game/arena.js'
import {Player} from '../src/game/player.js'
import {floorPlan} from '../src/game/floor-plan.js'
import {H,vec} from '../src/game/common.js'

const stepSize=1/60,FEET=1.64
before(()=>Physics.ready())

// A player on foot who holds W and turns towards the next point of a route.
class Visitor{
  constructor(arena,at){
    this.arena=arena
    this.player=new Player()
    this.player.eye=at.clone()
    this.player.flying=false
    this.sprint=false
    this.worst=0
    this.keys=new Set(['KeyW'])
    this.input={stickX:0,stickY:0,held:k=>this.keys.has(k)}
  }
  get feet(){return this.player.eye.y-FEET}
  tick(){
    const before=this.player.eye.y
    this.keys[this.sprint?'add':'delete']('ShiftLeft')
    this.player.move(stepSize,this.input,this.arena)
    this.arena.trafficGrid.player=this.player
    const begun=performance.now()
    this.arena.indoors.step(stepSize)
    this.arena.physics.step()
    this.worst=Math.max(this.worst,performance.now()-begun)
    return this.player.eye.y-before
  }
  stand(steps){
    this.keys.delete('KeyW')
    for(let i=0;i<steps;i++)this.tick()
    this.keys.add('KeyW')
  }
  // Walks to a point on the floor plan. Returns false when he gets stuck.
  to(x,z,near=.3,limit=900){
    const {player}=this
    for(let i=0;i<limit;i++){
      const dx=x-player.eye.x,dz=z-player.eye.z,left=Math.hypot(dx,dz)
      if(left<near)return true
      player.yaw=Math.atan2(-dx,-dz)
      player.orient()
      this.keys[left<1.2?'delete':'add']('ShiftLeft')
      if(!this.sprint)this.keys.delete('ShiftLeft')
      this.player.move(stepSize,this.input,this.arena)
      this.arena.indoors.step(stepSize)
      this.arena.physics.sync()
    }
    return false
  }
}

// Doors to pass from the street to the landing of the stairs, room by room.
function route(b,f=0){
  const plan=floorPlan(b),rooms=plan.rooms(f),inside=(r,p)=>p.x>=r.x0-.2&&p.x<=r.x1+.2&&p.z>=r.z0-.2&&p.z<=r.z1+.2
  const start=rooms.find(r=>r.doors.some(d=>d.street&&d.p.distanceTo(plan.door.p)<.6))
  const queue=[{room:start,way:[]}],seen=new Set([start])
  while(queue.length){
    const {room,way}=queue.shift()
    for(const door of room.doors)if(!door.street){
      const next=[...way,{p:door.p,dir:door.dir}]
      const {core}=plan,beyond=door.p.clone().addScaledVector(door.dir,.5)
      if(Math.abs(beyond.x-core.x)<core.w/2&&Math.abs(beyond.z-core.z)<core.d/2)return next
      const other=rooms.find(r=>r!==room&&!seen.has(r)&&inside(r,beyond))
      if(other){seen.add(other);queue.push({room:other,way:next})}
    }
  }
}

function climb(index,sprint){
  const arena=new Arena('free'),b=arena.city.towers[index],plan=floorPlan(b)
  const {door}=plan,start=door.p.clone().addScaledVector(door.dir,5).setY(b.base+FEET+.03)
  const him=new Visitor(arena,start)
  him.sprint=sprint
  him.stand(40)
  return {arena,b,plan,him}
}

test('walks from the street up all stairs to the roof and back again',()=>{
  const {arena,b,plan,him}=climb(26,false)
  const {door}=plan,doors=route(b)
  assert.ok(doors,'a way to the stairs')
  const inn=door.p.clone().addScaledVector(door.dir,-1)
  assert.ok(him.to(inn.x,inn.z),'through the entrance')
  assert.ok(arena.inside?.tower===b&&arena.inside.floor===0,'inside')
  for(const {p,dir} of doors){
    assert.ok(him.to(p.x-dir.x*.6,p.z-dir.z*.6),`to the door at ${p.x} ${p.z}`)
    assert.ok(him.to(p.x+dir.x*.6,p.z+dir.z*.6),`through the door at ${p.x} ${p.z}`)
  }
  const {stairs}=b.well,at=(u,v)=>{const p=stairs.point(u,v,0);return [p.x,p.z]}
  const up=.63,down=2.09,L=stairs.length
  for(let f=0;f<b.levels;f++){
    assert.ok(him.to(...at(.5,up)),`landing of storey ${f}`)
    assert.ok(Math.abs(him.feet-b.base-f*H)<.2,`floor ${f} at ${him.feet-b.base}`)
    assert.ok(him.to(...at(L-.5,up)),`first flight of ${f}`)
    assert.ok(Math.abs(him.feet-b.base-(f+.5)*H)<.2,`half landing ${f} at ${him.feet-b.base}`)
    assert.ok(him.to(...at(L-.5,down)),`turn on ${f}`)
    assert.ok(him.to(...at(.5,down)),`second flight of ${f}`)
  }
  assert.ok(Math.abs(him.feet-b.top)<.2,`roof at ${him.feet-b.top}`)
  const out=b.head.door
  assert.ok(him.to(...at(.5,up)))
  assert.ok(him.to(out.p.x+out.dir.x*1,out.p.z+out.dir.z*1),'out onto the roof')
  assert.ok(him.to(...at(.5,up)),'back to the stairs')
  for(let f=b.levels-1;f>=0;f--){
    assert.ok(him.to(...at(.5,down)))
    assert.ok(him.to(...at(L-.5,down)),`down from ${f+1}`)
    assert.ok(Math.abs(him.feet-b.base-(f+.5)*H)<.2,`half landing ${f} at ${him.feet-b.base}`)
    assert.ok(him.to(...at(L-.5,up)))
    assert.ok(him.to(...at(.5,up)),`down to ${f}`)
    assert.ok(Math.abs(him.feet-b.base-f*H)<.2,`floor ${f} at ${him.feet-b.base}`)
  }
  arena.dispose()
})
