import {UP,clamp,rand,vec} from './common.js'
import {SMOKE,signed} from './effects-kinds.js'
import {SHARD} from './effects-shards.js'

// Spray of the flood wave: a mist that blows off the crest, water that shoots up
// a wall where the front meets it, and the mud that it leaves on the ground.
const WHITE=0xdfe0da,BROWN=0xa99b84,FOAM=[0xc6c2b4,0xb3ab98,0xd6d3c8]
const FARTHEST=230
const RATE=[.09,.04,.026]   // seconds between two helpings of spray, by quality
const MUD_REACH=130,MUD_ROWS=6
const at=vec(),v=vec()
const state={next:0,row:0,x:0,z:0,done:false,time:0}

// Where the crest is on a line through (x,z) along its way: a few steps towards
// the place that it reaches just now.
function crestOn(field,time,x,z,out){
  let run=0
  for(let i=0;i<4;i++){
    const late=time-field.arrival(x+field.dx*run,z+field.dz*run)-.55
    run+=clamp(late*13,-60,60)
  }
  out.set(x+field.dx*run,0,z+field.dz*run)
  return Math.abs(time-field.arrival(out.x,out.z)-.55)<.35
}
function crestSpray(fx,flood,arena){
  const {field}=flood,eye=arena.viewer??fx.eye,{quality}=fx
  if(Math.abs(flood.front)>FARTHEST+60)return
  const wide=60+quality*45,lane=(rand(-wide,wide)+(rand(0,1)<.5?0:signed()*18))
  const x=eye.x-field.dz*lane-field.dx*clamp(flood.front,-80,FARTHEST),z=eye.z+field.dx*lane-field.dz*clamp(flood.front,-80,FARTHEST)
  if(!crestOn(field,flood.time,x,z,at)||field.inside(at.x,at.z))return
  const d=Math.hypot(at.x-eye.x,at.z-eye.z)
  if(d>FARTHEST)return
  const height=flood.levelAt(at.x,at.z),gain=field.strength(at.x,at.z)
  if(height<2.2)return
  const run=9+4*gain,big=2.1+1.5*gain
  // The lip hangs some metres ahead of the place that was asked for.
  at.x+=field.dx*3.6
  at.z+=field.dz*3.6
  at.y=height+rand(.1,1.5)
  // Off the lip, and rolling along at its foot.
  const lip=fx.puff(at,v.set(field.dx*run+signed()*1.6,rand(1.2,4.2),field.dz*run+signed()*1.6),big*rand(1,1.7),rand(.9,1.7),WHITE,SMOKE,.62)
  if(lip)lip.spray=true
  at.x+=field.dx*4.2
  at.z+=field.dz*4.2
  at.y=rand(.8,1.8)
  const foot=fx.puff(at,v.set(field.dx*(run+2)+signed()*2,rand(.4,2.4),field.dz*(run+2)+signed()*2),big*rand(.9,1.5),rand(.7,1.2),BROWN,SMOKE,.66)
  if(foot)foot.spray=true
  if(d<130&&!fx.software)fx.shards.burst(SHARD.WATER,at.setY(height),16+quality*20,
    {spread:2.6,speed:7,normal:v.set(field.dx,.55,field.dz).normalize(),up:.6,size:[.006,.026],life:[.7,1.7],colors:FOAM,time:fx.time,craters:fx.craters})
}

// A house is hit: a sheet of water goes up its wall.
function wallSpray(fx,p,wide,dir){
  const d=p.distanceTo(fx.eye),{quality}=fx,n=Math.ceil((4+quality*4)*clamp(1.3-d/220,.3,1))
  for(let i=0;i<n;i++){
    const along=rand(-wide,wide)
    at.set(p.x-dir.z*along,rand(1.5,5),p.z+dir.x*along)
    const s=fx.puff(at,v.set(dir.x*rand(.6,3)+signed(),rand(6,13),dir.z*rand(.6,3)+signed()),rand(1.9,3.8),rand(1,1.9),i%3?WHITE:BROWN,SMOKE,.66)
    if(s)s.spray=true
  }
  if(d>150||fx.software)return
  for(let i=0;i<3+quality;i++){
    const along=rand(-wide,wide)
    fx.shards.burst(SHARD.WATER,at.set(p.x-dir.z*along,4,p.z+dir.x*along),34+quality*26,
      {spread:2.4,speed:11,normal:UP,up:1.2,size:[.006,.030],life:[.9,2.1],colors:FOAM,time:fx.time,craters:fx.craters})
  }
}

// Silt settles on the ground around the player while the water runs off. It goes
// into the same map as the dust of a collapse, a few rows at a time, and dries and
// wears off like that.
function layMud(fx,flood,eye){
  if(state.done)return
  const {history}=fx,{size}=history,half=size/2,{field}=flood
  if(!state.row){state.x=Math.round(eye.x);state.z=Math.round(eye.z)}
  for(let n=0;n<MUD_ROWS;n++){
    const dz=state.row++-MUD_REACH,z=state.z+dz,north=z<-349?1:0,j=z+half+600*north
    if(state.row>MUD_REACH*2){state.done=true;break}
    if(j<0||j>=size)continue
    const span=Math.floor(Math.sqrt(MUD_REACH*MUD_REACH-dz*dz))
    for(let dx=-span;dx<span;dx++){
      const x=state.x+dx,i=x+half
      if(i<0||i>=size||field.ashore(x,z)<.5)continue
      const edge=1-(dx*dx+dz*dz)/(MUD_REACH*MUD_REACH)
      const patch=.55+.25*Math.sin(x*.31+Math.sin(z*.17)*2.1)+.2*Math.sin(z*.43-x*.09)
      history.powder(4*(i+j*size)+1+north*size*size*4,150*patch*Math.min(1,edge*3))
    }
  }
  history.version++
}

export const floodEffects={
  cues:{
    floodWarning(){Object.assign(state,{next:0,row:0,done:false})},
    floodHit:(fx,p,size,dir)=>wallSpray(fx,p,size,dir??UP)
  },
  step(fx,dt,arena){
    const {flood}=arena
    if(!flood?.active||!flood.field)return
    state.next-=dt
    if(state.next<=0&&flood.phase!=='draining'){
      state.next=RATE[fx.quality]
      crestSpray(fx,flood,arena)
      crestSpray(fx,flood,arena)
    }
    if(flood.phase==='draining'&&flood.mud>.25)layMud(fx,flood,arena.viewer??fx.eye)
  }
}
