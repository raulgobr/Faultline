import {test} from 'node:test'
import assert from 'node:assert/strict'
import {afar} from '../src/game/afar.js'
import {GroundCells} from '../src/game/ground-cells.js'
import {ResidentBatch} from '../src/game/resident-batch.js'
import {SceneBatches} from '../src/game/render-scene.js'
import {StreetProps} from '../src/game/street-props.js'
import {STRIDE} from '../src/game/batches.js'
import {tree} from '../src/game/flora.js'
import {vec,quat,rot,seeded} from '../src/game/common.js'

const part=(shape,x,z,s,extra={})=>({shape,p:vec(x,0,z),s,q:quat(),color:0xffffff,mat:0,param:0,...extra})
// The rows that show something, as the x of their places.
const rows=(batch,shape='box')=>{
  const list=batch.shapes.get(shape),out=[]
  for(let i=0;i<(list?.count??0);i++)if(list.array[i*STRIDE+4])out.push(list.array[i*STRIDE])
  return out
}
const clean=batch=>{for(const list of batch.shapes.values()){list.dirty=false;list.dirtyFrom=list.dirtyTo=-1}}
const still=batch=>[...batch.shapes.values()].every(l=>!l.dirty&&l.dirtyFrom<0)

test('markings and kerbs are drawn around the player, slabs everywhere',()=>{
  const slab=x=>part('box',x,0,vec(20,.3,20)),line=x=>part('box',x,4,vec(.15,.02,6))
  const ground=new GroundCells(),terrain=new ResidentBatch()
  ground.setup([slab(0),line(1),slab(2000),line(2001)],terrain)
  const seen=x=>{ground.place(terrain,vec(x,2,0),2);return rows(terrain).sort((a,b)=>a-b)}
  assert.deepEqual(seen(0),[0,1,2000])
  clean(terrain)
  assert.deepEqual(seen(12),[0,1,2000])
  assert.ok(still(terrain),'nothing is sent while the player stays around')
  assert.deepEqual(seen(2000),[0,2000,2001])
})

test('a sheet that lies under everything comes first, wherever the player goes',()=>{
  const ground=new GroundCells(),terrain=new ResidentBatch()
  ground.setup([part('box',5,5,vec(10,.3,10)),part('box',900,0,vec(3000,.1,3000)),part('box',6,5,vec(.2,.1,4))],terrain)
  for(const x of [0,3000,0]){
    ground.place(terrain,vec(x,2,0),2)
    assert.equal(rows(terrain)[0],900)
  }
})

test('far away a thing keeps its large parts, without fences and wires',()=>{
  const list=[part('barnWall',0,0,vec(6,4,.3)),part('siloCap',1,0,vec(14,14,5)),part('bolt',2,0,vec(.2,.2,.2)),
    part('yardFence',3,0,vec(6,2.4,.1)),part('wires7',4,0,vec(60,5,8)),part('box',5,0,vec(9,.3,.3))]
  assert.deepEqual(afar(list).map(a=>a.shape+a.p.x),['box0','siloCap1'])
  assert.ok(afar(list)===afar(list),'worked out once')
})

test('trees of a far district lose their stems and then leave the lists',()=>{
  const wood={kind:'tree',p:vec(0,3,0),q:quat(),s:vec(.5,5.5,.5),parts:tree(seeded(5),1,'oak')},props=new StreetProps({objects:[wood]}),world=new ResidentBatch()
  const count=x=>{
    props.place(world,vec(x,2,0),2)
    let n=0
    for(const list of world.shapes.values())for(let i=0;i<list.count;i++)if(list.array[i*STRIDE+4])n++
    return n
  }
  const near=count(150),far=count(900)
  assert.ok(far>0&&far<near,near+' and '+far)
  assert.equal(count(2400),0)
  assert.equal(count(150),near)
})

test('nothing of a standing town is sent while the player stays where he is',()=>{
  const objects=[];for(let i=0;i<40;i++)objects.push({kind:'bench',p:vec(i*60,.5,0),q:quat(),s:vec(1,1,1),parts:[part('box',0,0,vec(2,2,2))]})
  const arena={city:{towers:[],fixed:[part('box',0,0,vec(30,1,30)),part('box',500,0,vec(.2,.1,9))]},objects,active:new Set(),falling:[],revision:0}
  const scene=new SceneBatches(),eye={position:vec(0,2,10),quaternion:rot(),fov:72,aspect:16/9}
  scene.setup(arena)
  scene.update(arena,eye,'high',true,{})
  clean(scene.world);clean(scene.terrain)
  eye.quaternion=rot(0,2)
  scene.update(arena,eye,'high',true,{})
  assert.ok(still(scene.world)&&still(scene.terrain))
})
