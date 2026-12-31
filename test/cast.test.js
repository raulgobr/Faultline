import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,statSync} from 'node:fs'
import {people,packed,folder,data as file} from './helpers/people-file.js'
import {stance,arm,shoulder,elbow,wrist} from '../src/game/crowd-pose.js'
import {NEUTRAL} from '../src/game/crowd-manner.js'

// The people of the game as data: src/assets/people.bin with people.json and
// six pictures, built by tools/people/build.py.
const data=new DataView(file.buffer,file.byteOffset,file.byteLength)
const FINISH={painted:0,skin:1,hair:2,coat:3,trousers:4,shoes:5,eyes:6,gear:7}
const ROLES=['civilian','officer','trooper','soldier','firefighter','medic']

// One level of detail, unpacked. Positions in metres.
function unpack({vertices:[at,count],indices:[from,length]}){
  const out={count,p:[],finish:[],n:[],uv:[],bones:[],weights:[],index:[]}
  for(let i=0;i<count;i++){
    const o=at+i*24
    out.p.push([0,2,4].map(k=>data.getInt16(o+k,true)/32767*2.2))
    out.finish.push(data.getInt16(o+6,true))
    out.n.push([8,9,10].map(k=>data.getInt8(o+k)/127))
    out.uv.push([12,14].map(k=>data.getUint16(o+k,true)/65535))
    out.bones.push([16,17,18,19].map(k=>data.getUint8(o+k)))
    out.weights.push([20,21,22,23].map(k=>data.getUint8(o+k)))
  }
  for(let i=0;i<length;i++)out.index.push(data.getUint16(from+i*2,true))
  return out
}
const models=people.models.map(m=>({...m,levels:m.lods.map(unpack)}))
const every=visit=>{for(const m of models)m.levels.forEach((l,k)=>visit(l,k,m))}
// How much of a corner follows an arm, 255 is all of it.
const onArm=(l,i)=>l.bones[i].reduce((sum,b,j)=>sum+(b>4&&b<11?l.weights[i][j]:0),0)
const range=(l,axis)=>l.p.reduce(([a,b],p)=>[Math.min(a,p[axis]),Math.max(b,p[axis])],[9,-9])

test('the file holds what the list says and nothing else',()=>{
  assert.equal(people.vertexBytes,24)
  assert.equal(people.metres,2.2)
  assert.equal(file.length,people.bytes)
  // All corners first, then all triangles, both without a gap.
  let end=0
  for(const [key,bytes] of [['vertices',24],['indices',2]]){
    for(const m of people.models)for(const l of [m.close,...m.lods]){
      const [at,count]=l[key]
      assert.equal(at,end,m.name+' '+key)
      end+=count*bytes
    }
    if(key==='vertices')assert.equal(end,people.split)
  }
  assert.equal(end,file.length)
})
test('for a look from near by everybody has a mesh of 16,000 to 20,000 triangles',()=>{
  for(const m of people.models){
    const triangles=m.close.indices[1]/3
    assert.ok(triangles>=16000&&triangles<=20000,`${m.name}: ${triangles}`)
  }
})
test('every model has three levels of about 5000, 1400 and 350 triangles',()=>{
  every((l,k,m)=>{
    const triangles=l.index.length/3,wanted=[5000,1400,350][k]
    assert.ok(triangles>wanted*.6&&triangles<wanted*1.25,`${m.name} level ${k}: ${triangles}`)
    assert.ok(l.count<triangles*[.75,.85,1.1][k],`${m.name} level ${k}: ${l.count} vertices for ${triangles} triangles`)
  })
})
test('weights add up to 255 and name bones that exist',()=>{
  assert.equal(people.bones.length,17)
  every((l,k,m)=>{
    for(let i=0;i<l.count;i++){
      const sum=l.weights[i].reduce((a,b)=>a+b)
      if(sum!==255||l.bones[i].some(b=>b>16))assert.fail(`${m.name} level ${k} vertex ${i}: ${l.weights[i]} on ${l.bones[i]}`)
    }
  })
})
test('indices stay inside, no triangle is degenerate and every vertex is used',()=>{
  every((l,k,m)=>{
    const used=new Uint8Array(l.count)
    for(let i=0;i<l.index.length;i+=3){
      const t=[0,1,2].map(j=>l.index[i+j])
      if(t.some(v=>v>=l.count))assert.fail(`${m.name} level ${k}: index out of range`)
      for(const v of t)used[v]=1
      const [a,b,c]=t.map(v=>l.p[v]),u=b.map((x,j)=>x-a[j]),w=c.map((x,j)=>x-a[j])
      const area=Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])/2
      if(!(area>1e-9))assert.fail(`${m.name} level ${k} triangle ${i/3}: area ${area}`)
    }
    assert.ok(!used.includes(0),m.name)
  })
})
test('people stand on the ground, 1.75 m tall, at every level',()=>{
  every((l,k,m)=>{
    const [low,high]=range(l,1)
    assert.ok(Math.abs(low)<.012,`${m.name} level ${k} stands at ${low}`)
    assert.ok(high>1.735&&high<1.87,`${m.name} level ${k} ends at ${high}`)
    // Arms hang close to the body.
    const [left,right]=range(l,0)
    assert.ok(right<.42&&left>-.42,`${m.name} level ${k}: ${left} to ${right}`)
  })
})
test('all levels of a model have the same outline',()=>{
  every((l,k,m)=>{
    for(const axis of [0,1,2]){
      const a=range(m.levels[0],axis),b=range(l,axis)
      assert.ok(Math.abs(a[0]-b[0])<.035&&Math.abs(a[1]-b[1])<.035,`${m.name} level ${k} axis ${axis}: ${b} instead of ${a}`)
    }
  })
})
test('joints are those of a person standing still in crowd-pose.js',()=>{
  const a={role:'civilian',style:{size:1,manner:NEUTRAL},face:{x:0,z:1},speed:0,phase:0,panic:0}
  const g=stance(a,a,{seed:0}),near=(p,q,name)=>assert.ok(p.every((x,i)=>Math.abs(x-q[i])<.002),`${name}: ${p} instead of ${q}`)
  for(const m of people.models){
    assert.equal(m.joints.length,17)
    near(m.joints[0],[0,g.hip,0],m.name+' hips')
    near(m.joints[3],[0,g.neckY,g.neckZ],m.name+' neck')
    near(m.joints[4],[0,g.headY,g.headZ],m.name+' head')
    for(const [s,first] of [[1,5],[-1,8]]){
      arm(s,a,a.face,null,1,m.width);
      [shoulder,elbow,wrist].forEach((p,i)=>near(m.joints[first+i],[p.x,p.y,p.z],`${m.name} arm ${s} ${i}`))
    }
    for(const [s,first] of [[1,11],[-1,14]]){
      near(m.joints[first],[s*.09,g.hip,0],m.name+' hip')
      near(m.joints[first+2],[s*.09,.091,0],m.name+' ankle')
      const [hip,knee,foot]=m.joints.slice(first,first+3)
      assert.ok(Math.abs(Math.hypot(...hip.map((x,i)=>x-knee[i]))-.437)<.002&&Math.abs(Math.hypot(...foot.map((x,i)=>x-knee[i]))-.437)<.002)
      assert.ok(knee[2]>.03,'knees bend to the front')
    }
  }
})
test('left is +X and every limb is moved by its own bones',()=>{
  every((l,k,m)=>{
    for(let i=0;i<l.count;i++)for(let j=0;j<4;j++){
      const bone=l.bones[i][j],x=l.p[i][0]
      if(l.weights[i][j]<128||bone<5)continue
      const left=[5,6,7,11,12,13].includes(bone)
      if(left?x<-.03:x>.03)assert.fail(`${m.name} level ${k}: bone ${bone} at x=${x}`)
    }
  })
})
test('normals have unit length and point away from the trunk or from their own arm or leg',()=>{
  const LIMBS=new Set([5,6,8,9,11,12,14,15])
  every((l,k,m)=>{
    let out=0
    for(let i=0;i<l.count;i++){
      const n=l.n[i],length=Math.hypot(...n)
      if(Math.abs(length-1)>.03)assert.fail(`${m.name} level ${k}: normal of length ${length}`)
      const [x,y,z]=l.p[i],bone=l.bones[i][l.weights[i].indexOf(Math.max(...l.weights[i]))]
      let cx=0,cz=.02
      if(LIMBS.has(bone)){
        const a=m.joints[bone],b=m.joints[bone+1],t=(a[1]-y)/(a[1]-b[1])
        cx=a[0]+(b[0]-a[0])*t;cz=a[2]+(b[2]-a[2])*t
      }
      if(n[0]*(x-cx)+n[2]*(z-cz)>0)out++
    }
    assert.ok(out/l.count>.62,`${m.name} level ${k}: ${out} of ${l.count}`)
  })
})
test('near models have a face with eyes, hair or a hat, clothes and shoes',()=>{
  for(const m of models){
    const [near]=m.levels,has=f=>near.finish.some((x,i)=>x===f)
    assert.ok(near.finish.every(f=>f>=0&&f<=7))
    for(const f of ['skin','eyes','shoes'])assert.ok(has(FINISH[f]),m.name+' has no '+f)
    assert.ok(has(FINISH.coat)||has(FINISH.painted)||has(FINISH.gear),m.name+' wears nothing')
    const eyes=near.p.filter((p,i)=>near.finish[i]===FINISH.eyes)
    for(const s of [1,-1])assert.ok(eyes.some(p=>p[0]*s>.02&&p[1]>1.58&&p[1]<1.7&&p[2]>.08),m.name+' misses an eye')
  }
})
test('no trousers show through a jacket, and no skin through trousers',()=>{
  // Cloth that ends lower than the hips hides the waist: on every height the
  // farthest point in each direction belongs to the outer layer.
  const TOP=new Set([FINISH.coat,FINISH.painted,FINISH.gear,FINISH.hair,FINISH.shoes])
  for(const m of models){
    const [near]=m.levels,own=near.p.map((p,i)=>i).filter(i=>near.finish[i]===FINISH.trousers&&near.p[i][1]>.93&&near.p[i][1]<.985)
    // Sleeves hang lower than any hem, also on a shirt that is tucked in.
    const hem=near.p.reduce((low,p,i)=>near.finish[i]===FINISH.coat&&onArm(near,i)<128?Math.min(low,p[1]):low,9)
    if(hem>.93)continue
    let poking=0
    for(const i of own){
      const [x,,z]=near.p[i],r=Math.hypot(x,z),a=Math.atan2(x,z)
      let cover=0
      near.p.forEach((q,j)=>{
        if(!TOP.has(near.finish[j])||Math.abs(q[1]-near.p[i][1])>.06)return
        const turn=Math.abs(Math.atan2(q[0],q[2])-a)
        if(Math.min(turn,2*Math.PI-turn)<.25&&Math.abs(q[0])<.24)cover=Math.max(cover,Math.hypot(q[0],q[2]))
      })
      if(cover&&r>cover+.004)poking++
    }
    assert.ok(poking<=2,`${m.name}: ${poking} points of the trousers outside of the jacket`)
  }
})
// Bare skin of the trunk: arms and hands hang beside the hips.
const bare=(l,i)=>l.finish[i]===FINISH.skin&&onArm(l,i)<128
test('no skin is left below the clothes at the hips, where it came through while running and sitting',()=>{
  for(const m of models)m.levels.forEach((l,k)=>{
    const left=l.p.filter((p,i)=>bare(l,i)&&p[1]>.80&&p[1]<1.05).length
    assert.equal(left,0,`${m.name} level ${k}: ${left} points of skin at the hips`)
  })
})
test('the neck reaches down into every collar, so that no dark gap shows between them',()=>{
  const SECTORS=16,DEEP=.015
  for(const m of models){
    const [near]=m.levels,edge=new Array(SECTORS).fill(0),skin=new Array(SECTORS).fill(9),hair=new Array(SECTORS).fill(9),masked=new Array(SECTORS).fill(false)
    const look=([x,y,z],isSkin,isHair)=>{
      const middle=.005+(y-1.45)*.24,s=Math.floor((Math.atan2(x,z-middle)/(2*Math.PI)+1)*SECTORS)%SECTORS
      if(y<1.36||y>1.62||Math.hypot(x,z-middle)>.115)return
      if(isHair)hair[s]=Math.min(hair[s],y)
      else if(isSkin)skin[s]=Math.min(skin[s],y)
      else if(y>1.55)masked[s]=true
      else if(y<1.54)edge[s]=Math.max(edge[s],y)
    }
    // Faces are large at the neck, so points all over them are looked at.
    for(let i=0;i<near.index.length;i+=3){
      const t=near.index.slice(i,i+3),[a,b,c]=t.map(j=>near.p[j]),finish=near.finish[t[0]]
      if(Math.max(a[1],b[1],c[1])<1.36||finish===FINISH.eyes)continue
      for(let u=0;u<=8;u++)for(let v=0;v<=8-u;v++)look(a.map((x,k)=>(x*(8-u-v)+b[k]*u+c[k]*v)/8),bare(near,t[0]),finish===FINISH.hair)
    }
    edge.forEach((y,s)=>{
      // Hair that hangs down to the collar hides the neck, and so does a mask.
      if(y&&!masked[s]&&hair[s]>y)assert.ok(skin[s]<y-DEEP,`${m.name}: the skin ends at ${skin[s].toFixed(3)} m, the collar at ${y.toFixed(3)} m in direction ${s}`)
    })
  }
})
test('pictures exist, each sheet has its relief, and the whole set stays small',()=>{
  assert.equal(people.textures.length,3)
  assert.equal(people.relief.length,3)
  let pictures=0
  for(const name of [...people.textures,...people.relief]){
    const url=new URL(name,folder)
    assert.ok(existsSync(url),name)
    const bytes=readFileSync(url)
    assert.equal(bytes.toString('latin1',0,4)+bytes.toString('latin1',8,12),'RIFFWEBP')
    pictures+=statSync(url).size
  }
  assert.ok(pictures<3*1024*1024,`pictures ${pictures}`)
  assert.ok(packed.length<8*1024*1024,`people.bin ${packed.length}`)
})
test('at least fourteen adults cover every role and both sexes, all with their own colours',()=>{
  assert.ok(people.models.length>=14,`only ${people.models.length} people`)
  for(const role of ROLES)assert.ok(people.models.some(m=>m.role===role),'nobody is '+role)
  assert.ok(people.models.filter(m=>m.role==='civilian').length>=8,'too few civilians')
  for(const m of people.models){
    assert.ok(ROLES.includes(m.role),m.role)
    assert.ok(['male','female'].includes(m.sex))
    for(const key of ['skin','hair','coat','trousers','shoes'])assert.match(m.colors[key],/^#[0-9a-f]{6}$/)
  }
  assert.equal(new Set(people.models.map(m=>m.name)).size,people.models.length)
  for(const sex of ['male','female'])assert.ok(people.models.some(m=>m.sex===sex))
})
test('a belt lies close on the trousers all around and does not stand off like a hoop',()=>{
  const SECTORS=16,CLOSE=.018
  for(const name of ['pensioner','engineer']){
    const {levels:[near]}=models.find(m=>m.name===name),belt=new Array(SECTORS).fill(0),worn=new Array(SECTORS).fill(0)
    // A flat stretch of belt has corners only at its ends, so points all over
    // the faces are looked at.
    for(let i=0;i<near.index.length;i+=3){
      const t=near.index.slice(i,i+3),[a,b,c]=t.map(j=>near.p[j])
      if(near.bones[t[0]][0]>2&&near.bones[t[0]][0]<11)continue // hands
      for(let u=0;u<=8;u++)for(let v=0;v<=8-u;v++){
        const [x,y,z]=a.map((p,k)=>(p*(8-u-v)+b[k]*u+c[k]*v)/8),s=Math.round((Math.atan2(x,z)/(2*Math.PI)+1)*SECTORS)%SECTORS,r=Math.hypot(x,z)
        if(near.finish[t[0]]===FINISH.gear&&y>.98&&y<1.03)belt[s]=Math.max(belt[s],r)
        if(near.finish[t[0]]===FINISH.trousers&&y>.94&&y<1.03)worn[s]=Math.max(worn[s],r)
      }
    }
    belt.forEach((r,s)=>assert.ok(r&&r<worn[s]+CLOSE,`${name}: the belt reaches ${r.toFixed(3)} m in direction ${s}, the trousers ${worn[s].toFixed(3)} m`))
  }
})
