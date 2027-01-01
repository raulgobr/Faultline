import {Batch,STRIDE} from './batches.js'

// Geometry that stays on the graphics card between frames. An owner is any
// object that stands for one chunk of the city: a tower, a block of street
// furniture, a bridge, a rubble pile. In the list of each shape it has one
// run of instances. Replacing an owner rewrites only its own runs and marks
// that range as dirty. Gaps hold zero-sized instances, which draw nothing.
// Long runs get a little room to grow. Short ones get none: an empty slot of
// a tree crown costs the card as much as a tree.
const spare=n=>n+(n>>4)
// Gaps that a list may hold before it is packed again: an eighth of the list,
// but never so many that a frame would notice.
const loose=list=>Math.max(16,Math.min(9000,list.count>>3))

export class ResidentBatch extends Batch{
  constructor(){
    super()
    this.owners=new Set()
    this.runs=new Map()   // shape -> Map(owner -> {at, size, used})
    this.gaps=new Map()   // shape -> [{at, size}], ordered, never adjacent
  }
  empty(){
    this.owners.clear()
    this.runs.clear()
    this.gaps.clear()
    this.release()
  }
  drop(){
    this.empty()
    super.drop()
  }
  // Replace the geometry of one owner. Without a batch it is removed.
  put(owner,batch=null){
    for(const [shape,runs] of this.runs)if(runs.has(owner)&&!batch?.shapes.get(shape)?.count){
      this.clear(shape,runs,owner)
    }
    if(!batch){this.owners.delete(owner);return}
    this.owners.add(owner)
    for(const [shape,src] of batch.shapes)if(src.count)this.write(shape,owner,src)
  }
  write(shape,owner,src){
    const list=this.list(shape),n=src.count
    let runs=this.runs.get(shape)
    if(!runs){
      this.runs.set(shape,runs=new Map())
      this.gaps.set(shape,[])
    }
    if(runs.get(owner)?.size<n)this.clear(shape,runs,owner)
    let run=runs.get(owner)
    if(!run)runs.set(owner,run=this.claim(shape,list,n))
    list.array.set(src.array.subarray(0,n*STRIDE),run.at*STRIDE)
    if(run.used>n)list.array.fill(0,(run.at+n)*STRIDE,(run.at+run.used)*STRIDE)
    list.mark(run.at,run.at+Math.max(n,run.used))
    run.used=n
    // A tower that is now far away needs a fraction of its old run.
    const size=spare(n)
    if(run.size>size+(size>>2)+8){
      this.free(shape,run.at+size,run.size-size)
      run.size=size
    }
  }
  claim(shape,list,n){
    const gaps=this.gaps.get(shape)
    let best=null
    for(const gap of gaps)if(gap.size>=n&&(!best||gap.size<best.size))best=gap
    if(best){
      const size=Math.min(best.size,spare(n)),at=best.at
      best.at+=size
      best.size-=size
      if(!best.size)gaps.splice(gaps.indexOf(best),1)
      return {at,size,used:0}
    }
    // Grow over whatever was appended after the resident part.
    const at=list.fixed,size=spare(n)
    list.room(at+size)
    list.array.fill(0,at*STRIDE,(at+size)*STRIDE)
    list.count=list.fixed=at+size
    list.mark(at,at+size)
    return {at,size,used:0}
  }
  clear(shape,runs,owner){
    const list=this.shapes.get(shape),{at,size,used}=runs.get(owner)
    runs.delete(owner)
    list.array.fill(0,at*STRIDE,(at+used)*STRIDE)
    list.mark(at,at+used)
    this.free(shape,at,size)
  }
  // Note slots that hold nothing any more, joined with their neighbours.
  free(shape,at,size){
    const gaps=this.gaps.get(shape)
    let i=gaps.findIndex(gap=>gap.at>at)
    if(i<0)i=gaps.length
    gaps.splice(i,0,{at,size})
    this.join(gaps,i)
    if(i)this.join(gaps,i-1)
  }
  join(gaps,i){
    const a=gaps[i],b=gaps[i+1]
    if(!b||a.at+a.size!==b.at)return
    a.size+=b.size
    gaps.splice(i+1,1)
  }
  // Close the gaps of the lists that have too many, or of all lists. The
  // owners are laid out in order: with the near ones first the depth test
  // rejects most of what stands behind them.
  arrange(compare,all=false){
    let order=null
    for(const [shape,runs] of this.runs){
      const list=this.shapes.get(shape),old=list.array
      let empty=0
      for(const gap of this.gaps.get(shape))empty+=gap.size
      if(!all&&empty<=loose(list))continue
      order??=[...this.owners].sort(compare)
      const array=new Float32Array(old.length)
      let at=0
      for(const owner of order){
        const run=runs.get(owner)
        if(!run)continue
        array.set(old.subarray(run.at*STRIDE,(run.at+run.used)*STRIDE),at*STRIDE)
        run.at=at
        run.size=Math.min(run.size,spare(run.used))
        at+=run.size
      }
      list.array=array
      list.count=list.fixed=at
      list.all()
      this.gaps.get(shape).length=0
    }
  }
}
