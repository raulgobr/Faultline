import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {seeded,vec} from '../src/game/common.js'
import {coach} from '../src/game/automotive-coach.js'
import {styleOf} from '../src/game/automotive-parts.js'
import {geometry} from '../src/game/geometry.js'
import {closeDoor,openDoor} from '../src/game/car-door.js'
import {CORNER,openModels} from '../src/game/model-file.js'
import {FINISH} from '../src/game/finishes.js'

// The baked close-ups of saloon, SUV, hatchback and van take the place of the
// plain panels within a few metres, so they have to fit the same boxes, hide
// the inside just as well and stay within what a street full of cars may cost.
const models={saloon:'car',suv:'suv',hatch:'hatch',van:'van'}
const PIECES=['Shell','Cage','Glass','Seals','Black','Bonnet','Nose','Tail'],LOOSE=['BonnetTorn','NoseTorn','TailTorn']
const file=await openModels(new Uint8Array(readFileSync(new URL('../src/assets/models/cars.bin',import.meta.url))))
const view=new DataView(file.corners.buffer,file.corners.byteOffset,file.corners.byteLength)
const known=new Map(file.shapes.map(s=>[s.name,s]))

// Corners of one shape in its unit box, unpacked: x y z, normal, finish.
function unpack(name){
  const s=known.get(name),out=[]
  for(let i=0;i<s.length;i++){
    const o=(s.at+file.indices[s.first+i])*CORNER,n=view.getInt32(o+8,true),ten=k=>(n<<22-k*10>>22)/511
    out.push([0,1,2].map(k=>view.getInt16(o+k*2,true)/32767*s.range).concat(ten(0),ten(1),ten(2),view.getUint8(o+6)))
  }
  return out
}

test('Every panel has a close-up in the box of the plain one',()=>{
  for(const name of Object.keys(models)){
    const {boxes,shapes}=coach(name)
    for(const piece of [...PIECES,...LOOSE]){
      const made=known.get(name+piece+'+'),box=boxes[piece.replace('Torn','')]
      assert.ok(made,name+piece+'+ is missing')
      assert.ok(shapes[name+piece],name+piece+' has no plain twin')
      made.size.forEach((x,k)=>assert.ok(Math.abs(x-box.s[k])<2e-4,`${name}${piece}+ axis ${k}`))
      // Painted panels end where the plain ones end. Only the running gear
      // and the drains reach further.
      if(piece==='Black')continue
      const over=unpack(name+piece+'+').reduce((most,v)=>Math.max(most,...[0,1,2].map(k=>(Math.abs(v[k])-.5)*box.s[k])),0)
      assert.ok(over<.035,`${name}${piece}+ stands ${over.toFixed(3)} m out of its box`)
    }
  }
})

test('Close-ups stay within the budget and carry known finishes',()=>{
  const numbers=new Set(Object.values(FINISH))
  for(const name of Object.keys(models)){
    const triangles=PIECES.reduce((n,piece)=>n+known.get(name+piece+'+').length/3,0)
    assert.ok(triangles>18000&&triangles<39000,name+' '+triangles)
    for(const piece of PIECES)for(const v of unpack(name+piece+'+')){
      assert.ok(numbers.has(v[6]),name+piece)
      assert.ok(Math.abs(Math.hypot(v[3],v[4],v[5])-1)<.02,name+piece+' has a broken normal')
    }
  }
  assert.ok(file.corners.length+file.indices.length*4<8e6)
})

test('Winding and shading normals of the close-ups agree',()=>{
  for(const name of Object.keys(models))for(const piece of PIECES){
    const s=known.get(name+piece+'+').size,mesh=unpack(name+piece+'+')
    let all=0,wrong=0
    for(let i=0;i<mesh.length;i+=3){
      const [a,b,c]=[0,1,2].map(j=>vec(...mesh[i+j].slice(0,3).map((x,k)=>x*s[k]))),face=b.sub(a).cross(c.sub(a)),area=face.length()
      all+=area
      if([0,1,2].some(j=>vec(...mesh[i+j].slice(3,6)).dot(face)<-.25*area))wrong+=area
    }
    assert.ok(wrong<=all*.01,`${name}${piece}+ ${(100*wrong/all).toFixed(2)}% is inside out`)
  }
})

test('An open door is made of models that exist, with its pane upright in the frame',()=>{
  for(const [name,kind] of Object.entries(models))for(const side of [-1,1]){
    const {base,pieces}=styleOf(kind),car={kind,paint:0x873230,full:[],bodyParts:[]},hand=side>0?'R':'L'
    openDoor(car,side)
    const [hollow,leaf,pane]=car.leaf
    assert.ok(hollow.shape===name+'Hollow'+hand&&leaf.shape===name+'Door'+hand&&pane.shape===name+'Pane'+hand)
    for(const a of [hollow,leaf,pane]){
      assert.ok(known.has(a.shape),a.shape)
      known.get(a.shape).size.forEach((x,k)=>assert.ok(Math.abs(x-[a.s.x,a.s.y,a.s.z][k])<2e-4,a.shape))
    }
    assert.ok(known.has(leaf.shape+'+')&&pieces.length>5)
    // Clear of the road, and out to the side of the car.
    const s=known.get(leaf.shape).size,points=unpack(leaf.shape).map(v=>vec(v[0]*s[0],v[1]*s[1],v[2]*s[2]).applyQuaternion(leaf.q).add(leaf.p))
    assert.ok(Math.min(...points.map(p=>p.y))+base>.2)
    assert.ok(Math.max(...points.map(p=>p.x*side))>1.4)
    closeDoor(car)
    assert.ok(car.leaf===null&&car.full.length===0)
  }
})

// Everything of a car near the camera, in metres, nine numbers a triangle.
function soup(name,kind){
  const {pieces,trim,upgrades}=styleOf(kind),shapes=geometry(),out=[]
  const near=[...pieces,...trim].map((a,i)=>({...a,shape:upgrades.find(u=>u.i===i)?.near||a.shape}))
  for(const a of near){
    const close=known.has(a.shape+'+')?unpack(a.shape+'+'):known.has(a.shape)?unpack(a.shape):null,plain=shapes[a.shape]
    // Wheels and lamps come from other files. They hide nothing here.
    if(!close&&!plain)continue
    const count=close?close.length:plain.length/8
    for(let i=0;i<count;i++){
      const [x,y,z]=close?close[i]:plain.subarray(i*8,i*8+3)
      const v=vec(x*a.s.x,y*a.s.y,z*a.s.z).applyQuaternion(a.q).add(a.p)
      out.push(v.x,v.y,v.z)
    }
  }
  return new Float64Array(out)
}
// Whether the first surface along a ray shows its front, or null for none.
function meets(t,o,d){
  let best=Infinity,front=null
  for(let i=0;i<t.length;i+=9){
    const ax=t[i],ay=t[i+1],az=t[i+2],bx=t[i+3]-ax,by=t[i+4]-ay,bz=t[i+5]-az,cx=t[i+6]-ax,cy=t[i+7]-ay,cz=t[i+8]-az
    const px=d.y*cz-d.z*cy,py=d.z*cx-d.x*cz,pz=d.x*cy-d.y*cx,det=bx*px+by*py+bz*pz
    if(Math.abs(det)<1e-14)continue
    const sx=o.x-ax,sy=o.y-ay,sz=o.z-az,u=(sx*px+sy*py+sz*pz)/det
    if(u<0||u>1)continue
    const qx=sy*bz-sz*by,qy=sz*bx-sx*bz,qz=sx*by-sy*bx,v=(d.x*qx+d.y*qy+d.z*qz)/det
    if(v<0||u+v>1)continue
    const far=(cx*qx+cy*qy+cz*qz)/det
    if(far>1e-4&&(far<best-1e-6||det>0&&far<best+1e-6)){best=Math.min(best,far);front=det>0}
  }
  return front
}
test('Nobody looks through a close car into its hollow side',()=>{
  for(const [name,kind] of Object.entries(models)){
    const {base,s}=styleOf(kind),mesh=soup(name,kind),rng=seeded(5)
    let hits=0,backs=0
    for(let i=0;i<150;i++){
      const a=rng()*Math.PI*2,from=vec(Math.sin(a)*5,.4+rng()*2.6-base,Math.cos(a)*5)
      const to=vec((rng()-.5)*1.5,.34+rng()*.9*(s.y-.4)-base,(rng()-.5)*(s.z-.5)),front=meets(mesh,from,to.sub(from).normalize())
      if(front!==null)hits++
      if(front===false)backs++
    }
    assert.ok(hits>120,name+' hits '+hits)
    assert.ok(backs<=hits*.02,`${name}: ${backs} of ${hits} rays meet the inside`)
  }
})
