import R from '@dimforge/rapier3d-simd-compat'
import {sunkSolid} from './flat-seam.js'
import {keyOf,span} from './craters.js'

// The open country as the solver knows it: fields of heights, side by side, each
// about SIDE metres wide. They are made ten times faster than a mesh and a ray
// finds its way through them four times faster. One that has been dug into gives
// way to a mesh with a hole, see footing-craters.js, and its neighbours stay.
const SIDE=80
// The solver cuts every square from the north-east to the south-west corner, the
// country from the north-west to the south-east one. A field that lies turned by a
// quarter fits.
const TURN={x:0,y:Math.SQRT1_2,z:0,w:Math.SQRT1_2}

export class CountrySolid{
  constructor(physics,groups){
    this.physics=physics
    this.groups=groups
    this.owner={kind:'ground',country:true}
    this.grid=sunkSolid()
    this.step=Math.max(1,Math.round(SIDE/this.grid.cell))
    this.own=new Set()        // every collider of the ground, for the walker
    this.fields=new Map()
    this.dug=new Set()        // squares of craters.js that have a mesh of their own
    const {wide,deep}=this.grid
    for(let j=0;j<deep-1;j+=this.step)for(let i=0;i<wide-1;i+=this.step)this.lay(i,j)
    physics.dirty=true
  }
  has(c){return this.own.has(c)}
  key(i,j){return Math.floor(j/this.step)*4096+Math.floor(i/this.step)}
  // The piece that begins at column i and row j of the grid.
  lay(i,j){
    const {heights,wide,deep,cell,left,top}=this.grid
    const n=Math.min(this.step,wide-1-i),m=Math.min(this.step,deep-1-j),data=new Float32Array((n+1)*(m+1))
    for(let c=0,k=0;c<=m;c++)for(let r=0;r<=n;r++)data[k++]=heights[(j+m-c)*wide+i+r]
    const w=n*cell,d=m*cell
    const c=this.add(R.ColliderDesc.heightfield(n,m,data,{x:d,y:1,z:w})
      .setTranslation(left+i*cell+w*.5,0,top+j*cell+d*.5).setRotation(TURN))
    this.fields.set(this.key(i,j),{i,j,n,m,collider:c})
  }
  add(desc){
    const {physics}=this,c=physics.scene.createCollider(desc.setFriction(.79).setCollisionGroups(this.groups))
    physics.targets.set(c.handle,this.owner)
    this.own.add(c)
    return c
  }
  drop(c){
    this.own.delete(c)
    this.physics.release(c)
  }
  // Squares of 16 m that a crater has changed: each brings the solver a mesh of its
  // own. The first time it also needs a hole in the field that it lies in.
  dig(patches){
    const {physics,grid:{cell,left,top},step,dug}=this,open=new Set()
    for(const p of patches){
      if(p.collider)this.drop(p.collider)
      this.own.add(p.collider=physics.groundMesh(p.vertices.slice(),p.solid,this.owner))
      const k=keyOf(p.x,p.z)
      if(dug.has(k))continue
      dug.add(k)
      const last=span-.01,side=cell*step
      for(const x of [p.x,p.x+last])for(const z of [p.z,p.z+last])
        open.add(Math.floor((z-top)/side)*4096+Math.floor((x-left)/side))
    }
    for(const k of open){
      const field=this.fields.get(k)
      if(!field)continue
      if(field.collider)this.drop(field.collider)
      field.collider=this.pierced(field)
      if(field.collider)this.own.add(field.collider)
    }
  }
  // A field without the squares that have been dug into. Where such a square ends
  // inside a cell, the rest of the cell is laid metre by metre.
  pierced({i,j,n,m}){
    const {grid:{heights,wide,cell,left,top},dug}=this,points=[],index=[]
    const gone=(x,z)=>dug.has(keyOf(x,z))
    const quad=(x,z,size,a,b,c,d)=>{
      const k=points.length/3
      points.push(x,a,z,x+size,b,z,x,c,z+size,x+size,d,z+size)
      index.push(k,k+3,k+1,k,k+2,k+3)
    }
    for(let r=j;r<j+m;r++)for(let c=i;c<i+n;c++){
      const x=left+c*cell,z=top+r*cell,k=r*wide+c
      const nw=heights[k],ne=heights[k+1],sw=heights[k+wide],se=heights[k+wide+1]
      let some=false,all=true
      for(let u=Math.floor(x/span)*span;u<x+cell;u+=span)for(let v=Math.floor(z/span)*span;v<z+cell;v+=span){
        const cut=gone(u,v)
        some||=cut
        all&&=cut
      }
      if(!some){quad(x,z,cell,nw,ne,sw,se);continue}
      if(all)continue
      const at=(u,v)=>u>v?nw+u*(ne-nw)+v*(se-ne):nw+v*(sw-nw)+u*(se-sw)
      for(let v=0;v<cell;v++)for(let u=0;u<cell;u++)if(!gone(x+u,z+v))
        quad(x+u,z+v,1,at(u/cell,v/cell),at((u+1)/cell,v/cell),at(u/cell,(v+1)/cell),at((u+1)/cell,(v+1)/cell))
    }
    return index.length?this.physics.groundMesh(new Float32Array(points),new Uint32Array(index),this.owner):null
  }
}
