import {existsSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {Mesh,box2,cut,vertex} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {coach} from '../../src/game/automotive-coach.js'
import {CORNER,openModels} from '../../src/game/model-file.js'
import {BAND,BULKHEAD,K,SHIFT,split} from '../../src/game/ambulance.js'

// The cab is the front of the delivery van. Its close-up is cut from the baked
// close-ups of the van (sets cars and face), the same way as the plain cab is
// cut from the plain van: bake those two first.
const files=await Promise.all(['cars','face'].map(set=>{
  const file=fileURLToPath(new URL('../../src/assets/models/'+set+'.bin',import.meta.url))
  return existsSync(file)?openModels(new Uint8Array(readFileSync(file))):null
}))
const ten=(bits,shift)=>{const v=bits>>>shift&1023;return (v>511?v-1024:v)/511}
// One baked piece of the van as [[finish, mesh]] in metres on the longer
// chassis, without what lies behind the bulkhead.
function piece(name){
  for(const file of files){
    const shape=file?.shapes.find(s=>s.name==='van'+name+'+')
    if(!shape)continue
    const {p,s}=coach('van').boxes[name],{corners,indices}=file,view=new DataView(corners.buffer,corners.byteOffset),known=new Map(),byFinish=new Map()
    const corner=i=>{
      if(known.has(i))return known.get(i)
      const o=(shape.at+i)*CORNER,n=view.getInt32(o+8,true)
      const at=[0,1,2].map(k=>(view.getInt16(o+k*2,true)/32767*shape.range*s[k]+p[k])*K[k]+(k===2?SHIFT:0))
      const v=vertex(at,[0,10,20].map((b,k)=>ten(n,b)/K[k]))
      v.finish=view.getUint8(o+6)
      known.set(i,v)
      return v
    }
    for(let i=0;i<shape.length;i+=3){
      const tri=[0,1,2].map(k=>corner(indices[shape.first+i+k])),{finish}=tri[0]
      if(tri.every(v=>v[2]>BULKHEAD))continue
      if(!byFinish.has(finish))byFinish.set(finish,new Mesh())
      byFinish.get(finish).v.push(...tri)
    }
    return [...byFinish].map(([finish,mesh])=>[finish,split(mesh,BULKHEAD)])
  }
  return null
}
const together=names=>{
  const all=names.map(piece)
  return all.includes(null)?null:all.flat()
}
// Close-ups by the name of the part, as far as the van has them. The bright trim with
// lamps and grille comes from face.mjs.
export const cab=()=>({CabShell:together(['Shell','Bonnet','Nose','Cage']),CabBlack:piece('Black'),CabSeals:piece('Seals'),CabGlass:piece('Glass')})

// The chequer on the front doors follows their pressings and stops at the gaps.
export function doorCells(shell,lift=.0035){
  const from=-1.99,to=-1.13,{y,h,cell}=BAND,skin=new Mesh(),colours=[new Mesh(),new Mesh()]
  for(const [finish,mesh] of shell)if(finish===F.OWN)for(let i=0;i<mesh.v.length;i+=3){
    const tri=mesh.v.slice(i,i+3),side=Math.sign(tri[0][0])
    if(tri.some(v=>v[2]>from)&&tri.some(v=>v[2]<to)&&tri.every(v=>v[0]*side>.8&&v[3]*side/Math.hypot(v[3],v[4],v[5])>.82))
      skin.v.push(...tri.map(v=>vertex(v,v.slice(3),0,0,v[2],v[1])))
  }
  for(let i=Math.floor(from/cell);i*cell<to;i++)for(let j=0;j<2;j++)
    colours[(i+j)&1].add(cut(skin,box2(Math.max(from,i*cell),Math.min(to,(i+1)*cell),y+j*h,y+(j+1)*h))[0].raised(lift))
  return colours
}
