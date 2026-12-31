import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat,MAT as M} from '../src/game/common.js'
import {courseAt,outerCourses,vessels} from '../src/game/boats.js'
import {farShore} from '../src/game/far-shore.js'
import {roads} from '../src/game/harbor.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {harborSlips} from '../src/game/slipway.js'
import {gates} from '../src/game/street-graph.js'
import * as world from '../src/game/world.js'
import {CUTTER,harbour,moveTo} from './helpers/harbour.js'

const {DAMS,EAST,HILLS,LANDS,NORTH,SOUTH,WEST,onLand}=world
await Physics.ready()
const down=vec(0,-1,0)
function ground(t){
  const ph=new Physics()
  t.after(()=>ph.dispose())
  ph.expandHarbor()
  return ph
}
const flat=(ph,x,z)=>Math.abs(ph.ray(vec(x,6,z),down,30)?.p.y??9)<.01
// Where a dam begins or ends: the point on the line, and the way along the road.
const seams=[[56,NORTH.top,0,1],[56,HILLS.bottom,0,1],[WEST.right,504,1,0],[SOUTH.left,504,1,0],[SOUTH.right,504,1,0],[EAST.left,504,1,0]]

test('every land is solid from edge to edge',t=>{
  const ph=ground(t)
  for(const l of LANDS)for(let x=l.left+.3;x<l.right;x+=13.7)for(let z=l.top+.3;z<l.bottom;z+=13.7)assert.ok(flat(ph,x,z),`${x},${z}`)
})

test('no gap opens where a dam meets its shore or a road leaves for its tunnel',t=>{
  const ph=ground(t)
  for(const [x,z,dx,dz] of seams)for(let d=-1.5;d<=1.5;d+=.05)for(let side=-9;side<=9;side+=3)
    assert.ok(flat(ph,x+dx*d+dz*side,z+dz*d+dx*side),`${x},${z} at ${d},${side}`)
  for(const {x,z,dir} of gates){
    const dx=dir%2?Math.sign(-x):0,dz=dir%2?0:1
    for(let d=-40;d<14;d+=.5)assert.ok(flat(ph,x+dx*d,z+dz*d),`the gate at ${x},${z}, ${d}`)
  }
})

test('somebody on foot gets across every dam with dry feet',t=>{
  const ph=ground(t)
  for(const d of DAMS){
    const long=d.right-d.left>d.bottom-d.top,eye=long?vec(d.left-9,1.68,504):vec(56,1.68,d.top-9)
    const pace=long?vec(.24,-.05,0):vec(0,-.05,.24),end=long?d.right+8:d.bottom+8
    for(let i=0;i<1200&&(long?eye.x:eye.z)<end;i++){
      ph.move(eye,pace.clone())
      assert.ok(Math.abs(eye.y-1.68)<.08,`${d.id} at ${eye.x},${eye.z}: ${eye.y}`)
    }
    assert.ok((long?eye.x:eye.z)>=end,d.id)
  }
})

test('a dam carries a car over both of its seams without a jolt',t=>{
  const ph=ground(t)
  for(const [x,z,dx,dz] of seams){
    const car={kind:'debris',p:vec(x-dx*8,.62,z-dz*8),q:quat(),s:vec(1.8+2.7*dx,1.2,1.8+2.7*dz),parts:[],vehicle:true}
    ph.attach(car)
    let top=0
    for(let i=0;i<90;i++){
      const v=car.body.linvel()
      car.body.setLinvel({x:dx*14,y:v.y,z:dz*14},true)
      ph.step()
      top=Math.max(top,Math.abs(car.body.translation().y-.6))
    }
    const at=car.body.translation()
    assert.ok((at.x-x)*dx+(at.z-z)*dz>8&&top<.08,`${x},${z}: ${top}`)
    ph.remove(car)
  }
})

test('no boat sails over land, over a dam or through a bridge',()=>{
  const decks=[{left:48,right:64,top:-462,bottom:-236},{left:48,right:64,top:236,bottom:462},
    {left:-462,right:-236,top:48,bottom:64},{left:236,right:462,top:-64,bottom:-48}]
  const at=new Float32Array(4)
  assert.ok(outerCourses.length>=4)
  for(const [i,c] of vessels.entries())if(c.rate)for(let t=0;t<2*Math.PI/c.rate;t+=1.5){
    courseAt(c,t,at,0)
    const [x,z,vx,vz]=at,v=Math.hypot(vx,vz),[l,w]=c.half
    for(const a of [-l,-l*.5,0,l*.5,l])for(const b of [-w,w]){
      const px=x+(vx*a-vz*b)/v,pz=z+(vz*a+vx*b)/v
      assert.ok(!onLand(px,pz,-1.5),`${c.kind} ${i} on land at ${px},${pz}`)
      assert.ok(!decks.some(d=>px>d.left&&px<d.right&&pz>d.top&&pz<d.bottom),`${c.kind} ${i} under a bridge at ${px},${pz}`)
      assert.ok(px>world.WORLD.left&&px<world.WORLD.right&&pz>world.WORLD.top&&pz<world.WORLD.bottom)
    }
  }
})

test('every slip opens from its shore to the water',()=>{
  assert.ok(new Set(harborSlips.map(s=>s.land)).size>=4)
  for(const {x,z,dx,dz} of harborSlips){
    assert.ok(onLand(x-dx*3,z-dz*3)!==onLand(x+dx*3,z+dz*3),`${x},${z}`)
    // Room to swing in, and firm ground as far as the first street.
    const s=onLand(x+dx*3,z+dz*3)?1:-1
    assert.ok(!onLand(x-s*dx*40,z-s*dz*40)&&onLand(x+s*dx*30,z+s*dz*30),`${x},${z}`)
  }
})

test('whoever leaves a boat at the quay of another shore steps onto that quay',t=>{
  const {run,board,player,arena}=harbour(t),boat=board(CUTTER),half=boat.s.z*.5
  for(const [land,x,z,yaw] of [[WEST,WEST.right+half+1.5,-120,Math.PI/2],[EAST,EAST.left-half-1.5,120,Math.PI/2],
    [SOUTH,-120,SOUTH.top-half-1.5,0],[HILLS,-120,HILLS.bottom+half+1.5,0],[NORTH,160,NORTH.bottom+half+1.5,0]]){
    if(!player.craft)board(CUTTER)
    moveTo(boat,x,z,yaw)
    run(dt*2)
    player.action('KeyZ',arena,{notify(){}})
    const {x:u,z:v}=player.eye
    assert.ok(!player.craft&&!player.flying&&player.eye.y<3,`${x},${z}: still in the air at ${player.eye.y}`)
    assert.ok(u>land.left&&u<land.right&&v>land.top&&v<land.bottom,`${x},${z}: landed at ${u},${v}`)
  }
})

test('the city behind the walls closes in on the tunnels, and leaves them their room',()=>{
  for(const k of [0,1,3]){
    // In the frame of a side: x along it, depth behind the edge of the world.
    const base=k===0?-world.WORLD.top:world.WORLD.right
    const houses=farShore(k,roads[k]).filter(a=>a.mat===M.FAR&&a.s.y>5).map(a=>{
      const [along,out]=k===0?[a.p.x,-a.p.z]:k===1?[-a.p.z,-a.p.x]:[a.p.z,a.p.x]
      return {along:along-roads[k],depth:out-base,w:Math.max(a.s.x,a.s.z)*.5}
    })
    const near=side=>houses.filter(h=>h.depth>8&&h.depth<62&&h.along*side>0&&Math.abs(h.along)<48).length
    assert.ok(near(-1)>1&&near(1)>1,`${k}: ${near(-1)} and ${near(1)} houses beside the tunnel`)
    assert.ok(!houses.some(h=>h.depth>0&&h.depth<60&&Math.abs(h.along)<11),`${k}: something stands on the tunnel`)
    assert.ok(houses.some(h=>h.depth>70&&h.depth<140&&Math.abs(h.along)<30),`${k}: a bare field behind it`)
  }
})
