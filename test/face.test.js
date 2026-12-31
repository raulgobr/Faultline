import test from 'node:test'
import assert from 'node:assert/strict'
import {CORNER,openModels} from '../src/game/model-file.js'
import {FINISH as F} from '../src/game/finishes.js'
import {coach} from '../src/game/automotive-coach.js'
import {ambulanceShapes} from '../src/game/ambulance.js'
import {bakedFile} from './helpers/models.js'

const CARS=['saloon','suv','hatch','van'],LAMPS=['HeadR','HeadL','StopR','StopL']
const file=bakedFile('face'),set=await openModels(file),shapes=new Map(set.shapes.map(s=>[s.name,s]))
const bytes=new DataView(set.corners.buffer,set.corners.byteOffset),ten=(x,at)=>(x<<22-at>>22)/511
// Half floats of the lamps are small and positive, which keeps this short.
const half=h=>h>>10?(1+(h&1023)/1024)*2**((h>>10)-15):h/1024*2**-14
const corner=(shape,i,{p,s}={p:[0,0,0],s:[1,1,1]})=>{
  const o=(shape.at+i)*CORNER,n=bytes.getInt32(o+8,true)
  return {p:p.map((x,k)=>x+bytes.getInt16(o+k*2,true)/32767*shape.range*s[k]),n:[ten(n,0),ten(n,10),ten(n,20)],
    finish:bytes.getUint8(o+6),u:half(bytes.getUint16(o+12,true)),v:half(bytes.getUint16(o+14,true))}
}
const corners=(shape,box)=>Array.from({length:shape.count},(_,i)=>corner(shape,i,box))
const triangles=name=>shapes.get(name).length/3
// Whether the listed corners count from the start of the file or of the shape.
const base=shape=>set.indices[shape.first]>=shape.at&&shape.at>0?shape.at:0

test('every car has its own face, and the ambulance that of the van',()=>{
  for(const car of CARS)for(const part of ['Bright','Lens',...LAMPS])assert.ok(shapes.has(car+part+'+'),car+part+'+ is missing')
  assert.ok(shapes.has('ambulanceCabBright+'))
  const counts=CARS.map(car=>triangles(car+'Bright+'))
  assert.equal(new Set(counts).size,CARS.length)
})
test('faces keep to their budget',()=>{
  assert.ok(file.length<1e6,`${file.length} bytes`)
  for(const car of CARS){
    const all=['Bright','Lens',...LAMPS].reduce((n,part)=>n+triangles(car+part+'+'),0)
    assert.ok(all<24000,`${car} has ${all} triangles`)
  }
})
test('faces stay on their cars',()=>{
  for(const car of CARS){
    const {boxes}=coach(car),{p,s}=boxes.Shell,front=p[2]-s[2]/2-.06,back=p[2]+s[2]/2+.06
    for(const part of ['Bright','Lens']){
      const far=corners(shapes.get(car+part+'+'),boxes[part]).filter(({p:[x,y,z]})=>Math.abs(x)>1.25||y<.1||y>3||z<front||z>back)
      assert.equal(far.length,0,car+part)
    }
  }
  const {p,s}=ambulanceShapes().ambulanceCabBright.box
  assert.ok(corners(shapes.get('ambulanceCabBright+'),{p,s}).every(c=>c.p[2]<-1.08),'nothing reaches into the box body')
})
test('surfaces look outwards',()=>{
  for(const [name,shape] of shapes){
    const list=corners(shape,{p:[0,0,0],s:shape.size}),from=base(shape)
    assert.ok(list.every(({n})=>Math.abs(Math.hypot(...n)-1)<.02),name+' has a broken normal')
    let wrong=0
    for(let i=0;i<shape.length;i+=3){
      const [a,b,c]=[0,1,2].map(k=>list[set.indices[shape.first+i+k]-from]),e=b.p.map((x,k)=>x-a.p[k]),f=c.p.map((x,k)=>x-a.p[k])
      const face=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]]
      if(face.reduce((sum,x,k)=>sum+x*(a.n[k]+b.n[k]+c.n[k]),0)<-1e-9)wrong++
    }
    assert.ok(wrong<shape.length/3*.02,`${name}: ${wrong} of ${shape.length/3} triangles face inwards`)
  }
})
test('lamps say in their corners how bright they are',()=>{
  for(const car of CARS)for(const part of LAMPS){
    const list=corners(shapes.get(car+part+'+'))
    assert.ok(list.every(c=>c.finish===F.OWN&&c.v>39&&c.v<42&&c.u>0&&c.u<=4),car+part)
    // Light sources stand out from their edges.
    assert.ok(Math.max(...list.map(c=>c.u))>1.6*Math.min(...list.map(c=>c.u)),car+part)
  }
  for(const car of CARS)for(const lamp of ['Head','Stop'])assert.equal(triangles(car+lamp+'R+'),triangles(car+lamp+'L+'))
})
