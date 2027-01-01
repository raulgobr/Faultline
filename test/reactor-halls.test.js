import test from 'node:test'
import assert from 'node:assert/strict'
import {district} from '../src/game/district.js'
import {floorPlan} from '../src/game/floor-plan.js'
import {furnishStorey} from '../src/game/furnish.js'
import {REACTOR_BOX,machine} from '../src/game/areas/reactor-models.js'
import {geometry} from '../src/game/geometry.js'
import {MODELS} from '../tools/models/reactor.mjs'
import {bakedFile,bakedShapes} from './helpers/models.js'
import {vec,rot,H,MAT as M} from '../src/game/common.js'

const {towers}=district({areas:['power']}),station=towers.filter(b=>b.area==='power'),halls=station.filter(b=>b.works)
const named=(made,shape)=>made.parts.filter(a=>a.shape===shape)
const baked=bakedShapes(),triangles=name=>baked.get(name).length/3

test('every machine of the reactors is baked for near and far, within its budget',()=>{
  assert.deepEqual(Object.keys(REACTOR_BOX).sort(),[...Object.keys(MODELS),'nuTower'].sort())
  for(const name of Object.keys(MODELS)){
    assert.ok(baked.has(name)&&baked.has(name+'+'),name+' is not baked')
    assert.ok(triangles(name)<=4000&&triangles(name+'+')<=30000,name+' is too heavy')
    assert.ok(triangles(name+'+')>triangles(name),name+' gains nothing near by')
  }
  assert.ok(bakedFile('reactor').length<=512*1024)
  const a=machine('nuCask',0x123456,{at:vec(3,1,2),q:rot(0,1),k:[1,2,1]})
  assert.ok(Math.abs(a.p.y-1)<1e-9&&Math.abs(a.s.y-2*REACTOR_BOX.nuCask[1][1])<1e-9)
})

test('the halls of the station are one wide room with the machine in it',()=>{
  const turbines=halls.filter(b=>b.works==='turbine')
  assert.equal(turbines.length,3)
  for(const b of turbines){
    const plan=floorPlan(b),made=furnishStorey(b,0,plan),[a]=named(made,'nuTurbine')
    assert.equal(named(made,'nuTurbine').length,1,'one turbine on the ground floor')
    const hall=plan.rooms(0).find(r=>r.use==='works')
    assert.ok((hall.x1-hall.x0)*(hall.z1-hall.z0)>450,'the hall is open')
    for(const {x,z} of plan.pillars)assert.ok(Math.abs(x-a.p.x)>2.3||Math.abs(z-a.p.z)>8.6,'a column stands in the turbine')
  }
})

test('from every desk of the control room one looks at the wall diagram',()=>{
  const b=halls.find(b=>b.works==='control'),made=furnishStorey(b,1,floorPlan(b))
  const [board]=named(made,'nuMimic'),desks=named(made,'nuDesk')
  assert.equal(named(made,'nuMimic').length,1)
  assert.ok(desks.length>=4&&named(made,'nuPanel').length>=8)
  for(const d of desks){
    // Whoever sits there looks along -z of the desk.
    const look=vec(0,0,-1).applyQuaternion(d.q),to=board.p.clone().sub(d.p).setY(0).normalize()
    assert.ok(look.dot(to)>.7,'this desk looks away from it')
  }
  assert.ok(made.seats.length>=2,'somebody is on duty')
})

test('every hall can be walked: free doors, and a way from the stairs to each of them',()=>{
  const known=new Set([...Object.keys(geometry()),...baked.keys()])
  for(const b of halls)for(let f=0;f<b.levels;f++){
    const plan=floorPlan(b),made=furnishStorey(b,f,plan),where=b.name+' '+f
    assert.ok(made.parts.length<1500,where)
    for(const a of made.parts)if(a.shape.startsWith('nu'))assert.ok(known.has(a.shape),a.shape)
    for(const r of plan.rooms(f))for(const d of r.doors){
      const x=d.p.x-d.dir.x*.55,z=d.p.z-d.dir.z*.55
      const blocked=made.solids.some(o=>{
        const at=vec(x-o.p.x,0,z-o.p.z).applyQuaternion(o.q.clone().invert())
        return Math.abs(at.x)<o.s.x/2+.3&&Math.abs(at.z)<o.s.z/2+.3
      })
      assert.ok(!blocked,where+': something stands in a door of the '+r.use)
    }
  }
})

test('no house over the stairs takes the letters off a roof',()=>{
  const signed=name=>station.filter(b=>b.name===name&&b.crown.some(a=>a.mat===M.SIGN)).length
  for(const name of ['TURBINE HALL','FIRE BRIGADE','VISITOR CENTRE','PUMP HOUSE'])assert.equal(signed(name),1,name)
})

test('the wires of a lamp do not come out of the floor above it',()=>{
  // Metres from the middle of a strip lamp to the end of its wires, see rooms-lamps.mjs.
  const WIRES=.415,FINISH=.012
  let seen=0
  for(const b of [...halls,...towers.slice(0,24)])for(let f=0;f<Math.min(2,b.rows.length-1);f++){
    const lamps=named(furnishStorey(b,f,floorPlan(b)),'stripLamp'),above=b.base+(f+1)*H+FINISH
    for(const a of lamps)assert.ok(a.p.y+WIRES<=above+1e-6,b.name+' '+f+': '+(a.p.y+WIRES-above).toFixed(2)+' m too high')
    seen+=lamps.length
  }
  assert.ok(seen>40,seen+' lamps')
})
