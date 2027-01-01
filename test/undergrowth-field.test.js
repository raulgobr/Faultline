import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3} from 'three'
import {modelList} from '../src/game/model-file.js'
import {FIELDS,BIOME,biomeAt,heightAt,terrainGrid} from '../src/game/terrain.js'
import {HILLS,MOOR_ROAD} from '../src/game/world.js'
import {growthAt,lotAt} from '../src/game/country-cover-field.js'
import {BOXES,CARPETS,CARPET,RINGS,TILE,TREAD} from '../src/game/country-cover-kinds.js'
import {Batch} from '../src/game/batches.js'
import {Carpet} from '../src/game/country-cover-carpet.js'
import {Things} from '../src/game/country-cover-things.js'
import {Tread} from '../src/game/country-cover-tread.js'
import {onTrail,treadTrails} from '../src/game/country-cover-trails.js'
import {TRAILS} from '../src/game/terrain-trails.js'

const growth=(x,z,size)=>({...growthAt(x,z,{},size)})
const everywhere={visible:()=>true}
const eyeAt=(x,z)=>new Vector3(x,heightAt(x,z)+1.7,z)
const fill=(carpet,eye)=>{for(let n=0;n<40&&carpet.write(everywhere,eye,2,0);n++)carpet.batch.reset()}

test('Every shape that the country asks for is baked, in the size that the game expects',()=>{
  const file=readFileSync(new URL('../src/assets/models/undergrowth.bin',import.meta.url)),bytes=file.length
  const shapes=new Map(modelList(file).list.shapes.map(a=>[a.name,a]))
  const batch=new Batch()
  new Carpet(batch);new Things(batch,()=>0)
  for(const {shape} of batch.lists)assert.ok(shapes.has(shape),shape+' is not baked')
  for(const [name,[w,h,d]] of Object.entries(BOXES)){
    assert.ok(shapes.has(name),name+' is not baked')
    shapes.get(name).size.forEach((v,k)=>assert.ok(Math.abs(v-[w,h,d][k])<1e-3,name+' has another size'))
  }
  assert.ok(bytes<=512*1024,`undergrowth.bin has ${(bytes/1024).toFixed(0)} KB, 512 are allowed`)
})
test('Nothing grows on built land and on roads, and the farms have what they have sown',()=>{
  assert.equal(growth((HILLS.left+HILLS.right)/2,(HILLS.top+HILLS.bottom)/2).kind,-1)
  assert.equal(growth((MOOR_ROAD.left+MOOR_ROAD.right)/2,(MOOR_ROAD.top+MOOR_ROAD.bottom)/2).kind,-1)
  // Not even at the edge: no blade of a tile of any size leans over the road.
  for(const size of [TILE,TILE*2,TILE*4])for(let n=0;n<3000;n++){
    const x=MOOR_ROAD.left-8+n*.0137*(MOOR_ROAD.right-MOOR_ROAD.left+16)%(MOOR_ROAD.right-MOOR_ROAD.left+16),z=MOOR_ROAD.top+(n*7.31)%(MOOR_ROAD.bottom-MOOR_ROAD.top)
    const a=(Math.floor(x/size)+.5)*size,b=(Math.floor(z/size)+.5)*size
    if(growthAt(a,b,{},size).kind>=0)assert.ok(Math.max(MOOR_ROAD.left-a,a-MOOR_ROAD.right,MOOR_ROAD.top-b,b-MOOR_ROAD.bottom)>size*.3,`a tile of ${size} m lies on the road`)
  }
  const seen=new Set()
  for(const f of FIELDS)for(let x=f.left+8;x<f.right-8;x+=9)for(let z=f.top+8;z<f.bottom-8;z+=9){
    const lot=lotAt(x,z),{kind}=growth(x,z)
    if(!lot||biomeAt(x,z)!==BIOME.CROP||kind===-1||kind===CARPET.meadow||kind===CARPET.heath||kind===CARPET.wood)continue
    assert.equal(CARPETS[kind].name,lot.crop)
    seen.add(lot.crop)
  }
  assert.deepEqual([...seen].sort(),['cabbage','maize','stubble','sunflower','wheat'])
})
test('The same place grows the same plants again',()=>{
  for(let k=0;k<200;k++){const x=-1400+k*13.7,z=-2300+k*8.1;assert.deepEqual(growth(x,z),growth(x,z))}
})
test('Tiles of every size lie exactly on the ground',()=>{
  const carpet=new Carpet(new Batch()),eye=eyeAt(-848,-1242)
  carpet.burnt=()=>0
  fill(carpet,eye)
  let tiles=0
  for(const {size,rows,kinds,keys} of carpet.rings)for(let s=0;s<kinds.length;s++){
    if(kinds[s]<0||keys[s*2]===0x7fffffff)continue
    tiles++
    const o=s*16,[nw,ne,sw,se]=rows.subarray(o+8,o+12)
    assert.equal(terrainGrid().cell%size,0,'a tile would cross a fold of the terrain')
    for(const [a,b] of [[.1,.2],[.7,.3],[.5,.5],[.95,.9]]){
      // The rule of layCover() in render/materials/country-cover.js.
      const y=rows[o+1]+nw+(a>b?a*(ne-nw)+b*(se-ne):b*(sw-nw)+a*(se-sw))
      const real=heightAt(rows[o]+(a-.5)*size,rows[o+2]+(b-.5)*size)
      assert.ok(Math.abs(y-real)<.004,`${(y-real).toFixed(3)} m beside the ground`)
    }
  }
  assert.ok(tiles>400,'only '+tiles+' tiles')
})
test('The rings meet without a gap and without lying over each other',()=>{
  const batch=new Batch(),carpet=new Carpet(batch),eye=eyeAt(-848,-1242)
  carpet.burnt=()=>0
  fill(carpet,eye)
  const taken=new Map(),[,,reach]=RINGS[2]
  for(const {array,count} of batch.lists)for(let i=0;i<count*16;i+=16){
    const size=array[i+4],n=Math.round(size/TILE),x0=Math.round((array[i]-size/2)/TILE),z0=Math.round((array[i+2]-size/2)/TILE)
    for(let a=0;a<n;a++)for(let b=0;b<n;b++){const key=(x0+a)+','+(z0+b);assert.ok(!taken.has(key),'two tiles at '+key);taken.set(key,size)}
  }
  for(let k=0;k<400;k++){
    const a=k*2.4,r=(reach-9)*Math.sqrt(k/400),x=eye.x+Math.sin(a)*r,z=eye.z+Math.cos(a)*r
    // At the edge of a road a large tile may be bare where a small one is not.
    const bare=[1,2,4].some(n=>growth((Math.floor(x/TILE/n)+.5)*TILE*n,(Math.floor(z/TILE/n)+.5)*TILE*n,TILE*n).kind<0)
    if(bare||Math.hypot(r,heightAt(x,z)-eye.y)>reach-9)continue
    if(!taken.has(Math.floor(x/TILE)+','+Math.floor(z/TILE)))assert.fail('a hole '+r.toFixed(0)+' m from the eye')
  }
})
test('A field of corn goes on far beyond the meadows, and no square is drawn twice',()=>{
  const batch=new Batch(),carpet=new Carpet(batch),[,,reach]=RINGS[2],eye=eyeAt(666,-675)
  carpet.burnt=()=>0
  fill(carpet,eye)
  const taken=new Set(),{left,right,top,bottom}=lotAt(eye.x,eye.z)
  for(const {array,count} of batch.lists)for(let i=0;i<count*16;i+=16){
    const size=array[i+4],n=Math.round(size/TILE),x0=Math.round((array[i]-size/2)/TILE),z0=Math.round((array[i+2]-size/2)/TILE)
    for(let a=0;a<n;a++)for(let b=0;b<n;b++){const key=(x0+a)+','+(z0+b);assert.ok(!taken.has(key),'two tiles at '+key);taken.add(key)}
  }
  const whole=(x,z)=>[[1,1],[9,1],[1,9],[9,9]].every(([u,v])=>growth(Math.floor(x/10)*10+u,Math.floor(z/10)*10+v,1).kind===CARPET.wheat)
  let far=0
  for(let x=left+12;x<right-12;x+=7)for(let z=top+12;z<bottom-12;z+=7){
    const r=Math.hypot(x-eye.x,z-eye.z)
    if(r>reach*2||growth(x,z,10).kind!==CARPET.wheat)continue
    // Where the fence of a pasture cuts through a square, it ends with the carpet.
    if(r>reach&&!whole(x,z))continue
    if(r>reach)far++
    assert.ok(taken.has(Math.floor(x/TILE)+','+Math.floor(z/TILE)),'a hole '+r.toFixed(0)+' m from the eye')
  }
  assert.ok(far>60,'the field ends with the meadow')
})
test('A trail stays in the grass until the player is far away',()=>{
  const tread=new Tread(),at=(x,z)=>{const m=TREAD.size-1;return [...tread.data.subarray(((Math.floor(z/TREAD.step)&m)*TREAD.size+(Math.floor(x/TREAD.step)&m))*4).subarray(0,4)]}
  tread.follow(-800,-1200)
  tread.from=tread.to=0
  tread.press(-799,-1201,.7,1,0,.9)
  const [east,south,flat]=at(-799,-1201)
  assert.ok(flat>150&&east>200&&Math.abs(south-128)<8,`flat ${flat}, lies to ${east},${south}`)
  assert.ok(tread.to-tread.from<8,'only the rows that were trodden on are sent')
  tread.follow(-790,-1195)
  assert.equal(at(-799,-1201)[2],flat,'the trail is gone after a few steps')
  tread.follow(-600,-1200)
  tread.follow(-800,-1200)
  assert.equal(at(-799,-1201)[2],0,'it is still there after he has been far away')
})
test('Footpaths are trodden where the player arrives, and nothing stands in the way',()=>{
  const line=TRAILS[0],n=line.length>>1,[x,z]=line[n],tread=new Tread()
  tread.fresh=(...ends)=>treadTrails(tread,...ends)
  // He comes along in steps, so the map has moved over the path bit by bit.
  for(let k=40;k>=0;k--)tread.follow(x+k*2,z-k*3)
  const m=TREAD.size-1,flat=(u,v)=>tread.data[((Math.floor(v/TREAD.step)&m)*TREAD.size+(Math.floor(u/TREAD.step)&m))*4+2]
  let steps=0
  for(let k=Math.max(0,n-8);k<Math.min(line.length,n+8);k++){
    const [u,v]=line[k]
    if(Math.hypot(u-x,v-z)<50){steps++;assert.ok(flat(u,v)>150,'grass stands on the path at '+u+'|'+v)}
  }
  assert.ok(steps>3&&onTrail(x,z))
  let free=0
  for(let a=0;a<60;a++){const u=x+Math.sin(a)*a*.6,v=z+Math.cos(a)*a*.6;if(!onTrail(u,v,2.4)){free++;assert.equal(flat(u,v),0)}}
  assert.ok(free>20)
})
