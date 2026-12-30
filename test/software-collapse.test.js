import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,rot,ID,MAT,seeded} from '../src/game/common.js'
import {makeTower} from '../src/game/district.js'
import {shear,chipSection} from '../src/game/structure.js'
import {SoftwareRenderer} from '../src/game/software.js'

function camera(){
  const view=Object.assign(Object.create(SoftwareRenderer.prototype),{
    w:128,h:96,detailRange:67,trimRange:52,center:vec(),xyz:vec(),
    axes:[vec(),vec(),vec()],direction:[vec(),vec(),vec()],
    corners:Array.from({length:12},()=>({})),poly:Array.from({length:6},()=>({})),
    depth:new Float32Array(128*96),buffer:new Uint32Array(128*96)
  })
  view.camera(vec(),ID,60)
  return view
}

function span(){
  const b=makeTower(0,-248,5,5,14,2,seeded(71),12)
  b.residential=true
  return shear(b,{row:b.rows[2],dir:vec(1),eccentricity:2,loss:.6},vec())
}

test('Distant compatibility collapse retains a rotating upper span, facade offset and crown',()=>{
  const s=span(),view=camera(),calls=[]
  assert.ok(!s.active&&!s.rubble)
  view.box=(p,size,q,c,material,param,shape)=>calls.push({p:p.clone(),size,q:q.clone(),material,param,shape})
  view.object(s)
  assert.ok(calls.some(a=>a.shape==='span'&&a.material===MAT.FACADE+2&&a.param===67))
  assert.ok(calls.some(a=>a.p.y>s.p.y+s.s.y*.5))
  assert.ok(calls.length<s.parts.length*.2)
  calls.length=0
  s.p.x+=27
  s.q=rot(0,0,-.7)
  view.object(s)
  const moved=calls.find(a=>a.shape==='span')
  assert.ok(moved.p.distanceTo(s.p)<1e-6&&moved.q.angleTo(s.q)<1e-6)
  calls.length=0
  view.camera(s.p.clone().add(vec(0,0,45)),ID,60)
  view.object(s)
  assert.ok(calls.length>s.parts.length*.9&&!calls.some(a=>a.shape==='span'))
})

test('Breaching a hanging section invalidates cached runs without filling the open bay',()=>{
  const s=span(),view=camera(),calls=[]
  view.box=(p,size,q,c,mat,param,shape)=>calls.push({p:p.clone(),size,shape})
  view.object(s)
  const row=s.layers[3],hole=row.tiles[14]
  assert.ok(calls.some(a=>a.shape==='span'&&a.size.y===s.s.y))
  assert.ok(chipSection(s,hole.p,2.4).length===1&&!hole.alive)
  calls.length=0
  view.object(s)
  const runs=calls.filter(a=>a.shape==='span')
  assert.equal(runs.length,2)
  assert.ok(runs.every(a=>Math.abs(a.p.y-hole.p.y)>a.size.y*.5))
  assert.ok(calls.some(a=>a.p.distanceTo(row.tiles[9].slab.p)<.001))
  assert.ok(!calls.some(a=>a.p.distanceTo(hole.slab.p)<.001))
})

test('Broken slabs have distinct chipped silhouettes and depth from both sides',()=>{
  const view=camera()
  function pixels(shape,pitch){
    view.depth.fill(0)
    view.box(vec(0,0,-9),vec(5,.42,4),rot(pitch,.17,.12),0xa29588,MAT.WALL,0,shape)
    assert.ok(view.depth.every(x=>Number.isFinite(x)&&x>=0))
    return view.depth.reduce((n,x)=>n+(x>0),0)
  }
  for(const pitch of [1.32,-1.32,.38]){
    const full=pixels('box',pitch)
    const a=pixels('slabA',pitch),b=pixels('slabB',pitch)
    assert.ok(a>.42*full&&a<.96*full&&b>.42*full&&b<.96*full&&a!==b)
  }
})

test('Mineral dust is distinct from fuel smoke and remains partly visible at an occluder',()=>{
  const view=camera(),marks=[]
  view.dust='dust'
  view.smoke='smoke'
  const c={save(){},restore(){},translate(){},rotate(){},drawImage(map){marks.push({map,alpha:this.globalAlpha})}}
  const draw=heat=>view.imageAt(c,vec(0,0,-20),vec(9,8,1),{z:heat},0x887766,40,0,.81,'billboard')
  draw(0)
  assert.ok(marks[0].map==='smoke'&&marks[0].alpha===.81)
  for(let i=0;i<view.depth.length;i++)if(i%view.w>=view.w*.5)view.depth[i]=1/6
  draw(-2)
  assert.ok(marks[1].map==='dust'&&marks[1].alpha>0&&marks[1].alpha<.81)
  view.depth.fill(1/6)
  draw(-2)
  assert.equal(marks.length,2)
})

test('Fractured glazing rotates with the fragment instead of glowing as a round flare',()=>{
  const view=camera(),points=[]
  const c={beginPath(){},fill(){},moveTo(x,y){points.push(x)},lineTo(x,y){points.push(x)}}
  const width=q=>{
    points.length=0
    view.imageAt(c,vec(0,0,-14),vec(2,2,.07),q,0x8990a4,37,0,1,'glass')
    return Math.max(...points)-Math.min(...points)
  }
  assert.ok(width(ID)>8&&width(rot(0,Math.PI*.5))<.01)
})
