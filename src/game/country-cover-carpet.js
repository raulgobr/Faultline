import {layRow} from './country-cover-field.js'
import {CARPETS,FIELD,RINGS,TILE} from './country-cover-kinds.js'
import {Fields} from './country-cover-fields.js'

// The carpet of plants around the eye: tiles of 1.25 m close by, of 2.5 m farther
// out and of 5 m as far as there is any. A square of the last size that lies near
// is drawn as four of the next one, and so on.
//
// What a tile looks like is worked out when the eye first comes near and kept in
// a ring buffer per size: a place always falls on the same slot, and whatever lay
// there a round ago is far behind. So walking on costs a few tiles per picture.
const SIDE=32,MASK=SIDE-1      // slots along one side. 32 tiles have to span the ring
const NONE=-1
const BUDGET=260               // tiles worked out in one picture
const shapes=CARPETS.map(({name,shape=name})=>[shape+'Near',shape+'Far',shape+'Far'])

class Ring{
  constructor(size){
    this.size=size
    this.rows=new Float32Array(SIDE*SIDE*16)
    this.keys=new Int32Array(SIDE*SIDE*2).fill(0x7fffffff)
    this.kinds=new Int8Array(SIDE*SIDE).fill(NONE)
  }
  // The slot of a tile, or -1 while it has not been worked out.
  find(i,j){
    const slot=(j&MASK)*SIDE+(i&MASK)
    return this.keys[slot*2]===i&&this.keys[slot*2+1]===j?slot:-1
  }
  fill(i,j,burnt){
    const slot=(j&MASK)*SIDE+(i&MASK),{keys}=this
    keys[slot*2]=i
    keys[slot*2+1]=j
    this.kinds[slot]=layRow(this.rows,slot*16,i,j,this.size,burnt)
    return slot
  }
}

export class Carpet{
  constructor(batch){
    this.batch=batch
    this.rings=[TILE,TILE*2,TILE*4].map(size=>new Ring(size))
    this.lists=shapes.map(names=>names.map(name=>batch.list(name)))
    this.left=0                // tiles that may still be worked out in this picture
    this.missing=false
    this.burnt=null
    this.fields=new Fields(batch)
  }
  // The fire has come on: every tile that has been worked out asks again.
  scorch(){
    for(const {rows,kinds} of this.rings)for(let k=0;k<kinds.length;k++)if(kinds[k]>=0)rows[k*16+15]=this.burnt(rows[k*16],rows[k*16+2])
    this.fields.scorch(this.burnt)
  }
  // Writes the tiles that the picture shows. `slack` is by how much the eye may
  // turn before this is done again, as a share of the distance.
  write(scene,eye,detail,slack){
    const [near,middle,reach]=RINGS[detail],last=this.rings[2],size=last.size,half=size/2
    this.left=BUDGET
    this.missing=false
    this.eye=eye
    this.near=near*near
    // A square of a field that reaches over this line is still laid out in tiles.
    const from=reach-size*1.5
    this.fields.write(scene,eye,from,reach*FIELD*.93,slack,this.burnt)
    const i1=Math.floor((eye.x+reach)/size),j1=Math.floor((eye.z+reach)/size)
    for(let j=Math.floor((eye.z-reach)/size);j<=j1;j++)for(let i=Math.floor((eye.x-reach)/size);i<=i1;i++){
      const x=i*size+half-eye.x,z=j*size+half-eye.z,dx=Math.max(0,Math.abs(x)-half),dz=Math.max(0,Math.abs(z)-half),flat=dx*dx+dz*dz
      if(flat>=reach*reach)continue
      const radius=half*1.5+1.4+Math.sqrt(flat)*slack
      // The height is not known before the tile is: ask for the column first.
      const slot=this.slot(2,i,j)
      if(slot<0)continue
      const y=last.rows[slot*16+1]-eye.y,d=flat+y*y,crop=CARPETS[last.kinds[slot]]?.rows
      if(crop?this.fields.takes(i>>1,j>>1,eye,from):d>=reach*reach)continue
      if(!scene.visible(x,y+.5,z,radius))continue
      if(d>=middle*middle)this.lay(2,slot)
      else for(let k=0;k<4;k++)this.split(i*2+(k&1),j*2+(k>>1))
    }
    return this.missing
  }
  split(i,j){
    const slot=this.slot(1,i,j)
    if(slot<0)return
    const {rows,size}=this.rings[1],{eye}=this,o=slot*16,half=size/2
    const dx=Math.max(0,Math.abs(rows[o]-eye.x)-half),dz=Math.max(0,Math.abs(rows[o+2]-eye.z)-half),dy=rows[o+1]-eye.y
    if(dx*dx+dy*dy+dz*dz>=this.near){this.lay(1,slot);return}
    for(let k=0;k<4;k++){
      const small=this.slot(0,i*2+(k&1),j*2+(k>>1))
      if(small>=0)this.lay(0,small)
    }
  }
  slot(ring,i,j){
    const slot=this.rings[ring].find(i,j)
    if(slot>=0)return slot
    if(this.left--<=0){this.missing=true;return -1}
    return this.rings[ring].fill(i,j,this.burnt)
  }
  lay(ring,slot){
    const {kinds,rows}=this.rings[ring],kind=kinds[slot]
    if(kind<0)return
    const list=this.lists[kind][ring],at=list.extend(1),to=list.array
    for(let k=0,o=slot*16;k<16;k++)to[at+k]=rows[o+k]
  }
}
