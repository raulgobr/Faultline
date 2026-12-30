import {vec,quat,part,ID,UP,MAT,clamp} from './common.js'
import {workstation} from './interior.js'

const BLACK=0x202126, STRIPE=0xdee998
const gunmetal=0x252933, chrome=0xa9afb4
const orientation=quat(), torso=quat(), twist=quat(), limb=quat(), delta=vec(), middle=vec()
const localA=vec(),localB=vec(), localC=vec()
const joint=vec(), elbow=vec(), wrist=vec(), knee=vec(), ankle=vec(), origin=vec()
const sides=[-1,1]
const horizontal=vec(1,0,0)
const shoeAxis=vec(0,0,1)
const unwind=quat(),offset=vec()
const finish={face:1,hand:1,hair:2,coat:3,trouser:4,sleeve:4,boot:5}
// Wardrobe is shared by the window, street and settled poses. Select the
// same proportions from that style without drawing any simulation randomness.
const profiles=[
  {face:.95,hair:.98,crop:.76,part:.07,fit:.96,hem:.014},
  {face:1.04,hair:1.05,crop:1.12,part:-.06,fit:1.04,hem:.047},
  {face:.98,hair:1.02,crop:.94,part:-.13,fit:.99,hem:.095},
  {face:1.02,hair:1.11,crop:1.28,part:.05,fit:1.07,hem:.031},
  {face:.94,hair:1.065,crop:1.18,part:.14,fit:.97,hem:.074},
  {face:1.055,hair:1,crop:.83,part:0,fit:1.055,hem:.016},
  {face:1,hair:1.09,crop:1.02,part:-.1,fit:1.01,hem:.068},
  {face:1.025,hair:1.01,crop:.91,part:.12,fit:.98,hem:.035}
]
const profile=style=>profiles[(style.size*4096|0)&7]
function smooth(t){
  t=clamp(t,0,1)
  return t*t*(3-2*t)
}
// Ranged hits, airborne falls and contacts beyond the joint solver budget
// retain just one short-lived sample. Keep it relative to the moving root.
export class FallPose{
  constructor(a){
    this.root=a.p.clone()
    this.head={p:vec()}
    this.gaze=quat()
    this.coat=quat()
    this.points=[]
  }
  record(side,leg,start,mid,end,q,origin){
    const index=(side<0?0:6)+(leg?0:3)
    this.points[index]=start.clone().applyQuaternion(q)
    this.points[index+1]=mid.clone().applyQuaternion(q)
    this.points[index+2]=end.clone().applyQuaternion(q)
    this.root.copy(origin)
  }
  blend(index,base,middle,end,weight){
    base.lerp(offset.copy(this.points[index]).applyQuaternion(unwind).add(localC),weight)
    middle.lerp(offset.copy(this.points[index+1]).applyQuaternion(unwind).add(localC),weight)
    end.lerp(offset.copy(this.points[index+2]).applyQuaternion(unwind).add(localC),weight)
  }
}

// Fixed-size scratch shared by drawing, hit queries and the officer's
// sight origin. Read the values before requesting another pose.
const gait={},headTurn=quat(),headOffset=vec()
function stance(a,pose){
  const stride=clamp(pose.speed/1.26,0,1), run=clamp((pose.speed-1.6)/3,0,1)
  // Let the first impact fold into a brief flinch or a supported kneel.
  // The guard outlasts the pause and eases off over the last few strides.
  const wound=a.injury, hurtSide=wound?.side??1
  const age=wound?wound.duration-wound.remaining:0
  const start=a.reactionPose, weight=start?1-smooth(age/.2):0
  const guard=wound?smooth(age/.2)*smooth(wound.remaining/.43):0
  const flinch=wound?smooth(age/.11)*smooth((.48-age)/.32):0
  const kneel=wound?.down&&!a.airborne?smooth(age/.41)*smooth(wound.pause/.56):0
  const limp=wound?.bodyPart==='leg'?guard*(1-kneel)*stride:0
  const squat=wound ? (wound.down ? kneel : .32*flinch) : clamp(a.recover/.48,0,1)
  const shift=wound?-hurtSide*(.068*kneel+.054*flinch+.026*limp):0
  const panic=a.panic>0, jump=a.airborne
  const stress=panic||run>.5
  const cycle=pose.phase
  const bob=Math.cos(cycle*2)*(.025+run*.036)*stride+(limp?limp*.026*(1+hurtSide*Math.sin(cycle)):0)
  const seated=a.seated||0
  let hip=.925+.032*(1-stride)*(1-seated)-.061*run-bob-.36*squat-(jump?.14:0)-seated*.388-.082*kneel
  if(start)hip+=weight*(start.points[0].y-hip)
  const lean=.037+run*.14+squat*.22+(stress?.047:0)+seated*.087+.061*guard-.065*flinch
  const neck=hip+.53-.08*squat
  const faceZ=lean+.035
  const headY=neck+.178
  gait.stride=stride
  gait.run=run
  gait.wound=wound
  gait.hurtSide=hurtSide
  gait.start=start
  gait.weight=weight
  gait.guard=guard
  gait.flinch=flinch
  gait.kneel=kneel
  gait.limp=limp
  gait.squat=squat
  gait.shift=shift
  gait.panic=panic
  gait.jump=jump
  gait.cycle=cycle
  gait.seated=seated
  gait.hip=hip
  gait.lean=lean
  gait.neck=neck
  gait.faceZ=faceZ
  gait.headY=headY
  return gait
}
export function pedestrianHead(a,target){
  const {shift,headY,faceZ,start,weight}=stance(a,a)
  headTurn.setFromAxisAngle(UP,Math.atan2(a.face.x,a.face.z)+(a.bodyYaw||0))
  target.set(shift,headY,faceZ).applyQuaternion(headTurn).multiplyScalar(a.style.size).add(a.p)
  if(start)target.lerp(headOffset.subVectors(start.head.p,start.root).add(a.p),weight)
  return target
}

// The two links are equal in length. Offset the knee or elbow from the
// midpoint perpendicular to the hip-to-foot line, in the sagittal plane.
function bend(out,a,b,length,sign){
  const y=b.y-a.y, z=b.z-a.z
  const d2=Math.max(.001,y*y+z*z)
  const k=sign*Math.sqrt(Math.max(0,length*length/d2-.25))
  out.lerpVectors(a,b,.5)
  out.y+=z*k
  out.z-=y*k
  return out
}

// Keep one reusable set of transforms for every visible part. No skeleton,
// materials or meshes need to be allocated in the steady-state render loop.
export class CrowdRig{
  constructor(){
    this.pool=[]
    this.parts=[]
  }
  begin(){
    this.parts.length=0
  }
  add(at,w,h,d,color,shape='box',mat=0,q=ID){
    const i=this.parts.length
    if(!this.pool[i])this.pool[i]=part(0,0,0,1,1,1,0,0,quat())
    const m=this.pool[i]
    m.p.copy(at)
    m.s.set(w,h,d)
    m.q.copy(q)
    m.shape=shape
    m.bodyPart=this.bodyPart
    m.coverage=1
    m.mat=mat||MAT.PERSON
    m.param=mat?0:finish[shape]||0
    m.color=color
    this.parts.push(m)
    return m
  }
  piece(x,y,z,w,h,d,color,shape='box',mat=0,tilt=0){
    const size=this.size
    const m=this.add(localC.set(x,y,z).applyQuaternion(orientation).multiplyScalar(size).add(origin),
      w*size,h*size,d*size,color,shape,mat,orientation)
    if(tilt)m.q.multiply(twist.setFromAxisAngle(horizontal,tilt))
    return m
  }
  segment(a,b,width,color,shape='rod',scale=1){
    const distance=delta.subVectors(b,a).length()
    if(distance<.001)return
    middle.lerpVectors(a,b,.5)
    limb.setFromUnitVectors(UP,delta.multiplyScalar(1/distance))
    return this.add(middle,width,(distance+width*.29)*scale,width,color,shape,MAT.PLAIN,limb)
  }
  bone(a,b,width,color,shape='rod'){
    localA.copy(a).applyQuaternion(orientation).multiplyScalar(this.size).add(origin)
    localB.copy(b).applyQuaternion(orientation).multiplyScalar(this.size).add(origin)
    this.segment(localA,localB,width*this.size,color,this.detailed?shape:'rod')
  }
  head(style,civilian,near,look,y=0,z=0){
    const shape=near?'midFigure':'box'
    this.piece(0,y,z,.189*look.face,.249,.221,style.skin,this.detailed?'face':shape)
    if(!civilian)return
    const long=style.long&&!this.detailed
    const width=.203*look.face*look.hair
    const hair=this.piece(0,y+(long ? .056 : .078),z-(long ? .037 : .014),width,
      (long ? .187 : .136)*look.crop,long ? .263 : .228,style.hair,this.detailed?'hair':shape)
    if(near)hair.q.multiply(twist.setFromAxisAngle(horizontal,look.part))
    if(this.detailed)this.piece(0,style.long?-.052:.023,-.071,width*.98,
      style.long?.302:.173,.12,style.hair,'hair',0,-.045)
  }
  // Pose in the plane of the impact. The simulation owns the root's
  // trajectory. Only the joints move here, on the same simulation clock.
  fallen(a,lod){
    const {style,face}=a
    const age=a.deathAge||0
    if(age>=12)return
    const size=this.size=style.size
    const detailed=this.detailed=lod===0, near=lod<2
    if(a.impactBody)return this.struck(a,near)
    const start=a.fallPose, weight=start?1-smooth(age/.24):0
    const civilian=(a.occupation??a.role)==='civilian'
    const side=(a.id&1)?1:-1, variant=((a.id||0)*13%29)/29
    const dir=a.fallDir||face
    const sign=face.x*dir.x+face.z*dir.z>=0?1:-1
    const prone=sign>0
    const ground=a.airborne?0:a.deathGroundAge??age
    const air=smooth((age-ground)/.16)*(1-smooth(ground/.24))
    const momentum=air&&a.v?air*clamp(Math.hypot(a.v.x,a.v.y,a.v.z)/13,0,1):0
    const duration=.46+.025*(a.id&3)
    const t=clamp(age/duration,0,1), fall=t*(.22+.78*t)
    const spread=smooth(t)
    // The projected heading can be at most a quarter-turn from the walking
    // direction. A hit from the front puts the shoulders down backwards.
    const facing=Math.atan2(face.x,face.z)
    const turn=Math.atan2(sign*(face.z*dir.x-face.x*dir.z),sign*(face.x*dir.x+face.z*dir.z))
    orientation.setFromAxisAngle(UP,facing+turn*spread)
    const pitch=sign*fall*(Math.PI*.5-air*.18-momentum*.19)
    const c=Math.cos(pitch),s=Math.sin(pitch)
    const contact=clamp(Math.min(age-duration,ground)/.23,0,1)
    const rebound=contact>0&&contact<1?.041*Math.sin(contact*Math.PI)*(1-contact):0
    const hip=.934-(.934-.153)*t*t+air*.32*fall+rebound
    origin.set(0,0,sign*.31*fall).applyQuaternion(orientation).multiplyScalar(style.size).add(a.p)
    origin.y+=hip*size
    if(start){
      unwind.copy(orientation).conjugate()
      // Move the pelvis toward its old location as the old pose blends in.
      offset.lerpVectors(start.points[0],start.points[6],.5).multiplyScalar(size).add(a.p)
      origin.lerp(offset,weight)
    }

    for(const hand of sides){
      const open=hand===side
      const x=hand*.092
      // Fold the knees first, then let the feet slide. Constrain the knee
      // to the circle midway between hip and ankle, pointing outwards as
      // the body reaches the floor. Both links keep their original length.
      const foot=.084+air*(open?.19:.09)
      joint.set(x,0,0)
      const dx=hand*spread*(open?.081+.074*variant:.156)
      const reach=Math.sqrt(Math.max(0,.85**2-dx*dx-(foot-hip)**2))
      ankle.set(x+dx,foot-hip,-sign*Math.min(reach,fall*(open?.69+.07*variant:.821)))
      if(near){
        const axis=delta.subVectors(ankle,joint)
        const offset=Math.sqrt(Math.max(0,.425**2-axis.lengthSq()*.25))
        const pole=middle.set(hand*(.23+spread*.41),prone?.07*spread:.67*spread,1-spread*.92)
        pole.addScaledVector(axis,-pole.dot(axis)/axis.lengthSq()).setLength(offset)
        knee.lerpVectors(joint,ankle,.5).add(pole)
        if(start){
          localC.subVectors(a.p,origin).multiplyScalar(1/size).applyQuaternion(unwind)
          start.blend(hand<0?0:6,joint,knee,ankle,weight)
        }
        this.bone(joint,knee,.176,style.pants,'trouser')
        this.bone(knee,ankle,.14,style.pants,'trouser')
        const boot=this.piece(ankle.x,ankle.y,ankle.z+.04*(1-spread),.125,.134,.247,
          style.shoe,detailed?'boot':'box')
        boot.q.multiply(twist.setFromAxisAngle(UP,hand*spread*1.12))
        if(detailed)this.piece(knee.x,knee.y,knee.z,.147,.152,.162,style.pants,'ball')
      }else this.bone(joint,ankle,.146,style.pants)

      // Arms lag the torso, then spread asymmetrically on contact.
      const swing=smooth(t*.92+.08)+air*.2
      const clearance=air*(open?.17:.09)
      joint.set(hand*style.width*.46,.446*c,.446*s)
      const a1=(open?2.05+.5*variant:.44+.64*variant)*spread
      const a2=(open?2.72+.57*variant:1.87-.94*variant)*spread
      const dy=Math.max(.083+clearance-hip-joint.y,-.293+.235*swing)
      const dz=Math.sqrt(Math.max(0,.302**2-dy*dy))
      elbow.set(joint.x+hand*dz*Math.sin(a1),joint.y+dy,joint.z-sign*dz*Math.cos(a1))
      const h=Math.max(.061+clearance-hip-elbow.y,-.282+.259*swing)
      const d=Math.sqrt(Math.max(0,.292**2-h*h))
      wrist.set(elbow.x+hand*d*Math.sin(a2),elbow.y+h,elbow.z-sign*d*Math.cos(a2))
      if(near){
        if(start){
          localC.subVectors(a.p,origin).multiplyScalar(1/size).applyQuaternion(unwind)
          start.blend(hand<0?3:9,joint,elbow,wrist,weight)
        }
        this.bone(joint,elbow,.139,style.coat,'sleeve')
        this.bone(elbow,wrist,.114,civilian&&style.short?style.skin:style.coat,'sleeve')
        const end=delta.subVectors(elbow,wrist).normalize(), extra=.047*(1-weight)
        const palm=this.piece(wrist.x-end.x*extra,Math.max((detailed?.067:.084)-hip,wrist.y-end.y*extra),wrist.z-end.z*extra,
          .094,.151,.099,civilian?style.skin:BLACK,detailed?'hand':'box')
        palm.q.multiply(twist.setFromUnitVectors(UP,end))
        if(detailed)this.piece(elbow.x,elbow.y,elbow.z,.119,.122,.123,style.coat,'ball')
      }else this.bone(joint,wrist,.108,style.coat)
    }

    orientation.multiply(twist.setFromAxisAngle(horizontal,pitch))
    if(start)orientation.slerp(start.coat,weight)
    this.fallenOutfit(a,near,side,prone,spread,weight)
  }
  struckBone(a,b,width,color,shape){
    this.segment(a.p,b.p,width*this.size,color,this.detailed?shape:'rod')
  }
  // The contact solver owns all these positions in world space. Keep the
  // same skeleton at every detail level, including during cleanup.
  struck(a,near){
    const {style,impactBody:b}=a
    const civilian=(a.occupation??a.role)==='civilian'
    const detailed=this.detailed,size=this.size
    const spread=smooth((b.time-.145)*2.1)
    for(const l of b.limbs){
      const {hip,knee,ankle,shoulder,elbow,wrist,side}=l
      if(!near){
        this.struckBone(hip,ankle,.146,style.pants)
        this.struckBone(shoulder,wrist,.108,style.coat)
        continue
      }
      this.struckBone(hip,knee,.176,style.pants,'trouser')
      this.struckBone(knee,ankle,.14,style.pants,'trouser')
      this.struckBone(shoulder,elbow,.139,style.coat,'sleeve')
      this.struckBone(elbow,wrist,.114,civilian&&style.short?style.skin:style.coat,'sleeve')
      if(detailed){
        this.add(localA.copy(knee.p),.147*size,.157*size,.165*size,style.pants,'ball')
        this.add(localA.copy(elbow.p),.124*size,.121*size,.122*size,style.coat,'ball')
        this.add(localA.copy(shoulder.p),.139*size,.142*size,.145*size,style.coat,'ball')
      }
      const toe=b.yaw+side*spread*.93,roll=side*spread*1.17
      localA.copy(ankle.p)
      localA.x+=Math.sin(toe)*.045*size
      localA.z+=Math.cos(toe)*.045*size
      localA.y+=(.072*Math.cos(roll)+.062*Math.abs(Math.sin(roll))-.075)*size
      limb.setFromAxisAngle(UP,toe).multiply(twist.setFromAxisAngle(shoeAxis,roll))
      this.add(localA,.124*size,.131*size,.251*size,style.shoe,detailed?'boot':'box',0,limb)
      if(detailed){
        localB.set(0,-.061*size,0).applyQuaternion(limb).add(localA)
        this.add(localB,.12*size,.022*size,.252*size,BLACK,'drum',0,limb)
      }
      delta.subVectors(elbow.p,wrist.p).normalize()
      this.add(localA.copy(wrist.p),.094*size,.138*size,.099*size,civilian?style.skin:BLACK,
        detailed?'hand':'box',0,limb.setFromUnitVectors(UP,delta))
    }
    // Reconstruct the chest frame without an Euler singularity during a
    // side fall. The shoulder line captures twist around the spine.
    orientation.setFromUnitVectors(UP,b.up)
    delta.copy(horizontal).applyQuaternion(orientation)
    const turn=Math.atan2(localA.crossVectors(delta,b.right).dot(b.up),delta.dot(b.right))
    orientation.premultiply(twist.setFromAxisAngle(b.up,turn))
    origin.copy(b.hips)
    this.fallenOutfit(a,near,b.side,b.forward.y<0,spread)
  }
  fallenOutfit(a,near,side,prone,spread,weight=0){
    const {style,impactBody:b}=a
    const role=a.occupation??a.role,look=profile(style)
    const detailed=this.detailed,size=this.size
    const civilian=role==='civilian',fire=role==='engine',military=role==='apc'
    const round=detailed?'ball':near?'midFigure':'box'
    const uniform=detailed?'trim':'box'
    if(near)this.piece(0,.021,0,.359,.271,.243,style.pants,detailed?'ball':'box')
    this.piece(0,.272,.009,style.width*1.08*(civilian?look.fit:1),.531,.267,style.coat,detailed?'coat':round)
    if(near){
      if(b){
        localA.copy(b.shoulders)
        localB.copy(b.head.p)
        this.segment(localA,localB,.12*size,style.skin,'rod')
      }else this.piece(0,.556,0,.126,.138,.119,style.skin,'rod')
      if(!civilian){
        this.piece(0,.121,0,.39,.079,.282,BLACK,uniform)
        if(fire)this.piece(0,.221,0,.436,.059,.284,STRIPE,uniform)
        else{
          this.piece(0,.334,.094,.36,.321,.112,military?0x505237:0x23282d,uniform)
          if(detailed&&(b||!prone))this.piece(.095,.396,.154,.049,.063,.016,military?STRIPE:0xccaf6c,'box',MAT.METAL)
        }
      }else if(detailed&&(b||!prone)&&style.suit&&!style.bag){
        this.piece(0,.379,.131,.104,.211,.024,0xcacdd2)
        this.piece(0,.359,.147,.038,.245,.023,0x623633)
      }
      if((b||prone)&&(fire||civilian&&style.bag))
        this.piece(0,.302,-.161,fire?.18:.297,.355,.151,fire?chrome:style.bag,fire?'drum':'box')
      if(b&&civilian&&style.bag&&detailed)for(const s of sides)
        this.piece(.136*s,.32,.129,.033,.315,.038,style.bag)
    }

    // Rest the cheek to one side. Headwear follows the same joint.
    if(b){
      origin.copy(b.head.p)
      delta.subVectors(b.head.p,b.shoulders).normalize()
      orientation.premultiply(twist.setFromUnitVectors(b.up,delta))
    }else{
      origin.add(localC.set(0,.702,(detailed?.017:.005)*(prone?1:-1)).applyQuaternion(orientation).multiplyScalar(size))
      if(weight)origin.lerp(localC.subVectors(a.fallPose.head.p,a.fallPose.root).add(a.p),weight)
    }
    const cheek=b ? .91-.27*b.forward.y : prone ? 1.18 : .64
    if(detailed)orientation.multiply(twist.setFromAxisAngle(UP,side*spread*cheek))
    if(b&&b.time<.173)orientation.slerp(b.gaze,1-smooth(b.time/.173))
    if(weight)orientation.slerp(a.fallPose.gaze,weight)
    this.head(style,civilian,near,look)
    if(!civilian){
      const cap=fire?0xe1b22c:military?0x5a5e41:0x192331
      this.piece(0,.081,0,.24,.155,.249,cap,round)
      if(detailed)this.piece(0,.034,.045,.237,.03,.19,cap,'drum')
    }
    if(detailed){
      this.piece(0,-.011,.111,.029,.054,.027,style.skin,'ball')
      for(const x of sides)this.piece(.038*x,.01,.101,.031,.005,.01,style.hair)
      if(b){
        for(const x of sides)this.piece(.092*x*look.face,-.006,-.006,.034,.066,.043,style.skin,'ball')
        this.piece(0,-.057,.106,.051,.007,.013,0x794b40,'ball')
        if(!civilian)this.piece(0,.018,.099,.17,.052,.041,BLACK,'trim',MAT.GLASS)
      }
    }
  }
  office(station,lod){
    orientation.setFromAxisAngle(UP,station.yaw)
    origin.copy(station.p)
    this.size=station.size
    for(const item of workstation){
      const n=lod<2?item.parts.length:2
      for(let i=0;i<n;i++)this.piece(...item.parts[i])
    }
  }
  draw(a,lod,pose=a,sample=null){
    if(a.dead){
      const start=this.parts.length
      this.fallen(a,lod)
      if(a.coverage<1)for(let i=start;i<this.parts.length;i++)this.parts[i].coverage=a.coverage
      return
    }
    const {p,face}=pose
    const {style}=a
    // Crew members keep their uniforms when their role changes on retreat.
    const role=a.occupation??a.role, look=profile(style)
    const fire=role==='engine', civilian=role==='civilian'
    const police=role==='patrol', military=role==='apc'
    const detailed=this.detailed=lod===0, near=lod<2
    const body=detailed?'trim':'box', head=detailed?'ball':near?'midFigure':'box'
    this.size=style.size
    orientation.setFromAxisAngle(UP,Math.atan2(face.x,face.z)+(a.bodyYaw||0))
    origin.copy(p)
    const {stride,run,wound,hurtSide,start,weight,guard,flinch,kneel,limp,squat,shift,
      panic,jump,cycle,seated,hip,lean,neck,faceZ,headY}=stance(a,pose)
    if(shift)origin.addScaledVector(offset.set(shift,0,0).applyQuaternion(orientation),this.size)
    if(start)unwind.copy(orientation).conjugate()
    const coat=style.coat, pants=style.pants
    const thickness=style.width*(civilian?look.fit:1)
    const hem=civilian&&!style.short?(style.suit?.073:look.hem)*(1-seated):0
    const armed=a.role!=='civilian'&&a.aiming
    const skin=style.skin
    const twistZ=.037*stride*Math.cos(cycle)
    this.bodyPart='torso'
    if(near)this.piece(0,hip+.026,0,.363,.276,.254,pants,detailed?'ball':'box')
    if(detailed)this.piece(0,hip+.277-hem*.5,lean*.52,thickness*1.103,.532-.08*squat+hem,.277,coat,'coat',0,lean*1.72)
    else this.piece(0,hip+.274-hem*.5,lean*.52,thickness,.517+hem,.256,coat,head,0,lean*1.6)
    if(start)this.parts.at(-1).q.slerp(start.coat,weight)
    if(sample?.coat)sample.coat.copy(this.parts.at(-1).q)
    if(civilian){
      if(near&&style.bag){
        this.piece(0,hip+.29,lean*.4-.165,.295,.344,.151,style.bag,body,0,lean*1.4)
        if(detailed)for(const s of sides)this.piece(.136*s,hip+.32,lean*.59+.128,.033,.315,.038,style.bag,'box',0,lean*1.4)
      }else if(detailed&&style.suit){
        this.piece(0,neck-.131,lean*.75+.119,.104,.211,.024,0xcacdd2,'box',0,lean*1.6)
        this.piece(0,neck-.157,lean*.75+.138,.038,.245,.023,0x623633,'box',0,lean*1.6)
      }
    }else{
      if(near){
        this.piece(0,hip+.123,.012,.399,.081,.303,BLACK,body)
        if(fire){
          this.piece(0,hip+.212,lean*.33,.436,.059,.298,STRIPE,body,0,lean*1.5)
          this.piece(0,hip+.343,lean*.53-.207,.177,.422,.177,chrome,'drum',MAT.METAL,lean*1.6)
        }else this.piece(0,hip+.335,lean*.56+.068,.361,.321,.171,military?0x505237:0x23282d,body,0,lean*1.51)
      }
      if(detailed){
        this.piece(.095,hip+.394,lean*.61+.162,.049,.063,.016,police?0xccaf6c:STRIPE,'box',MAT.METAL)
        if(military)for(let k=-1;k<=1;k++)this.piece(k*.1,hip+.263,lean*.52+.164,.084,.093,.076,0x656346,body)
      }
    }
    if(near)this.piece(0,neck+.037,faceZ-.019,.121,.133,.123,skin,detailed?'drum':'rod')
    this.bodyPart='head'
    // A single rigid head transform keeps facial features and headwear
    // aligned as the gaze changes, without rotating feet or aim vectors.
    if(near){
      torso.copy(orientation)
      origin.set(shift,headY,faceZ).applyQuaternion(torso).multiplyScalar(this.size).add(p)
      const gaze=a.gaze??(armed?0:Math.sin(cycle*.21+look.part*9)*(panic?.29:.094))
      const nod=armed?-.65*a.aim.y:(a.nod||0)+run*.11+twistZ*.6+.15*guard+.26*kneel+.115*flinch
      orientation.multiply(twist.setFromAxisAngle(UP,gaze))
      orientation.multiply(twist.setFromAxisAngle(horizontal,nod))
      if(start){
        origin.lerp(offset.subVectors(start.head.p,start.root).add(p),weight)
        orientation.slerp(start.gaze,weight)
      }
    }
    if(sample){
      sample.head.p.copy(origin)
      sample.gaze.copy(orientation)
    }
    this.head(style,civilian,near,look,near?0:headY,near?0:faceZ)
    if(!civilian){
      const cap=fire?0xe1b22c:military?0x5a5e41:0x192331
      this.piece(0,(near?0:headY)+.085,near?0:faceZ,.247,.155,.264,cap,head)
      if(near)this.piece(0,.04,fire?-.011:.086,fire?.315:.22,.033,fire?.35:.172,cap,'drum')
      if(detailed)this.piece(0,.018,.099,.17,.052,.041,BLACK,'trim',MAT.GLASS)
    }
    if(detailed){
      this.piece(0,-.011,.116,.029,.054,.027,skin,'ball',0,-.17)
      for(const s of sides)this.piece(s*.092*look.face,-.006,-.006,.034,.066,.043,skin,'ball')
      this.piece(0,-.057,.106,.051,panic?.018:.007+.006*(a.speech||0),.013,0x794b40,'ball')
      if(civilian){
        for(const s of sides){
          this.piece(.037*s*look.face,.011,.099,.028,.014,.011,0xa7a29a,'drum',0,Math.PI*.5)
          this.piece(.036*s*look.face,.011,.107,.012,.008,.011,BLACK,'drum',0,Math.PI*.5)
          this.piece(.039*s*look.face,.029,.099,.035,.007,.011,style.hair)
        }
      }
    }
    if(near){
      origin.copy(p)
      orientation.copy(torso)
      if(shift)origin.addScaledVector(offset.set(shift,0,0).applyQuaternion(orientation),this.size)
    }

    for(const s of sides){
      this.bodyPart='leg'
      const phase=cycle+(s===1?Math.PI:0)
      const footLift=Math.max(0,Math.sin(phase))
      const step=-Math.cos(phase)*stride
      const x=.096*s
      const top=joint.set(x,hip,twistZ*s)
      ankle.set(x+s*squat*.045,.091+footLift*(.13+run*.28)*stride+(jump?.243+.12*s:0),
        step*(.31+.161*run)+squat*.067*s+(jump?.18*s:0)+seated*(.43+.06*s))
      const foot=pose.feet?.[s===1?1:0]
      if(foot){
        ankle.x=foot.side
        ankle.y+=foot.height
        ankle.z=foot.along
      }
      // Plant one shin behind the hips and keep the opposite foot forward.
      // Lift that heel so the rotated boot stays on top of the pavement.
      const rear=s===hurtSide?kneel:0
      if(wound){
        ankle.x-=shift
        ankle.z+=(s===hurtSide?-.47:.18)*kneel
        ankle.y+=rear*.091
        if(s===hurtSide)ankle.y-=limp*footLift*.074
      }
      const tilt=footLift*run*.76+rear*.88
      if(near){
        bend(knee,top,ankle,.437,1)
        if(start){
          localC.set(-shift,0,0)
          start.blend(s<0?0:6,top,knee,ankle,weight)
        }
        if(sample)sample.record(s,true,top,knee,ankle,orientation,origin)
        this.bone(top,knee,.178,pants,'trouser')
        this.bone(knee,ankle,.139,pants,'trouser')
        this.piece(ankle.x,ankle.y-.016,ankle.z+.054,.118,.131,.253,style.shoe,detailed?'boot':body,0,tilt)
        if(detailed){
          this.piece(knee.x,knee.y,knee.z,.147,.157,.165,pants,'ball')
          this.piece(ankle.x,ankle.y-.077,ankle.z+.054,.117,.023,.255,BLACK,'drum',0,tilt)
          if(fire)this.piece(ankle.x,ankle.y+.141,ankle.z,.151,.054,.143,STRIPE,'drum')
        }
      }else this.bone(top,ankle,.145,pants)

      this.bodyPart='arm'
      const shoulder=joint.set(s*thickness*.474,neck-.083,lean-s*twistZ)
      if(armed){
        // Solve both hand positions against the aimed weapon, even when
        // its target is a flying player high above the responder.
        const grab=delta.copy(a.nozzle).addScaledVector(a.aim,s===1?-.118:.068)
        grab.sub(origin).multiplyScalar(1/this.size)
        wrist.set(grab.x*face.z-grab.z*face.x+s*.033,grab.y-(s===1?.069:.034),grab.dot(face))
      }else if(a.phone&&s===1){
        wrist.set(.139,headY-.048,faceZ+.052)
        if(near)this.piece(.117,headY-.017,faceZ+.029,.023,.163,.084,0x15181e)
      }else if(a.talking&&s===-1){
        const speech=a.speech??1
        wrist.set(-.196+.032*speech,neck-.546+speech*(.306+.091*Math.sin(a.gesture*3.1)),
          lean+.113+speech*(.216+.085*Math.sin(a.gesture*2.7)))
      }else if(seated){
        wrist.set(s*.165,neck-.566+.294*seated,lean+.443*seated)
      }else if(jump||(panic&&s===1&&style.guard)){
        wrist.set(s*(jump?.442:.118),headY+(jump?.222:.066),faceZ+.093)
      }else wrist.set(s*(.226+.07*run),neck-.61+run*.278+Math.abs(step)*.087,lean+.058+.19*run-step*(.224+run*.146))
      if(guard&&!armed&&!jump){
        // Cradle an injured arm across the coat. A leg hit shifts weight
        // onto the other thigh, with the free arm out for balance.
        if(wound.bodyPart==='arm'){
          const across=s===hurtSide
          offset.set(hurtSide*(across?-.045:.12),neck-(across?.292:.356),lean+.156)
        }else if(s===hurtSide)offset.set(s*.195,neck-.432,lean+.086)
        else offset.set(s*(.29+.12*flinch-.15*kneel),neck-.487+.18*flinch,lean+.086)
        wrist.lerp(offset,guard)
      }
      if(near){
        bend(elbow,shoulder,wrist,.303,-1)
        elbow.x+=s*.039
        if(start){
          localC.set(-shift,0,0)
          start.blend(s<0?3:9,shoulder,elbow,wrist,weight)
        }
        if(sample)sample.record(s,false,shoulder,elbow,wrist,orientation,origin)
        this.bone(shoulder,elbow,.139,coat,'sleeve')
        this.bone(elbow,wrist,.113,civilian&&style.short?skin:coat,'sleeve')
        const glove=civilian?skin:BLACK
        const palm=this.piece(wrist.x,wrist.y,wrist.z,.083,.124,.1,glove,detailed?'hand':'box')
        if(detailed){
          const end=delta.subVectors(elbow,wrist).normalize()
          palm.q.multiply(twist.setFromUnitVectors(UP,end))
          this.piece(wrist.x-.034*s,wrist.y+.019,wrist.z+.018,.035,.068,.04,glove,'ball')
          this.piece(shoulder.x,shoulder.y,shoulder.z,.139,.142,.145,coat,'ball')
          this.piece(elbow.x,elbow.y,elbow.z,.123,.119,.123,coat,'ball')
          if(fire)this.piece(elbow.x,elbow.y,elbow.z,.137,.052,.141,STRIPE,'drum')
        }
      }else this.bone(shoulder,wrist,.105,coat)
    }
    this.bodyPart=null
    if(armed){
      const barrel=localA.copy(a.nozzle).addScaledVector(a.aim,fire?.19:.45)
      const stock=localB.copy(a.nozzle).addScaledVector(a.aim,fire?-.12:-.33)
      this.segment(stock,barrel,fire?.097:.054,fire?chrome:gunmetal)
      if(!fire){
        this.segment(stock,a.nozzle,.108,gunmetal,'box')
        localC.copy(a.nozzle).addScaledVector(UP,-.15)
        this.segment(localC,a.nozzle,.058,BLACK,'box')
        if(detailed){
          localC.copy(a.nozzle).addScaledVector(a.aim,.227)
          this.segment(a.nozzle,localC,.083,BLACK,'drum')
          localC.copy(barrel).addScaledVector(a.aim,-.074)
          this.segment(localC,barrel,.064,0x3c4041,'drum')
          localA.copy(a.nozzle).addScaledVector(UP,.081)
          localB.copy(localA).addScaledVector(a.aim,-.113)
          this.segment(localA,localB,.046,0x3f4544,'drum')
        }
      }
    }
  }
  hose(person){
    const {unit,nozzle}=person
    const a=localA.copy(unit.p)
    a.y=.77
    for(let i=1;i<=7;i++){
      const f=i/7, bend=Math.sin(Math.PI*f)
      const b=localB.lerpVectors(unit.p,nozzle,f)
      b.y=Math.max(.079,b.y-bend*2.7)
      b.x+=Math.sin(f*7)*.51
      b.z+=Math.cos(f*9)*.39
      if(i===7)b.copy(nozzle)
      this.segment(a,b,.068,0x923321)
      a.copy(b)
    }
  }
}
