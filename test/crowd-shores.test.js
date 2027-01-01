import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Crowd} from '../src/game/crowd.js'
import {Effects} from '../src/game/effects.js'
import {AREAS,FIELD,LINKS,WATER,WEST,WEST_DAM,landAt} from '../src/game/world.js'
import {heightAt} from '../src/game/terrain.js'
import {lotsOf} from '../src/game/areas/kit.js'
import {ID,PITCH,part,vec} from '../src/game/common.js'
import {Floors} from '../src/game/floors.js'
import {constrain} from '../src/game/crowd-avoid.js'
import {crosses,curbDistance,pavement} from '../src/game/crowd-routing.js'
import {keepAshore,pavementBeyond,shoreCurb} from '../src/game/crowd-streets.js'
import {shoreWalks} from '../src/game/crowd-shores.js'
import {GATHERING,shoreCity} from './helpers/shore-city.js'

const dt=1/60
const walks=(ids,extra)=>{
  const city=shoreCity(ids,extra),graph={blocks:new Map(),nodes:[]}
  return {city,...graph,districts:shoreWalks(city,graph)}
}
const all=AREAS.map(a=>a.id)
const pairs=nodes=>nodes.flatMap(a=>a.links.filter(b=>a.p.x<b.p.x||a.p.x===b.p.x&&a.p.z<b.p.z).map(b=>[a,b]))
// Streets that leave a lattice point of the plan, counted without the graph.
const arms=(i,j)=>{
  const near=[[-12,0],[12,0],[0,-12],[0,12]].filter(([x,z])=>shoreCurb(i*PITCH+x,j*PITCH+z)<-6.9)
  return near.length
}

test('the kerb follows the streets that exist, not every line of the lattice',()=>{
  // The middle of the street at the docks and of a yard line without a street.
  assert.ok(curbDistance(-672,-28)<0,'line -12 is a street')
  assert.ok(curbDistance(-728,-28)>0,'line -13 runs through a lot')
  assert.equal(pavement(-728,-28),.22)
  assert.equal(pavement(-672,-28),.02)
  assert.ok(curbDistance(-480,56)<0,'the road to the west bridge')
  assert.ok(curbDistance(-480,0)>0,'the quay beside it')
  assert.ok(curbDistance(-400,504)<0,'the dam')
  assert.ok(curbDistance(0,0)<0,'the island keeps its lattice')
  assert.ok(curbDistance(-480,-336)<0&&curbDistance(-480,-330)>0,'the slip at the fort, nine metres wide')
})

test('every lot of every district has a ring of corners on its pavement',()=>{
  const {nodes}=walks(all)
  for(const area of AREAS)for(const {x0,x1,z0,z1} of lotsOf(area)){
    const own=nodes.filter(n=>n.p.x>x0&&n.p.x<x1&&n.p.z>z0&&n.p.z<z1&&!n.rest)
    assert.ok(own.length>=4,area.id)
    for(const [x,z] of [[x0,z0],[x1,z0],[x0,z1],[x1,z1]]){
      const inward=[x===x0?1:-1,z===z0?1:-1],street=shoreCurb(x-inward[0]*7,z+inward[1]*3)<0&&shoreCurb(x+inward[0]*3,z-inward[1]*7)<0
      if(street)assert.ok(own.some(n=>Math.hypot(n.p.x-x,n.p.z-z)<4.7),area.id+' '+x+' '+z)
    }
  }
  for(const n of nodes){
    assert.ok(landAt(n.p.x,n.p.z,1),'on land')
    assert.ok(shoreCurb(n.p.x,n.p.z)>3,'on the pavement')
  }
})

// The path along the water goes on over the bare lanes for landing craft.
const slip=(x,z)=>LINKS.some(l=>l.to==='slip'&&x>l.low&&x<l.high&&Math.abs(z-l.line*PITCH)<l.wide*.5)
test('crossings only lead over a street where three or four of them meet',()=>{
  const {nodes}=walks(all)
  let crossings=0
  for(const [a,b] of pairs(nodes)){
    const middle=vec().lerpVectors(a.p,b.p,.5)
    if(!crosses(a,b)){
      for(let t=0;t<=1;t+=.05){
        const x=a.p.x+(b.p.x-a.p.x)*t,z=a.p.z+(b.p.z-a.p.z)*t
        assert.ok(shoreCurb(x,z)>0||slip(x,z),'a pavement stays off the road')
      }
      continue
    }
    crossings++
    assert.ok(shoreCurb(middle.x,middle.z)<-7)
    assert.ok(Math.abs(a.p.distanceTo(b.p)-21.48)<.01)
    assert.ok(arms(Math.round(middle.x/PITCH),Math.round(middle.z/PITCH))>2)
    assert.ok(crosses(b,a))
  }
  assert.ok(crossings>150)
})

test('long sides of large lots have corners in between, and every shore is one connected graph',()=>{
  const {nodes}=walks(all)
  for(const [a,b] of pairs(nodes))if(!a.rest&&!b.rest)assert.ok(a.p.distanceTo(b.p)<35,'no longer than on the island')
  const seen=new Set()
  let parts=0
  for(const n of nodes){
    if(seen.has(n))continue
    parts++
    const queue=[n]
    seen.add(n)
    for(const m of queue)for(const k of m.links)if(!seen.has(k)){seen.add(k);queue.push(k)}
  }
  // The large airport joins the west, the south and the east. Roads through the
  // country and over the channel have no pavement.
  assert.equal(parts,7,'the shores with the airport, the hills, Meridian and four places in the country')
})

test('a building, a container and the foot of a crane take their place in the way',()=>{
  const free=walks(['docks']),line=-560+10.74
  const between=(nodes,a,b)=>pairs(nodes).some(([u,v])=>Math.abs(u.p.z-v.p.z)<.01&&Math.abs(u.p.z-(56+10.74))<.01&&Math.min(u.p.x,v.p.x)<a&&Math.max(u.p.x,v.p.x)>b)
  assert.ok(between(free.nodes,line+5,line+15))
  const crane={name:'crane',category:'crane',x:-540,z:66,yaw:0,members:[{id:'leg',on:[],mass:9,hp:90,parts:[{p:vec(0,4,0),s:vec(2,8,2)}]}]}
  assert.ok(!between(walks(['docks'],{structures:[crane]}).nodes,line+5,line+15),'the foot of a crane')
  const high={...crane,members:[{...crane.members[0],parts:[{p:vec(0,14,0),s:vec(2,8,2)}]}]}
  assert.ok(between(walks(['docks'],{structures:[high]}).nodes,line+5,line+15),'its boom is far above')
  const box={kind:'container',p:vec(-540,1.5,66),s:vec(6,2.6,2.4)}
  assert.ok(!between(walks(['docks'],{props:[box]}).nodes,line+5,line+15),'a container')
})

test('people gather at the places that a builder has named',()=>{
  const {districts,nodes}=walks(['pier'],{places:[GATHERING]})
  const square=nodes.filter(n=>n.rest?.share>.5)
  assert.equal(square.length,4)
  for(const n of square)assert.ok(Math.hypot(n.p.x-GATHERING.x,n.p.z-GATHERING.z)<12)
  assert.ok(square.some(n=>n.links.some(m=>!square.includes(m))),'somebody can get there')
  for(const a of square)for(const b of a.links)for(let t=0;t<=1;t+=.02)
    assert.ok(shoreCurb(a.p.x+(b.p.x-a.p.x)*t,a.p.z+(b.p.z-a.p.z)*t)>0,'without walking over a road')
  // One over the water moves to the closest place on land.
  const wet=walks(['pier'],{places:[{...GATHERING,x:440}]}).nodes.filter(n=>n.rest?.share>.5)
  assert.ok(wet.length>=2&&wet.every(n=>landAt(n.p.x,n.p.z,1)))
  assert.ok(districts[0].runs.some(r=>r.a.rest?.share>.5))
})

test('a lane between two rows of houses is a place to gather too, with a way to the street',()=>{
  // Six metres wide, in the middle of a lot of the old town.
  const lane={name:'Lane',x:540,z:-86,kind:'crowd',area:'oldtown'}
  const {nodes}=walks(['oldtown'],{houses:[[540,-102],[540,-70]],places:[lane]})
  const own=nodes.filter(n=>n.rest?.share>.5)
  assert.equal(own.length,2)
  assert.ok(own.every(n=>n.p.z===-86)&&own[0].links.includes(own[1]))
  const way=own.flatMap(n=>n.links).filter(n=>!own.includes(n))
  assert.ok(way.length>0&&way.every(n=>shoreCurb(n.p.x,n.p.z)>3&&shoreCurb(n.p.x,n.p.z)<4.5&&n.links.length>2),'it meets a pavement')
})

test('the water stops people where they are, on every shore and along the dams',()=>{
  const at=(x,z)=>keepAshore(vec(x,0,z),2)
  assert.equal(at(-455,0).x,WEST.right-2)
  assert.equal(at(0,820).z,820,'the airport goes on behind the old field')
  assert.equal(at(0,1500).z,FIELD.bottom-2)
  assert.equal(at(-1030,700).x,FIELD.left+2)
  // A lake in the hills: they wade out to its shore and stay in the country.
  const lake=at(-430,-1370)
  assert.ok(heightAt(lake.x,lake.z)>WATER&&Math.hypot(lake.x+430,lake.z+1370)<230)
  assert.equal(at(-380,520).z,WEST_DAM.bottom-2)
  assert.equal(at(-380,520).x,-380)
  // Nobody is held up where a dam meets the shore.
  for(const x of [-459,-461.5,-462,-462.5,-465]){const p=at(x,504);assert.ok(p.x===x&&p.z===504)}
  assert.equal(at(300,0).x,234)
})

function town(ids,extra){
  const fx=new Effects(),city=shoreCity(ids,extra)
  const arena={fx,city,projectiles:[],wells:[],cars:[],physics:{ray:()=>null},response:{units:[],shots:[]},emit(){},score:{}}
  const crowd=new Crowd(arena)
  arena.crowd=crowd
  return {arena,crowd}
}
const run=(crowd,seconds,eye)=>{for(let i=0;i<seconds*60;i++)crowd.step(dt,eye)}

test('everybody in a district keeps to its pavements, crossings, quays and squares',()=>{
  const {crowd}=town(['power','oldtown','pier'],{places:[GATHERING]}),eye=vec(600,1.7,300)
  crowd.step(dt,eye)
  const folk=crowd.people.filter(a=>a.p.x>400)
  assert.ok(folk.length>200)
  run(crowd,50,eye)
  let road=0,standing=0
  for(const a of folk){
    assert.ok(landAt(a.p.x,a.p.z,1.9),'on land')
    if(shoreCurb(a.p.x,a.p.z)<-.4&&!a.crossing)road++
    if(a.act)standing++
    assert.ok(Math.abs(a.p.y-pavement(a.p.x,a.p.z))<.3)
  }
  assert.ok(road<=2,road+' strayed onto the road')
  assert.ok(standing>4,'some have stopped to look')
  assert.ok(folk.filter(a=>Math.hypot(a.p.x-GATHERING.x,a.p.z-GATHERING.z)<13).length>5,'the square is not empty')
})

test('residents of a house in a large lot come out towards the nearest street and count as evacuated',()=>{
  const {crowd,arena}=town(['refinery'],{houses:[[-700,400]]})
  const [house]=arena.city.towers,saved=[]
  arena.score.evacuate=a=>saved.push(a)
  const line=pavementBeyond(house,'x',1)
  assert.equal(line,-672-10.74)
  crowd.event('blast',vec(-722,1,418),6)
  run(crowd,60,vec(-640,1.7,400))
  assert.ok(saved.length>=2,saved.length+' reached a pavement')
  for(const a of saved)assert.ok(landAt(a.p.x,a.p.z,1))
})

test('nobody walks through a wall or the leg of a crane, but where it stood',()=>{
  const leg={id:'leg',parts:[part(0,3,0,2,6,2,0x445566)]},wall=Object.assign(part(-700,1.4,-60,.5,2.8,30,0x888888),{solid:true})
  const city=shoreCity(['docks'],{structures:[{name:'Crane',x:-600,z:-60,members:[leg]}]})
  city.fixed.push(wall)
  const member={id:'leg',standing:true}
  const arena={fx:new Effects(),city,projectiles:[],wells:[],cars:[],physics:{ray:()=>null},response:{units:[],shots:[]},emit(){},score:{},
    structures:{list:[{members:[member]}]}}
  const crowd=arena.crowd=new Crowd(arena),a=crowd.add(vec(-600.6,.22,-60))
  constrain(crowd,a)
  assert.ok(Math.abs(a.p.x+600)>1.4||Math.abs(a.p.z+60)>1.4,'pushed out of the leg')
  member.standing=false
  a.p.set(-600.6,.22,-60)
  constrain(crowd,a)
  assert.equal(a.p.x,-600.6)
  a.p.set(-700.1,.22,-55)
  constrain(crowd,a)
  assert.ok(Math.abs(a.p.x+700)>.6,'pushed off the wall')
})

test('residents come out of a real door, on the side where the way to the street is free',()=>{
  const fence=Object.assign(part(-684.5,1.4,400,.5,2.8,60,0x888888),{solid:true})
  const {crowd,arena}=town(['refinery'],{houses:[[-700,400]]}),[house]=arena.city.towers
  const sides=()=>{
    crowd.queue.length=0
    crowd.evacuation=new WeakMap()
    crowd.event('blast',vec(-722,1,418),6)
    return new Set(crowd.queue.map(job=>job.place+job.side))
  }
  assert.deepEqual([...sides()],['x1'],'the street is to the east')
  const other=town(['refinery'],{houses:[[-700,400]],fixed:[fence]})
  other.crowd.event('blast',vec(-722,1,418),6)
  assert.ok(other.crowd.queue.length>0&&other.crowd.queue.every(job=>job.place+job.side!=='x1'),'a fence is in the way')
  house.fronts=[0]
  assert.deepEqual([...sides()],['z1'],'there is only one door')
})

test('people stand on the boards of a deck and not in them',()=>{
  const floors=new Floors(),deck={p:vec(490,.32,232),s:vec(12,.2,60),q:ID}
  floors.add(deck,{left:484,right:496,top:202,bottom:262})
  floors.add({p:vec(600,.9,232),s:vec(4,1.8,4),q:ID},{left:598,right:602,top:230,bottom:234})
  floors.add({p:vec(5,.4,20),s:vec(4,.2,4),q:ID},{left:3,right:7,top:18,bottom:22})
  const field={list:[],floors}
  assert.ok(Math.abs(pavement(490,232,field)-.42)<1e-9)
  assert.equal(pavement(480,232,field),.22,'beside it')
  assert.equal(pavement(600,232,field),.22,'too high to step on')
  assert.equal(pavement(504,232,field),.02,'the road')
  assert.equal(pavement(12,20,field),pavement(12,20),'the island stays as it was')
  assert.equal(pavement(9,20,field),.22)
})

test('people run from steel that gives way, a charge and a train off its rails',()=>{
  const {crowd}=town(['oldtown']),eye=vec(640,1.7,0)
  run(crowd,.2,eye)
  for(const [kind,away] of [['steelGroan',28],['steelBreak',16],['trainDerail',40],['chargeBlow',24],['floorCave',24]]){
    const a=crowd.people.find(b=>!(b.panic>0||b.heardAt>0)&&b.p.distanceTo(eye)<200)
    crowd.event(kind,vec(a.p.x+away,3,a.p.z),4)
    run(crowd,2,eye)
    assert.ok(a.panic>0,kind)
    crowd.nextMinor=0
    for(const b of crowd.people)b.panic=b.heardAt=b.warnUntil=0
  }
})
