import assert from 'node:assert/strict'
import { Arena } from '../src/game/arena.js'
import { Physics, stepSize } from '../src/game/physics.js'
import { vec, seeded, TOOLS } from '../src/game/common.js'
import { Effects } from '../src/game/effects.js'
import { Player } from '../src/game/player.js'
import { Response } from '../src/game/response.js'
import { Crowd } from '../src/game/crowd.js'
import { MAX_RUINS } from '../src/game/ruins.js'
import { onNorthbank } from '../src/game/world.js'

// Run a repeatable, high-damage session without waiting for wall time or
// rendering frames. This exercises the simulation and particle updates only.
await Physics.ready()
// Keep the event and effects stream independent of the scripted shots.
// The game itself continues to use its normal sources of variation.
const originalRandom=Math.random
Math.random=seeded(10987)
const random = seeded(2754)
const player = new Player()
const origin = player.eye
const effects = new Effects()
const arena = new Arena('free', (kind,p,size,dir,obj) => {
  if(kind==='excavate')effects.craters=arena.craters
  effects.emit(kind,p,size,origin,dir,obj)
  arena.crowd?.event(kind,p,size,dir,obj)
  arena.response?.event(kind,p,size)
})
arena.fx=effects
arena.detail=1
arena.crowd=new Crowd(arena)
arena.response=new Response(arena,player)
const playerView=player.view({quality:'medium',fov:72})
let peakStars=0, peakUnits=0
const towers = arena.city.towers
const ticksPerSecond = Math.round(1 / stepSize)
const duration = process.argv.includes('--long') ? 900 : 300
let dir, weapon, peakRubble = 0

try {
  for (let tick = 0; tick < duration * ticksPerSecond; tick++) {
    if (tick % 80 === 0) {
      const targets = towers.filter(t => t.rows.length)
      const tower = targets.length ? targets[Math.floor(random() * targets.length)] : towers[tick % towers.length]
      origin.set((random() - .5) * 310, 120 + random() * 55, (random() - .5) * 310)
      const aim = vec(tower.x, random() * .4 * tower.top, tower.z)
      // These probes are launched from high above the streets. Select
      // the five ranged weapons, leaving melee to close-contact tests.
      weapon = Math.floor(random() * TOOLS.findIndex(tool=>tool.reach))
      if(onNorthbank(tower.x,tower.z)){
        origin.x=56+(origin.x*.87)
        origin.z=-595+origin.z*.79
      }
      dir = aim.sub(origin).normalize()
      // Include traffic, cable and water entry while the deployment wave
      // is active, then revisit the city with every crossing cut.
      if(tick%3600===800){
        const crossing=arena.bridges.find(b=>b.roadOpen)
        if(crossing){
          const target=crossing.deck[14].p
          origin.copy(target).setY(39)
          dir=vec(0,-1,0)
          weapon=0
        }
      }
      if(tick%3600===2560){
        // Return to the same Northbank intersection. This exercises
        // growth of an existing depression and the blocked approach.
        origin.set(56,44,-560)
        dir=vec(0,-1,0)
        weapon=3
      }
      player.weapon=weapon
      player.yaw=Math.atan2(-dir.x,-dir.z)
      player.pitch=Math.asin(dir.y)
      player.orient()
      playerView.q.copy(player.q)
    }
    if (tick % 112 === 20 || tick % 112 === 68) arena.grab(origin, dir)
    arena.step(stepSize, {origin, dir, weapon, fire: tick % 60 < 50})
    arena.crowd.step(stepSize,origin)
    effects.step(stepSize, arena)
    peakStars=Math.max(peakStars,arena.response.level)
    peakUnits=Math.max(peakUnits,arena.response.units.length)
    if(tick%8===0){
      playerView.eye.copy(origin)
      arena.crowd.build(playerView)
      effects.build(arena,playerView,player)
    }
    arena.score.tick(stepSize)
    const {scene, targets} = arena.physics
    // The player probe is the only collider that has no target entry.
    assert.equal(scene.colliders.len(), targets.size + 1, 'Stale collider on step ' + tick)
    peakRubble = Math.max(peakRubble, arena.rubble.size)
    if ((tick + 1) % (30 * ticksPerSecond) === 0) {
      for (const obj of arena.objects) {
        assert.ok(obj.collider.isValid(), obj.kind + ' collider')
        assert.ok([...obj.p.toArray(), ...obj.q.toArray()].every(Number.isFinite), obj.kind + ' transform')
      }
      for(const actor of [...arena.response.shots,...arena.crowd.people])assert.ok(actor.p.toArray().every(Number.isFinite))
      const {people,indoors,occupants}=arena.crowd
      // The dead of a house no longer take up a place.
      assert.equal(people.filter(a=>a.indoor&&!a.dead).length,indoors)
      assert.ok(indoors>=0&&indoors<=16)
      assert.ok(occupants.visible.length<=263)
      for(const m of occupants.rig.parts)assert.ok(m.p.toArray().every(Number.isFinite))
      assert.ok(arena.response.hp>0 && arena.response.hp<=100)
      assert.ok(arena.ruins.length<=MAX_RUINS)
      assert.ok(people.length<=1200)
      assert.ok(arena.rubble.size<=195)
      assert.ok(effects.foam.length<=8)
      assert.ok(arena.craters.cellCount<=arena.craters.cellLimit)
      for(const patch of arena.craters.patches.values())assert.ok(patch.collider.isValid())
      for(const b of arena.bridges)for(const u of b.units){
        if(!u.visible)continue
        assert.ok(u.p.toArray().every(Number.isFinite)&&u.q.toArray().every(Number.isFinite))
        if(u.collider)assert.ok(u.collider.isValid())
      }
      for(const heap of arena.ruins){
        assert.ok(heap.steps.length<=heap.limit,`${heap.steps.length} steps, limit ${heap.limit}`)
        assert.equal(heap.steps.length,heap.colliders.length)
        assert.ok(heap.colliders.every(c=>c.isValid() && targets.get(c.handle)===heap))
      }
      console.log({seconds:(tick+1)/ticksPerSecond,score:arena.score.total,peakRubble,
        ruins:arena.ruins.length,rssMiB:Math.round(process.memoryUsage.rss()/1048576),
        peakStars,peakUnits,objects:arena.objects.length,falling:arena.falling.length,
        crowd:arena.crowd.people.length,colliders:scene.colliders.len(),bridges:arena.score.counts.bridge,
        craters:arena.craters.list.length,cells:arena.craters.cellCount})
    }
  }
  assert.equal(peakStars,6)
  assert.equal(arena.bridges.length,4,'the city includes the south crossing')
  assert.ok(arena.bridges.every(b=>!b.roadOpen),'all crossings lose support')
  assert.equal(arena.score.counts.bridge,arena.bridges.length,'each crossing scores once')
  assert.ok(arena.craters.cellCount>0,'Street excavations from live shots')
  assert.ok(arena.ruins.length>0,'Lasting rubble from real collapses')
  // The units of six stars, their escorts, ambulances and fire engines, and those on
  // their way home. The caps of difficulty.js hold for units on duty only: of 25 at once
  // in 0.13.0, 15 were on duty, 3 came to the rescue and 7 were driving home.
  assert.ok(peakUnits>=8 && peakUnits<=30,peakUnits+' units at once')
  assert.ok(arena.score.collapses > 0 && arena.score.vehicles > 0)
  assert.ok(peakRubble > 100 && peakRubble < 200, 'Debris recycling')
} finally {
  Math.random=originalRandom
  arena.dispose()
}
