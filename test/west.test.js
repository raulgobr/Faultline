import test from 'node:test'
import assert from 'node:assert/strict'
import {WEST,west} from '../src/game/areas/west-models.js'
import {HANGAR} from '../src/game/areas/fort-shapes.js'
import {bakedFile,bakedMeshes,bakedShapes} from './helpers/models.js'

const baked=bakedShapes(),names=Object.keys(WEST)
const triangles=name=>baked.get(name).length/3
test('every shape of the fort is baked plain and as a close-up in the same box',()=>{
  assert.ok(names.length>50)
  for(const name of names)for(const twin of [name,name+'+']){
    const shape=baked.get(twin)
    assert.ok(shape&&shape.set==='west',twin+' is missing in west.bin')
    assert.ok(shape.size.every((x,i)=>Math.abs(x-WEST[name][i+3])<.002),twin+' was baked for another box: run tools/models/bake.mjs west')
  }
})
test('plain shapes are light, close-ups rich, and the file stays small',()=>{
  // Whatever stands in the lists is drawn from every place in the city.
  for(const name of names)assert.ok(triangles(name)<=1300,`${name} has ${triangles(name)} triangles`)
  // The veil of a fence gives way to its wires.
  for(const name of names)if(name!=='fortVeil')assert.ok(triangles(name+'+')>triangles(name),name+' gains nothing up close')
  for(const name of names)assert.ok(triangles(name+'+')<=26000,`${name}+ has ${triangles(name+'+')} triangles`)
  assert.ok(bakedFile('west').length<900*1024)
})
test('a model stands on the origin of its frame, however it is turned',()=>{
  const a=west('fortCrate',5,1,-2),[x,y,z,w,h,d]=WEST.fortCrate
  assert.ok(Math.hypot(a.p.x-5-x,a.p.y-1-y,a.p.z+2-z)<1e-9)
  assert.ok(Math.hypot(a.s.x-w,a.s.y-h,a.s.z-d)<1e-9)
})
test('the back wall of a hall reaches up to the vault, so that no sky shows beside the arch',async()=>{
  const {half,eaves,rise}=HANGAR,roof=x=>eaves+rise*Math.sqrt(Math.max(0,1-(x/half)**2))
  const mesh=(await bakedMeshes('west')).fortHallBack,[px,py,,w,h]=WEST.fortHallBack,edge=new Map()
  // The upper rim of the wall: its highest corner at every place along it, in metres.
  for(let i=0;i<mesh.length;i+=8){
    const x=+(px+mesh[i]*w).toFixed(2),y=py+mesh[i+1]*h
    if(y>roof(x)-.5)edge.set(x,Math.max(edge.get(x)??0,y))
  }
  const rim=[...edge].sort((a,b)=>a[0]-b[0])
  for(let x=.2;x<half-.3;x+=.1){
    const k=rim.findIndex(([u])=>u>x),[u,low]=rim[k-1],[v,high]=rim[k],gap=roof(x)-low-(high-low)*(x-u)/(v-u)
    assert.ok(gap<.06,`${gap.toFixed(2)} m of sky at ${x.toFixed(1)} m from the middle`)
  }
})
test('the ribs of both sides of a hall run on into its roof, so that no light falls through the seam',async()=>{
  const {half,eaves,rise,cut}=HANGAR,meshes=await bakedMeshes('west'),c=Math.cos(cut),s=Math.sin(cut),l=Math.hypot(c/half,s/rise)
  const [nx,ny]=[c/half/l,s/rise/l]
  // How far a sheet stands out of the vault along the seam, in sixths of a rib.
  // `side` tells which end of the roof is asked, `turn` whether the model is turned around.
  const ribs=(name,side,turn)=>{
    const mesh=meshes[name+'+'],[px,py,pz,w,h,d]=WEST[name],out=new Map()
    for(let i=0;i<mesh.length;i+=8){
      const u=(px+mesh[i]*w)*side*turn-half*c,v=py+mesh[i+1]*h-eaves-rise*s,z=Math.round((pz+mesh[i+2]*d)*turn*6/.35)
      if(Math.abs(u*ny-v*nx)<.004&&Math.abs(u*nx+v*ny)<.08)out.set(z,Math.max(out.get(z)??-1,u*nx+v*ny))
    }
    return out
  }
  for(const side of [1,-1]){
    const roof=ribs('fortHallCrown',side,1),wall=ribs('fortHallSide',side,side)
    assert.ok(roof.size>100&&wall.size>100)
    // Beams that end at the seam may reach out of the bay, sheets do not.
    for(const [z,out] of roof)if(Math.abs(z)<=60)assert.ok(Math.abs(out-wall.get(z))<.015,`${side<0?'left':'right'} side: ${Math.abs(out-wall.get(z)).toFixed(3)} m of light at ${(z*.35/6).toFixed(2)} m`)
  }
})
