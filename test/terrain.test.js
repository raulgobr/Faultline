import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {seeded} from '../src/game/common.js'
import {LANDS,NATURE,WATER,groundAt,landAt} from '../src/game/world.js'
import {PASTURES} from '../src/game/livestock-plan.js'
import {BIOME,CELL,FIELDS,GRID,RESERVOIR,STEP,TERRACES,TREE_LINE,biomeAt,groundGrid,heightAt,normalAt,terrainGrid} from '../src/game/terrain.js'
import {pack,unpack} from '../src/game/terrain-file.js'
import {Physics} from '../src/game/physics.js'

await Physics.ready()

const inside=(a,x,z,m=0)=>x>=a.left-m&&x<=a.right+m&&z>=a.top-m&&z<=a.bottom+m
const flat=(x,z,m=0)=>LANDS.some(a=>inside(a,x,z,m))
// Points spread over the open country, the same in every run.
function* places(n){
  const next=seeded(7)
  for(let i=0;i<n;i++)yield [NATURE.left+5+next()*(NATURE.right-NATURE.left-10),NATURE.top+5+next()*(NATURE.bottom-NATURE.top-10)]
}

test('The grid of the ground covers the open country and a seam around it',()=>{
  const {heights,wide,deep,left,top,cell}=groundGrid()
  assert.equal(heights.length,wide*deep)
  assert.equal(cell,STEP)
  assert.ok(left<NATURE.left&&top<NATURE.top)
  assert.equal(left+(wide-1)*cell-NATURE.right,NATURE.left-left)
  assert.equal(top+(deep-1)*cell,NATURE.bottom)
  assert.equal(GRID.wide,wide)
  // The coarse one lies in it, point on point.
  const g=terrainGrid()
  assert.equal(g.cell,CELL)
  assert.equal(g.left+(g.wide-1)*CELL,NATURE.right)
  for(const [i,j] of [[0,0],[37,61],[150,20],[g.wide-1,g.deep-1]])
    assert.ok(Math.abs(g.heights[j*g.wide+i]-heightAt(NATURE.left+i*CELL,NATURE.top+j*CELL))<.02)
})
test('The solver stands on the same ground as the walker and the picture',()=>{
  const arena=new Arena('free',()=>{},false,{areas:[]}),{physics}=arena
  physics.scene.step()
  let worst=0,count=0
  for(const [x,z] of places(400)){
    if(flat(x,z,4))continue
    const hit=physics.scene.castRay({origin:{x,y:900,z},dir:{x:0,y:-1,z:0}},2000,true,undefined,undefined,undefined,undefined,c=>physics.country.has(c))
    assert.ok(hit,'no ground at '+x+' '+z)
    worst=Math.max(worst,Math.abs(900-hit.timeOfImpact-heightAt(x,z)))
    const n=normalAt(x,z)
    assert.ok(Math.abs(n.length()-1)<1e-6&&n.y>0)
    count++
  }
  assert.ok(count>200&&worst<.02,'they differ by '+worst)
  arena.dispose()
})
test('Terraces are level, at the height that was promised to their buildings',()=>{
  for(const {id,x,z,r,y} of TERRACES)for(let a=0;a<6.28;a+=.4)for(const d of [0,.5,1]){
    const h=heightAt(x+Math.cos(a)*r*d,z+Math.sin(a)*r*d)
    assert.ok(Math.abs(h-y)<.3,id+' is '+h+' and not '+y)
  }
})
test('The ground meets every village and road without a step, and rises from there',()=>{
  for(const a of LANDS){
    if(a.top>=NATURE.bottom)continue
    for(let t=0;t<=1;t+=.05)for(const [x,z] of [[a.left-.5,a.top+t*(a.bottom-a.top)],[a.right+.5,a.top+t*(a.bottom-a.top)],
      [a.left+t*(a.right-a.left),a.top-.5],[a.left+t*(a.right-a.left),a.bottom+.5]]){
      if(z>=NATURE.bottom||flat(x,z)||landAt(x,z)!==NATURE&&biomeAt(x,z)===BIOME.WATER)continue
      const h=heightAt(x,z)
      assert.ok(h<.35,a.id+' has a wall of '+h+' m at '+x+' '+z)
      if(h>-.6)assert.ok(h>-.12||biomeAt(x,z)<=BIOME.BEACH,a.id+' has a ditch of '+h+' m at '+x+' '+z)
    }
  }
})
test('Boats have deep water at the quays and below the bridges, and the basin holds its own up to the gorge',()=>{
  for(const [x,z] of [[-306,-1000],[-330,-1008],[418,-960],[440,-1008],[60,-846],[784,-575]])assert.ok(heightAt(x,z)<WATER-1.5,x+' '+z+' '+heightAt(x,z))
  {
    const {x,z,rx,rz,level,dam}=RESERVOIR
    assert.ok(heightAt(x,z)<8)
    for(let a=0;a<6.28;a+=.1){
      const px=x+Math.cos(a)*rx*1.15,pz=z+Math.sin(a)*rz*1.15
      if(Math.abs(px-dam.x)<dam.wide*.5+6&&pz>z)continue
      assert.ok(heightAt(px,pz)>level+2,'a leak at '+Math.round(px)+' '+Math.round(pz)+': '+heightAt(px,pz))
    }
    assert.ok(heightAt(dam.x,dam.z)<4)
    // All of the water runs out when the wall breaks: no ridge holds any back.
    for(let low=heightAt(x,z),pz=z;pz<dam.z;pz+=5){
      assert.ok(heightAt(x,pz)<low+.7,'a ridge of '+(heightAt(x,pz)-low).toFixed(1)+' m at '+pz)
      low=Math.min(low,heightAt(x,pz))
    }
  }
})
test('The main summit is a peak and not a table: rock stands behind its terrace, ridges run up to it',()=>{
  const {x,z,r,y}=TERRACES[0]
  let crown=0
  for(let dx=-90;dx<=90;dx+=10)crown=Math.max(crown,heightAt(x+dx,z-r*3.2))
  assert.ok(crown>y+55,'only '+(crown-y).toFixed(0)+' m above the terrace')
  // From the city one sees it against the sky: narrow at the top, wide at the foot.
  const wide=level=>{
    let n=0
    for(let px=x-700;px<=x+700;px+=10){
      let most=0
      for(let pz=NATURE.top;pz<z+300;pz+=10)most=Math.max(most,heightAt(px,pz))
      n+=most>level
    }
    return n*10
  }
  assert.ok(wide(y+70)<220,'still '+wide(y+70)+' m wide near the top')
  assert.ok(wide(y)>wide(y+70)*1.8&&wide(y-120)>wide(y)*1.5,[wide(y+70),wide(y),wide(y-120)].join(' '))
})
test('The land behind the grid begins where the ground ends',async()=>{
  const {farGrid}=await import('../src/game/terrain-far.js')
  const {heights,wide,left,top,cell}=farGrid(),at=(px,pz)=>heights[Math.round((pz-top)/cell)*wide+Math.round((px-left)/cell)]
  let worst=0
  for(const [px,pz] of [[-1600,-2200],[-1600,-1600],[-1600,-1000],[1600,-2200],[1600,-1600],[1600,-1000],[-1200,-2480],[-400,-2480],[400,-2480],[1200,-2480]])
    worst=Math.max(worst,Math.abs(at(px,pz)-groundGrid().heights[Math.round((pz-GRID.top)/STEP)*GRID.wide+Math.round((px-GRID.left)/STEP)]))
  assert.ok(worst<.2,'a step of '+worst.toFixed(1)+' m')
  // And it rises to real mountains before the haze takes it.
  let most=0
  for(const h of heights)most=Math.max(most,h)
  assert.ok(most>600)
})
// Pastures of the farms lie within the fields and are grass, see grazed() in terrain.js.
const fenced=(x,z)=>PASTURES.some(a=>a.rails&&x>a.left-STEP&&x<a.right+STEP&&z>a.top-STEP&&z<a.bottom+STEP)
test('Every biome lies where it belongs',()=>{
  const seen=new Array(8).fill(0)
  for(const [x,z] of places(6000)){
    const b=biomeAt(x,z),h=heightAt(x,z)
    seen[b]++
    if(b===BIOME.SNOW)assert.ok(h>200)
    if(b===BIOME.WOOD)assert.ok(h<TREE_LINE+45&&h>WATER)
    if(b===BIOME.WATER)assert.ok(h<WATER+2)
    if(flat(x,z))assert.equal(b,BIOME.FLAT)
  }
  for(let b=0;b<8;b++)assert.ok(seen[b]>15,'nearly no biome '+b)
  assert.ok(seen[BIOME.WOOD]>1200,'only '+seen[BIOME.WOOD]+' of 6000 places in a wood')
  for(const f of FIELDS){
    let crop=0,all=0
    for(let x=f.left+10;x<f.right-10;x+=12)for(let z=f.top+10;z<f.bottom-10;z+=12)if(!flat(x,z,8)&&!fenced(x,z)){all++;crop+=biomeAt(x,z)===BIOME.CROP}
    assert.ok(crop>all*.7,'a field with '+crop+' of '+all)
  }
  assert.equal(biomeAt(0,0),BIOME.FLAT)
  assert.equal(groundAt(-60,-1955),heightAt(-60,-1955))
})
test('The file gives back every number, whatever the ground is like',()=>{
  const wide=37,values=Int32Array.from({length:wide*29},(_,i)=>i%5===0?(i*7919)%90000-45000:i%3?-9:Math.round(400*Math.sin(i*.07)))
  const back=unpack(pack(values,wide),values.length,wide)
  assert.ok(back.every((v,i)=>v===values[i]))
})
