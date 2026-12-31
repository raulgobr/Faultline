import {MAT,vec} from './common.js'
import {Batch} from './batches.js'
import {flat} from './steelwork-model.js'

// Drawing of what stands. Each structure is one owner in the resident lists: it is
// packed when it has changed or when it crosses the distance at which its trim shows.

const FINE=150,MARGIN=12   // metres
const CLOSE=FINE*FINE,AWAY=(FINE+MARGIN)*(FINE+MARGIN)
const draft=new Batch()
const casts=a=>!flat(a)&&a.mat!==MAT.GLASS&&a.mat!==MAT.GLOW
const coarse=a=>!a.fine&&!a.cosmetic

function pack(s,keep){
  const batch=draft.reset()
  for(const m of s.members)if(m.standing){
    batch.parts(keep?m.parts.filter(keep):m.parts,s.p,s.q)
    if(!keep&&m.marks)batch.parts(m.marks,s.p,s.q)
  }
  return batch
}
export class SteelView{
  constructor(list){
    this.list=list
    this.gone=[]
    this.city=null
  }
  fresh(){return {distance:0,near:false,drawn:-1,cast:-1}}
  place(scene){
    const {eye,world}=scene
    // Another setup of the scene has emptied its lists.
    if(this.city!==scene.props){
      this.city=scene.props
      for(const s of this.list)s.view=this.fresh()
    }
    for(let i=0;i<this.list.length;i++){
      const s=this.list[i],entry=s.view??=this.fresh(),{p}=s,dx=p.x-eye.x,dz=p.z-eye.z
      const d=Math.max(0,Math.sqrt(dx*dx+dz*dz)-s.radius),up=Math.max(0,eye.y-p.y-s.height)
      entry.distance=d*d+up*up
      const near=entry.distance<(entry.near?AWAY:CLOSE)
      if(entry.drawn===s.revision&&entry.near===near)continue
      entry.near=near
      entry.drawn=s.revision
      world.put(entry,pack(s,near?null:coarse))
    }
  }
  // Called while the scene puts the casters that stand still in its shadow lists.
  cast(shadows,reach){
    const near=reach*reach,away=(reach+MARGIN)*(reach+MARGIN)
    for(let i=0;i<this.list.length;i++){
      const s=this.list[i],entry=s.view
      if(!entry)continue
      const within=entry.distance<(entry.cast<0?near:away)
      if(entry.cast===(within?s.revision:-1))continue
      entry.cast=within?s.revision:-1
      shadows.put(entry,within?pack(s,casts):null)
    }
  }
  // One object without its trim, for the renderer that works without a graphics card.
  sketch(s){
    if(s.sketch?.revision===s.revision)return s.sketch
    const parts=s.members.flatMap(m=>m.standing?m.parts.filter(coarse):[])
    return s.sketch={kind:'structure',active:true,revision:s.revision,p:s.p,q:s.q,s:vec(s.radius*2,s.height*2,0),parts}
  }
}
