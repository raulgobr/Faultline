import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat,seeded,MAT,PITCH,H} from '../src/game/common.js'
import {district,makeTower} from '../src/game/district.js'
import {signalPhase,light,traffic,updateCar,updateSignals} from '../src/game/traffic.js'
import {approachCrossing} from '../src/game/crowd-routing.js'
import {GroundLight} from '../src/game/ground-light.js'
import {landSun} from '../src/game/shadow-projection.js'
import {LandCasters,farHouse} from '../src/game/land-casters.js'
import {LANDS} from '../src/game/world.js'
import {BlockMap,MAP,SURFACE} from '../src/render/block-map.js'
import {vehicleShapes} from '../src/game/automotive.js'
import {coach} from '../src/game/automotive-coach.js'
import {buildUnit,updateUnit} from '../src/game/fleet.js'

const makeBlock=()=>makeTower(28,28,5,5,6,0,seeded(3),7)
test('R055 three successive junctions run separate clocks with clear opposing lanes over two cycles',()=>{
  const city=district()
  const junctions=[-PITCH,0,PITCH], at=x=>city.props.filter(p=>p.kind==='lamp'&&Math.abs(p.p.x-x)<12&&Math.abs(p.p.z)<12)
  const groups=junctions.map(at)
  assert.ok(groups.every(a=>a.length===4))
  const starts=new Set()
  for(const [index,lamps] of groups.entries()){
    const x=junctions[index]
    starts.add(signalPhase(0,0,x,0))
    let safe=0,held=0
    for(let i=0;i<176;i++){
      const time=i/4
      updateSignals(lamps,time)
      const states=[light(time,0,x,0),light(time,1,x,0)]
      assert.ok(states.includes(0))
      assert.equal(states[0],light(time+22,0,x,0))
      for(const lamp of lamps){
        const axis=Math.abs(1-2*lamp.q.y*lamp.q.y)>.5?1:0
        assert.equal(lamp.state,states[axis])
        const on=lamp.parts.filter(a=>a.signal&&a.mat===MAT.GLOW)
        assert.ok(on.length>0&&on.every(a=>a.param===lamp.state))
      }
      const a={from:{p:vec(x-7.94,.23,8.79)},dest:{p:vec(x+7.94,.23,8.79)},p:vec(x-7.94,.23,7.1),lane:0}
      const speed=approachCrossing(a,time,vec(),1.6)
      if(a.crossing){
        assert.equal(states[0],0)
        assert.ok(speed>=1.73)
        safe++
      }else if(states[0]===2){
        assert.ok(speed<.001)
        held++
      }
    }
    assert.ok(safe>7&&held>50)
  }
  assert.equal(starts.size,3)
})

test('R056 storefront light starts outside each threshold and goes out with the damaged bay',()=>{
  const b=makeBlock(),light=new GroundLight()
  const doors=b.rows[0].tiles.filter(t=>t.parts.some(a=>a.mat===MAT.GLASS&&a.param===3))
  const check=eye=>{
    light.begin(2)
    light.shops(b,eye)
    return light.spill.shapes.get('billboard')
  }
  const eye=vec(b.x,2,b.z),lit=check(eye)
  assert.equal(lit.count,4)
  for(let i=0;i<doors.length;i++){
    const door=doors[i].parts.find(a=>a.mat===MAT.GLASS)
    const a=lit.array.subarray(i*16,i*16+16)
    const p=vec(...a.subarray(0,3)),q=quat().fromArray(a,8)
    const edge=vec(0,a[5]/2,0).applyQuaternion(q).add(p)
    const axis=vec(0,0,1).applyQuaternion(door.q)
    assert.equal(a[7],38)
    assert.ok(p.y>.22&&p.y<.24&&a[15]>.1)
    assert.ok(Math.abs(edge.sub(door.p).dot(axis)-.08)<.001)
  }
  doors[1].alive=false
  assert.equal(check(eye).count,3)
  assert.equal(check(vec(160,1,160)).count,0)
  b.rows=[]
  assert.equal(check(eye).count,0)
})

test('R060 static depth projection covers the far buildings and preserves light-ray depth order',()=>{
  const city=district()
  const sun=vec(.817,.376,-.571).normalize()
  const land=new LandCasters({city:{fixed:city.fixed.filter(a=>a.mat===MAT.FAR)}})
  const matrix=landSun(sun,land.points)
  const buildings=city.fixed.filter(farHouse)
  assert.ok(buildings.length>600)
  assert.equal([...land.batch.shapes.values()].reduce((s,a)=>s+a.array.subarray(0,a.count*16).filter((v,i)=>i%16===4&&v>0).length,0),buildings.length)
  // Left out are the ridges on the horizon and what stands a kilometre from all land.
  const away=p=>Math.min(...LANDS.map(l=>Math.hypot(Math.max(l.left-p.x,0,p.x-l.right),Math.max(l.top-p.z,0,p.z-l.bottom))))
  for(const a of city.fixed)if(a.mat===MAT.FAR&&!farHouse(a))assert.ok(a.shape.startsWith('ridge')||away(a.p)>800,a.shape+' at '+[a.p.x,a.p.z])
  for(const b of buildings){
    const p=b.p.clone().applyMatrix4(matrix)
    assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1)
    const q=b.p.clone().addScaledVector(sun,-10).applyMatrix4(matrix)
    assert.ok(Math.abs(p.x-q.x)+Math.abs(p.y-q.y)<1e-8&&p.z<q.z)
  }
})

test('R061 reflection silhouettes follow individual surviving roof bays off screen and clear on reset',()=>{
  const b=makeBlock(),arena={city:{towers:[b],fixed:[]},revision:1},map=new BlockMap()
  const cell=p=>2*((Math.floor(p.z)-MAP.top)*MAP.width+Math.floor(p.x)-MAP.left)
  const i=cell(b.rows[0].tiles[1].p),j=cell(b.rows[0].tiles[2].p),roof=map.levels[0]
  const isTower=k=>map.facade[k]>>>24>=SURFACE.TOWER
  const storeys=k=>Math.round((roof[k]-b.base)/H*100)/100
  assert.equal(map.update(arena).length,1)
  assert.ok(isTower(i))
  assert.equal(storeys(i),6)
  assert.equal(map.update(arena).length,0)
  b.rows[5].tiles[1].alive=false
  arena.revision++
  assert.equal(map.update(arena).length,1)
  assert.equal(storeys(i),5)
  assert.equal(storeys(j),6)
  for(const row of b.rows)row.tiles[1].alive=false
  arena.revision++
  map.update(arena)
  assert.ok(!isTower(i)&&roof[i]===0)
  assert.equal(storeys(j),6)
  arena.city={towers:[],fixed:[]}
  assert.equal(map.update(arena).length,1)
  assert.ok(!isTower(j)&&roof[j]===0)
})

test('R062 lighter coachwork, tyre and canopy meshes match the original outline to a few centimetres',()=>{
  const shapes=vehicleShapes()
  const outline=(style,pieces,suffix)=>{
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
    let size=0
    for(const piece of pieces){
      const mesh=shapes[style+piece+suffix],{p,s}=coach(style).boxes[piece]
      size+=mesh.length
      for(let i=0;i<mesh.length;i++)if(i%8<3){
        const k=i%8,x=p[k]+mesh[i]*s[k]
        lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x)
      }
    }
    return {size,edge:[...lo,...hi]}
  }
  // Black mouldings are separate until the last level, which paints them over.
  const plain=['Shell','Cage','Glass'],mid=[...plain,'Black'],panels=[...mid,'Bonnet','Nose','Tail']
  for(const style of ['saloon','suv','hatch','van']){
    const near=outline(style,panels,''),far=outline(style,mid,'Far'),low=outline(style,plain,'Low')
    assert.ok(far.size<near.size*.35&&low.size<near.size*.12,style)
    near.edge.forEach((x,k)=>{
      assert.ok(Math.abs(x-far.edge[k])<.03,`${style} far edge ${k} ${(x-far.edge[k]).toFixed(3)}`)
      // Without its mirrors, the last level is narrower.
      if(k%3)assert.ok(Math.abs(x-low.edge[k])<.06,`${style} low edge ${k} ${(x-low.edge[k]).toFixed(3)}`)
    })
  }
  assert.ok(shapes.tyreFar.length<shapes.tyre.length*.54)
})
test('R062 rocking within the transition zone keeps tyre and glass silhouettes on both vehicle fleets',()=>{
  const car=traffic().find(a=>a.kind==='suv'&&!a.speed)
  assert.ok(car)
  const set=d=>updateCar(car,car.p.clone().add(vec(d,0,0)),1/60)
  set(36)
  const tire=car.parts.find(p=>p.shape==='tyre')
  const glass=car.parts.find(p=>p.shape==='suvGlass')
  assert.ok(tire&&glass)
  for(const d of [42.5,41.5,42.5,41.5,38.2]){
    set(d)
    assert.ok(car.parts.includes(tire)&&car.parts.includes(glass))
    assert.equal(tire.shape,'tyreFar')
    assert.equal(glass.shape,'suvGlassFar')
  }
  set(37.8)
  assert.equal(tire.shape,'tyre')
  assert.equal(glass.shape,'suvGlass')
  for(const kind of ['engine','patrol','apc']){
    const unit=buildUnit(kind)
    unit.hp=1;unit.viewDistance=67
    updateUnit(unit,1/60,.1)
    // Far away a unit has models of its own, with tyres and with its panes.
    const count=mat=>[unit.full,unit.parts].map(list=>list.filter(p=>p.mat===mat).length)
    for(const mat of [MAT.GLASS,MAT.TIRE]){
      const [near,far]=count(mat)
      assert.equal(far,near,kind)
    }
    assert.ok(count(MAT.TIRE)[1]>0,kind)
  }
})
