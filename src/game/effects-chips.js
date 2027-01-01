import {vec,rot,quat,rand,clamp,pick,seeded,TAU,UP,FORWARD,MAT,CYAN} from './common.js'
import {NATURE,onLand,WATER} from './world.js'
import {inCountry,normalUnder} from './terrain-contact.js'
import {SMOKE,GLOW,FLARE,DUST,STONE,GLASS,DOWN,signed,scatter,chipLimit,probeLimit} from './effects-kinds.js'
import {SHARD,shardShare} from './effects-shards.js'
import {PANES,CLADDING} from './effects-shapes.js'
import {pullTowards} from './effects-sprites.js'

const temp=vec(),next=vec(),spin=quat(),half=vec(),point=vec(),speedNow=vec()
const HOT=[0xff7725,0xffd69a,0xffa137]
const isLight=kind=>kind==='spark'||kind==='ion'||kind==='ember'||kind==='water'

// What each spray adds on the graphics card: fragment kind, pieces for each
// one asked for, size range, life range and colours.
const swarm={
  stone:[SHARD.STONE,3.2,[.05,.46],[14,46],STONE],
  glass:[SHARD.GLASS,4.2,[.05,.36],[9,30],GLASS],
  spark:[SHARD.SPARK,3.4,[.008,.026],[.35,1.5],HOT],
  slag:[SHARD.SPARK,5,[.012,.034],[.6,1.9],HOT],
  ember:[SHARD.EMBER,2,[.008,.022],[1.4,3.8],HOT],
  ion:[SHARD.ION,1.5,[.012,.03],[.3,.9],[CYAN]],
  water:[SHARD.WATER,4,[.014,.05],[.6,1.6],[0xb3d1db]]
}

// Small fragments near the player are integrated here: they collide, slide,
// scar walls and make a sound. Every spray also launches a larger swarm
// that costs nothing after its first moment. `look` gives them other colours
// and a share of their size: {colors,scale}.
export function spray(fx,kind,p,count,spread,speed,normal=null,look=null){
  const glass=kind==='glass',spark=isLight(kind)
  const speedBias=kind==='ember'?1.3:.24,quality=fx.quality
  const distance=Math.sqrt(p.distanceToSquared(fx.eye)),far=distance>62+quality*22
  if(!fx.software){
    const [type,more,full,life,own]=swarm[kind],size=look?full.map(v=>v*look.scale):full,colors=look?.colors??own
    const n=Math.min(700,Math.ceil(count*more*(.4+quality*.3)*shardShare(distance,quality)))
    fx.shards.burst(type,p,n,{spread,speed:speed*1.12,normal,up:speedBias,size,life,colors,time:fx.time,craters:fx.craters})
    // Lights without weight have nothing to hit nearby. The swarm carries
    // nearly all of them.
    count*=spark?.16:.6
  }
  const fraction=(.48+quality*.26)*(far?.39:1)
  count=Math.min(Math.ceil(count*fraction),chipLimit[quality]*.54-fx.spawned)
  for(let i=0;i<count;i++){
    const v=scatter()
    if(normal)v.addScaledVector(normal,rand(.65,1.27))
    v.y+=speedBias
    v.normalize()
    const pos=p.clone().addScaledVector(v,spread*Math.random())
    v.multiplyScalar(speed*rand(.29,1.21))
    const size=(spark?rand(.016,.052):glass?rand(.053,.36):rand(.065,.48))*(look?.scale??1)
    const color=look?pick(look.colors):kind==='water'?0xb3d1db:kind==='ion'?CYAN:spark?pick(HOT):glass?pick(GLASS):pick(STONE)
    pos.y=Math.max((onLand(pos.x,pos.z)?fx.street(pos):WATER)+.04,pos.y)
    fx.chips.push({
      p:pos,v,s:vec(size,size*rand(.41,1.82),size*(glass?.071:rand(.46,.93))),spark,glass,hot:kind==='slag',kind,color,heavy:false,
      life:kind==='water'?.174:spark?rand(.27,.98):rand(2.84,5.63),age:0,bounces:0,shape:glass?PANES[i%PANES.length]:null,mat:null,sleeping:false,slide:null,scuffed:false,
      checked:pos.clone(),q:rot(rand(-3,3),rand(-3,3)),axis:scatter(),spin:rand(2,17),trail:0
    })
    fx.spawned++
  }
}
export function trimChips(fx){
  const over=fx.chips.length-chipLimit[fx.quality]
  if(over>0)fx.chips.splice(0,over)
}

// Dust settles on everything that comes out of a collapse.
const DUSTY=[166,156,142]
const dusted=(color,share)=>[16,8,0].reduce((sum,bit,i)=>sum|Math.round((color>>bit&255)*(1-share)+DUSTY[i]*share)<<bit,0)
// What one square of a torn facade comes down as: broken panes, a length
// of the frame between them, or a piece of the cladding.
function debris(a,rng){
  const share=rng(),long=Math.max(a.s.x,a.s.y),facade=a.mat>=MAT.FACADE&&a.mat<MAT.ROOF
  if(facade&&share<.45){
    const d=.35+.85*rng()**1.6
    return {shape:PANES[Math.floor(rng()*4)],glass:true,mat:37,color:pick(GLASS),s:vec(d,d*(.6+.9*rng()),.024)}
  }
  if(facade&&share<.68)return {shape:'box',glass:false,mat:MAT.METAL,color:dusted(a.color,.35),
    s:vec(.07+.06*rng(),Math.min(4.2,long)*(.3+.6*rng()),.09+.07*rng())}
  if(facade||a.mat===MAT.METAL){
    const d=.5+1.3*rng()
    return {shape:CLADDING[Math.floor(rng()*2)],glass:false,mat:a.mat===MAT.METAL?MAT.METAL:MAT.WALL,
      color:dusted(facade?pick(STONE):a.color,.4*rng()),s:vec(d,d*(.5+.7*rng()),.07+.12*rng())}
  }
  const s=a.s.clone().clampScalar(.04,5.2).multiplyScalar(.21+rng()*.38)
  return {shape:rng()>.5?'slabA':'slabB',glass:false,mat:MAT.WALL,color:dusted(a.color,.25*rng()),s}
}
// Sample the measured positions of torn surfaces. A piece starts in the
// orientation of its wall, then follows a ballistic path using the same
// collision probe and budgets as glass from the player's shots. It leaves
// at the speed of the section or faster, so it falls out of the dust.
export function breakSurface(fx,group,velocity){
  const quality=fx.quality
  if(group.p.distanceToSquared(fx.eye)>(132+35*quality)**2)return
  const rng=fx.silt
  const faces=group.parts.filter(a=>!a.detail&&!a.cosmetic&&a.s.length()>1.9&&a.mat!==MAT.GLOW&&a.mat!==MAT.SIGN)
  const amount=Math.min(faces.length,4+quality*6,Math.floor(chipLimit[quality]*.8-fx.spawned))
  for(let i=0;i<amount;i++){
    const a=faces[Math.floor((i+rng())*faces.length/amount)],piece=debris(a,rng)
    const p=a.p.clone().applyQuaternion(group.q).add(group.p)
    const v=velocity.clone().multiplyScalar(.9+rng()*.3)
    v.add(point.set((rng()-.5)*8,-2-rng()*6,(rng()-.5)*8))
    v.y=Math.min(v.y,-1.5)
    fx.chips.push({
      p,v,...piece,spark:false,hot:false,heavy:true,kind:piece.glass?'glass':'stone',life:7+rng()*5,age:0,bounces:0,
      sleeping:false,slide:null,scuffed:false,checked:p.clone(),q:group.q.clone().multiply(a.q),
      axis:vec(rng()-.5,rng()-.5,rng()-.5).normalize(),spin:1.9+rng()*5.2,trail:0
    })
    fx.spawned++
    if(!fx.software)shedPane(fx,p,v,a,piece.glass)
  }
  return amount
}
// The torn edge of one panel: crumbs of the same material and colour.
const crumbs={spread:1.2,speed:5.5,up:.1,size:[.03,.26],life:[16,50],colors:[0],time:0,craters:null,drift:null,normal:null}
function shedPane(fx,p,v,a,glass){
  crumbs.colors[0]=glass?GLASS[Math.floor(fx.silt()*GLASS.length)]:a.color
  crumbs.time=fx.time
  crumbs.craters=fx.craters
  crumbs.drift=speedNow.copy(v).multiplyScalar(.8)
  fx.shards.burst(glass?SHARD.GLASS:a.mat===MAT.METAL?SHARD.METAL:SHARD.STONE,p,4+fx.quality*(glass?7:5),crumbs)
}

// Non-rigid chips leave surface pitting and radial cracks on the exact
// surviving panel. Large, load-bearing fragments are handled in Arena.
export function chipWall(fx,a,hit){
  if(a.spark||a.scuffed||hit.fitting||!hit.tile?.alive||!hit.row||hit.obj?.kind!=='tower')return
  const speed=-hit.normal.dot(a.v)
  if(speed<4.2||a.s.x*speed<1.46||Math.abs(hit.normal.y)>.83)return
  const n=hit.normal.clone().normalize(),m=hit.part?.mat
  const glass=m===MAT.GLASS||m>=MAT.FACADE&&m<MAT.ROOF
  const radius=clamp(Math.cbrt(a.s.x*a.s.y*a.s.z)*Math.sqrt(speed)*.53,.08,.82)
  const center=hit.p.clone().addScaledVector(n,.013)
  const q=quat().setFromUnitVectors(FORWARD,n)
  const rng=seeded(Math.imul(211,Math.round(center.y*709))+Math.round(center.z*157))
  const lines=[]
  for(let i=0;i<(glass?6:3);i++){
    const angle=(i+rng()*.7)*TAU/(glass?6:3)
    const end=vec(Math.cos(angle),Math.sin(angle),0).applyQuaternion(q)
    lines.push(end.multiplyScalar(radius*(.46+.47*rng())).add(center))
  }
  a.scuffed=true
  if(fx.spalls.length>=128)fx.spalls.shift()
  fx.spalls.push({center,q,glass,lines,radius,b:hit.obj,tile:hit.tile,row:hit.row})
}

export function collide(fx,a,normal){
  const speed=-a.v.dot(normal)
  if(speed<=0)return
  const restitution=a.spark?.34:a.glass?.16:.29
  a.v.addScaledVector(normal,speed*(1+restitution)).multiplyScalar(a.glass?.68:.82)
  a.checked.copy(a.p)
  a.spin*=-.61
  if(!a.spark&&a.bounces===0&&speed>5.5){
    const power=Math.min(8,speed*a.s.x)
    if(fx.contacts.length<10)fx.contacts.push({kind:a.glass?'tinkle':'clack',p:a.p.clone(),power,time:fx.time})
    if(!a.glass&&power>3.7)fx.puff(a.p,next.copy(normal).multiplyScalar(1.2),rand(1.1,2.6),.84,pick(DUST),SMOKE,.42)
  }
  a.bounces++
  if(normal.y>.68&&(speed<1.6||a.bounces>(a.glass?2:4))){
    a.v.addScaledVector(normal,-a.v.dot(normal))
    if(!a.spark&&a.v.lengthSq()>.38){
      a.slide={normal:normal.clone(),speed:a.v.length(),probe:0}
      if(a.glass)a.q.setFromUnitVectors(FORWARD,normal)
      return
    }
    a.sleeping=true
    a.v.set(0,0,0)
    a.life=Math.min(a.age+(a.spark?.06:a.heavy?rand(3,7):rand(.8,2)),a.life)
    if(a.glass)a.q.setFromUnitVectors(FORWARD,normal)
  }
}

function slideChip(fx,a,dt,arena,probe,radius){
  const s=a.slide
  s.speed=Math.max(0,s.speed-dt*(a.glass?4.8:8.7))
  a.v.setLength(s.speed)
  a.p.addScaledVector(a.v,dt)
  if(!a.glass)a.q.multiply(spin.setFromAxisAngle(a.axis,a.spin*dt))
  a.spin*=Math.exp(-dt*5.2)
  if(probe&&arena.physics?.ray){
    // Spend the normal particle ray budget, alternating a forward
    // sweep and a support check so chips can go off a ledge.
    if((a.p.y>radius+.035||a.p.z<NATURE.bottom||fx.craters?.maskAt(a.p.x,a.p.z))&&++s.probe%2===0){
      const support=arena.physics.ray(temp.copy(a.p).addScaledVector(UP,.035),DOWN,radius+.18,null,true)
      if(!support||support.normal.y<.68)a.slide=null
      else a.p.y=support.p.y+radius+.006
    }else{
      const d=temp.subVectors(a.p,a.checked),len=d.length()
      const hit=len>.005&&arena.physics.ray(a.checked,d.multiplyScalar(1/len),len,null,true)
      if(hit&&a.v.dot(hit.normal)<-.25){
        a.slide=null
        a.p.copy(hit.p).addScaledVector(hit.normal,radius+.006)
        chipWall(fx,a,hit)
        collide(fx,a,hit.normal)
      }
      a.checked.copy(a.p)
    }
  }
  if(s.speed<.18&&a.slide){a.slide=null;a.sleeping=true;a.v.set(0,0,0)}
}

export function moveChip(fx,a,dt,arena,gravity,probe){
  if(arena.wells.length)pullTowards(a,arena.wells,dt,true)
  if(a.sleeping)return
  const radius=a.spark?.015:a.s.x*(a.glass?.074:.36)
  if(a.slide)return slideChip(fx,a,dt,arena,probe,radius)
  a.v.y+=dt*(a.kind==='ion'?-2:a.kind==='ember'?-6:gravity)
  a.v.multiplyScalar(1/(1+dt*(a.spark?1.18:a.glass&&!a.heavy?.57:.092)))
  a.p.addScaledVector(a.v,dt)
  if(!a.spark)a.q.multiply(spin.setFromAxisAngle(a.axis,a.spin*dt))
  if(probe&&arena.physics?.ray&&a.p.distanceToSquared(fx.eye)<(61+33*fx.quality)**2){
    const d=temp.subVectors(a.p,a.checked),len=d.length()
    if(len>.028){
      const hit=arena.physics.ray(a.checked,d.multiplyScalar(1/len),len,null,true)
      if(hit&&hit.dist>.002&&hit.normal.dot(a.v)<0){
        chipWall(fx,a,hit)
        a.p.copy(hit.p).addScaledVector(hit.normal,radius+.007)
        collide(fx,a,hit.normal)
      }
      a.checked.copy(a.p)
    }
  }
  if(a.p.z<NATURE.bottom&&inCountry(a.p.x,a.p.z))landOnSlope(fx,a,radius)
  else if(a.p.y<radius+1&&a.v.y<0){
    if(onLand(a.p.x,a.p.z)){
      const floor=fx.street(a.p)+radius
      if(a.p.y<floor){
        a.p.y=floor
        collide(fx,a,UP)
      }
    }else if(a.p.y<=WATER+radius*.42)a.age=a.life
  }
  if(a.hot&&a.age<1.5&&(a.trail-=dt)<=0)smoulder(fx,a)
}
// A hillside turns it aside, and what has come to rest on one stays there.
const slope=vec()
function landOnSlope(fx,a,radius){
  const floor=fx.street(a.p)
  if(floor<WATER){
    if(a.p.y<=WATER+radius*.42)a.age=a.life
    return
  }
  if(a.p.y>=floor+radius)return
  a.p.y=floor+radius
  collide(fx,a,normalUnder(a.p.x,a.p.z,slope,undefined,fx))
}
// A burning fragment draws its arc in fire and smoke behind it.
function smoulder(fx,a){
  a.trail=clamp(.8/Math.max(1,a.v.length()),.02,.06)*rand(.6,1.4)
  const s=fx.puff(a.p,next.set(signed()*.8,1.1,signed()*.8),rand(1.7,3.1),rand(.9,1.7),0x4a443e,SMOKE,.6*(1-a.age/1.5))
  if(!s)return
  s.swell=14
  s.burn=.12
  s.rise=2
  s.heat=Math.max(0,1-a.age*1.3)
}

export function moveChips(fx,dt,arena){
  const list=fx.chips,count=list.length,gravity=arena.physics?.scene?.gravity?.y??-9.81
  const probes=Math.min(probeLimit[fx.quality],count)
  let n=0
  for(let i=0;i<count;i++){
    const a=list[i]
    a.age+=dt
    if(a.age>=a.life)continue
    moveChip(fx,a,dt,arena,gravity,(i-fx.probe+count)%count<probes)
    list[n++]=a
  }
  list.length=n
  fx.probe=(fx.probe+probes)%Math.max(1,n)
}

export function drawSpalls(fx,eye,forward){
  let n=0
  for(const mark of fx.spalls){
    const {center,q,glass,lines,radius,b,tile,row}=mark
    if(!tile.alive||b.rows[row.f]!==row)continue
    fx.spalls[n++]=mark
    const d=temp.subVectors(center,eye).dot(forward)
    if(d<.07||d>radius*286||d>108)continue
    const size=glass?.48:.93
    fx.opaque.add('rock',center,half.set(radius*size,radius*size*.73,.018),q,glass?0x18202a:0x4a4240,MAT.WALL)
    for(const to of lines)fx.beam(fx.opaque,center,to,Math.min(.039,radius*(glass?.045:.09)),glass?0xabc4cd:0x63554a,1,MAT.WALL)
  }
  fx.spalls.length=n
}

export function drawChips(fx,view,camera){
  const {forward,right,up,tanX,tanY,sun}=camera,quality=fx.quality
  for(const a of fx.chips){
    const to=temp.subVectors(a.p,view.eye),z=to.dot(forward)
    if(z<.09||z>96+quality*60||Math.abs(to.dot(right))>z*tanX+1||Math.abs(to.dot(up))>z*tanY+1)continue
    const left=1-a.age/a.life
    if(a.spark){
      const power=Math.min(1,left*1.54)*(a.kind==='water'?.38:1),width=Math.max(a.s.x,z*.00094)
      fx.beam(fx.glow,a.p,next.copy(a.p).addScaledVector(a.v,-(a.kind==='ion'?.044:.022)),width,a.color,power)
      if(fx.software&&z<34+quality*32)fx.billboard(fx.glow,a.p,width*6.9,a.color,GLOW,.43*power)
      continue
    }
    const s=half.copy(a.s).multiplyScalar(Math.min(1,left*13))
    if(z>Math.max(s.x,s.y)*(210+230*quality))continue
    const shape=fx.software&&a.glass?'glass':z>Math.max(s.x,s.y)*(91+68*quality)?'box':a.shape||(a.glass?'glass':'rock')
    if(a.glass)fx.alpha.add(shape,a.p,s,a.q,a.color,37,0,clamp((z-.13)*1.62,0,1))
    else fx.opaque.add(shape,a.p,s,a.q,a.color,a.mat??MAT.CONCRETE)
    if(a.glass&&fx.software){
      const mirror=to.normalize().negate().add(sun).normalize()
      const reflect=Math.abs(next.copy(FORWARD).applyQuaternion(a.q).dot(mirror))
      if(reflect>.967)fx.billboard(fx.glow,a.p,Math.min(s.x*4,z*.115),0xfffcf4,FLARE,(reflect-.967)*19,.07,.45)
    }
    if(a.hot&&a.age<.86)fx.billboard(fx.glow,a.p,fx.software?1.73:.3+s.x*1.8,0xff7718,GLOW,.69*(1-a.age/.86),0,1,0,0,4)
  }
}
