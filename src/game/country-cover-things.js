import {MAT,quat,vec} from './common.js'
import {BIOME,heightAt,normalAt} from './terrain.js'
import {WATER} from './world.js'
import {isKeptFree} from './forest-place.js'
import {onTrail} from './country-cover-trails.js'
import {biomeNear,byLake,chance,drift} from './country-cover-field.js'
import {BOXES,REACH,THINGS} from './country-cover-kinds.js'

// Single things on the ground of the open country: ferns and shrubs, loose rocks,
// sticks, mushrooms, driftwood. Cells of eight metres in a ring buffer, like the
// tiles of the carpet. Large rocks and logs are solid, see country-cover-solid.js.
const CELL=8,SIDE=32,MASK=SIDE-1,ROOM=18
const BUDGET=14                // cells worked out in one picture
const SPREAD=95                // metres in which cells are looked up
const at=vec(),size=vec(),up=vec(0,1,0),n=vec(),turn=quat(),lean=quat()
const TAU=Math.PI*2
// What a cell of a biome holds: a shape, how many at most, the chance of each,
// its smallest and largest size, and whether it is stiff, how far it leans with
// the slope, how deep it sits in the ground and its colours.
const row=(shape,most,share,low,high,opt)=>({shape,most,share,low,high,param:THINGS.PLANT,lean:.35,sink:0,tones:[0xffffff],...opt})
const GREY=[0x6a6862,0x5f5d57,0x736f67,0x64625d,0x565450],STIFF={param:THINGS.STIFF,lean:1,sink:-.14,tones:GREY}
const DEAD={param:THINGS.STIFF,lean:1,sink:.12,tones:[0x51473c,0x5b5044,0x4a4037]}
const COVER={
  [BIOME.WOOD]:[row('fern',7,.62,.62,1.25),row('thicket',2,.22,.7,1.2),row('juniper',1,.10,.6,1.1),
    row('toadstools',1,.16,.8,1.3),row('ceps',1,.16,.8,1.4),row('stub',1,.10,.8,1.3,{...DEAD,sink:.02}),
    row('cobble',3,.35,.18,.75,STIFF),row('slabstone',1,.14,.5,1.1,STIFF),row('billet',1,.09,.35,.6,DEAD)],
  [BIOME.MEADOW]:[row('thicket',1,.10,.6,1.15),row('juniper',1,.12,.6,1.2),row('cobble',2,.22,.16,.7,STIFF),row('slabstone',1,.09,.5,1.15,STIFF)],
  [BIOME.ROCK]:[row('cobble',10,.75,.18,.85,STIFF),row('crag',4,.5,.35,1.15,STIFF),row('slabstone',3,.4,.5,1.15,STIFF),row('juniper',1,.10,.45,.8)],
  [BIOME.BEACH]:[row('driftwood',1,.22,.55,1.15,{...DEAD,tones:[0xb0a89a,0xa09888,0xbdb5a6]}),row('cobble',3,.35,.12,.5,STIFF)],
  [BIOME.CROP]:[],
  [BIOME.WATER]:[row('lilies',4,.75,.55,1.25,{param:THINGS.FLOAT,lean:0})]
}

export class Things{
  constructor(batch,burnt){
    this.burnt=burnt
    this.names=[...new Set(Object.values(COVER).flat().map(a=>a.shape))]
    this.lists=this.names.map(name=>batch.list(name))
    this.rows=new Float32Array(SIDE*SIDE*ROOM*16)
    this.kinds=new Uint8Array(SIDE*SIDE*ROOM)
    this.counts=new Uint8Array(SIDE*SIDE)
    this.keys=new Int32Array(SIDE*SIDE*2).fill(0x7fffffff)
    this.levels=new Float32Array(SIDE*SIDE)
    this.missing=false
  }
  // Black is what the fire has been over, see `fate` in the material.
  ash(x,z,param){
    const share=param===THINGS.STIFF?0:this.burnt(x,z)
    return share>.5&&share<1.6?2:1
  }
  scorch(){
    const {rows,counts}=this
    for(let c=0;c<counts.length;c++)for(let k=c*ROOM,to=k+counts[c];k<to;k++)rows[k*16+15]=this.ash(rows[k*16],rows[k*16+2],rows[k*16+3])
  }
  write(scene,eye,detail,slack){
    let left=BUDGET
    this.missing=false
    const most=Math.min(SPREAD,REACH.most[detail]),i1=Math.floor((eye.x+most)/CELL),j1=Math.floor((eye.z+most)/CELL)
    for(let j=Math.floor((eye.z-most)/CELL);j<=j1;j++)for(let i=Math.floor((eye.x-most)/CELL);i<=i1;i++){
      const slot=(j&MASK)*SIDE+(i&MASK),x=(i+.5)*CELL-eye.x,z=(j+.5)*CELL-eye.z,d=Math.hypot(x,z)
      if(d>most+CELL)continue
      if(this.keys[slot*2]!==i||this.keys[slot*2+1]!==j){
        if(left--<=0){this.missing=true;continue}
        this.fill(slot,i,j)
      }
      const count=this.counts[slot]
      if(!count||!scene.visible(x,this.levels[slot]-eye.y,z,CELL*.85+d*slack))continue
      for(let k=slot*ROOM;k<slot*ROOM+count;k++)this.lay(k,eye,REACH.most[detail])
    }
    return this.missing
  }
  lay(k,eye,most){
    const {rows}=this,o=k*16,dx=rows[o]-eye.x,dy=rows[o+1]-eye.y,dz=rows[o+2]-eye.z,wide=Math.max(rows[o+4],rows[o+5],rows[o+6])
    const reach=Math.min(most,Math.max(REACH.least,wide*REACH.per))
    if(dx*dx+dy*dy+dz*dz>reach*reach)return
    const list=this.lists[this.kinds[k]],at=list.extend(1),to=list.array
    for(let n=0;n<16;n++)to[at+n]=rows[o+n]
  }
  fill(slot,i,j){
    this.keys[slot*2]=i
    this.keys[slot*2+1]=j
    this.counts[slot]=0
    const x=(i+.5)*CELL,z=(j+.5)*CELL
    this.levels[slot]=heightAt(x,z)
    const plan=COVER[biomeNear(x,z)]
    if(!plan)return
    // Ferns and shrubs keep together: the same cell of a wood is full or empty.
    const thick=drift(x/26,z/26,11)
    let seed=20
    for(const a of plan){
      const many=a.param===THINGS.PLANT?a.share*(.25+1.5*thick):a.share
      for(let k=0;k<a.most;k++){
        seed+=5
        if(chance(i,j,seed)<many)this.set(slot,a,i,j,seed)
      }
    }
  }
  set(slot,a,i,j,seed){
    if(this.counts[slot]===ROOM)return
    const x=(i+chance(i,j,seed+1))*CELL,z=(j+chance(i,j,seed+2))*CELL,biome=biomeNear(x,z)
    if(biome===BIOME.FLAT||isKeptFree(x,z)||onTrail(x,z,1.7))return
    const floats=a.param===THINGS.FLOAT,deep=heightAt(x,z),y=floats?WATER+.015:deep
    // Lilies keep to quiet bays of the lake, where the ground is not far down.
    if(floats?deep>WATER-.3||deep<WATER-2.6||!byLake(x,z)||drift(x/23,z/23,12)<.5:deep<WATER+.1)return
    const v=chance(i,j,seed+3),k=a.low+(a.high-a.low)*v*v,w=chance(i,j,seed+4),box=BOXES[a.shape]
    size.set(box[0]*k*(.88+.24*w),box[1]*k*(.85+.3*chance(i,j,seed+6)),box[2]*k)
    normalAt(x,z,n)
    lean.setFromUnitVectors(up,n.lerp(up,1-a.lean).normalize())
    turn.setFromAxisAngle(up,w*TAU).premultiply(lean)
    at.set(0,size.y*(.5-box[3]/box[1]-a.sink),0).applyQuaternion(lean)
    const o=(slot*ROOM+this.counts[slot]++),r=this.rows,f=o*16,tone=a.tones[Math.floor(w*97)%a.tones.length],light=.88+.24*v
    this.kinds[o]=this.names.indexOf(a.shape)
    r[f]=x+at.x;r[f+1]=y+at.y;r[f+2]=z+at.z;r[f+3]=a.param
    r[f+4]=size.x;r[f+5]=size.y;r[f+6]=size.z;r[f+7]=MAT.COVER
    r[f+8]=turn.x;r[f+9]=turn.y;r[f+10]=turn.z;r[f+11]=turn.w
    r[f+12]=Math.min(1,(tone>>16&255)/255*light);r[f+13]=Math.min(1,(tone>>8&255)/255*light);r[f+14]=Math.min(1,(tone&255)/255*light);r[f+15]=this.ash(x,z,a.param)
  }
}
