import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {MISSIONS,missionOf} from '../src/game/missions-list.js'
import {GONE,absent} from '../src/game/missions-targets.js'
import {cityOf,tower} from './helpers/mission-city.js'

// A city that has the targets of all missions, as stand-ins with no more than the
// missions read of them.
function fullCity(){
  const boat=craft=>({craft,hp:100,maxHp:100,afloat:true,broken:false,gone:false,p:vec(-60,0,240),make:{tall:12}})
  const field=(kind,x,z,area)=>({plan:{kind,x,z,area},entry:{kind,name:kind,p:vec(x,2,z),obj:{body:{}}}})
  const pad=field('helicopter',-657,-378,'fort'),steel={standing:true,mass:10}
  const city=cityOf({
    towers:[tower(196,-532,9,{name:'FERRY HOUSE'}),tower(196,-588,9,{name:'UNION HOSPITAL'}),tower(20,20,15),tower(46,20,15)],
    bridges:[0,1,2,3].map(k=>({k,road:0,roadOpen:true,deck:[{start:300,end:320}]})),
    boats:[boat('freighter'),boat('motorboat')],
    structures:{list:[{name:'Cooling tower',area:'power',category:'structure',p:vec(700,0,-330),height:90,mass:10,down:false,members:[steel]}]},
    refinery:{vessels:Array.from({length:9},(_,i)=>({p:vec(-600,0,300+20*i),r:8,top:12,state:0}))},
    train:{trains:[{name:'Loop A',derailed:false,p:vec(0,8,0)}]},
    power:{revision:0,cells:new Uint8Array(4096).fill(1),sources:[{kind:'station',alive:true,p:vec(640,6,-330)}]},
    response:{level:0,points:0,hp:100,missiles:[],units:[],deploy:()=>null,lines:{left:(kind,n)=>n}},
    charges:{},hangar:{},garage:[pad.entry],rides:{wheel:{loose:false,p:vec(560,30,382)}},
    boss:{title:'Goliath',state:'away',alive:false,hp:0,maxHp:100,summon(){this.state='rising';return true}}
  })
  city.arena.city.parked=[pad.plan]
  return city
}

for(const mission of MISSIONS)test(`"${mission.title}" finds its targets and its goals work from the first look`,()=>{
  const {arena,player}=fullCity(),found=mission.find(arena),marked=[]
  assert.ok(!absent(found))
  const scene=mission.scene(found),goals=mission.goals(found,arena,player)
  assert.ok(Number.isFinite(scene.x+scene.z+scene.look.x+scene.look.y+scene.look.z))
  assert.ok(goals.some(goal=>!goal.keep))
  for(const goal of goals){
    goal.look(.1)
    goal.marks?.((p,text)=>marked.push(Number.isFinite(p.x+p.y+p.z)&&!!text))
    assert.ok(goal.text.length>3&&!goal.failed&&(goal.keep||goal.progress<1))
  }
  assert.ok(marked.every(Boolean))
  // Every one has an end: a time of its own, or a goal that counts it.
  assert.ok(mission.time>0||goals.some(goal=>goal.left?.()>0))
  assert.ok(mission.text.length<150&&mission.reward>0)
})

test('two aces need jets that can still come, and no other mission waits for what the hunt has lost',()=>{
  const {arena}=fullCity(),{lines}=arena.response,aces=missionOf('aces')
  lines.left=()=>1
  assert.ok(!absent(aces.find(arena)),'one after the other is enough')
  lines.left=()=>0
  assert.deepEqual(MISSIONS.filter(m=>absent(m.find(arena))).map(m=>m.id),['aces'])
  assert.equal(aces.find(arena),GONE)
})

test('a building that takes the next one along wins the domino',()=>{
  const {arena,player}=fullCity(),mission=missionOf('domino'),[goal]=mission.goals(mission.find(arena),arena,player)
  arena.score.chain={id:++arena.score.sequence,buildings:2}
  goal.look()
  assert.equal(goal.progress,1)
})

test('the wheel is done for when it has left its axle, whatever stands of its frames',()=>{
  const {arena,player}=fullCity(),mission=missionOf('wheel'),[goal]=mission.goals(mission.find(arena),arena,player)
  arena.rides.wheel.loose=true
  goal.look()
  assert.equal(goal.progress,1)
  assert.equal(mission.find(arena),GONE)
})
