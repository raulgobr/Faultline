import assert from 'node:assert/strict'
import test from 'node:test'
import {FLEETS,LIVERIES,TYPES,makeAirliner} from '../src/game/airliner-models.js'
import {drawAirliner,newPose} from '../src/game/airliner-draw.js'
import {airportEffects} from '../src/game/effects-airport.js'
import {membersOf} from '../src/game/airtraffic-wreck.js'
import {loaded} from '../src/game/close-ups.js'
import {geometry} from '../src/game/geometry.js'
import {ID,vec} from '../src/game/common.js'
import {bakedMeshes,bakedShapes} from './helpers/models.js'

// The airliners: one description for the tower, the ramp and the solver, models of
// three finenesses, lamps, and the pieces that are left when one breaks.
const baked=bakedShapes(),plain=geometry(),types=Object.keys(TYPES)
const triangles=name=>(baked.get(name)?.length??0)/3
for(const [name] of baked)loaded.names.add(name)
const some=type=>Object.keys(FLEETS).find(id=>FLEETS[id].includes?.(type))??Object.keys(LIVERIES)[0]
const plane=(type,pose={})=>Object.assign(makeAirliner(type,some(type)),{state:'docked',pose:{...newPose(),...pose}})
// Counts what reaches the picture with the eye at `eye` and close-ups within 24 m.
function picture(eye,sees=true){
  const drawn=[],place=close=>({place:list=>{for(const a of list)drawn.push({name:close&&baked.has(a.shape+'+')?a.shape+'+':a.shape,close})}})
  return {drawn,eye,close:24,moving:{...place(false),close:place(true)},shadowObjects:place(false),model:a=>a,
    closeTo:(d2,radius)=>d2<(24+radius)**2,visible:()=>sees}
}
const cost=list=>list.reduce((n,a)=>n+triangles(a.name),0)

test('every shape of an airliner is baked, and the canvas has a plain one for it',()=>{
  const missing=new Set()
  for(const type of types){
    const a=plane(type),all=[...a.parts,...a.gear.flatMap(g=>g.parts),...a.pieces.flatMap(p=>[...p.parts,...p.inside])]
    for(const {shape} of all)if(shape&&shape!=='box'&&!baked.has(shape)&&!plain[shape])missing.add(shape)
  }
  assert.deepEqual([...missing],[])
  for(const type of ['narrow','freighter','bizjet'])for(const p of plane(type).pieces)for(const {shape} of p.parts)
    assert.ok(plain[shape],shape+' would be a huge box on the canvas')
})
test('the solver boxes lie within the plane and reach from nose to tail and tip to tip',()=>{
  for(const type of types){
    const {hulls}=plane(type),{long,span,high}=TYPES[type],low=vec(99,99,99),top=vec(-99,-99,-99),corner=vec()
    for(const h of hulls)for(let i=0;i<8;i++){
      corner.set(i&1?.5:-.5,i&2?.5:-.5,i&4?.5:-.5).multiply(h.s).applyQuaternion(h.q).add(h.p)
      low.min(corner)
      top.max(corner)
    }
    assert.ok(hulls.length<=20,type+' has '+hulls.length+' boxes')
    for(const [axis,size] of [['x',span],['y',high],['z',long]]){
      const reach=top[axis]-low[axis]
      assert.ok(reach>size*.9&&reach<size*1.06,type+' '+axis+' '+reach.toFixed(1)+' of '+size)
    }
    assert.ok(low.y>-.05,type+' stands in the ground')
  }
})
test('far away a plane is one small mesh, close by its parts stay within the budget',()=>{
  for(const type of types){
    const {model,long,span}=TYPES[type],whole=triangles(model+'Whole'),far=triangles(model+'Far'),a=plane(type)
    assert.ok(far>100&&far<300,type+' far '+far)
    assert.ok(whole>1500&&whole<3000,type+' middle '+whole)
    const away=picture(vec(900,60,0)),middle=picture(vec(0,20,-long/2-120))
    drawAirliner(away,a)
    drawAirliner(middle,a)
    assert.equal(away.drawn.length,1)
    assert.equal(middle.drawn.length,2)
    // The dearest places: at the nose, at an engine, behind the tail, under a wing.
    const [[x,y,z]]=TYPES[type].engines
    for(const eye of [vec(-3,2,-long/2-3),vec(-x-3,y,z-3),vec(4,4,long/2+4),vec(-span*.25,1.7,0)]){
      const near=picture(eye)
      drawAirliner(near,a)
      assert.ok(cost(near.drawn)>8000&&cost(near.drawn)<60000,type+' close '+cost(near.drawn))
      assert.ok(near.drawn.length<110,type+' takes '+near.drawn.length+' parts')
    }
  }
})
test('wheels go in, blades blur, flaps move, and nobody draws what is out of sight',()=>{
  const names=(pose,eye=vec(-9,3,-12))=>{const s=picture(eye);drawAirliner(s,plane('narrow',pose));return s.drawn.map(a=>a.name)}
  assert.ok(names({}).some(n=>n.startsWith('airWheel')))
  assert.ok(!names({gear:0}).some(n=>/Wheel|Leg/.test(n)),'wheels in the air with the gear up')
  assert.ok(names({}).some(n=>n.startsWith('airFan'))&&!names({}).includes('airFanDisc'))
  assert.ok(names({spool:.9}).includes('airFanDisc')&&!names({spool:.9}).includes('airFan+'))
  const blades=spool=>{const s=picture(vec(-9,3,-12));drawAirliner(s,plane('regional',{spool}));return s.drawn.map(a=>a.name).filter(n=>n.startsWith('airProp'))}
  assert.ok(blades(0).every(n=>n==='airProp'||n==='airProp+')&&blades(.9).includes('airPropDisc'),'the propellers turn without a blur')
  // From 130 m only what is out of its place comes on top of the whole plane.
  const away=vec(0,10,-130)
  assert.equal(names({},away).length,2)
  assert.ok(names({flaps:1},away).length>4)
  const hidden=picture(vec(0,5,-60),false)
  drawAirliner(hidden,plane('narrow'))
  assert.equal(hidden.drawn.length,0)
})
test('a fan at speed closes its engine: nobody looks through it, from either end',async()=>{
  const mesh=(await bakedMeshes('airliners')).airFanDisc,x=.05,y=.02,shown={front:0,rear:0}
  // Which way the triangles around a point half way out on the disc turn.
  for(let i=0;i<mesh.length;i+=24){
    const at=k=>[mesh[i+k*8],mesh[i+k*8+1]],turn=(a,b)=>(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0])
    const ways=[turn(at(0),at(1)),turn(at(1),at(2)),turn(at(2),at(0))]
    if(ways.every(w=>w<0))shown.front++
    if(ways.every(w=>w>0))shown.rear++
  }
  assert.ok(shown.front>0,'one looks through the intake')
  assert.ok(shown.rear>0,'one looks through the exhaust')
})
test('red is on its own left, green on its right, and at night lamps light the tail and the runway',()=>{
  const a=plane('wide'),nav=color=>a.lights.find(l=>l.kind==='nav'&&l.color===color)
  assert.ok(nav(0xff2b16).p.x<-25&&nav(0x2cff7a).p.x>25)
  for(const kind of ['strobe','beacon','landing','taxi','logo'])assert.ok(a.lights.some(l=>l.kind===kind),'no '+kind)
  const shown=look=>{
    const lit=[],beams=[],glow={add(){},push(){}},fx={glow,lit:{add:(p,power)=>lit.push({p:p.clone(),power}),beam:(p,way,power)=>beams.push(power)}}
    const o=Object.assign(plane('wide'),{id:0,state:'approach',h:60,v:70,p:vec(0,60,-80),q:ID.clone()})
    airportEffects.draw(fx,{airtraffic:{planes:[o],time:10.3}},{eye:vec(0,3,-190),look},{eye:vec(0,3,-190)})
    return {lit,beams}
  }
  const night=shown('night'),day=shown('day')
  // Two warm lamps stand on the stabiliser and shine on the emblem.
  assert.ok(night.lit.filter(l=>l.p.y>63&&l.p.z>-62).length>=2,'the tail is dark')
  assert.ok(night.beams.length===1&&day.beams.length===0&&day.lit.length===0)
})
test('a broken airliner has its own legs, no second engines and torn ends with seats',()=>{
  for(const type of ['narrow','heavy','freighter']){
    const a=plane(type),list=membersOf(Object.assign(a,{p:vec()})),byId=new Map(list.map(m=>[m.id,m]))
    const shapes=m=>m.parts.map(p=>p.shape),inside=m=>(m.inside??[]).map(p=>p.shape)
    assert.ok(shapes(byId.get('leg-nose')).includes('airNoseLeg'),type+' stands on plain legs')
    assert.equal(list.flatMap(shapes).filter(s=>s==='airFan').length,TYPES[type].engines.length*2)
    for(const id of ['front','middle','rear'])assert.ok(inside(byId.get(id)).includes('airTorn'),id+' has no torn end')
    assert.ok(!list.flatMap(shapes).includes('airTorn'),'torn ends show on a whole plane')
    assert.equal(list.flatMap(inside).some(s=>s.startsWith('airCabin')),!TYPES[type].cargo)
    assert.equal(list.flatMap(inside).includes('airBay'),!!TYPES[type].cargo)
    const mass=list.reduce((n,m)=>n+m.mass,0)
    assert.ok(mass>a.mass*.75&&mass<a.mass*1.1,type+' weighs '+mass.toFixed(0)+' of '+a.mass)
    assert.ok(byId.get('wingL').fuel>5&&byId.get('wingR').fuel>5)
  }
})
