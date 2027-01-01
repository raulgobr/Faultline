import {vec,quat,rot,part,MAT} from './common.js'
import {loaded} from './close-ups.js'
import {TAG} from './tracks.js'
import {RIGS} from './livestock-kinds.js'
import {bonesOf,joined,newPose,pose} from './livestock-rig.js'

// Close by an animal is drawn as its rigid pieces, each at its joint. Farther away
// one mesh in the nearest of a few poses takes their place, which is one row.
const COAT=900,ALONG=50
// Metres up to which the pieces are drawn, and up to which there is anything.
const NEAR={cow:34,horse:36,sheep:24,goat:24,collie:22,labrador:22,terrier:17,cat:14,hen:12,rooster:13}
const FAR={cow:400,horse:400,sheep:360,goat:340,collie:240,labrador:220,terrier:150,cat:110,hen:120,rooster:130}
const SHADE=90
const upright=new Set(['fore','shin','hind','shank','foot','tail','tuft'])
const here={p:vec(),q:quat()},pitch=quat(),AXIS=vec(1,0,0),UP=vec(0,1,0),size=vec(),from=vec(),to=vec(),way=vec()

export class LivestockView{
  constructor(){
    this.pose=newPose()
    this.frame=0
  }
  // The pieces of an animal, made when somebody comes close for the first time.
  pieces(a){
    if(a.parts)return a.parts
    const parts=bonesOf(a.kind).map(name=>this.piece(a,a.kind+'-'+name,upright.has(name)))
    if(a.bells){
      parts.push(this.piece(a,'cow-bell',false),this.piece(a,'cow-horns',false))
      parts.bell=parts.length-2
    }
    return a.parts=parts
  }
  piece(a,shape,along){return {shape,p:vec(),q:quat(),s:vec(a.size,a.size,a.size),color:a.color,mat:0,param:COAT+a.row+(along?ALONG:0)}}
  draw(scene,list,castShadows){
    if(!loaded.names.has('cow-far-stand'))return this.plain(scene,list)
    const {eye,moving,shadowObjects,tracks}=scene
    for(const a of list){
      if(a.loose||a.hidden)continue
      const {p,kind,size:k}=a,dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z,d2=dx*dx+dy*dy+dz*dz,far=FAR[kind]
      if(d2>far*far)continue
      const r=a.rig.long*.75*k,seen=scene.visible(dx,dy+a.rig.height*.5,dz,r),cast=castShadows&&d2<SHADE*SHADE
      if(!seen&&!cast)continue
      const near=NEAR[kind]*(a.close?1.08:1)
      a.close=d2<near*near
      const tag=seen&&d2<3600?tracks.follow(a,p,a.q)*TAG:0
      if(a.close&&seen)this.near(a,moving,tag)
      if(!a.close&&seen||cast)this.far(a,a.close?null:moving,cast?shadowObjects:null,tag,d2)
    }
  }
  near(a,batch,tag){
    const parts=this.pieces(a),bones=pose(a.kind,a.stance,this.pose),n=bonesOf(a.kind).length,{size:k}=a
    for(let i=0;i<n;i++)this.join(a,bones[i],parts[i],k)
    if(parts.bell){this.join(a,bones[1],parts[parts.bell],k);this.join(a,bones[2],parts[parts.bell+1],k)}
    batch.parts(parts,null,undefined,tag)
  }
  // The lead hangs from the hand of whoever walks the dog to its collar.
  lead(scene,a){
    const {owner:o}=a,{eye,moving}=scene
    if(!o||a.loose||a.hidden||!a.parts||a.away(eye.x,eye.z)>22)return
    const parts=a.lead??=Array.from({length:5},()=>({shape:'drum',p:vec(),q:quat(),s:vec(.012,1,.012),color:0x2b2523,mat:MAT.TIRE}))
    const collar=a.parts[1].p,f=o.face??AXIS,hx=o.p.x+f.z*.27+f.x*.14,hy=o.p.y+(o.p.y-a.p.y>.5?-.02:.92),hz=o.p.z-f.x*.27+f.z*.14
    const dx=collar.x-hx,dy=collar.y+.03-hy,dz=collar.z-hz,sag=Math.max(.03,.34-.2*Math.hypot(dx,dz))
    from.set(hx,hy,hz)
    for(let i=1;i<=5;i++){
      const t=i/5
      to.set(hx+dx*t,hy+dy*t-sag*4*t*(1-t),hz+dz*t)
      const b=parts[i-1]
      b.p.copy(from).add(to).multiplyScalar(.5)
      b.s.y=from.distanceTo(to)*1.04
      b.q.setFromUnitVectors(UP,way.copy(to).sub(from).normalize())
      from.copy(to)
    }
    moving.parts(parts,null)
  }
  join(a,bone,out,k){
    here.p.x=bone.p.x*k;here.p.y=bone.p.y*k;here.p.z=bone.p.z*k
    here.q=bone.q
    joined(a,here,out)
  }
  far(a,batch,shadow,tag){
    const q=here.q=this.turn(a),shape=a.kind+'-far-'+stillOf(a),k=a.size
    size.set(k,k,k)
    batch?.add(shape,a.p,size,q,a.color,tag,COAT+a.row)
    shadow?.add(shape,a.p,size,q,a.color,0,COAT+a.row)
  }
  turn(a){return tilted.copy(a.q).multiply(pitch.setFromAxisAngle(AXIS,a.stance.slope))}
  // Without the baked models: a trunk, a head and four legs.
  plain(scene,list){
    const {eye,moving}=scene
    for(const a of list){
      const {p}=a,dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z,d2=dx*dx+dy*dy+dz*dz
      if(a.loose||a.hidden||d2>150*150||!scene.visible(dx,dy,dz,2))continue
      moving.parts(plainParts(a),a.p,this.turn(a))
    }
  }
}
const tilted=quat()
// The baked pose that comes nearest to what the animal does.
export function stillOf(a){
  const {stance:s,kind,v,nature,rig}=a
  if(rig.bird)return v>nature.walk*.4?'run'+(floor(s.phase*2)&1):s.down>.5?'graze':'stand'
  if(s.lie>.5&&(kind==='cat'||kind==='collie'||!rig.claws))return 'lie'
  if(s.sit>.5&&rig.claws)return 'sit'
  if(v>nature.trot*.8)return 'run'+floor(s.phase*(rig.claws?3:4))%(rig.claws?3:4)
  if(v>.12&&s.down<.6)return 'walk'+floor(s.phase*(rig.claws?2:4))%(rig.claws?2:4)
  return s.down>.5&&!rig.claws?'graze':'stand'
}
const {floor}=Math
const boxes=new Map()
export function plainParts(a){
  let parts=boxes.get(a.id)
  if(!parts){
    const r=RIGS[a.kind],[,y]=r.body,n=r.neck,h=r.head,wide=r.wide,{color}=a
    parts=[part(0,y,0,wide*.8,y*.62,r.long*.6,color,MAT.PLAIN),part(0,y+n[1]+h[1]*.5,n[2]+h[2]*.5,wide*.3,h[1]+.1*y,-h[2],color,MAT.PLAIN,rot(-.6)),
      part(0,y+n[1]+h[1],n[2]+h[2]-r.muzzle*.4,wide*.26,wide*.3,r.muzzle*.9,color,MAT.PLAIN,rot(r.nod))]
    for(const s of [-1,1])for(const l of [r.fore,r.hind])if(l)parts.push(part(l.at[0]*s,y*.36,l.at[2],wide*.14,y*.72,wide*.16,color,MAT.PLAIN))
    boxes.set(a.id,parts)
  }
  return parts
}
