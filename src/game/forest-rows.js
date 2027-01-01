import {Batch,STRIDE} from './batches.js'
import {vec} from './common.js'
import {KINDS,KIND_NAMES,LOOK} from './forest-models.js'
import {BLOCK,COLUMNS} from './forest-place.js'
import {STAYS} from './forest-pieces.js'
import {NATURE} from './world.js'

// Trees as rows of numbers for the graphics card, see batches.js.
const MANY=65536              // rows of a list at most
const PARTS=4
const unit=v=>v/255
const GONE=4

// The parts of a model as plain numbers, the foot at the origin and one metre high.
const templates=[new Map(),new Map()]
function template(forest,i,level,plain){
  const {pieces}=forest,look=forest.look(i),key=pieces.key(i,level,look),known=templates[plain?1:0]
  const list=pieces.parts(i,level,look,plain),kept=known.get(key)
  if(kept?.from===list||kept&&pieces.cut[i])return kept
  const made=list.slice(0,PARTS).map(a=>({shape:a.shape,p:a.p,s:a.s,q:a.q,mat:a.mat||0,param:a.param||0,alpha:a.coverage??1,
    r:unit(a.color>>16&255),g:unit(a.color>>8&255),b:unit(a.color&255)}))
  // The near shapes come later than the first trees, then the same call has a new list.
  made.from=list
  known.set(key,made)
  return made
}

// Rows of one level: tightly packed, the last one moves into every gap.
export class Rows{
  constructor(forest,level,plain=false){
    this.forest=forest
    this.level=level
    this.plain=plain
    this.batch=new Batch(64)
    // Where the parts of a tree are: number of the list times MANY plus the row.
    this.slots=new Int32Array(forest.pieces.room*PARTS).fill(-1)
  }
  add(i){
    const parts=template(this.forest,i,this.level,this.plain)
    for(let k=0;k<parts.length;k++){
      const list=this.batch.list(parts[k].shape),row=list.count,code=i*PARTS+k,at=list.extend(1)
      if(!list.codes){list.codes=[];list.number=this.batch.lists.indexOf(list)}
      list.codes[row]=code
      this.slots[code]=list.number*MANY+row
      writePart(list.array,at,parts[k],this.forest,i)
    }
  }
  move(i){
    const parts=template(this.forest,i,this.level,this.plain)
    for(let k=0;k<parts.length;k++){
      const slot=this.slots[i*PARTS+k]
      if(slot<0)return
      const list=this.batch.lists[Math.floor(slot/MANY)],row=slot%MANY
      writePart(list.array,row*STRIDE,parts[k],this.forest,i)
      list.mark(row,row+1)
    }
  }
  remove(i){
    const {slots}=this
    for(let code=i*PARTS,end=code+PARTS;code<end&&slots[code]>=0;code++){
      const list=this.batch.lists[Math.floor(slots[code]/MANY)],row=slots[code]%MANY,last=--list.count
      slots[code]=-1
      if(row===last)continue
      list.array.copyWithin(row*STRIDE,last*STRIDE,last*STRIDE+STRIDE)
      const moved=list.codes[row]=list.codes[last]
      slots[moved]=list.number*MANY+row
      list.mark(row,row+1)
    }
  }
}

// One part of tree i. Every tree is a little lighter or darker than the next.
function writePart(a,at,t,forest,i){
  const {trees}=forest,h=trees.size[i],{p,s,q}=t,pose=forest.poses.get(i)
  let x=0,y,z=0,w,px,py,pz
  if(pose){px=pose[0];py=pose[1];pz=pose[2];x=pose[3];y=pose[4];z=pose[5];w=pose[6]}
  else{
    const half=trees.yaw[i]*.5
    px=trees.x[i];py=trees.y[i];pz=trees.z[i]
    y=Math.sin(half);w=Math.cos(half)
  }
  const bx=p.x*h,by=p.y*h,bz=p.z*h,u=2*(y*bz-z*by),v=2*(z*bx-x*bz),e=2*(x*by-y*bx)
  a[at]=px+bx+w*u+y*e-z*v
  a[at+1]=py+by+w*v+z*u-x*e
  a[at+2]=pz+bz+w*e+x*v-y*u
  a[at+3]=t.param
  a[at+4]=s.x*h;a[at+5]=s.y*h;a[at+6]=s.z*h;a[at+7]=t.mat
  a[at+8]=x*q.w+w*q.x+y*q.z-z*q.y
  a[at+9]=y*q.w+w*q.y+z*q.x-x*q.z
  a[at+10]=z*q.w+w*q.z+x*q.y-y*q.x
  a[at+11]=w*q.w-x*q.x-y*q.y-z*q.z
  const light=lightOf(i)
  a[at+12]=Math.min(1,t.r*light);a[at+13]=Math.min(1,t.g*light);a[at+14]=Math.min(1,t.b*light)
  a[at+15]=t.alpha
}
const lightOf=i=>.9+(Math.imul(i,2654435761)>>>26)*.0033

// All trees with a few faces each, see forest-shapes.js. The row of a tree stays the same.
const SHAPES=['farFir','farLeaf'],HALVES=2,SOOT=[.075,.066,.058],EMBER=[.5,.2,.06],BARK=[.2,.17,.14]
const WHITE=[.80,.83,.87],FROST=.5
const LEAFY=KIND_NAMES.map(name=>name==='birch'||name==='beech'?1:0)
const WIDE=KIND_NAMES.map(name=>2*KINDS[name].crown/KINDS[name].tall)
// The colour of a whole crown, as the shader of the near trees has it from afar.
const crowns=[]
const shown=x=>x<=.0031308?x*12.92:1.055*x**(1/2.4)-.055
function crownOf(kind,variant){
  const {mean,tones}=LOOK[KIND_NAMES[kind]]
  return crowns[kind*8+variant]??=mean.map((x,k)=>shown(x*(tones?tones[variant>>1][k]:.6)))
}
export class FarRows{
  constructor(forest,shows){
    this.forest=forest
    this.shows=shows
    const {count,x}=forest.trees,border=NATURE.left+COLUMNS/HALVES*BLOCK
    this.row=new Int32Array(count)
    this.half=Uint8Array.from({length:count},(_,i)=>x[i]<border?0:1)
    this.batches=Array.from({length:HALVES},()=>new Batch(64))
    // First the room for all of them, then the rows.
    const many=new Map()
    for(let i=0;i<count;i++){
      const list=this.listOf(i),n=many.get(list)??0
      this.row[i]=n
      many.set(list,n+1)
    }
    for(const [list,n] of many)list.extend(n)
    for(let i=0;i<count;i++)this.write(i)
    this.sectors=this.batches.map((batch,half)=>({batch,center:vec(NATURE.left+(half+.5)*COLUMNS/HALVES*BLOCK,90,(NATURE.top+NATURE.bottom)*.5),radius:1240,land:true}))
  }
  listOf(i){return this.batches[this.half[i]].list(SHAPES[LEAFY[this.forest.trees.kind[i]]])}
  write(i){
    const {forest}=this,{trees,pieces}=forest,list=this.listOf(i),at=this.row[i]*STRIDE,a=list.array,kind=trees.kind[i]
    list.mark(this.row[i],this.row[i]+1)
    const top=pieces.piece[i]===STAYS?pieces.to(i):1
    if(!this.shows(i)||trees.state[i]===GONE||top<.15){a.fill(0,at,at+STRIDE);return}
    const look=forest.look(i),bare=look===2||kind===KINDS.dead.index||top<1,h=trees.size[i]*top
    const wide=WIDE[kind]*trees.size[i]*(bare?.3:1),pose=forest.poses.get(i)
    let x=0,y,z=0,w,px=trees.x[i],py=trees.y[i],pz=trees.z[i]
    if(pose){px=pose[0];py=pose[1];pz=pose[2];x=pose[3];y=pose[4];z=pose[5];w=pose[6]}
    else{y=Math.sin(trees.yaw[i]*.5);w=Math.cos(trees.yaw[i]*.5)}
    // Half of its height along the trunk is the middle of the box.
    a[at]=px+h*(x*y-w*z);a[at+1]=py+h*(.5-x*x-z*z);a[at+2]=pz+h*(y*z+w*x)
    a[at+3]=0
    a[at+4]=wide;a[at+5]=h;a[at+6]=wide;a[at+7]=0
    a[at+8]=x;a[at+9]=y;a[at+10]=z;a[at+11]=w
    const c=look===1?EMBER:look===2?SOOT:top<1?BARK:crownOf(kind,pieces.variant[i]),light=lightOf(i),snow=look?0:pieces.fine[i]/8*FROST
    for(let k=0;k<3;k++)a[at+12+k]=c[k]*light*(1-snow)+WHITE[k]*snow
    a[at+15]=1
  }
  // Rows of a block lie together in each list, so one short range is sent.
  block(from,to){for(let i=from;i<to;i++)this.write(i)}
}
