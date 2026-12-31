import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MAT,vec,seeded} from '../src/game/common.js'
import {geometry} from '../src/game/geometry.js'
import {coach} from '../src/game/automotive-coach.js'
import {vehicleShapes} from '../src/game/automotive.js'
import {wheelParts} from '../src/game/automotive-wheels.js'
import {cabShapes} from '../src/game/automotive-cab.js'
import {styleOf,commuter} from '../src/game/automotive-parts.js'
import {buildUnit} from '../src/game/fleet.js'
import {massOf} from '../src/game/physics.js'
import {traffic} from '../src/game/traffic.js'
import {bakedMeshes} from './helpers/models.js'

// The meshes are drawn with their backs culled, so a hole, a flipped triangle
// or a panel outside its box would show as a gap in the car.
const shapes={...geometry(),...await bakedMeshes()}
const kinds=['car','cab','suv','hatch','van'],models=['saloon','suv','hatch','van']
const bare=key=>key.replace(/Far$|Low$|Torn$/,'')

function levels(kind){
  const {pieces,trim,road,upgrades}=styleOf(kind),full=[...pieces,...trim]
  const near=full.map((a,i)=>({...a,shape:upgrades.find(u=>u.i===i)?.near||a.shape}))
  return {near,far:pieces,low:road.map(i=>({...full[i],shape:full[i].low||full[i].shape}))}
}
// Every triangle of a part list in metres, as nine numbers each.
function soup(parts){
  const out=[]
  for(const a of parts){
    const mesh=shapes[a.shape]
    assert.ok(mesh,'missing shape '+a.shape)
    for(let i=0;i<mesh.length;i+=8){
      const v=vec(mesh[i]*a.s.x,mesh[i+1]*a.s.y,mesh[i+2]*a.s.z).applyQuaternion(a.q).add(a.p)
      out.push(v.x,v.y,v.z)
    }
  }
  return new Float64Array(out)
}
// The first surface along a ray, and whether its front was hit.
function look(t,o,d){
  let best=Infinity,front=true
  for(let i=0;i<t.length;i+=9){
    const ax=t[i],ay=t[i+1],az=t[i+2]
    const bx=t[i+3]-ax,by=t[i+4]-ay,bz=t[i+5]-az,cx=t[i+6]-ax,cy=t[i+7]-ay,cz=t[i+8]-az
    const px=d.y*cz-d.z*cy,py=d.z*cx-d.x*cz,pz=d.x*cy-d.y*cx,det=bx*px+by*py+bz*pz
    if(Math.abs(det)<1e-14)continue
    const sx=o.x-ax,sy=o.y-ay,sz=o.z-az,u=(sx*px+sy*py+sz*pz)/det
    if(u<0||u>1)continue
    const qx=sy*bz-sz*by,qy=sz*bx-sx*bz,qz=sx*by-sy*bx,v=(d.x*qx+d.y*qy+d.z*qz)/det
    if(v<0||u+v>1)continue
    const far=(cx*qx+cy*qy+cz*qz)/det
    if(far>1e-4&&(far<best-1e-6||det>0&&far<best+1e-6)){best=Math.min(best,far);front=det>0}
  }
  return {hit:best<Infinity,front}
}

test('Vehicle meshes stay inside the unit box that their instances scale',()=>{
  for(const [name,mesh] of Object.entries(vehicleShapes())){
    assert.equal(mesh.length%24,0,name)
    for(let i=0;i<mesh.length;i+=8){
      for(let k=0;k<3;k++)if(!(Math.abs(mesh[i+k])<=.503))assert.fail(`${name} leaves its box on axis ${k}: ${mesh[i+k]}`)
      for(let k=3;k<8;k++)if(!Number.isFinite(mesh[i+k]))assert.fail(name+' field '+k)
    }
  }
})

// The share of a mesh whose winding and normals disagree, at its real size.
function insideOut(mesh,s){
  let all=0,wrong=0
  for(let i=0;i<mesh.length;i+=24){
    const p=j=>vec(mesh[i+j*8]*s[0],mesh[i+j*8+1]*s[1],mesh[i+j*8+2]*s[2])
    const a=p(0),face=p(1).sub(a).cross(p(2).sub(a)),area=face.length()
    all+=area
    for(let j=0;j<3;j++){
      const k=i+j*8+3,n=vec(mesh[k]/s[0],mesh[k+1]/s[1],mesh[k+2]/s[2]).normalize()
      if(n.dot(face)<-.25*area){wrong+=area;break}
    }
  }
  return wrong/all
}

test('Shading normals and triangle winding both face out of the bodywork',()=>{
  const meshes=Object.entries(cabShapes()).map(([name,{mesh,box}])=>[name,mesh,box.s])
  for(const model of models){
    const {boxes,shapes}=coach(model)
    for(const [name,mesh] of Object.entries(shapes))meshes.push([name,mesh,boxes[bare(name.slice(model.length))]?.s||[1,1,1]])
  }
  // Slivers at the rolled edge of a panel may lean over a little.
  for(const [name,mesh,s] of meshes){
    const share=insideOut(mesh,s)
    assert.ok(share<=.004,`${name} ${(100*share).toFixed(2)}% of the area is inside out`)
  }
})

test('No view from the street looks through a car at any level of detail',()=>{
  for(const kind of kinds){
    const {base,s}=styleOf(kind),rng=seeded(7)
    for(const [level,parts] of Object.entries(levels(kind))){
      const mesh=soup(parts),rays=level==='near'?260:500
      let hits=0,backs=0
      for(let i=0;i<rays;i++){
        const a=rng()*Math.PI*2
        const from=vec(Math.sin(a)*6,.3+rng()*3-base,Math.cos(a)*6)
        const to=vec((rng()-.5)*1.5,.32+rng()*.9*(s.y-.4)-base,(rng()-.5)*(s.z-.5))
        const seen=look(mesh,from,to.sub(from).normalize())
        if(seen.hit)hits++
        if(seen.hit&&!seen.front)backs++
      }
      assert.ok(hits>rays*.8,kind+' '+level+' hits '+hits)
      assert.ok(backs<=hits*.015,`${kind} ${level}: ${backs} of ${hits} rays meet the inside`)
    }
  }
})

test('Trucks and patrol cars hide their insides at any distance as well',()=>{
  const tanker=styleOf('tanker'),fleet={tanker:{...levels('tanker'),base:tanker.base,s:tanker.s}}
  for(const kind of ['patrol','engine']){
    const u=buildUnit(kind)
    fleet[kind]={near:u.full,far:u.distant,base:u.s.y*.5,s:u.s}
  }
  for(const [kind,{base,s,...distances}] of Object.entries(fleet)){
    const rng=seeded(11)
    for(const [level,parts] of Object.entries(distances)){
      const mesh=soup(parts)
      let hits=0,backs=0
      for(let i=0;i<220;i++){
        const a=rng()*Math.PI*2
        const from=vec(Math.sin(a)*(s.x*.5+5),.3+rng()*3-base,Math.cos(a)*(s.z*.5+4))
        const to=vec((rng()-.5)*s.x*.7,.4+rng()*(s.y*.8-.4)-base,(rng()-.5)*(s.z-1))
        const seen=look(mesh,from,to.sub(from).normalize())
        if(seen.hit)hits++
        if(seen.hit&&!seen.front)backs++
      }
      assert.ok(hits>150,`${kind} ${level} hits ${hits}`)
      assert.ok(backs<=hits*.015,`${kind} ${level}: ${backs} of ${hits} rays meet the inside`)
    }
  }
})

test('A patrol car carries the full panels nearby and their light twins far away',()=>{
  const u=buildUnit('patrol'),shell=list=>list.filter(a=>a.shape.startsWith('saloonShell')).map(a=>a.shape)
  assert.deepEqual(shell(u.full),['saloonShell'])
  assert.deepEqual(shell(u.distant),['saloonShellFar'])
  const triangles=list=>list.reduce((n,a)=>n+shapes[a.shape].length/24,0)
  assert.ok(triangles(u.full)<18000)
  assert.ok(triangles(u.distant)<triangles(u.full)*.55)
  // The wheels sit on the axles that the steering and the hulls use.
  for(const j of u.wheels){
    const tyre=u.full.find(a=>a.shape==='tyre'&&a.p.distanceTo(j.origin)<.001)
    assert.ok(tyre&&Math.abs(tyre.s.x*.5-j.radius)<.001)
  }
})

test('Each model stands on its tyres and keeps its contact boxes under the paint',()=>{
  for(const kind of kinds){
    const {base,pieces,hulls,s}=styleOf(kind)
    const tyres=pieces.filter(a=>a.mat===MAT.TIRE)
    assert.equal(tyres.length,4)
    // A tyre lies on its side, so its diameter is local X and Z.
    for(const a of tyres)assert.ok(Math.abs(a.p.y+base-a.s.x*.5)<.004,kind+' tyre height')
    const shell=pieces.find(a=>a.coachwork)
    for(const h of hulls){
      assert.ok(Math.abs(h.p.z)+h.s.z*.5<=shell.s.z*.5+.09,kind+' hull length')
      assert.ok(Math.abs(h.p.x)+h.s.x*.5<=s.x*.5+.05,kind+' hull width')
    }
    assert.ok(Math.abs(shell.s.z-s.z)<.12,kind+' declared length')
  }
})

test('The traffic mix deals every style in a repeatable order',()=>{
  const mix=traffic().map(c=>c.kind),again=traffic().map(c=>c.kind)
  assert.deepEqual(mix,again)
  const count=kind=>mix.filter(k=>k===kind).length/mix.length
  for(const [kind,share] of [['car',.15],['suv',.12],['cab',.15],['hatch',.06],['van',.04],['tanker',.02]]){
    assert.ok(count(kind)>share,`${kind} ${count(kind).toFixed(3)}`)
  }
  assert.ok(new Set([0,1,2,3,4,5,6,7].map(commuter)).size===3)
})

test('No light shows between a tyre, its rim and the chassis side of a wheel',()=>{
  for(const design of [{},{rim:.6,face:'steel'},{rim:.56,face:'steel'},{rim:.72}])for(const x of [-1,1]){
    const {tyre,barrel,disc}=wheelParts(x,.4,0,.4,.25,design)
    const lists={near:[tyre,barrel,disc],far:[{...tyre,shape:'tyreFar'},{...barrel,shape:'rimFar'}]}
    for(const [level,parts] of Object.entries(lists)){
      const mesh=soup(parts),rng=seeded(3)
      for(const side of [-1,1])for(let i=0;i<80;i++){
        const a=rng()*Math.PI*2,r=Math.sqrt(rng())*.36,from=vec(x+side*2,.4+rng()*.3,rng()-.5)
        const seen=look(mesh,from,vec(x,.4+r*Math.cos(a),r*Math.sin(a)).sub(from).normalize())
        assert.ok(seen.hit&&seen.front,`${level} rim ${design.rim} seen from ${side} at ${r.toFixed(3)}`)
      }
    }
  }
})

test('Every car record keeps one field layout and the weight of its model',()=>{
  const cars=traffic(),layouts=new Set(cars.map(c=>Object.keys(c).join()))
  // A second layout makes the driving loop look every field up twice.
  assert.equal(layouts.size,1)
  const mass=kind=>massOf(cars.find(c=>c.kind===kind))
  assert.ok(mass('hatch')<mass('car')&&mass('car')<mass('van')&&mass('van')<mass('tanker'))
})
