import {NATURE,DAMS,LANDS,flatAt} from './world.js'
import {TERRACES,heightAt} from './terrain.js'
import {carve,keyOf,smooth,span,stride} from './craters.js'

// Bowls in the hillsides of the open country. They live on the same squares of 16 m
// with a lattice of one metre as the craters of the city, see craters.js. Only what
// they are cut out of differs: the slope instead of a level street, and height
// fields instead of slabs, see footing-solid.js.
const KEEP=4              // metres around the flat pieces and the terraces that stay whole
// The leaning edge of a road and the shoulder of a lot reach out over the open ground,
// see areas/ways.js and areas/shore.js. They are one plate and never break, so nothing
// may be dug from under them.
const VERGE=6.1,SHOULDER=11

const gap=(a,x,z)=>Math.hypot(Math.max(a.left-x,0,x-a.right),Math.max(a.top-z,0,z-a.bottom))-(DAMS.includes(a)?VERGE:SHOULDER)
// 0 where nothing may be cut: at the edge of a flat piece, under the buildings of a
// terrace and at the end of the world. `lands` and `terraces` are the ones nearby.
function strengthAt(x,z,lands,terraces){
  let edge=Math.min(x-NATURE.left,NATURE.right-x,z-NATURE.top,NATURE.bottom-z)
  for(const a of lands)edge=Math.min(edge,gap(a,x,z))
  for(const t of terraces)edge=Math.min(edge,Math.hypot(x-t.x,z-t.z)-t.r)
  return smooth((edge-1)/2.45)
}
function hillPatch(x,z){
  const count=stride*stride
  const p={x,z,land:NATURE,hill:true,area:{left:x,right:x+span,top:z,bottom:z+span},twin:null,high:-Infinity,
    vertices:new Float32Array(count*3),mask:new Float32Array(count),base:new Float32Array(count),
    strength:new Float32Array(count),cells:new Uint8Array(span*span)}
  const u0=x+span*.5,v0=z+span*.5
  const lands=LANDS.filter(a=>gap(a,u0,v0)<span+KEEP),terraces=TERRACES.filter(t=>Math.hypot(u0-t.x,v0-t.z)<t.r+span+KEEP)
  p.bordered=lands.length>0
  for(let j=0,k=0;j<stride;j++)for(let i=0;i<stride;i++,k++){
    const u=x+i,v=z+j
    p.vertices[k*3]=u
    p.vertices[k*3+1]=p.base[k]=heightAt(u,v)
    p.vertices[k*3+2]=v
    p.strength[k]=strengthAt(u,v,lands,terraces)
  }
  return p
}
// The triangles of what was dug up, for the picture. Returns how many square metres
// are new. Those that are whole keep the cut of terrain.js, for the solver only.
function weave(p){
  const {mask,cells,x,z,bordered}=p,dug=[],whole=[]
  let added=0
  for(let j=0;j<span;j++)for(let i=0;i<span;i++){
    const k=j*stride+i
    if(mask[k]||mask[k+1]||mask[k+stride]||mask[k+stride+1]){
      if(!cells[j*span+i]){cells[j*span+i]=1;added++}
      dug.push(k,k+stride,k+1,k+1,k+stride,k+stride+1)
      // What lies below a flat piece is no ground of the hills.
    }else if(!bordered||!flatAt(x+i+.5,z+j+.5))whole.push(k,k+stride+1,k+1,k,k+stride,k+stride+1)
  }
  p.indices=new Uint32Array(dug)
  p.solid=new Uint32Array(dug.concat(whole))
  return added
}

// Takes a bowl out of the hills. Returns whether it changed anything.
export function digHill(field,bowl){
  const {country}=field.physics,edge=bowl.radius+1,changed=[]
  if(!country)return false
  for(let x=Math.floor((bowl.x-edge)/span)*span;x<=bowl.x+edge;x+=span){
    for(let z=Math.floor((bowl.z-edge)/span)*span;z<=bowl.z+edge;z+=span){
      const k=keyOf(x,z),old=field.patchOf(k,NATURE),patch=old??hillPatch(x,z)
      if(!carve(patch,bowl))continue
      if(!old)field.addPatch(k,patch)
      field.cellCount+=weave(patch)
      patch.version=field.revision+1
      changed.push(patch)
    }
  }
  if(changed.length)country.dig(changed)
  return changed.length>0
}
