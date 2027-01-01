import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,seeded,PITCH,ID} from '../src/game/common.js'
import {Physics} from '../src/game/physics.js'
import {makeTower} from '../src/game/district.js'
import {createBridge} from '../src/game/bridge-model.js'
import {Player} from '../src/game/player.js'
import {AREAS,CENTRAL,DAMS,HILLS,LANDS,NORTH,landAt} from '../src/game/world.js'
import {blockName,canStand,crossingAt,crossings,destination,quarterAt,quarters,relocate,streetAt} from '../src/game/navigation.js'

await Physics.ready()

// The whole world without its buildings: flat land, water, and what a test adds.
function scene(t,ids=[]){
  const physics=new Physics()
  t.after(()=>physics.dispose())
  physics.expandHarbor()
  const bridges=crossings.filter(c=>ids.includes(c.k)).map(c=>createBridge(c.k,c.road))
  for(const b of bridges)for(const d of b.deck)physics.mountBridge(d)
  const city={towers:[],parks:[],props:[],landmarks:[],bridges}
  return {physics,bridges,city,score:{mode:'free'},ruins:[],cars:[],falling:[],emit(){}}
}
function house(a,x,z,storeys=4,nx=5){
  const b=makeTower(x,z,nx,5,storeys,1,seeded(77),a.city.towers.length,true)
  b.kind='tower'
  a.physics.rebuild(b)
  a.city.towers.push(b)
  return b
}
const inside=(land,x,z)=>x>=land.left&&x<=land.right&&z>=land.top&&z<=land.bottom

test('street and air landings work on every land, in its corners and in its middle',t=>{
  const a=scene(t),player=new Player()
  for(const land of LANDS){
    const x=(land.left+land.right)*.5,z=(land.top+land.bottom)*.5
    for(const [px,pz] of [[x,z],[land.left+3,land.top+3],[land.right-3,land.bottom-3]]){
      const street=destination(a,px,pz,'street')
      assert.equal(street.mode,'street',land.id)
      assert.ok(relocate(a,player,street)&&player.grounded,land.id)
      assert.ok(inside(land,player.eye.x,player.eye.z)&&Math.abs(player.eye.y-1.735)<.01,land.id)
      const air=destination(a,px,pz,'air',90)
      assert.ok(air.mode==='air'&&air.p.y===90&&relocate(a,player,air)&&player.flying,land.id)
    }
  }
})

test('a roof on a new shore is reached from its block, but not from the block across the street',t=>{
  const a=scene(t),player=new Player()
  // Lantern Quarter has a street on every line, Ironside Docks has wide yards.
  const old=house(a,11.5*PITCH,-.5*PITCH),hall=house(a,-13*PITCH,-1*PITCH,3,6)
  const near=destination(a,old.x+15,old.z-14,'roof')
  assert.equal(near.mode,'roof')
  assert.ok(relocate(a,player,near)&&Math.abs(player.eye.y-old.top-1.735)<.2)
  assert.equal(destination(a,old.x+PITCH,old.z,'roof').mode,'air')
  // The hall stands across a line of the lattice where no street runs.
  assert.equal(destination(a,hall.x-13,hall.z+12,'roof').mode,'roof')
  assert.equal(destination(a,hall.x+13,hall.z-12,'roof').mode,'roof')
})

test('a pier over the water carries whoever arrives on foot, open water nobody',t=>{
  const a=scene(t),player=new Player()
  a.physics.solid(vec(440,-.1,336),vec(44,.6,9),{kind:'ground'})
  assert.equal(landAt(440,336),null)
  const target=destination(a,440,336,'street')
  assert.equal(target.mode,'street')
  assert.ok(relocate(a,player,target)&&player.grounded&&Math.abs(player.eye.y-1.935)<.02)
  // Beside it the nearest boards count, far from it there is only the air.
  assert.equal(destination(a,440,343,'street').mode,'street')
  const water=destination(a,360,250,'street')
  assert.ok(water.mode==='air'&&water.reason==='Open water')
})

test('the flat top of a structure can be landed on, its slope cannot',t=>{
  const a=scene(t),player=new Player(),tank={kind:'structure',name:'Tank'}
  a.physics.solid(vec(-672,6,364),vec(18,12,18),tank)
  const top=destination(a,-670,362,'roof')
  assert.equal(top.mode,'roof')
  assert.ok(relocate(a,player,top)&&Math.abs(player.eye.y-13.735)<.02)
  // On foot one arrives beside it, not inside.
  const foot=destination(a,-672,364,'street')
  assert.ok(foot.mode==='street'&&foot.adjusted&&Math.max(Math.abs(foot.p.x+672),Math.abs(foot.p.z-364))>9.3)
  a.physics.solid(vec(672,6,364),vec(18,12,18),tank,ID.clone().setFromAxisAngle(vec(1,0,0),.9))
  assert.equal(destination(a,672,364,'roof').mode,'air')
})

test('four bridges can be named and crossed on foot',t=>{
  assert.deepEqual(crossings.map(c=>c.k),[1,0,3,2])
  const a=scene(t,[0,1,2,3]),player=new Player()
  for(const c of crossings){
    assert.ok(crossingAt(c.x,c.z)===c&&blockName(c.x,c.z).zone===c.name)
    // Both ends of a deck belong to it, a point beside it does not.
    const along=c.k%2?[70,0]:[0,70],across=c.k%2?[0,40]:[40,0]
    for(const s of [-1,1]){
      assert.ok(crossingAt(c.x+s*along[0],c.z+s*along[1])===c)
      assert.equal(crossingAt(c.x+s*across[0],c.z+s*across[1]),undefined)
    }
    const target=destination(a,c.x,c.z,'street')
    assert.ok(target.deck&&relocate(a,player,target),c.name)
  }
  const south=crossings.find(c=>c.k===2)
  assert.ok(south.x===56&&south.z>CENTRAL.bottom&&south.z<462)
})

test('every point of the world has a name, and each district its own blocks',()=>{
  const zones=new Set()
  for(const area of AREAS){
    const x=(area.left+.5)*PITCH,z=(area.top+.5)*PITCH
    const first=blockName(x,z),next=blockName(x+PITCH,z+PITCH)
    assert.equal(first.zone,area.name)
    assert.match(first.block,/^[A-Z]-A1$/)
    assert.equal(next.block,first.block.replace('A1','B2'))
    zones.add(first.block)
    assert.equal(quarterAt(x,z).id,area.id)
  }
  assert.equal(zones.size,AREAS.length)
  // The quay in front of a district belongs to it, up to the water.
  assert.equal(blockName(-463,0).zone,'Ironside Docks')
  assert.equal(blockName(463,-300).zone,'Dynamo Flats')
  assert.equal(blockName(0,465).zone,'Breakwater Field')
  assert.equal(blockName(-805,-539).zone,'Fort Calder')
  for(const dam of DAMS)assert.match(blockName((dam.left+dam.right)*.5,(dam.top+dam.bottom)*.5).zone,/ (Dam|Road|Causeway)$/)
  assert.equal(blockName(-350,-300).zone,'Open water')
  assert.equal(quarters.length,2+AREAS.length)
  // Nothing has changed on the old shores.
  assert.deepEqual(blockName(0,0),{block:'E5',zone:'Financial District'})
  assert.equal(blockName(-84,-700).block,'N-A1')
})

test('streets have names, on the new shores as well as on the old ones',()=>{
  assert.equal(streetAt(30,0),'Broad St')
  assert.equal(streetAt(0,30),'6 Av')
  assert.equal(streetAt(56,-520),'Bridge Av')
  assert.equal(streetAt(28,28),null)
  // A builder may add lanes without a name inside his district.
  for(const area of AREAS)for(const [axis,line,from,to] of area.streets){
    if(!(axis?[area.top,area.bottom]:[area.left,area.right]).includes(line))continue
    const at=line*PITCH,along=(from+to)*.5*PITCH+9
    const name=streetAt(axis?along:at,axis?at:along)
    assert.match(name??'',/^[A-Z][A-Za-z0-9 ]+$/,area.id+' '+axis+' '+line)
  }
  // Between two lots without a street there is no name either.
  assert.equal(streetAt(-13*PITCH,-7.5*PITCH),null)
  // Where two streets meet both are named, with the words on their signs: on
  // every land the avenue first.
  assert.equal(streetAt(-9*PITCH,-6*PITCH),'Dockside Av & Sentry St')
  assert.equal(streetAt(0,0),'6 Av & Broad St')
  for(const {land,grid} of quarters.filter(q=>!q.area)){
    const x=grid.left*PITCH,z=grid.top*PITCH
    assert.equal(streetAt(x,z),streetAt(x,z+20)+' & '+streetAt(x+20,z),land.id)
  }
})

test('a street landing keeps clear of a big yard full of steel, and never crosses to another land',t=>{
  const a=scene(t)
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)
    a.physics.solid(vec(-672+i*9,4,56+j*9),vec(8.6,8,8.6),{kind:'structure'})
  const target=destination(a,-672,56,'street')
  assert.equal(target.mode,'street')
  assert.ok(canStand(a,target.p)&&Math.max(Math.abs(target.p.x+672),Math.abs(target.p.z-56))>22)
  // At the very edge of the hills the search stays on the hills.
  const edge=destination(a,HILLS.left+.5,HILLS.bottom-.5,'street')
  assert.ok(edge.mode==='street'&&landAt(edge.p.x,edge.p.z)===HILLS)
  assert.ok(landAt(destination(a,60,NORTH.top+.3,'street').p.x,destination(a,60,NORTH.top+.3,'street').p.z)===NORTH)
})
