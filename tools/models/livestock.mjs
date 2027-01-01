import {Mesh} from '../../src/game/automotive-mesh.js'
import {bonesOf,carry} from '../../src/game/livestock-rig.js'
import {POSES,posed} from '../../src/game/livestock-poses.js'
import {gather,mirror} from './kit.mjs'
import {cow,cowThings} from './livestock-cow.mjs'
import {goat,sheep} from './livestock-wool.mjs'
import {horse} from './livestock-horse.mjs'
import {cat,collie,labrador,terrier} from './livestock-pets.mjs'
import {hen,rooster} from './livestock-hen.mjs'
import {pasture} from './livestock-pasture.mjs'

// The animals of the farms and the pets of the suburbs. Close by each of them is a
// dozen of rigid pieces around the joints of src/game/livestock-rig.js, in metres.
// From afar it is one mesh, baked once for each of a few poses.
// The left wing of a bird is the right one in a mirror.
const winged=make=>()=>{
  const pieces=make(),{near,far}=pieces.find(p=>p.name==='wing')
  return [...pieces,{name:'wingl',near:mirror(near),far:mirror(far)}]
}
export const animals={cow,sheep,goat,horse,collie,labrador,terrier,cat,hen:winged(hen),rooster:winged(rooster)}
const spot={x:0,y:0,z:0},ORIGIN={x:0,y:0,z:0}
export function placed(mesh,{p,q}){
  return mesh.map(v=>{
    carry(spot,p,q,v[0],v[1],v[2]);v[0]=spot.x;v[1]=spot.y;v[2]=spot.z
    carry(spot,ORIGIN,q,v[3],v[4],v[5]);v[3]=spot.x;v[4]=spot.y;v[5]=spot.z
  })
}
// All pieces of an animal in one pose, `level` near or far, as [finish,mesh] pairs.
export function whole(kind,pieces,pose,level){
  const all=[]
  bonesOf(kind).forEach((bone,i)=>{
    const p=pieces.find(p=>p.name===bone)
    if(p)for(const [finish,mesh] of p[level])all.push([finish,placed(new Mesh(mesh.v.map(v=>v.slice(0,10))),pose[i])])
  })
  return gather(all)
}
// Pieces keep their size: the box is one metre wide and the mesh is in metres.
const METRE={p:[0,0,0],s:[1,1,1]}
export default function*(){
  yield* pasture()
  for(const [kind,make] of Object.entries(animals)){
    const pieces=make()
    for(const {name,near} of kind==='cow'?[...pieces,...cowThings()]:pieces)yield {name:kind+'-'+name,box:METRE,parts:near,shade:{reach:.22,strength:.85}}
    for(const name of POSES[kind])yield {name:kind+'-far-'+name,box:METRE,parts:whole(kind,pieces,posed(kind,name),'far'),shade:{reach:.5,strength:.9}}
  }
}
