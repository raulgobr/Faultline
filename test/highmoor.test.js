import test from 'node:test'
import assert from 'node:assert/strict'
import {district} from '../src/game/district.js'
import {AREAS} from '../src/game/world.js'
import {MAT,rot,vec} from '../src/game/common.js'
import {inscriptions} from '../src/game/labels.js'
import {MOOR} from '../src/game/areas/highmoor-models.js'
import {chalet,forms} from '../src/game/areas/highmoor-chalets.js'
import {chapel} from '../src/game/areas/highmoor-church.js'

// Highmoor, the village below the summit: what it costs, that everything has its
// place, and that its houses are panels that carry each other.
const area=AREAS.find(a=>a.id==='highmoor')
const city=district({areas:['highmoor']})
// What the village itself has put down. The tall lamps stand along every street.
const props=city.props.filter(o=>o.p.z<-1320&&o.p.z>-1600&&o.p.x>-140&&o.p.x<310&&!(o.kind==='lamp'&&o.s.y>7))
const ground=city.fixed.filter(a=>a.p.z<-1320&&a.p.z>-1600)
const towers=city.towers.filter(b=>b.area==='highmoor')
// The stations and the summit belong to the cable cars, see cableway-build.js.
const own=city.structures.filter(s=>s.owner!=='cableway'),members=own.flatMap(s=>s.members)
const STATION={x:57,z:-1589}      // the cable cars, see cableway-line.js

const roads=area.streets.map(([axis,line,from,to])=>{
  const across=[line*56-7.5,line*56+7.5],along=[from*56-7.5,to*56+7.5],[x,z]=axis?[along,across]:[across,along]
  return {x0:x[0],x1:x[1],z0:z[0],z1:z[1]}
})
const touches=(a,b,gap=.02)=>a.x1>b.x0+gap&&a.x0<b.x1-gap&&a.z1>b.z0+gap&&a.z0<b.z1-gap
function plotOf(s,m){
  const turn=rot(0,s.yaw??0),box={owner:s,name:s.name+' '+m.id,x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity}
  for(const h of m.hulls)for(let k=0;k<8;k++){
    const p=vec((k&1?1:-1)*h.s.x/2,(k&2?1:-1)*h.s.y/2,(k&4?1:-1)*h.s.z/2).applyQuaternion(h.q).add(h.p).applyQuaternion(turn)
    box.x0=Math.min(box.x0,s.x+p.x);box.x1=Math.max(box.x1,s.x+p.x);box.z0=Math.min(box.z0,s.z+p.z);box.z1=Math.max(box.z1,s.z+p.z)
  }
  return box
}
const houses=[...towers.map(b=>({owner:b,name:b.name,x0:b.x-b.w/2,x1:b.x+b.w/2,z0:b.z-b.d/2,z1:b.z+b.d/2})),...city.structures.flatMap(s=>s.members.map(m=>plotOf(s,m)))]

test('the village keeps to its budget',()=>{
  const bays=towers.reduce((n,b)=>n+b.nx*b.nz*b.levels,0)
  assert.ok(towers.length>=10&&towers.length<=14,towers.length+' towers')
  assert.ok(bays<=700,bays+' bays')
  assert.ok(own.length<=42,own.length+' structures')
  assert.ok(members.length<=520,members.length+' members')
  assert.ok(props.length<=300,props.length+' props')
  assert.ok(ground.length<=2500,ground.length+' parts of the ground')
})
test('nothing stands on a street or in another house, and the cable cars have their place',()=>{
  const wrong=[]
  for(const [i,a] of houses.entries()){
    for(const r of roads)if(touches(a,r))wrong.push(a.name+' stands on a street')
    if(a.owner.owner!=='cableway'&&Math.hypot(Math.max(a.x0-STATION.x,0,STATION.x-a.x1),Math.max(a.z0-STATION.z,0,STATION.z-a.z1))<20)wrong.push(a.name+' stands at the station')
    for(const b of houses.slice(i+1))if(a.owner!==b.owner&&!(a.owner.owner&&b.owner.owner)&&touches(a,b,.05))wrong.push(a.name+' in '+b.name)
  }
  assert.deepEqual(wrong.slice(0,8),[])
})
test('loose things stand free of walls and off the lanes of cars',()=>{
  const wrong=[]
  for(const o of props){
    if(o.kind==='tree')continue
    const a=vec(0,0,1).applyQuaternion(o.q),wide=Math.abs(a.z)*o.s.x+Math.abs(a.x)*o.s.z,deep=Math.abs(a.x)*o.s.x+Math.abs(a.z)*o.s.z
    const box={x0:o.p.x-wide/2,x1:o.p.x+wide/2,z0:o.p.z-deep/2,z1:o.p.z+deep/2},where=o.kind+' at '+o.p.x.toFixed(1)+','+o.p.z.toFixed(1)
    for(const h of houses)if(touches(box,h,.12)){wrong.push(where+' in '+h.name);break}
    for(const r of roads)if(touches(box,r,.1)){wrong.push(where+' on a street');break}
  }
  assert.deepEqual(wrong.slice(0,12),[])
})
test('every member of a chalet reaches the ground through others that exist',()=>{
  for(const form of Object.keys(forms)){
    const {members}=chalet(form,'dark',1,1),ids=new Set(members.map(m=>m.id)),stands=new Set(members.filter(m=>!m.on.length).map(m=>m.id))
    for(let i=0;i<8;i++)for(const m of members)if(m.on.filter(id=>stands.has(id)).length>=(m.needs??1))stands.add(m.id)
    assert.ok(members.every(m=>m.on.every(id=>ids.has(id))),form+' names a member it does not have')
    assert.equal(stands.size,members.length,form+' has members in the air: '+members.filter(m=>!stands.has(m.id)).map(m=>m.id))
  }
})
test('the bell hangs in the belfry and the steeple stands on it',()=>{
  const {members}=chapel(),of=id=>members.find(m=>m.id===id)
  assert.deepEqual([of('bell').on,of('steeple').on,of('belfry').on],[['belfry'],['belfry'],['shaft']])
  const bell=of('bell').hulls[0],open=of('belfry').hulls
  assert.ok(open.every(h=>Math.abs(h.p.x-bell.p.x)*2>=h.s.x+bell.s.x-.05||Math.abs(h.p.z-bell.p.z)*2>=h.s.z+bell.s.z-.05||Math.abs(h.p.y-bell.p.y)*2>=h.s.y+bell.s.y-.05),'the bell sticks in a post')
})
test('all shapes and words of the village exist',()=>{
  const known=new Set(Object.keys(MOOR)),used=new Set()
  const look=list=>{for(const a of list){
    if(/^moor/.test(a.shape))used.add(a.shape)
    assert.ok(a.mat!==undefined&&Number.isFinite(a.p.x+a.p.y+a.p.z+a.s.x+a.s.y+a.s.z),'a part without a place or a material: '+a.shape)
    if(a.mat===MAT.SIGN)assert.ok(inscriptions[a.param],'a sign without words')
  }}
  look(ground);for(const o of props)look(o.parts);for(const m of members)look(m.parts)
  for(const b of towers){look(b.crown);for(const r of b.rows)for(const t of r.tiles)look(t.parts)}
  assert.deepEqual([...used].filter(s=>!known.has(s)),[])
  assert.ok(used.size>=40,'only '+used.size+' of the shapes are used')
})
