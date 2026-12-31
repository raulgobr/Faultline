// Turns the models of a set into the file that the game loads. The format is
// described in src/game/model-file.js.
import {deflateRawSync} from 'node:zlib'
import {CORNER,packIndices,split} from '../../src/game/model-file.js'
import {FINISH} from '../../src/game/finishes.js'
import {Rays} from './occlusion.mjs'

const finishes=new Set(Object.values(FINISH))
const bits=new DataView(new ArrayBuffer(4))
export function half(x){
  bits.setFloat32(0,x)
  const f=bits.getUint32(0),sign=f>>>16&0x8000,e=(f>>>23&255)-112,m=f&0x7fffff
  if(e<=0)return e<-10?sign:sign|((m|0x800000)>>>1-e)+0x1000>>>13
  return e>30?sign|0x7bff:Math.min(sign|0x7bff,(sign|e<<10|m>>>13)+(m>>>12&1))
}
const ten=x=>Math.round(Math.max(-1,Math.min(1,x))*511)&1023
// Splits every edge that is longer than `edge` metres. Both sides of an edge
// agree on it, so no gap opens.
function finer(list,edge){
  const long=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])>edge
  const mid=(a,b)=>{
    const v=a.slice(0,8).map((x,i)=>(x+b[i])*.5),l=1/(Math.hypot(v[3],v[4],v[5])||1)
    v[3]*=l;v[4]*=l;v[5]*=l
    return v
  }
  let work=list
  for(let round=0;round<8;round++){
    const next=[]
    let split=false
    for(let i=0;i<work.length;i+=3){
      const [a,b,c]=[work[i],work[i+1],work[i+2]],ab=long(a,b),bc=long(b,c),ca=long(c,a)
      if(!ab&&!bc&&!ca){next.push(a,b,c);continue}
      split=true
      // Turn the triangle until the first edge is split and the last is the
      // one that stays whole, if any does.
      const [p,q,r,two]=ab&&!ca?[a,b,c,bc]:bc&&!ab?[b,c,a,ca]:[c,a,b,ab]
      const m=mid(p,q)
      if(ab&&bc&&ca){const n=mid(q,r),o=mid(r,p);next.push(p,m,o,m,q,n,o,n,r,m,n,o)}
      else if(two){const n=mid(q,r);next.push(p,m,r,m,n,r,m,q,n)}
      else next.push(p,m,r,m,q,r)
    }
    work=next
    if(!split)break
  }
  return work
}
// One model as {name, corners: Uint8Array, index: Uint32Array, range, open, size}.
export function model({name,box,parts,against=[],shade={},edge=0,open=false}){
  const lists=parts.map(([finish,mesh,paint])=>{
    if(!finishes.has(finish))throw Error(name+': no finish '+finish)
    if(mesh.v.length%3)throw Error(name+': not made of triangles')
    return [finish,edge?finer(mesh.v,edge):mesh.v,paint]
  })
  const total=lists.reduce((n,[,v])=>n+v.length,0),others=against.flatMap(m=>m.v??m.flatMap(([,x])=>x.v))
  // Paint lies a few millimetres over its ground and must not look like a lid on it.
  const bodies=lists.filter(([,,paint])=>!paint).flatMap(([,list])=>list)
  const {p,s}=box??bounds(lists)
  const solid=new Float64Array((bodies.length+others.length)*3)
  let at=0
  for(const v of [...bodies,...others]){solid[at++]=v[0];solid[at++]=v[1];solid[at++]=v[2]}
  if(solid.some(x=>!Number.isFinite(x)))throw Error(name+': a corner is not a number')
  const {reach=.6,strength=1}=shade||{},rays=shade===false||!total?null:new Rays(solid)
  let range=.5
  for(const [,list] of lists)for(const v of list)for(let k=0;k<3;k++)range=Math.max(range,Math.abs(v[k]-p[k])/(s[k]||1))
  range=Math.ceil(range*64)/64
  const store=new DataView(new ArrayBuffer(total*CORNER)),index=new Uint32Array(total),known=new Map(),light=new Map()
  let used=0,n=0
  for(const [finish,list] of lists)for(const v of list){
    const o=used*CORNER,l=1/(Math.hypot(v[3],v[4],v[5])||1),nx=v[3]*l,ny=v[4]*l,nz=v[5]*l
    for(let k=0;k<3;k++)store.setInt16(o+k*2,Math.round((v[k]-p[k])/(s[k]||1)/range*32767),true)
    const packed=ten(nx)|ten(ny)<<10|ten(nz)<<20
    const spot=store.getInt32(o,true)+','+store.getInt16(o+4,true)+','+packed
    let seen=255
    if(rays){
      seen=light.get(spot)
      if(seen===undefined){
        seen=Math.round(255*Math.max(.1,1-strength*(1-rays.open(v[0],v[1],v[2],nx,ny,nz,reach))))
        light.set(spot,seen)
      }
    }
    store.setUint8(o+6,finish)
    store.setUint8(o+7,seen)
    store.setInt32(o+8,packed,true)
    store.setUint16(o+12,half(v[6]),true)
    store.setUint16(o+14,half(v[7]),true)
    const key=spot+','+finish+','+store.getUint32(o+12,true)
    let i=known.get(key)
    if(i===undefined)known.set(key,i=used++)
    index[n++]=i
  }
  return {name,corners:new Uint8Array(store.buffer,0,used*CORNER),index,range,open,size:s}
}
function bounds(lists){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
  for(const [,list] of lists)for(const v of list)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],v[k]);hi[k]=Math.max(hi[k],v[k])}
  return {p:lo.map((x,k)=>(x+hi[k])*.5),s:lo.map((x,k)=>Math.max(hi[k]-x,1e-4))}
}
// All models of a set as the bytes of one file.
export function pack(models){
  const names=new Set()
  let at=0,first=0
  const shapes=models.map(({name,corners,index,range,open,size})=>{
    if(names.has(name))throw Error('Two models are called '+name)
    names.add(name)
    const entry={name,at,count:corners.length/CORNER,first,length:index.length,range,size:size.map(x=>+x.toFixed(4)),...open&&{open:true}}
    at+=entry.count
    first+=index.length
    return entry
  })
  const corners=new Uint8Array(at*CORNER),index=new Uint32Array(first)
  models.forEach((m,i)=>{corners.set(m.corners,shapes[i].at*CORNER);index.set(m.index,shapes[i].first)})
  const list=Buffer.from(JSON.stringify({corners:corners.length,indices:index.length*4,shapes})),head=Buffer.alloc(8)
  head.write('FLM1',0,'latin1')
  head.writeUInt32LE(list.length,4)
  return Buffer.concat([head,list,deflateRawSync(Buffer.concat([split(corners,CORNER),packIndices(index)]),{level:9})])
}
