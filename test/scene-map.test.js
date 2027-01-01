import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MAT,ID,part,seeded,vec} from '../src/game/common.js'
import {makeTower} from '../src/game/district.js'
import {AREAS,BAY,CENTRAL,NORTH,WEST,EAST,SOUTH,HILLS} from '../src/game/world.js'
import {BlockMap,HOME,MAP,SURFACE} from '../src/render/block-map.js'
import {GRID,LightSchedule,SETTLED} from '../src/render/city-light-schedule.js'
import {shadeOf} from '../src/render/city-light.js'

const texel=(x,z)=>((Math.floor(z)-MAP.top)*MAP.width+Math.floor(x)-MAP.left)*2
const kind=(map,x,z)=>map.facade[texel(x,z)]>>>24,height=(map,x,z)=>map.levels[0][texel(x,z)]
// A house and a road on every shore, and one house on the island.
function shores(){
  const towers=[makeTower(28,28,5,5,6,2,seeded(3),0)],fixed=[]
  for(const [i,a] of AREAS.entries()){
    const x=(a.left+a.right)*28,z=(a.top+a.bottom)*28
    towers.push(makeTower(x,z,5,5,3+i%4,2,seeded(i+5),i+1))
    fixed.push(part(x+40,-.03,z,15,.08,60,0x67696f,MAT.ROAD,ID))
  }
  return {city:{towers,fixed,props:[],areas:[...AREAS]},bridges:[],revision:1}
}
// Those that lie in the window where it is at the start, by their number.
const inside=({x,z})=>x>MAP.left+64&&x<MAP.left+MAP.width-64&&z>MAP.top+64&&z<MAP.top+MAP.depth-64
const finish=(map,run)=>{
  const rects=[]
  let calls=0
  while(map.growing&&++calls<5000)rects.push(...map.update(run).map(r=>({...r})))
  return {rects,calls}
}

test('the map reaches past every shore of the bay, and the island keeps its place among the light blocks',()=>{
  assert.ok(MAP.left<=BAY.left-16&&MAP.top<=BAY.top-16)
  assert.ok(MAP.left+MAP.width>=BAY.right+16&&MAP.top+MAP.depth>=BAY.bottom+16)
  for(const l of [CENTRAL,NORTH,WEST,EAST,SOUTH,HILLS])assert.ok(l.left>=MAP.left&&l.bottom<=MAP.top+MAP.depth,l.id)
  // Cells and blocks of the light volume meet the same metres as before.
  const side=GRID.block*GRID.cell
  assert.ok(HOME.x0%side===0&&HOME.z0%side===0)
  assert.ok(MAP.width%(1<<MAP.levels-1)===0&&MAP.depth%(1<<MAP.levels-1)===0)
})

test('the first picture gets the island, the shores follow in slices',()=>{
  const run=shores(),map=new BlockMap()
  assert.equal(map.update(run).length,1)
  assert.ok(kind(map,17,28)>=SURFACE.TOWER)
  const [,far]=run.city.towers
  assert.equal(kind(map,far.x,far.z),SURFACE.WATER)
  assert.ok(map.growing)
  const {rects}=finish(map,run)
  assert.ok(!map.growing&&rects.length>10)
  for(const [i,b] of run.city.towers.entries())if(inside(b)){
    assert.ok(kind(map,b.x-b.w*.4,b.z)>=SURFACE.TOWER,'tower '+i)
    assert.ok(Math.abs(height(map,b.x-b.w*.4,b.z)-b.top)<1.5,'height of tower '+i)
    if(i)assert.equal(kind(map,b.x+40,b.z),SURFACE.ROAD)
  }
  assert.equal(map.update(run).length,0)
})

test('what rose in slices equals the pyramid made at once, and every change was reported',()=>{
  const run=shores(),map=new BlockMap()
  map.update(run)
  const {rects}=finish(map,run)
  for(let level=1;level<MAP.levels;level++){
    const w=MAP.width>>level,fine=map.levels[level-1],coarse=map.levels[level]
    let same=true
    for(let z=0;z<MAP.depth>>level&&same;z++)for(let x=0;x<w;x++){
      const i=(z*w*2+x)*4,j=i+w*4
      if(coarse[(z*w+x)*2]!==Math.max(fine[i],fine[i+2],fine[j],fine[j+2])){same=false;break}
    }
    assert.ok(same,'level '+level)
  }
  const told=(x,z)=>rects.some(r=>x-MAP.left>=r.x0&&x-MAP.left<r.x1&&z-MAP.top>=r.z0&&z-MAP.top<r.z1)
  for(const b of run.city.towers.slice(1))if(inside(b))assert.ok(told(b.x,b.z))
})

test('a tower on a far shore can fall while the other shores still rise',()=>{
  const run=shores(),map=new BlockMap(),b=run.city.towers[1]
  map.update(run)
  b.rows=[];b.crown=[]
  run.revision++
  finish(map,run)
  map.update(run)
  assert.equal(height(map,b.x,b.z),0)
  assert.ok(kind(map,b.x,b.z)<SURFACE.PLAIN)
})

test('a new city leaves nothing of the shores behind',()=>{
  const run=shores(),map=new BlockMap()
  map.update(run)
  finish(map,run)
  const old=run.city.towers.slice(1).filter(inside)
  map.update({city:{towers:[],fixed:[],areas:[]},bridges:[],revision:1})
  assert.ok(!map.growing)
  for(const b of old)assert.ok(kind(map,b.x,b.z)===SURFACE.WATER&&height(map,b.x,b.z)<0)
  assert.equal(map.ceiling,8.5)
})

test('light settles near the player first and open water costs two sweeps',()=>{
  const s=new LightSchedule(),eye={x:0,z:0},count=new Uint16Array(GRID.blocks)
  s.shores([HOME],true)
  let order=0,home=0,picks=0,list
  while((list=s.pick(5,eye)).length&&++picks<5000)for(const {x,z} of list){
    const i=z*GRID.across+x
    count[i]++
    if(count[i]===SETTLED&&Math.hypot((x+.5)*64+MAP.left,(z+.5)*64+MAP.top)<200)home=order
    order++
  }
  assert.equal(Math.min(...count),2)
  assert.equal(count.filter(n=>n===SETTLED).length,128)
  assert.ok(order<128*SETTLED+80*16+GRID.blocks*2,order+' sweeps')
  assert.ok(home<order)
})

test('the list of blocks is used again from picture to picture',()=>{
  const s=new LightSchedule(),first=s.pick(4,{x:0,z:0}),jobs=[...first],second=s.pick(4,{x:0,z:0})
  assert.ok(second===first)
  assert.ok(second.every(job=>jobs.includes(job)))
})

test('shade is cast again only where a tower stood and in the shadow behind it',()=>{
  const sun=vec(-.13,.94,.37).normalize(),rect={x0:800,z0:900,x1:830,z1:930}
  const [x,z,w,d]=shadeOf([rect],sun,60)
  assert.ok(x<=rect.x0-20&&z<=rect.z0-20&&x+w>=rect.x1+20&&z+d>=rect.z1)
  assert.ok(w<100&&d<120,w+' x '+d)
  // A low sun throws long shadows, but never past the map.
  const [,,far,deep]=shadeOf([rect],vec(.98,.05,.19).normalize(),160)
  assert.ok(far>rect.x0&&far<=MAP.width&&deep<=MAP.depth)
})
