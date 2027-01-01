import {MAT,TAU,quat,rand,vec} from './common.js'
import {SMOKE} from './effects-kinds.js'
import {KIND_NAMES,LOOK,SPLINTERS,barkColor,boughParts,stemOf} from './forest-models.js'
import {LOGS} from './forest-pieces.js'

// What comes loose when a tree of the forest breaks and when its crown hits the
// ground: splinters at the stump, twigs that sail down, needles and snow in the air.
// The tree itself is drawn by forest-view.js and falls in forest-fall.js.
const MOST=90,SHARE=[.3,.65,1]   // twigs and splinters at one time, and how many of them by detail
const SIGHT=110,CUE=150          // metres within which they are drawn, and made
const LIE=[6,15],MELT=.7         // seconds on the ground, and the last of them
const WEIGHT=-9.81,FLUTTER=1.9,HEAVY=.25
const NEEDLES={spruce:0x4a5a38,pine:0x66704c,larch:0xa39a4c,birch:0x8d8f45,beech:0x8a8440,dead:0x8a7a62}
const SNOWY=0xe9eef4,SOOTY=0x2b2826
const SPLINTER=SPLINTERS.map(shape=>({shape,mat:MAT.BARK,param:0,coverage:1}))

const loose=Array.from({length:MOST},()=>({left:0,life:0,part:null,color:0,size:1,drag:1,spin:0,lies:false,p:vec(),v:vec(),s:vec(),q:quat(),axis:vec()}))
const recent=Array.from({length:8},()=>({kind:0,look:0,snow:0,x:1e9,z:1e9}))
const hits=[],at=vec(),flow=vec(),turn=quat(),flat=quat(),side=vec()
let next=0,seen=0,last=0
let wood=null                    // whose logs are counted. Weak, so that an old city can go

// The twigs of a kind, made once.
const twigs=new Map()
function twig(kind,look,variant){
  const key=(kind*3+look)*8+variant
  let part=twigs.get(key)
  if(!part)twigs.set(key,part=boughParts(KIND_NAMES[kind],look,variant,true)[0])
  return part
}
function throwOne(part,color,p,v,wide,long,drag){
  const a=loose[next]
  next=(next+1)%MOST
  a.part=part;a.color=color;a.drag=drag;a.lies=false
  a.life=a.left=rand(...LIE)+3
  a.p.copy(p);a.v.copy(v);a.s.set(wide,long,wide)
  a.axis.set(rand(-1,1),rand(-.4,.4),rand(-1,1)).normalize()
  a.spin=rand(-7,7)
  a.q.setFromAxisAngle(a.axis,rand(0,TAU))
}
// Needles, leaves, or the snow that lay on them.
function shaken(fx,{kind,look,snow},p,size){
  const color=look===2?SOOTY:snow>1?SNOWY:NEEDLES[KIND_NAMES[kind]]
  fx.puff(at.set(p.x+rand(-1,1)*size,p.y+rand(0,1)*size*.6,p.z+rand(-1,1)*size),flow.set(rand(-.9,.9),rand(-.3,.7),rand(-.9,.9)),
    size*rand(.7,1.3),rand(1.4,3.2),color,SMOKE,snow>1?.34:.15)
}
// Tree i broke at a share of its height.
function snapped(fx,forest,i){
  const {trees,pieces}=forest,kind=trees.kind[i],name=KIND_NAMES[kind],high=trees.size[i],look=forest.look(i)
  const share=pieces.from(i),{r}=stemOf(name,pieces.variant[i],share),thick=r*high
  const note=recent[last=(last+1)%recent.length]
  note.kind=kind;note.look=look;note.snow=pieces.fine[i]*(look?0:1);note.x=trees.x[i];note.z=trees.z[i]
  const foot=at.set(trees.x[i],trees.y[i]+share*high,trees.z[i])
  if(foot.distanceToSquared(fx.eye)>CUE*CUE)return
  const stump=foot.clone(),sawn=pieces.cut[i]>=512,count=Math.ceil((sawn?4:13)*SHARE[fx.quality])
  for(let k=0;k<count;k++){
    const a=rand(0,TAU),long=sawn?rand(.03,.09):rand(.12,.5)*(.6+thick)
    flow.set(Math.cos(a)*rand(.6,4.2),rand(.8,5.4),Math.sin(a)*rand(.6,4.2))
    side.set(stump.x+Math.cos(a)*thick,stump.y+rand(-.1,.3),stump.z+Math.sin(a)*thick)
    const bark=k%4===3
    throwOne(SPLINTER[k%SPLINTER.length],look===2?SOOTY:bark?barkColor[name]:LOOK[name].wood,side,flow,long*rand(.16,.34),long,HEAVY)
  }
  fx.puff(stump,flow.set(0,.5,0),.5+thick*1.6,1.1,look===2?SOOTY:0xcdb48c,SMOKE,.3)
  for(let k=0;k<3;k++)shaken(fx,note,side.set(stump.x,stump.y+high*rand(.2,.7),stump.z),high*.1)
}
// Its crown is down: p is in the middle of it, `dir` points to the top.
function landed(fx,forest,{p,size,dir}){
  if(p.distanceToSquared(fx.eye)>CUE*CUE)return
  let best=null,near=900
  for(const a of recent){
    const d=(a.x-p.x)**2+(a.z-p.z)**2
    if(d<near){near=d;best=a}
  }
  // Torn out with its roots: most likely of the kind that stands around.
  if(!best){
    best=recent[last=(last+1)%recent.length]
    best.x=p.x;best.z=p.z;best.look=0;best.snow=0
    forest.near(p.x,p.z,18,i=>{best.kind=forest.trees.kind[i];best.look=forest.look(i);best.snow=best.look?0:forest.pieces.fine[i]})
  }
  const reach=1.2+size*.85,name=KIND_NAMES[best.kind]
  for(let k=0,count=Math.ceil((5+size*3.4)*SHARE[fx.quality]);k<count;k++){
    const along=rand(-1,1.15)*reach,out=rand(-1,1)*reach*.42
    side.set(p.x+dir.x*along-dir.z*out,p.y+rand(.2,1.4),p.z+dir.z*along+dir.x*out)
    flow.set(rand(-1,1)*2.6-dir.z*Math.sign(out)*1.6,rand(1.2,5.2),rand(-1,1)*2.6+dir.x*Math.sign(out)*1.6)
    const part=twig(best.kind,best.look===1?2:best.look,k%8),long=rand(.22,.62)
    throwOne(part,part.color,side,flow,long,long,FLUTTER)
  }
  for(let k=0,count=2+fx.quality*2;k<count;k++)shaken(fx,best,side.set(p.x+dir.x*reach*rand(-1,1),p.y+.4,p.z+dir.z*reach*rand(-1,1)),.7+size*.24)
  if(name!=='dead')fx.dust(side.copy(p).setY(p.y+.2),Math.min(3.4,.9+size*.35),null,.5)
}
function move(fx,a,dt){
  a.left-=dt
  if(a.lies)return
  a.v.y+=WEIGHT*dt
  a.v.multiplyScalar(1/(1+a.drag*dt*(1+a.v.length()*.12)))
  a.p.addScaledVector(a.v,dt)
  a.q.multiply(turn.setFromAxisAngle(a.axis,a.spin*dt))
  const floor=fx.street(a.p)+.03+a.s.x*.05
  if(a.p.y>floor)return
  a.p.y=floor
  a.lies=true
  a.left=Math.min(a.left,rand(...LIE))
  // It lies on its side, its tip any way.
  a.q.setFromAxisAngle(side.set(0,1,0),rand(0,TAU)).multiply(flat.setFromAxisAngle(side.set(1,0,0),TAU/4+rand(-.12,.12)))
}
function step(fx,dt,arena){
  const {forest}=arena
  if((forest??undefined)!==wood?.deref()){
    wood=forest?new WeakRef(forest):null
    seen=forest?.pieces.logs??0
    hits.length=0
    for(const a of loose)a.left=0
    for(const a of recent)a.x=1e9
  }
  if(!forest)return
  const {pieces}=forest
  while(seen<pieces.logs)snapped(fx,forest,pieces.count+seen++%LOGS)
  while(hits.length)landed(fx,forest,hits.pop())
  for(let k=0;k<MOST;k++)if(loose[k].left>0)move(fx,loose[k],dt)
}
function draw(fx,arena,view){
  if(!arena.forest||fx.software)return
  for(let k=0;k<MOST;k++){
    const a=loose[k]
    if(a.left<=0||a.p.distanceToSquared(view.eye)>SIGHT*SIGHT)continue
    const {shape,mat,param,coverage}=a.part,melt=Math.min(1,a.left/MELT)
    fx.opaque.add(shape,a.p,melt<1?at.copy(a.s).multiplyScalar(melt):a.s,a.q,a.color,mat,param,coverage??1)
  }
}
export const forestEffects={
  cues:{treeFall(fx,p,size,dir){if(hits.length<6)hits.push({p,size,dir:dir??vec(1,0,0)})}},
  step,draw
}
