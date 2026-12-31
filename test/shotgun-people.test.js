import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Physics,stepSize} from '../src/game/physics.js'
import {fireShell} from '../src/game/shotgun.js'
import {addPellet,strikePerson} from '../src/game/shotgun-people.js'
import {Crowd} from '../src/game/crowd.js'
import {seeded,vec} from '../src/game/common.js'
import {harborRun} from './helpers/harbor-run.js'

await Physics.ready()

// An empty street in the city, with only the people that a test puts there.
function street(t){
  const {arena,player,cues}=harborRun(t,{eye:[2,1.67,150]}),{eye}=player,crowd=arena.crowd=new Crowd(arena)
  arena.random=seeded(11)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  crowd.refreshBins()
  // Bodies fall in full only near the eyes of the player.
  crowd.step(stepSize,eye,player)
  return {arena,crowd,eye,of:kind=>cues.filter(c=>c.kind===kind).length,
    stand(x,z,facing=1){
      const a=crowd.add(vec(x,.16,z))
      a.from=a.dest
      a.dest=a.from.links[0]
      a.face.set(0,0,facing)
      a.v.set(0,0,0)
      a.speed=0
      crowd.refreshBins()
      return a
    },
    // At this height of somebody, or at a place between two of them.
    shoot(a,height){fireShell(arena,eye.clone(),vec(a.x??a.p.x,(a.p?.y??.16)+height,a.z??a.p.z).sub(eye).normalize())},
    run(seconds){
      for(let i=seconds/stepSize;i>0;i--){
        arena.step(stepSize,{origin:eye,dir:player.dir})
        crowd.step(stepSize,eye,player)
      }
    }}
}
// One person, and exactly these pellets: [part, strength] each.
function hit(s,a,metres,...pellets){
  const g={energy:0}
  for(const [bodyPart,energy] of pellets){
    const y={head:1.62,torso:1.2,arm:1.2,leg:.5}[bodyPart],contact={person:a,bodyPart,dist:metres,p:a.p.clone().add(vec(.05,y,0))}
    g.contact??=contact
    g.energy+=energy
    addPellet(g,contact,energy,vec(0,0,-1))
  }
  strikePerson(s.arena,g)
  return a
}

test('a load from less than five metres throws people a step or two back, wherever they face',t=>{
  const s=street(t)
  for(const [metres,facing] of [[2,1],[3.4,-1],[4.6,1]]){
    const a=s.stand(2,150-metres,facing),z=a.p.z
    s.shoot(a,1.2)
    assert.ok(a.dead&&a.ragdoll?.reaction.kind==='thrown')
    s.run(.2)
    const {v}=a.ragdoll.body,speed=Math.hypot(a.v.x,a.v.z)
    assert.ok(speed>1&&speed<5&&v.every(n=>Math.abs(n)<12),'with the weight of a body, not like a doll')
    s.run(2.6)
    const back=z-a.p.z
    assert.ok(back>.8&&back<4.5,`${back.toFixed(1)} m back from ${metres} m`)
    s.crowd.remove(s.crowd.people.indexOf(a))
  }
})

test('far away a single pellet makes people stagger or limp, two in the chest kill',t=>{
  const s=street(t),at=()=>s.stand(2,122)
  const ribs=hit(s,at(),28,['torso',.57]),arm=hit(s,at(),28,['arm',.57]),leg=hit(s,at(),28,['leg',.57])
  for(const a of [ribs,arm,leg])assert.ok(!a.dead&&a.injury&&!a.injury.down&&a.recover>0)
  assert.equal(leg.injury.bodyPart,'leg')
  // They are pushed along by it.
  assert.ok(ribs.v.z<-.3)
  assert.ok(hit(s,at(),14,['torso',.83],['torso',.83]).dead)
  assert.ok(hit(s,at(),14,['head',.83]).dead)
  assert.equal(s.arena.score.injured,3)
  assert.equal(s.arena.score.fatalities.civilian,2)
})

test('the more pellets in a leg, the worse',t=>{
  const s=street(t),load=(n,e)=>Array.from({length:n},()=>['leg',e])
  const one=hit(s,s.stand(2,140),10,...load(1,.92)),three=hit(s,s.stand(3,140),10,...load(3,.92)),many=hit(s,s.stand(4,140),6,...load(5,1))
  assert.ok(!one.injury.down&&three.injury.down&&many.injury.down)
  assert.equal(many.injury.severity,3)
  assert.ok(![one,three,many].some(a=>a.dead))
  // Up and gone after a while, except for the last one.
  const z=many.p.z
  s.run(9)
  assert.ok(!one.injury&&many.injury&&Math.abs(many.p.z-z)<4)
})

test('a vest keeps far pellets out without blood, a close load still kills',t=>{
  const s=street(t),officer=()=>Object.assign(s.stand(2,136),{role:'patrol',occupation:'patrol'})
  const load=(n,e)=>Array.from({length:n},()=>['torso',e])
  const a=hit(s,officer(),14,...load(4,.83))
  assert.ok(!a.dead&&a.injury.down,'four pellets from fourteen metres bring him to his knee')
  assert.ok(!a.wounds?.length&&!s.of('blood'))
  assert.ok(hit(s,officer(),3,...load(9,1)).dead)
  assert.ok(hit(s,officer(),14,['head',.83]).dead,'a vest does not cover the face')
  assert.equal(s.arena.score.fatalities.officer,2)
})

test('one shell hits several people in its cone, each with pellets of their own and each once',t=>{
  const s=street(t),z=150-15,row=[-.24,.24].map(x=>s.stand(2+x,z)),beside=s.stand(3.6,z)
  let contacts=0
  for(let n=0;n<4&&!row.every(a=>a.dead);n++){
    const before=s.of('contact')
    s.shoot({x:2,z},1.2)
    contacts=Math.max(contacts,s.of('contact')-before)
  }
  assert.equal(contacts,2,'one blow for each of them')
  assert.ok(row.every(a=>a.dead||a.injury)&&!beside.dead&&!beside.injury)
  assert.equal(s.arena.score.fatalities.civilian,row.filter(a=>a.dead).length)
})
