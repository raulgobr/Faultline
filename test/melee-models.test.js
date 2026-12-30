import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat,TOOLS} from '../src/game/common.js'
import {Device} from '../src/game/device.js'
import {geometry} from '../src/game/geometry.js'

const shapes=geometry(),tan=Math.tan(57*Math.PI/360)
const aspects=[16/9,.56]
const swings=[['katana','slash'],['katana','reverse'],['katana','thrust'],['axe','heavy'],['chainsaw','thrust']]
const inFrame=(p,aspect)=>p.z<-.065&&Math.abs(p.x)<-p.z*tan*aspect&&Math.abs(p.y)<-p.z*tan

// Use the camera and hands submitted by the actual game. Skip the equip
// transition, hold the breathing clock fixed and advance only tool motion.
function view(kind,aspect=16/9){
  const d=new Device(),player={weapon:TOOLS.findIndex(t=>t.icon===kind),velocity:vec(),dx:0,dy:0}
  d.last=player.weapon
  return (variant=null,phase=null,running=false,contact=0)=>
    d.update(1/60,0,aspect,player,{melee:{kind,variant,phase,running,contact}})
}

function instances(batch){
  const result=[]
  for(const [shape,{count,array:a}] of batch.shapes)for(let i=0;i<count*16;i+=16){
    result.push({shape,p:vec().fromArray(a,i),s:vec().fromArray(a,i+4),q:quat().fromArray(a,i+8)})
  }
  return result
}

test('Forged blades and their bevels have outward normals at the rendered dimensions',()=>{
  const parts=[...instances(view('katana')()),...instances(view('axe')())]
  for(const name of ['forgedBlade','polishedBlade','forgedCheek','polishedBit']){
    const data=shapes[name],part=parts.find(o=>o.shape===name)
    assert.ok(part&&data.length>=24&&data.length%24===0&&data.every(Number.isFinite),name)
    const position=i=>vec().fromArray(data,i).multiply(part.s)
    for(let i=0;i<data.length;i+=24){
      const a=position(i),b=position(i+8),c=position(i+16)
      const face=b.sub(a).cross(c.sub(a)).normalize()
      for(let j=i+3;j<i+24;j+=8){
        const n=vec().fromArray(data,j)
        assert.ok(Math.abs(n.length()-1)<1e-5&&n.dot(face)>.9999,name)
      }
    }
  }
})

test('Each swing keeps two gloves, finite transforms and a visible weapon through every phase',()=>{
  for(const aspect of aspects)for(const [kind,variant] of swings){
    const draw=view(kind,aspect)
    for(let step=0;step<=100;step++){
      const batch=draw(variant,step/100,step>5,step>=40&&step<70?1:0)
      let count=0,visible=0
      assert.equal(batch.shapes.get('hand')?.count,2)
      for(const [shape,{count:n,array:a}] of batch.shapes){
        assert.ok(shapes[shape],shape)
        count+=n
        for(let i=0;i<n*16;i+=16){
          for(let j=0;j<16;j++)assert.ok(Number.isFinite(a[i+j]))
          assert.ok(a[i+4]>0&&a[i+5]>0&&a[i+6]>0)
          assert.ok(Math.abs(Math.hypot(a[i+8],a[i+9],a[i+10],a[i+11])-1)<1e-6)
          assert.ok(a[i+2]<-.065)
          if(inFrame(vec().fromArray(a,i),aspect))visible++
        }
      }
      assert.ok(count<400&&visible>0,kind)
      if(step===48&&kind!=='chainsaw'){
        const edge=instances(batch).find(o=>o.shape===(kind==='axe'?'polishedBit':'polishedBlade'))
        assert.ok(Math.hypot(edge.p.x,edge.p.y)<-.19*edge.p.z*tan,variant)
      }
    }
  }
})

const barOf=parts=>parts.find(o=>o.shape==='box'&&o.s.z>.6&&o.s.y>.1)
function chainPin(batch){
  const parts=instances(batch),bar=barOf(parts)
  const pin=parts.find(o=>o.shape==='rod'&&o.s.y>.02)
  // Measure relative to the bar so swinging the whole saw cannot pass.
  return pin.p.sub(bar.p).applyQuaternion(bar.q.invert())
}

test('Saw chain moves relative to its bar, coasts when released and stops',()=>{
  const draw=view('chainsaw'),idle=chainPin(draw())
  assert.ok(idle.distanceTo(chainPin(draw()))<1e-6)
  for(let i=0;i<30;i++)draw('thrust',.56,true)
  const a=chainPin(draw('thrust',.56,true)),b=chainPin(draw('thrust',.56,true))
  const coast=chainPin(draw())
  assert.ok(a.distanceTo(b)>.012&&coast.distanceTo(b)>.01)
  for(let i=0;i<105;i++)draw()
  assert.ok(chainPin(draw()).distanceTo(chainPin(draw()))<1e-5)
})

test('Idle melee models leave the reticle clear in portrait and landscape',()=>{
  const pt=vec()
  for(const aspect of aspects)for(const kind of ['katana','axe','chainsaw']){
    let gap=Infinity
    for(const {shape,p,s,q} of instances(view(kind,aspect)())){
      const vertices=shapes[shape]
      for(let i=0;i<vertices.length;i+=8){
        pt.fromArray(vertices,i).multiply(s).applyQuaternion(q).add(p)
        gap=Math.min(gap,Math.hypot(pt.x,pt.y)/(-pt.z*tan))
      }
    }
    assert.ok(gap>.06,kind+' idle reticle clearance '+gap)
  }
})

// Intersect the eye-to-bar segment with each oriented housing or arm box.
// The boxes conservatively enclose the curved grips and sleeves.
function blocks(target,o){
  const origin=o.p.clone().negate().applyQuaternion(o.inv)
  const v=target.clone().applyQuaternion(o.inv)
  let near=0,far=1
  for(const k of ['x','y','z']){
    const a=(-o.s[k]/2-origin[k])/v[k],b=(o.s[k]/2-origin[k])/v[k]
    near=Math.max(near,Math.min(a,b))
    far=Math.min(far,Math.max(a,b))
    if(near>far)return false
  }
  return true
}

test('The guide bar and cutting teeth stay visible above the support arm even at full extension',()=>{
  for(const aspect of aspects)for(const running of [false,true]){
    const draw=view('chainsaw')
    if(running)for(let i=0;i<50;i++)draw('thrust',.56,true)
    const parts=instances(draw('thrust',running?.56:null,running)),bar=barOf(parts)
    const axis=vec(0,0,1).applyQuaternion(bar.q)
    const blockers=parts.filter(o=>o.p.clone().sub(bar.p).dot(axis)>.19)
    for(const o of blockers)o.inv=o.q.clone().invert()
    let visible=0
    for(let i=0;i<34;i++)for(let row=-1;row<=1;row++){
      const pt=vec(0,row*.48*bar.s.y,i*.02-.495*bar.s.z).applyQuaternion(bar.q).add(bar.p)
      if(inFrame(pt,aspect)&&!blockers.some(o=>blocks(pt,o)))visible++
    }
    assert.ok(visible>=(aspect>1?68:40),visible+' of 102 samples visible')
  }
})
