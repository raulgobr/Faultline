import {BoxGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, DodecahedronGeometry, IcosahedronGeometry, TorusGeometry} from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {vec,quat,ID, seeded, clamp, TAU, MAT} from './common.js'
import {crowdShapes} from './crowd-mesh.js'
import {vehicleShapes} from './automotive.js'
import {meleeShapes} from './melee-models.js'
import {brokenSlab} from './crush.js'
import {floraShapes,twigUV} from './flora.js'
import {furnitureShapes} from './street-furniture.js'

function flattened(g) {
  const geo=g.index?g.toNonIndexed():g
  const p=geo.attributes.position.array,n=geo.attributes.normal.array,uv=geo.attributes.uv.array
  const data=new Float32Array(p.length/3*8)
  for(let i=0;i<p.length/3;i++){
    const o=i*8
    for(let j=0;j<3;j++){data[o+j]=p[i*3+j];data[o+3+j]=n[i*3+j]}
    data[o+6]=uv[i*2];data[o+7]=uv[i*2+1]
  }
  return data
}
function cabin(){
  const g=new BoxGeometry()
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    if(p.getY(i)>0){p.setX(i,p.getX(i)*.83);p.setZ(i,p.getZ(i)*.655)}
  }
  g.computeVertexNormals()
  return g
}
// A shallow spray of four boughs for hedges and planters. Trees have their own
// meshes in flora.js. Each bough shows one sprite of the twig atlas.
function hedgeSpray(){
  const data=[]
  function spray(cx,cy,cz,w,h,angle,cols,rows,tilt,row,col){
    const sn=Math.sin(angle),cs=Math.cos(angle)
    function emit(i,j){
      const u=i/cols,v=j/rows,x=u-.5,y=v-.5
      const curl=.19-.38*x*x-.31*y*y
      const a=w*x,b=h*y,d=w*(curl+tilt*y)
      const nx=x*1.74,ny=y*1.83,nz=.79-Math.abs(x)*.68
      data.push(cx+a*cs+d*sn,cy+b,cz+d*cs-a*sn,
        nx*cs+nz*sn,ny,nz*cs-nx*sn,...twigUV(row,col,u,v))
    }
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      emit(i,j);emit(i+1,j);emit(i+1,j+1)
      emit(i,j);emit(i+1,j+1);emit(i,j+1)
    }
  }
  spray(0,.026,-.074,.96,1,0,3,2,-.12,4,3)
  spray(-.22,-.036,.19,.59,.63,-.69,2,1,-.28,4,2)
  spray(.21,-.055,.15,.65,.59,.83,2,1,-.21,5,2)
  spray(.016,.194,.164,.55,.65,-.13,2,1,-.63,4,2)
  return new Float32Array(data)
}
// Hit tests and instanced geometry share the same small, immutable meshes.
let pedestrianShapes
export function personMeshes(){
  return pedestrianShapes??={
    box:flattened(new BoxGeometry()),trim:flattened(new RoundedBoxGeometry(1,1,1,1,.085)),
    rod:flattened(new CylinderGeometry(.5,.5,1,6)),drum:flattened(new CylinderGeometry(.5,.5,1,12)),
    ball:flattened(new SphereGeometry(.5,12,8)),...crowdShapes()
  }
}
export function geometry(){
  const shapes={
    cabin:cabin(),
    barrel:new CylinderGeometry(.5,.5,1,36),ring:new TorusGeometry(.47,.03,8,36),
    billboard:new PlaneGeometry(),
    cone:new CylinderGeometry(.025,.5,1,24),
    rock:new DodecahedronGeometry(.57,0), glass:new IcosahedronGeometry(.58,0)
  }
  return {...Object.fromEntries(Object.entries(shapes).map(([k,v])=>[k,flattened(v)])),
    leaf:hedgeSpray(),...floraShapes(),...furnitureShapes(),earth:new Float32Array([0,0,0, 0,1,0, 0,0, 1,0,0, 0,1,0, 1,0, 0,0,1, 0,1,0, 0,1]),
    slabA:brokenSlab(8377),slabB:brokenSlab(5579),...personMeshes(),...vehicleShapes(),...meleeShapes()}
}

// Per-instance layout: position and material parameter, dimensions and material
// id, orientation, sRGB color and opacity. Same layout for every render pass.
class Instances {
  constructor(){
    this.array=new Float32Array(16*64)
    this.count=0
    this.dirty=true
  }
  push(p,s,q,color,material,param,alpha) {
    const i=this.count++*16
    if(i===this.array.length) {
      const old=this.array
      this.array=new Float32Array(i*2)
      this.array.set(old)
    }
    const a=this.array
    a[i]=p.x;a[i+1]=p.y;a[i+2]=p.z;a[i+3]=param
    a[i+4]=s.x;a[i+5]=s.y;a[i+6]=s.z;a[i+7]=material
    a[i+8]=q.x;a[i+9]=q.y;a[i+10]=q.z;a[i+11]=q.w
    a[i+12]=(color>>16&255)/255;a[i+13]=(color>>8&255)/255;a[i+14]=(color&255)/255;a[i+15]=alpha
    this.dirty=true
  }
  reset(){this.count=0;this.dirty=true}
}

const tempPos=vec(),tempQuat=quat()
export function facadeParam(a){
  return (a.suite?1024*a.suite+Math.floor(a.param):a.param)+128*(a.glassEdge||0)
}
export function partChannel(a){
  return a.fadeTrim?-30000-a.fadeTrim:a.releasedBay??a.cabin??a.room??a.coverage??1
}
export class Batch {
  constructor(){this.shapes=new Map()}
  add(shape,p,s,q=ID,color=0xffffff,mat=0,param=0,alpha=1) {
    let store=this.shapes.get(shape)
    if(!store)this.shapes.set(shape,store=new Instances())
    store.push(p,s,q,color,mat,param,alpha)
  }
  parts(parts,offset=null,q=ID){
    for(const a of parts) {
      if(offset){
        tempPos.copy(a.p).applyQuaternion(q).add(offset)
        tempQuat.multiplyQuaternions(q,a.q)
      }
      const local=offset&&(a.mat===MAT.CONCRETE||a.mat===MAT.ROOF)
      const param=a.signal?60+a.param:a.suite||a.glassEdge?facadeParam(a):local?1024+(a.param||0):a.param
      this.add(a.shape,offset?tempPos:a.p,a.s,offset?tempQuat:a.q,a.color,a.mat,param,partChannel(a))
    }
  }
  append(batch){
    for(const [name,src] of batch.shapes){
      if(!src.count)continue
      let dst=this.shapes.get(name)
      if(!dst)this.shapes.set(name,dst=new Instances())
      const length=(src.count+dst.count)*16
      if(length>dst.array.length){
        const enlarged=new Float32Array(Math.max(length,dst.array.length*2))
        enlarged.set(dst.array)
        dst.array=enlarged
      }
      dst.array.set(src.array.subarray(0,src.count*16),dst.count*16)
      dst.count+=src.count
      dst.dirty=true
    }
  }
  reset(){for(const shape of this.shapes.values())shape.reset()}
}

// A repeatable stand-in for the leaf atlas, one bough of lit leaves in each cell.
export function foliage(cell=96,cols=4,rows=6){
  const width=cell*cols,height=cell*rows
  const data=new Uint8Array(width*height*4),rand=seeded(1914)
  for(let n=0;n<cols*rows;n++)for(let i=0;i<44;i++){
    const a=rand()*TAU,r=Math.pow(rand(),.56)*.37
    const x=(.5+Math.cos(a)*r)*cell,y=(.5+Math.sin(a)*r)*cell,lobe=cell*(.07+rand()*.1)
    for(let j=0;j<120;j++){
      const b=rand()*TAU,l=Math.pow(rand(),.75)*lobe,dx=Math.cos(b)*l,dy=Math.sin(b)*l
      const u=Math.round(x+dx),v=Math.round(y+dy)
      const bright=clamp(.24+rand()*.45+(dy+.3*dx)/lobe*.27+v/cell*.36,.1,1)
      for(let t=-1;t<=1;t++)for(let k=-1;k<=1;k++){
        if(u+t<1||u+t>=cell-1||v+k<1||v+k>=cell-1)continue
        const idx=((Math.floor(n/cols)*cell+v+k)*width+n%cols*cell+u+t)*4
        data[idx]=bright*255;data[idx+1]=bright*229;data[idx+2]=bright*187;data[idx+3]=255
      }
    }
  }
  return {data,width,height}
}
