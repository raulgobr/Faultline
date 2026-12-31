import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {floraShapes} from '../src/game/flora.js'
import {wheels} from '../src/game/pilot-car.js'
import {chase} from '../src/game/pilot-tools.js'
import {armour} from '../src/game/pilot-tank.js'
import {MAT,rot,vec} from '../src/game/common.js'

await Physics.ready()

// The camera behind a vehicle among trees and shop fronts. Only the picture is looked
// at here, so the vehicles are boxes that nobody has to drive.
const sizes={car:vec(1.86,1.44,4.62),truck:vec(2.5,3.2,8.1),tank:vec(3.6,2.5,7.9)}
const dt=1/60,KERB=5.5
function city(t){
  const arena=new Arena('free',()=>{})
  t.after(()=>arena.dispose())
  arena.step(dt,{origin:vec(0,300,0),dir:vec(0,0,-1),weapon:0,fire:false,rate:1})
  return arena
}
function vehicle(kind,x,z,yaw){
  const s=sizes[kind],p=vec(x,s.y*.5+.03,z)
  return {obj:{kind,s,p,q:rot(0,yaw)},eye:p.clone(),speed:0,v:vec()}
}
// Lets `seconds` of pictures pass and returns the place of the camera.
function film(arena,craft,seconds,{yaw=0,pitch=-.1,each}={}){
  const handler=craft.obj.kind==='tank'?armour:wheels,view={eye:vec(),q:rot(pitch,yaw),age:dt}
  for(let i=0;i<Math.round(seconds/dt);i++){
    arena.time+=dt
    each?.(view)
    handler.view({yaw,pitch},craft,view,arena)
  }
  return view.eye
}
// The leaves of a tree as they are drawn, nine numbers for each triangle.
function leavesOf(o){
  const a=o.parts[1],mesh=floraShapes()[a.shape],out=new Float32Array(mesh.length/8*3),turn=o.q.clone().multiply(a.q),p=vec()
  const at=a.p.clone().applyQuaternion(o.q).add(o.p)
  for(let i=0;i*8<mesh.length;i++){
    p.set(mesh[i*8]*a.s.x,mesh[i*8+1]*a.s.y,mesh[i*8+2]*a.s.z*a.s.x).applyQuaternion(turn).add(at)
    out.set([p.x,p.y,p.z],i*3)
  }
  return out
}
// Share of the picture that leaves cover within 2.5 m of the lens.
function covered(crowns,eye,q){
  const close=[],a=vec(),u=vec(),v=vec(),h=vec(),s=vec(),k=vec(),d=vec()
  for(const l of crowns)for(let i=0;i<l.length;i+=9){
    if(Math.abs(l[i]-eye.x)>3.6||Math.abs(l[i+1]-eye.y)>3.6||Math.abs(l[i+2]-eye.z)>3.6)continue
    close.push([vec(l[i],l[i+1],l[i+2]),vec(l[i+3]-l[i],l[i+4]-l[i+1],l[i+5]-l[i+2]),vec(l[i+6]-l[i],l[i+7]-l[i+1],l[i+8]-l[i+2])])
  }
  let hits=0
  for(let i=0;i<10;i++)for(let j=0;j<6;j++){
    d.set(((i+.5)/5-1)*1.25,((j+.5)/3-1)*.61,-1).normalize().applyQuaternion(q)
    hits+=close.some(([p,e,f])=>{
      a.copy(p);u.copy(e);v.copy(f)
      const det=u.dot(h.crossVectors(d,v)),x=s.subVectors(eye,a).dot(h)/det,y=d.dot(k.crossVectors(s,u))/det,t=v.dot(k)/det
      return x>=0&&y>=0&&x+y<=1&&t>.05&&t<2.5
    })
  }
  return hits/60
}
const streetTrees=arena=>arena.objects.filter(o=>o.kind==='tree'&&o.parts[1]?.mat===MAT.TREE&&Math.abs(Math.abs(o.p.x)-9.3)<.6&&Math.abs(o.p.z)<230)

test('beside every tree of a street the picture is free of leaves, and the camera still behind the vehicle',t=>{
  const arena=city(t),trees=streetTrees(arena),crowns=trees.map(leavesOf)
  assert.ok(trees.length>25)
  for(const kind of ['car','truck','tank']){
    let full=0,far=0
    // Straight on, and with the head turned towards the pavement.
    for(const tree of trees)for(const [back,look,pitch] of [[-7,0,-.1],[-5,.7,0]]){
      const side=Math.sign(tree.p.x),yaw=side>0?0:Math.PI,craft=vehicle(kind,side*KERB,tree.p.z+back*side,yaw)
      const eye=film(arena,craft,1.2,{yaw:yaw+look,pitch})
      if(covered(crowns,eye,rot(pitch,yaw+look))>.25)full++
      far+=Math.hypot(eye.x-craft.obj.p.x,eye.z-craft.obj.p.z)/trees.length/2
      assert.ok(eye.y>.9,`${eye.y} m above the street`)
    }
    assert.ok(full<=1,`${kind}: ${full} of ${trees.length*2} pictures full of leaves`)
    assert.ok(far>sizes[kind].z*.5+3,`${kind}: ${far} m behind it`)
  }
})

test('however the head turns beside a wall and under trees, the camera stays out of a long hull',t=>{
  const arena=city(t),trees=streetTrees(arena).filter((o,i)=>i%5===0)
  const outside=(eye,{p,q,s})=>{
    const {x,y,z}=eye.clone().sub(p).applyQuaternion(q.clone().invert())
    return Math.max(Math.abs(x)-s.x*.5,Math.abs(y)-s.y*.5,Math.abs(z)-s.z*.5)
  }
  const hulls={
    truck:[vec(2.5,3.2,8.1)],engine:[vec(2.6,3.3,9.4)],tank:[vec(3.6,2.5,7.9),{height:2.15,back:11,lift:1.15,reach:5.6}],
    craft:[vec(6,3.4,26),{height:4.5,back:24,lift:3,reach:15}]
  }
  let low=0
  for(const [kind,[s,frame]] of Object.entries(hulls))for(const tree of trees){
    const side=Math.sign(tree.p.x),craft=vehicle('car',tree.p.x-side*(s.x*.5+1),tree.p.z-4*side,side>0?0:Math.PI)
    craft.obj.s=s
    craft.obj.p.y=s.y*.5+.18
    // A few pictures the same way, then all at once another way.
    const view={eye:vec(),q:null,age:dt}
    for(let i=0;i<220;i++){
      const turn=Math.floor(i/11)*2.4+i*.01,pitch=[-.1,-.7,.3,-.25][Math.floor(i/11)%4]
      arena.time+=dt
      view.q=rot(pitch,turn)
      if(frame)chase(arena,craft,view,frame)
      else wheels.view({yaw:turn,pitch},craft,view,arena)
      if(i<30)continue
      assert.ok(outside(view.eye,craft.obj)>.2,`${kind} at ${tree.p.z}: ${outside(view.eye,craft.obj)} m from the hull`)
      if(craft.camera.room.lower>.3)low++
    }
  }
  assert.ok(low>100,'it was low often enough to matter: '+low)
})

test('along the kerb the camera gives way to the trees smoothly, and in the open it stays where it was',t=>{
  const arena=city(t),craft=vehicle('truck',KERB,200,0),{p}=craft.obj,last=vec(),now=vec()
  craft.speed=8
  let most=0,low=9,frames=0
  film(arena,craft,1)
  film(arena,craft,40,{each:view=>{
    now.subVectors(view.eye,p)
    if(frames++>1)most=Math.max(most,now.distanceTo(last))
    last.copy(now)
    low=Math.min(low,view.eye.y)
    p.z-=8*dt
  }})
  assert.ok(low<4.6,'it has ducked')
  assert.ok(most<.16,`${most/dt} m/s against the truck`)
  // On the river side of nothing at all: the usual place, metre by metre.
  const open=vehicle('car',KERB,0,0)
  open.obj.p.set(0,60,0)
  const eye=film(arena,open,1.5)
  assert.ok(open.camera.room.lower===0&&open.camera.room.far===Infinity)
  assert.ok(eye.z>7.5&&eye.y>62)
})

test('the camera keeps out of an awning, and under the roof of a petrol station',t=>{
  const arena=city(t)
  let found=0
  for(const b of arena.city.towers)for(const tile of b.rows[0].tiles){
    const a=tile.wall&&tile.parts.find(a=>a.mat===MAT.PLAIN&&a.s.x>4.5&&a.s.z>1.5&&a.p.y>3.2&&a.p.y<4)
    if(!a||found>=12||a.p.z-b.z<b.d*.5+.5)continue
    // Its tail to the shop, across the pavement.
    const craft=vehicle('car',a.p.x,a.p.z+8.1,Math.PI),eye=film(arena,craft,1.2,{yaw:Math.PI,pitch:-.15})
    const inside=Math.abs(eye.x-a.p.x)<a.s.x*.5+.2&&Math.abs(eye.y-a.p.y)<.45&&Math.abs(eye.z-a.p.z)<1.05
    assert.ok(!inside,`${eye.y} m high, ${eye.z-a.p.z} m from the middle of the awning`)
    found++
  }
  assert.ok(found>5)
  const roof=arena.objects.filter(o=>o.role==='canopy')
  const craft=vehicle('truck',roof[0].p.x,roof[0].p.z,0),eye=film(arena,craft,1.2)
  assert.ok(roof.every(({p,s})=>Math.abs(eye.x-p.x)>s.x*.5||Math.abs(eye.z-p.z)>s.z*.5||eye.y<p.y-s.y*.5),`${eye.y} m: above the roof`)
})
