import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MAT,ID,part,seeded,vec} from '../src/game/common.js'
import {makeTower} from '../src/game/district.js'
import {LandCasters,landPoints} from '../src/game/land-casters.js'
import {landSun} from '../src/game/shadow-projection.js'
import {looks,lighting} from '../src/game/looks.js'
import {heightAt} from '../src/game/terrain.js'
import {LANDS} from '../src/game/world.js'
import {ridgeRoofs} from '../src/render/ridge-shade.js'

const sunOf=id=>vec(...lighting(id).sun).normalize()
const rows=batch=>[...batch.shapes.values()].reduce((n,l)=>n+Array.from({length:l.count},(_,i)=>l.array[i*16+4]>0).filter(Boolean).length,0)
const settle=land=>{let changed=false;do changed=land.update()||changed;while(land.busy);return changed}

test('The land map holds all land under every sun, with texels of two metres at most',()=>{
  const points=landPoints([]),size=[2048,2560]
  for(const {id} of looks){
    const matrix=landSun(sunOf(id),points)
    for(const p of points){
      const q=p.clone().applyMatrix4(matrix)
      assert.ok(Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q.z))<1,id+' '+[p.x,p.y,p.z])
    }
    const m=matrix.elements,metres=[0,1].map(k=>2/Math.hypot(m[k],m[k+4],m[k+8])/size[k])
    assert.ok(Math.max(...metres)<=2.05,id+' '+metres)
  }
  for(const l of LANDS)assert.ok(points.some(p=>p.x===l.left&&p.z===l.bottom))
})
test('Towers, structures and bridges go into the land map, and out of it when they have come down',()=>{
  const tower=makeTower(28,28,5,5,6,0,seeded(3),7),beam=part(0,8,0,2,16,2,0,MAT.CONCRETE),wire=part(0,8,0,.1,16,.1,0,MAT.METAL)
  const crane={revision:0,p:vec(900,0,1200),q:ID,members:[{standing:true,parts:[beam,wire]},{standing:true,parts:[beam]}]}
  const fixed=[part(500,0,900,80,.1,80,0,MAT.ROAD),part(500,4,900,30,8,30,0,MAT.CONCRETE),part(0,-3.65,0,9000,.1,9000,0,MAT.WATER)]
  const arena={city:{fixed,towers:[tower]},structures:{list:[crane]},bridges:[]},land=new LandCasters(arena)
  assert.equal(rows(land.batch),1,'the hall, and neither road nor sea')
  assert.ok(settle(land))
  const all=rows(land.batch)
  assert.ok(all>3)
  assert.ok(!settle(land),'nothing has changed')
  crane.members[1].standing=false
  crane.revision++
  assert.ok(settle(land))
  assert.equal(rows(land.batch),all-1)
  tower.rows.length=0
  assert.ok(settle(land))
  assert.equal(rows(land.batch),2,'hall and half a crane')
})
// A wall of 100 m from west to east on a plain, in a grid like groundGrid().
function plain(){
  const wide=201,deep=201,cell=5,heights=new Float32Array(wide*deep)
  for(let i=0;i<wide;i++)for(let j=78;j<=81;j++)heights[j*wide+i]=100
  return {heights,wide,deep,cell,left:0,top:0}
}
test('A ridge keeps the sun out as far as its shadow reaches, and from nobody else',()=>{
  const sun=vec(0,1,-2).normalize(),roofs=ridgeRoofs(sun,plain()),{cell}=roofs
  const at=(x,z)=>roofs.heights[Math.round(z/cell)*roofs.wide+Math.round(x/cell)]
  assert.ok(at(500,300)<0,'towards the sun')
  for(const away of [45,105,150])assert.ok(Math.abs(at(500,405+away)-(100-away/2))<9,'metres behind it: '+away)
  assert.ok(at(500,405+240)<-5,'beyond the shadow')
  // Flat ground stands well above what its neighbours would shade.
  assert.ok(at(500,900)<-5)
  // The sun in the west shines along the ridge.
  assert.ok(ridgeRoofs(vec(-2,1,0).normalize(),plain()).heights.every((h,i)=>h<=100&&(i%roofs.wide||h<0)))
})
test('In the golden light valleys lie in the shadow of the mountains and the city does not',()=>{
  const {heights,wide,cell}=ridgeRoofs(sunOf('gold'),{...plain(),heights:new Float32Array(201*201)})
  assert.ok(heights.every(h=>h<-3),'a plain shades nobody')
  assert.ok(heightAt(-60,-1955)>380&&wide*cell>900)
})
