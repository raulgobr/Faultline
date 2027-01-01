import {MAT,quat,vec} from './common.js'
import {Batch} from './batches.js'
import {flat} from './steelwork-model.js'
import {afar} from './afar.js'

// Drawing of what stands. Each structure is one owner in the resident lists: it is
// packed when it has changed or when it crosses the distance at which its trim shows,
// or the one from which only its large parts do. Whoever moves a member by himself, such
// as the dome of an observatory, marks it with `apart` and draws it.

const FINE=150,MARGIN=12   // metres
const CLOSE=FINE*FINE,AWAY=(FINE+MARGIN)*(FINE+MARGIN)
const farBands=[340,500,680]   // metres at low, medium and high detail
const draft=new Batch()
// Metres between the distance at which a close-up comes and the one at which it goes.
const PLAY=2
const casts=a=>!flat(a)&&a.mat!==MAT.GLASS&&a.mat!==MAT.GLOW
const coarse=a=>!a.fine&&!a.cosmetic

function pack(s,keep,closest){
  const batch=draft.reset()
  for(const m of s.members)if(m.standing&&!m.apart){
    const into=m.close&&closest?batch.close:batch
    into.parts(keep?m.parts.filter(keep):m.parts,s.p,s.q)
    if(!keep&&m.marks)batch.parts(m.marks,s.p,s.q)
    if(!keep&&m.open&&m.rooms)into.parts(m.rooms,s.p,s.q)
  }
  return batch
}
// A member with many models of its own may bring `distant`, a list of plain parts.
function outline(s){
  const batch=draft.reset()
  for(const m of s.members)if(m.standing&&!m.apart)batch.parts(m.distant??afar(m.parts),s.p,s.q)
  return batch
}
// Marks the members that stand near enough for their close-ups. True if one of them
// has come near or gone away.
const spot=vec(),off=vec(),turn=quat()
function approach(s,eye,reach){
  spot.copy(eye).sub(s.p).applyQuaternion(turn.copy(s.q).conjugate())
  let changed=false
  for(let i=0;i<s.members.length;i++){
    const m=s.members[i],{p,s:size,q}=m.box
    off.copy(spot).sub(p).applyQuaternion(turn.copy(q).conjugate())
    const far=Math.hypot(Math.max(0,Math.abs(off.x)-size.x*.5),Math.max(0,Math.abs(off.y)-size.y*.5),Math.max(0,Math.abs(off.z)-size.z*.5))
    const close=far<reach+(m.close?PLAY:0)
    if(close===!!m.close)continue
    m.close=close
    changed=true
  }
  return changed
}
export class SteelView{
  constructor(list){
    this.list=list
    this.gone=[]
    this.city=null
  }
  fresh(){return {distance:0,near:false,far:false,drawn:-1,cast:-1}}
  place(scene){
    const {eye,world}=scene,band=farBands[scene.detail??2]
    // Another setup of the scene has emptied its lists.
    if(this.city!==scene.props){
      this.city=scene.props
      for(const s of this.list)s.view=this.fresh()
    }
    for(let i=0;i<this.list.length;i++){
      const s=this.list[i],entry=s.view??=this.fresh(),{p}=s,dx=p.x-eye.x,dz=p.z-eye.z
      const d=Math.max(0,Math.sqrt(dx*dx+dz*dz)-s.radius),up=Math.max(0,eye.y-p.y-s.height)
      entry.distance=d*d+up*up
      const near=entry.distance<(entry.near?AWAY:CLOSE),reach=scene.close??0
      const far=entry.distance>(band+(entry.far?0:MARGIN*2))**2
      // Whoever has just left it takes its close-ups along.
      const beside=entry.distance<(reach+PLAY)**2,moved=(beside||entry.beside)&&approach(s,eye,reach)
      entry.beside=beside
      if(entry.drawn===s.revision&&entry.near===near&&entry.far===far&&!moved)continue
      entry.near=near
      entry.far=far
      entry.drawn=s.revision
      world.put(entry,far?outline(s):pack(s,near?null:coarse,true))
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
