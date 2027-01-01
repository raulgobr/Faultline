import {test} from 'node:test'
import assert from 'node:assert/strict'
import {AREAS,mainGrid,northGrid} from '../src/game/world.js'
import {PITCH} from '../src/game/common.js'
import {OUTER,blockMissing,blockShut,edges,gates,lookAtStreets,nodes,reachedAt,resetSearch,spread,startFrom} from '../src/game/street-graph.js'
import {DAM,DECK,GATE,civilNet,gridAt,isOpen,junctionAt,junctionsTotal,kindAt,nextNode,roadAt,shoreAt,
  streetAt,streetCount,streetNear,streetsTotal,stretches} from '../src/game/street-net.js'

const area=id=>AREAS.find(a=>a.id===id)
const whole=()=>[0,1,2,3].map(k=>({k,roadOpen:true,revision:0}))
const patrol={s:{x:2.1,y:1.5,z:4.9}}
// Seconds to the end of every block for somebody who comes through one gate.
function drive(gate,{areas=AREAS,bridges=whole()}={}){
  lookAtStreets({areas,bridges},[],patrol)
  resetSearch()
  startFrom(gate.edge,0)
  spread(25)
}
const reaches=({left,right,top,bottom})=>edges.some(({to},i)=>{
  const {x,z}=nodes[to]
  return reachedAt(i)<Infinity&&x>=left*PITCH&&x<=right*PITCH&&z>=top*PITCH&&z<=bottom*PITCH
})

test('every street of the world hangs together, and every district can be reached from every gate',()=>{
  for(const gate of gates){
    drive(gate)
    for(const grid of [mainGrid,northGrid,...AREAS])assert.ok(reaches(grid),`gate ${gate.k} to ${grid.id??grid.top}`)
    assert.ok(edges.every((e,i)=>reachedAt(i)<Infinity||edges[e.twin].from===gate.node||e.to===gate.node||reachedAt(e.twin)<Infinity))
  }
})

test('without its bridges the island is cut off, and everybody else still reaches each other around the bay',()=>{
  // Since 0.14 roads through the open country join the shores with Fernhill and
  // Northbank as well. Only the island has nothing but its bridges.
  for(const gate of gates){
    drive(gate,{bridges:whole().map(b=>({...b,roadOpen:false}))})
    assert.ok(!reaches(mainGrid),`gate ${gate.k}`)
    assert.ok(reaches(northGrid)&&AREAS.every(reaches),`gate ${gate.k}`)
  }
})

test('a city without districts keeps only the roads from the tunnels to its bridges',()=>{
  drive(gates[0],{areas:[]})
  assert.ok(reaches(mainGrid)&&reaches(northGrid))
  assert.ok(!reaches(area('fort'))&&!reaches(area('refinery'))&&!reaches(area('power')))
  const missing=edges.filter(e=>blockMissing(e.block))
  assert.ok(missing.length>100&&missing.every(e=>blockShut(e.block)))
  for(const gate of gates)assert.ok(!blockShut(edges[gate.edge].block))
  drive(gates[2],{areas:[]})
  assert.ok(reaches(mainGrid)&&!reaches(area('pier')))
})

test('the tunnels stand at the outer edge of the world, in line with their roads',()=>{
  assert.deepEqual(gates.map(({k,x,z,dir})=>[k,x,z,dir]),[[1,-812,56,1],[3,812,-56,3],[0,56,-1146,0]])
  assert.deepEqual(OUTER,{side:812,north:-1146})
  assert.ok(gates.every(g=>nodes[g.node].x===g.x&&nodes[g.node].z===g.z&&g.edge>=0))
})

test('roadAt knows exactly the runs of the districts, the bridges, the dams and the roads to the tunnels',()=>{
  const runs=new Set(AREAS.flatMap(({streets})=>streets.flatMap(([axis,line,from,to])=>
    Array.from({length:to-from},(_,i)=>`${axis},${line},${from+i}`))))
  for(const {left,right,top,bottom} of AREAS)for(let axis=0;axis<2;axis++)for(let line=(axis?top:left);line<=(axis?bottom:right);line++)
    for(let n=(axis?left:top);n<(axis?right:bottom);n++){
      // Over a seam a street of the neighbour goes on, that is a dam in the net.
      const street=roadAt(axis,line,n)&&kindAt(axis,line,n)!==DAM
      assert.equal(street,runs.has(`${axis},${line},${n}`),`${axis},${line},${n}`)
    }
  assert.deepEqual([kindAt(0,1,4),kindAt(0,1,-5),kindAt(1,1,-9),kindAt(1,-1,8)],[DECK,DECK,DECK,DECK])
  assert.deepEqual([kindAt(0,1,-14),kindAt(1,9,-6),kindAt(1,9,7),kindAt(1,1,-15),kindAt(1,-1,14),kindAt(0,1,-21)],[DAM,DAM,DAM,GATE,GATE,GATE])
  assert.ok(!roadAt(0,1,31)&&!roadAt(1,-32,-32)&&!roadAt(0,-33,0)&&!roadAt(0,0,32)&&!roadAt(1,40,-90))
})

test('gridAt gives the lines of the district around a point, and only of one that is built',()=>{
  assert.equal(gridAt(0,0),mainGrid)
  assert.equal(gridAt(56,-600),northGrid)
  for(const [x,z,id] of [[-650,-330,'fort'],[-650,0,'docks'],[-650,330,'refinery'],[650,-330,'power'],[650,0,'oldtown'],
    [650,330,'pier'],[0,700,'airport'],[100,-1000,'hills']])assert.equal(gridAt(x,z).id,id)
  assert.equal(gridAt(-650,0,[]),mainGrid)
  assert.equal(gridAt(-650,0,[area('fort')]).id,'fort')
  const west=shoreAt(-650,0)
  assert.deepEqual([west.left,west.right,west.top,west.bottom],[-14,-9,-9,9])
})

test('the next junction is the next street that really crosses',()=>{
  // Every stretch of the outer street of the fort leads to the next cross street.
  const cross=[...new Set(AREAS.flatMap(a=>a.streets).filter(([axis,,from,to])=>axis&&from<=-14&&to>-14).map(([,line])=>line))].sort((a,b)=>a-b)
  for(let n=-9;n<-3;n++){
    assert.equal(nextNode(0,-14,(n+.5)*PITCH,1),cross.find(line=>line>n))
    assert.equal(nextNode(0,-14,(n+.5)*PITCH,-1),cross.findLast(line=>line<=n))
  }
  // A bridge and a dam in one go.
  assert.equal(nextNode(1,1,-230,-1),-9)
  assert.equal(nextNode(0,1,230,1),9)
  assert.equal(nextNode(0,1,-740,-1),-16)
  assert.equal(nextNode(1,0,10,1),1)
  assert.equal(nextNode(1,0,10,-1),0)
})

test('streets and junctions keep their old numbers, and all numbers differ',()=>{
  for(let i=-4;i<=4;i++){
    assert.equal(streetAt(0,i),4+i)
    assert.equal(streetAt(1,i),13+i)
  }
  for(let i=-13;i<=-9;i++)assert.equal(streetAt(1,i),31+i)
  for(const j of [-13,-9,-4,0,4])for(const i of [-4,1,4])assert.equal(junctionAt(i,j),streetAt(1,j)*streetCount+streetAt(0,i))
  const streets=new Set(stretches.map(s=>streetAt(s.axis,s.line)))
  assert.ok(!streets.has(-1)&&Math.max(...streets)<streetsTotal)
  const seen=new Set()
  for(let i=-32;i<32;i++)for(let j=-32;j<32;j++){
    const n=junctionAt(i,j)
    if(n<0)continue
    assert.ok(!seen.has(n)&&n<junctionsTotal)
    seen.add(n)
  }
  assert.ok(junctionAt(9,-1)>=0&&junctionAt(-9,1)>=0&&junctionAt(-13,0)<0&&junctionAt(1,-7)<0)
})

test('drivers of the whole world never come to a dead end',()=>{
  const net=civilNet({expanded:true,bridges:whole(),areas:AREAS}),ends=new Map(),open=stretches.filter(s=>isOpen(net,s.axis,s.line,s.from))
  for(const {axis,line,low,high} of open)for(const at of [low,high]){
    const key=axis?`${at},${line*PITCH}`:`${line*PITCH},${at}`
    ends.set(key,(ends.get(key)??0)+1)
  }
  assert.ok(open.length>300&&[...ends.values()].every(n=>n>1))
  // The tunnels are for new cars only, all bridges and dams are for everybody.
  assert.ok(open.every(s=>s.kind!==GATE)&&open.filter(s=>s.kind===DECK).length===4&&
    open.filter(s=>s.kind===DAM).length===stretches.filter(s=>s.kind===DAM).length)
  // On the island of the old tests they know no other bridge than the northern one.
  const old=civilNet({expanded:true,bridges:whole()})
  assert.ok(isOpen(old,0,1,-6)&&!isOpen(old,1,1,-6)&&!isOpen(old,0,1,5)&&!isOpen(old,1,-1,10))
})

test('the street beside a yard is the nearest one that is really there',()=>{
  // In the docks no street runs along z at x=-728, the one at -672 does.
  assert.deepEqual([streetNear(0,-735,60).line,streetNear(0,-700,60).line,streetNear(1,-650,20).line],[-14,-12,1])
  assert.equal(streetNear(0,-735,60,[]).line,-4)
  const {low,high}=streetNear(0,-790,0)
  assert.deepEqual([low,high],[-504,504])
})
