import {test} from 'node:test'
import assert from 'node:assert/strict'
import {SceneBatches} from '../src/game/render-scene.js'
import {StreetProps} from '../src/game/street-props.js'
import {Mover,PANELS,ROAD,HULLS} from '../src/game/movers.js'
import {ResidentBatch} from '../src/game/resident-batch.js'
import {Occupants} from '../src/game/occupants.js'
import {Batch,STRIDE} from '../src/game/batches.js'
import {CollapseMotion} from '../src/game/motion.js'
import {tree} from '../src/game/flora.js'
import {vec,quat,rot,seeded} from '../src/game/common.js'

const part=(x=0,extra={})=>({shape:'box',p:vec(x,0,0),s:vec(1,1,1),q:quat(),color:0xffffff,mat:0,param:0,...extra})
const bench=(x,z,extra={})=>({kind:'bench',p:vec(x,.5,z),q:quat(),s:vec(1,1,1),parts:[part()],...extra})
const clean=batch=>{for(const list of batch.shapes.values()){list.dirty=false;list.dirtyFrom=list.dirtyTo=-1}}
const drawn=batch=>{
  let n=0
  for(const {array,count} of batch.shapes.values())for(let i=0;i<count;i++)if(array[i*STRIDE+4])n++
  return n
}
const city=objects=>({city:{towers:[],fixed:[]},objects,active:new Set(),falling:[],revision:0})
const camera=()=>({position:vec(0,2,10),quaternion:rot(),fov:72,aspect:16/9})

test('street furniture is drawn once, also in the frame in which it is set loose',()=>{
  const objects=[bench(0,-6),bench(3,-9),bench(-3,-12)],arena=city(objects),scene=new SceneBatches()
  scene.setup(arena)
  const total=()=>{scene.update(arena,camera(),'high',true,{});return [drawn(scene.world),drawn(scene.moving),drawn(scene.shadowObjects)]}
  assert.deepEqual(total(),[3,0,3])
  objects[1].active=true
  arena.active.add(objects[1])
  assert.deepEqual(total(),[2,1,3])
  objects.splice(0,1)
  assert.deepEqual(total(),[1,1,2],'a removed object is gone from both lists')
})

test('a standing street uploads nothing when the camera turns or walks',()=>{
  const arena=city([bench(0,-6),bench(40,-9),bench(-90,60)]),scene=new SceneBatches(),cam=camera()
  scene.setup(arena)
  scene.update(arena,cam,'high',true,{})
  clean(scene.world)
  cam.quaternion=rot(0,Math.PI)
  cam.position.x+=3
  scene.update(arena,cam,'high',true,{})
  assert.ok([...scene.world.shapes.values()].every(list=>!list.dirty))
  assert.equal(drawn(scene.world),3)
})

test('a traffic light that changes sends its lenses, not the block',()=>{
  const lamp=bench(0,-6,{kind:'lamp',state:'red',parts:[part(),part(1),part(2,{signal:true,color:0xff0000})]})
  const props=new StreetProps({objects:[lamp,bench(4,-8)]}),world=new ResidentBatch()
  props.place(world,vec(),2)
  assert.equal(drawn(world),4)
  clean(world)
  props.place(world,vec(),2)
  const list=world.shapes.get('box')
  assert.ok(!list.dirty)
  lamp.state='green'
  lamp.parts[2].color=0x00ff00
  props.place(world,vec(),2)
  assert.equal(list.dirtyTo-list.dirtyFrom,1)
  assert.equal(list.array[list.dirtyFrom*STRIDE+13],1)
  assert.equal(drawn(world),4)
})

test('small fittings come and go with distance, and not twice at the edge',()=>{
  const props=new StreetProps({objects:[bench(0,0,{streetDetail:[part(1),part(2)]})]}),world=new ResidentBatch()
  const at=distance=>{props.place(world,vec(28,0,56+distance),2);return drawn(world)}
  assert.equal(at(0),3)
  assert.equal(at(255),3,'a margin keeps them near the edge')
  assert.equal(at(280),1)
  assert.equal(at(255),1)
  assert.equal(at(245),3)
})

test('the trees of a block change their crown with distance and each is drawn once',()=>{
  const rng=seeded(5),plant=(x,z)=>({kind:'tree',p:vec(x,3,z),q:quat(),s:vec(.5,5.5,.5),parts:tree(rng,1,'oak')})
  const objects=[plant(3,3),plant(20,30),bench(8,8)],props=new StreetProps({objects}),world=new ResidentBatch(),shadows=new ResidentBatch()
  const at=distance=>{
    props.place(world,vec(28,0,56+distance),2)
    props.cast(shadows,260,2)
    // Which individual of its species a tree is stands behind a tilde and does not matter here.
    return [world,shadows].map(b=>[...b.shapes].map(([name])=>name.replace(/~\d/,'')+':'+drawn({shapes:new Map([[name,b.shapes.get(name)]])}))
      .filter(text=>!text.endsWith(':0')).sort().join(' '))
  }
  assert.deepEqual(at(10),['box:1 oakCrown0:2 oakWood:2','box:1 oakCrown1:2 rod:2'])
  assert.deepEqual(at(120),['box:1 oakCrown1:2 rod:2','box:1 oakCrown2:2 rod:2'])
  assert.deepEqual(at(300),['box:1 oakCrown2:2 rod:2',''])
  // Eight metres from the tree at 20, 30: it alone gets its close-up, and the shade of real twigs.
  assert.deepEqual(at(-24),['box:1 oakCrown0+:1 oakCrown0:1 oakWood+:1 oakWood:1','box:1 oakCrown0:1 oakCrown1:1 oakWood:1 rod:1'])
})

test('a packed car follows brakes, dents, lost panels and its wheels',()=>{
  const car={p:vec(),q:quat(),s:vec(2,1,4),hulls:[],bodyParts:[part(),part(1)],roadParts:[part()],outline:[part()],braking:false,damage:0,wrecked:false}
  const mover=new Mover(car),colour=frame=>mover.car(ROAD,frame).shapes.get('box').array[12]
  assert.equal(colour(1),1)
  car.roadParts[0].color=0
  car.braking=true
  // Distant cars are looked at every few frames, near ones in each.
  assert.equal(colour(5),0)
  assert.equal(mover.car(PANELS,6).shapes.get('box').count,2)
  car.bodyParts.pop()
  assert.equal(mover.car(PANELS,7).shapes.get('box').count,1)
  car.roadParts[0].color=0xffffff
  assert.equal(colour(80),1,'silent changes are picked up in time')
})

test('distant cars use their plain shapes and cast the shadow of their closed body',()=>{
  const car={hulls:[part(),part(1)],bodyParts:[part()],roadParts:[part(0,{shape:'saloon',low:'saloonFar'}),part(1,{shape:'trim'})],outline:[part()]}
  const shapes=(mover,level)=>[...mover.car(level,1).shapes].map(([name,{count}])=>name+':'+count).sort()
  assert.deepEqual(shapes(new Mover(car),ROAD),['box:1','saloonFar:1'])
  assert.deepEqual(shapes(new Mover(car),HULLS),['box:2'])
  assert.deepEqual(shapes(new Mover({...car,caster:part(0,{shape:'saloonCast'})}),HULLS),['saloonCast:1'])
})

function vehicle(x,z){
  const body=[part()]
  return {kind:'car',vehicle:true,p:vec(x,1,z),q:quat(),s:vec(2,1,4),hulls:[],lights:[],damage:0,
    parts:body,bodyParts:body,roadParts:body,outline:body}
}

test('a car is drawn between two physics steps, like everything else that moves',()=>{
  const car=vehicle(0,-6)
  const arena=city([car]),scene=new SceneBatches(),motion=new CollapseMotion(),view={}
  scene.setup(arena)
  motion.frame(view,1)
  motion.beforeStep(arena)
  car.p.x=1
  motion.frame(view,.25)
  scene.update(arena,camera(),'high',true,view)
  assert.equal(scene.moving.shapes.get('box').array[0],.25)
  assert.equal(car.p.x,1)
})

test('cars out of sight skip the blend but retain motion history when the camera turns',()=>{
  const hidden=Array.from({length:80},(_,i)=>vehicle(0,300+i*5)),parked=vehicle(0,-60)
  const arena=city([...hidden,parked]),cam=camera(),scene=new SceneBatches(),motion=new CollapseMotion(),view={}
  scene.setup(arena)
  motion.frame(view,1)
  motion.beforeStep(arena)
  for(const car of hidden)car.p.x=2
  motion.frame(view,.25)
  const requested=[]
  motion.pose=function(o,v){requested.push(o);return CollapseMotion.prototype.pose.call(this,o,v)}
  scene.update(arena,cam,'high',true,view)
  assert.ok(requested.length===1&&requested[0]===parked)
  assert.ok(arena.objects.every(o=>!motion.history.get(o).display),'no extra pose for stationary or unseen cars')
  assert.equal(drawn(scene.moving),1)
  cam.quaternion=rot(0,Math.PI)
  scene.update(arena,cam,'high',false,view)
  assert.equal(drawn(scene.moving),hidden.length)
  const {array}=scene.moving.shapes.get('box')
  assert.equal(array[0],.5,'the first visible frame uses the saved physics step')
  assert.equal(array[7],0,'no previous picture to follow yet')
  motion.frame(view,.75)
  scene.update(arena,cam,'high',false,view)
  assert.equal(array[0],1.5)
  assert.ok(array[7]>64,'motion vectors resume in the second picture')
})

test('car culling keeps the blended edge of the picture, offscreen shadows and headlight pools',()=>{
  const cam=camera(),scene=new SceneBatches(),motion=new CollapseMotion(),view={}
  scene.camera(cam)
  const edge=vehicle(300*scene.sx+12*scene.rx-1,-290),shadow=vehicle(0,186),lamp=vehicle(25*scene.sx+14*scene.rx,-15)
  const arena=city([edge,shadow,lamp])
  scene.setup(arena)
  motion.frame(view,1)
  motion.beforeStep(arena)
  edge.p.x+=2
  shadow.p.z+=2
  lamp.p.x+=1
  motion.frame(view,.25)
  scene.update(arena,cam,'high',true,view)
  assert.equal(drawn(scene.moving),1,'the blended car is still inside the right edge')
  assert.equal(drawn(scene.shadowObjects),1)
  assert.equal(scene.shadowObjects.shapes.get('box').array[2],186.5,'the blended car is still within shadow range')
  motion.frame(view,.75)
  scene.update(arena,cam,'high',true,view)
  assert.equal(drawn(scene.moving),0)
  assert.equal(drawn(scene.shadowObjects),0)
  scene.update(arena,cam,'high',false,view)
  assert.ok(drawn(scene.ground.spill)>0,'offscreen headlights reach the road on a frame without new shadows')
})

test('a ruin that is cleared away leaves the others on the card as they are',()=>{
  const ruin=x=>({p:vec(x,0,-20),s:vec(4,1,4),revision:1,steps:[]}),arena=city([]),scene=new SceneBatches(),built=[]
  const update=()=>scene.update(arena,camera(),'high',false,{})
  arena.ruins=[ruin(0),ruin(8),ruin(16)]
  arena.ruinRevision=1
  scene.setup(arena)
  scene.ruinModel=({ruin})=>{const model=new Batch();model.add('box',ruin.p,ruin.s);built.push(ruin);return model}
  update()
  assert.deepEqual([built.length,drawn(scene.world)],[3,3])
  arena.ruins.splice(1,1)
  arena.ruinRevision++
  update()
  assert.deepEqual([built.length,drawn(scene.world)],[3,2])
})

test('people behind windows are posed in every other frame, but at once after a cut or up close',()=>{
  const home=new Occupants([],()=>({}),{}),ahead=vec(0,0,-1),view={eye:vec(0,2,0)}
  let time=0
  const frame=(extra={},forward=ahead)=>{
    const before=home.version
    home.build({...view,...extra},2,time+=1/60,forward,vec(1,0,0),vec(0,1,0),1,1)
    return home.version-before
  }
  assert.deepEqual([frame(),frame(),frame(),frame()],[1,0,1,0])
  frame()
  assert.equal(frame({resetMotion:true}),1)
  assert.equal(frame({eye:vec(0,2,9)}),1,'a jump of the camera')
  assert.equal(frame({eye:vec(0,2,9)},vec(1,0,0)),1,'a quick turn')
  home.last.near=true
  assert.equal(frame({eye:vec(0,2,9)},vec(1,0,0)),1)
})
