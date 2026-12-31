import test from 'node:test'
import assert from 'node:assert/strict'
import {ID,vec} from '../src/game/common.js'
import {SHARES,updateSignals} from '../src/game/signals.js'
import {TrafficGrid} from '../src/game/traffic-grid.js'
import {streetAt} from '../src/game/street-net.js'
import {GuidedCars} from '../src/game/guided-cars.js'

// What a step no longer does each time must not be missed by anybody.

test('Every traffic light has its turn within a few steps, and shows the same as before',()=>{
  const lens=param=>({param,signal:true,shape:'drum',s:vec(.2,.1,.2),color:0,mat:0})
  const lamps=Array.from({length:23},(_,i)=>({kind:'lamp',p:vec(i*56-560,4,(i%5)*56),q:ID,parts:[lens(0),lens(1),lens(2)]}))
  const twins=lamps.map(o=>({...o,parts:[lens(0),lens(1),lens(2)]})),states=list=>list.map(o=>o.state).join('')
  for(const time of [3,9.1,14.7]){
    updateSignals(twins,time)
    let changed=0
    for(let turn=40;turn<40+SHARES;turn++){
      const before=states(lamps)
      updateSignals(lamps,time,null,turn)
      if(before!==states(lamps))changed++
    }
    assert.equal(states(lamps),states(twins))
    assert.ok(changed>1,'the work is not shared out')
  }
})

test('Wrecks at rest stay on the streets between two surveys, moving ones are seen at once',()=>{
  const grid=new TrafficGrid(),along=streetAt(0,0),across=streetAt(1,0)
  const wreck=(z,resting)=>({body:{},mass:1.55,s:vec(2,1.6,4.6),q:ID,p:vec(0,.84,z),resting})
  const still=wreck(21,true),loose=wreck(-20,false),active=new Set([still,loose])
  const on=(street,o)=>grid.streets[street].filter(h=>h===o.footprint).length
  let tick=0
  const next=()=>{grid.tick=tick++;grid.update(active,null)}
  for(let i=0;i<9;i++){
    next()
    assert.ok(on(along,still)===1&&on(along,loose)===1&&grid.streets.flat().length===2,`tick ${i}`)
    assert.ok(grid.first[along]<-20&&grid.last[along]>21)
  }
  // Pushed onto the crossing, it is in the way of the other street right away.
  still.resting=false
  still.p.z=0
  const fresh=wreck(-60,false)
  active.add(fresh)
  next()
  assert.ok(on(across,still)&&on(along,fresh)===1)
  still.resting=true
  for(let i=0;i<4;i++){next();assert.ok(on(across,still)&&on(along,still),`tick ${i} at the crossing`)}
  assert.equal(on(across,still),1)
  active.delete(fresh)
  next()
  assert.equal(on(along,fresh),0)
  active.clear()
  for(let i=0;i<4;i++)next()
  assert.equal(grid.streets.flat().length,0)
})

test('A car that races past something at rest has its body in time',()=>{
  const dt=1/60,body={setEnabled(){},setTranslation(){},setRotation(){}}
  for(let start=0;start<12;start++){
    const car={p:vec(0,.8,-30-start*.11),q:ID,s:vec(2,1.6,4.6),body,velocity:24},physics={steps:0}
    const block={p:vec(3.4,.6,0),s:vec(1.2,1.2,1.2),body,resting:true,beforeV:null}
    const guides=new GuidedCars(physics,[car]),arena={active:new Set([block]),falling:[],bridges:[]}
    let looks=0
    const reach=guides.reach
    guides.reach=function(...box){looks++;return reach.apply(this,box)}
    for(let i=0;i<140;i++){
      physics.steps++
      guides.update(arena,dt)
      car.p.z+=car.velocity*dt
      if(Math.abs(car.p.z)<3+car.bound+block.bound)assert.ok(!car.parked,`${car.p.z} m away without a body`)
    }
    assert.ok(car.parked,'the body stays on for good')
    assert.ok(looks<60,`${looks} looks in 140 ticks`)
  }
})
