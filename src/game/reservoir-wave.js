import {Euler} from 'three'
import {vec,part,rot,quat,MAT as M} from './common.js'
import {WATER,groundAt} from './world.js'
import {RESERVOIR} from './terrain.js'
import {AREA,CELL,inArea} from './reservoir-field.js'
import {shaped} from './reservoir-models.js'
import {boom} from './reservoir-works.js'

// What the wave meets on its way down the valley: every cell of the map is told once
// that the front has come (reservoir-front.js knows when). Trees go over and their
// trunks swim, fires go out, animals and people run, and what somebody has built there
// takes the blow. What the water carries along is only a picture: logs, planks and
// bushes that ride on the crest, fall behind and lie where it leaves them.
const {left,top,nx,nz}=AREA
const DEEP=.7                   // metres over the ground from which it does all this
const FLOTSAM=104,RIDERS=.62    // things that swim, and the share that stays on the crest
const SPLASHES=70,FISH=26
const LIES=95,STREWN=.17         // metres around the player where branches lie in the mud, and the share of cells that have one
const SURELY=95,LONGEST=170     // seconds: not over before, over in any case
const EMPTY=.05                 // share of the lake that is as good as nothing
const HEARS=60                  // metres ahead of it that animals flee
const BLOW=2.1                  // damage to a member for each metre of water and m/s
const SCARED=['wildlife','livestock','birds','sealife']
const flow=vec(),spot=vec(),turn=quat(),none=[]
const angles=new Euler(0,0,0,'YXZ'),turned=(x,y,z)=>turn.setFromEuler(angles.set(x,y,z))
// A number from 0 to 1 that belongs to a cell.
const chance=(n,k)=>{const a=Math.sin(n*12.9898+k*78.233)*43758.5453;return a-Math.floor(a)}

const wood=0x6d5138,pale=0x9c835f,BARK=M.BARK??M.WOOD,Z90=Math.PI/2
const LOG=[part(0,0,0,.5,8.5,.5,wood,BARK,rot(0,0,Z90),'drum'),part(2.4,.35,.2,.12,1.1,.12,wood,BARK,rot(.5,0,-.6),'rod'),part(-1.1,.3,-.25,.1,.9,.1,wood,BARK,rot(-.7,0,.4),'rod')]
const PLANK=[part(0,0,0,3.8,.12,.42,pale,M.WOOD)]
const STUMP=[part(0,0,0,.42,3.2,.42,0x584331,BARK,rot(0,0,Z90),'drum'),part(1.6,.2,.1,1.5,1.2,1.7,0x35401f,M.PLAIN,rot(.3,.5,0),'rock')]
const BEAMS=[part(0,0,0,4.6,.2,.22,0x7a6246,M.WOOD),part(.6,.12,.5,3.1,.1,.3,pale,M.WOOD,rot(0,.5,.06))]
const FLOATS=[[shaped('damFloat',0xd9701f)],[shaped('damFloat',0xe8e2d2)]],BOOM=4   // the boom before the gates
const KINDS=[LOG,PLANK,STUMP,BEAMS,...FLOATS]
const BRANCH=[part(0,.1,0,.14,3.4,.14,0x4f3d2a,BARK,rot(0,0,Z90+.05),'rod'),part(.6,.22,.4,.08,1.5,.08,0x4f3d2a,BARK,rot(1,0,Z90-.5),'rod'),part(-.7,.2,-.3,.07,1.2,.07,0x4f3d2a,BARK,rot(-.9,0,Z90+.4),'rod')]
const TUFT=[part(0,.16,0,1.1,.5,.9,0x4a4630,M.PLAIN,rot(.2,.4,0),'rock'),part(.5,.1,.3,.1,1.6,.1,0x4f3d2a,BARK,rot(.6,0,1.3),'rod')]
const LITTERS=[BRANCH,TUFT,BRANCH,LOG]
const FISHES=[part(0,0,0,.52,.13,.17,0x77827c,M.METAL,rot(),'ball'),part(-.30,0,0,.16,.02,.2,0x5b6460,M.METAL,rot(0,.78,0))]

export class Wave{
  constructor(reservoir){
    Object.assign(this,{reservoir,field:reservoir.field,front:null,time:0,over:false,looked:0,scared:-9})
    this.ahead=Infinity          // seconds until the front is where the player stands
    this.left=1                  // share of the lake that is still there
    this.splashes=[]             // places where it has just arrived, newest last
    this.things=[]
    this.boom=boom()
    this.fish=[]
    this.built=[]                // members in its way with the time of the blow, the last one first
  }
  begin(front){
    this.front=front
    this.time=0
    // Years of driftwood from the lake and the forms and boards of the walkway go first.
    for(let i=0;i<34;i++)this.add(505+(i*37%52)-26,-1343+(i*13%14),i%4,i%5!==4)
    for(const {x,z,yaw,pale} of this.boom){
      this.add(x,z,BOOM+(pale?1:0))
      Object.assign(this.things.at(-1),{y:this.field.level,yaw,wet:true})
    }
    this.line()
  }
  // Everything built in the valley, in the order in which the front gets there.
  line(){
    const {reservoir,front,built}=this
    for(const s of reservoir.arena.structures?.list??none){
      if(s===reservoir.dam||!inArea(s.p.x,s.p.z))continue
      for(const m of s.members){
        const foot=m.p.y-m.s.y/2,ground=groundAt(m.p.x,m.p.z)
        if(!inArea(m.p.x,m.p.z))continue
        const over=front.mixed(front.crest,m.p.x,m.p.z)-Math.max(foot,ground,WATER)
        if(over<.6)continue
        built.push({m,at:front.mixed(front.arrival,m.p.x,m.p.z)+.45,over:Math.min(over,6)})
      }
    }
    built.sort((a,b)=>b.at-a.at)
  }
  hit(){
    const {built,front,reservoir:{arena}}=this
    while(built.length&&built[built.length-1].at<=front.time){
      const {m,over}=built.pop()
      if(!m.standing)continue
      front.flowAt(m.p.x,m.p.z,flow)
      const speed=flow.length()||8,way=flow.clone().divideScalar(speed)
      arena.structures.strike(m,over*speed*BLOW,m.p.clone().addScaledVector(way,-m.s.x*.3),way)
    }
  }

  // The front has come to this place.
  meet(n){
    const {front,field,reservoir:{arena}}=this,x=left+(n%nx+.5)*CELL,z=top+(Math.floor(n/nx)+.5)*CELL
    const ground=Math.max(field.ground[n],WATER),deep=front.crest[n]-ground,dx=front.wayX[n],dz=front.wayZ[n]
    if(!field.sea[n])field.high[n]=Math.max(field.high[n],deep)
    if(this.splashes.length>=SPLASHES)this.splashes.shift()
    this.splashes.push({x,y:ground+deep,z,dx,dz,at:this.time,size:Math.min(1,deep/8)})
    if(deep<DEEP)return
    arena.wildfire?.douse?.(flow.set(x,ground,z),CELL)
    if(deep>1.2&&!field.sea[n])this.uproot(arena.forest,x,z,dx,dz)
    if(this.time-this.scared<.5)return
    this.scared=this.time
    const at=vec(x+dx*20,ground+deep,z+dz*20)
    for(const name of SCARED)arena[name]?.scare?.(at,HEARS)
    if(arena.crowd?.alarm)this.warn(arena.crowd,at)
  }
  uproot(forest,x,z,dx,dz){
    if(!forest?.near)return
    flow.set(dx,0,dz)
    forest.near(x,z,CELL*.75,i=>{
      if(forest.trees?.state?.[i]>2)return
      forest.fell?.(i,flow)
      if(this.things.length<FLOTSAM&&i%2===0)this.add(x,z,i%4?0:2,i%3>0)
    })
  }
  warn(crowd,p){
    for(const a of crowd.people){
      if(a.dead||a.indoor||a.panic>5)continue
      if(Math.hypot(a.p.x-p.x,a.p.z-p.z)<HEARS*1.6)crowd.alarm(a,p)
    }
  }
  // `rides`: it stays on the crest for a while.
  add(x,z,kind,rides=false){
    const a=this.things.length*2.4,n=this.things.length
    this.things.push({x,y:groundAt(x,z),z,vx:0,vy:0,vz:0,yaw:a,roll:0,spin:.5*Math.sin(a*3.1),kind,wet:false,until:rides&&n*.618%1<RIDERS+.2?this.time+9+n*7.3%24:0,place:.75+n*.37%.8})
  }

  step(dt){
    this.time+=dt
    const eye=this.reservoir.arena.viewer,{field,front}=this
    front.reach(n=>this.meet(n))
    this.hit()
    for(let i=0;i<this.things.length;i++)this.swim(this.things[i],dt)
    this.ahead=eye?front.until(eye.x,eye.z):Infinity
    if((this.looked-=dt)>0)return
    this.looked=1
    this.left=field.left
    // Barns and bales that burn in its way.
    const {farms}=this.reservoir.arena
    if(farms?.fire?.active)farms.fire.quench(this.reservoir.surface)
    this.over=this.time>LONGEST||this.time>SURELY&&this.left<EMPTY
  }
  // With the flow while there is water under it, then it lies where it is.
  swim(o,dt){
    const {field,front}=this,ground=groundAt(o.x,o.z),tau=front.since(o.x,o.z)
    // What the front has not reached lies still, unless the lake has gone from under it.
    if(tau<0&&!o.wet&&o.y<ground+.25)return
    // Out in the channel it swims on the sea when the wave has gone.
    const level=Math.max(field.levelAt(o.x,o.z),WATER)
    o.wet=level-ground>.3
    if(!o.wet){
      o.y+=(ground+.2-o.y)*Math.min(1,dt*6)
      o.vx=o.vz=0
      return
    }
    field.flowAt(o.x,o.z,flow)
    let quick=2.2
    if(o.until>this.time&&tau>0&&tau<3){
      // Held on the crest: whoever lags behind is carried faster than the front.
      flow.multiplyScalar((1+.4*(tau-o.place))/(.16+.84*Math.exp(-tau*.1)))
      quick=9
    }
    const share=1-Math.exp(-quick*dt)
    o.vx+=(flow.x-o.vx)*share
    o.vz+=(flow.z-o.vz)*share
    o.x+=o.vx*dt
    o.z+=o.vz*dt
    o.y+=(level-.1-o.y)*Math.min(1,dt*9)
    const speed=Math.hypot(o.vx,o.vz)
    o.yaw+=(o.spin*.5+.09*speed*Math.sin(this.time*.7+o.spin*9))*dt
    o.roll=.05*speed*Math.sin(this.time*2.3+o.spin*20)
  }

  // The lake has gone: fish lie on the mud where the last of it was.
  settle(){
    const {field}=this
    this.ahead=Infinity
    this.splashes.length=0
    for(let i=0,n=0;n<FISH&&i<600;i++){
      const a=i*2.399,r=12+88*Math.sqrt((i*.618)%1),x=RESERVOIR.x+Math.cos(a)*r,z=RESERVOIR.z+Math.sin(a)*r
      if(field.depthAt(x,z)>.05||groundAt(x,z)>field.level+9)continue
      this.fish.push({x,y:groundAt(x,z)+.08,z,yaw:a,beat:4+i%5})
      n++
    }
  }

  event(){}
  draw(scene){
    const {things,fish}=this,{eye}=scene,time=this.reservoir.time
    const seen=(o,far,r)=>{
      const x=o.x-eye.x,y=o.y-eye.y,z=o.z-eye.z
      return x*x+z*z<far*far&&scene.visible(x,y,z,r)
    }
    // At rest the boom rocks on the lake.
    if(!this.front)for(let i=0;i<this.boom.length;i++){
      const o=this.boom[i]
      o.y=this.field.level+.05*Math.sin(time*1.1+i*.8)
      if(seen(o,360,3))scene.moving.parts(FLOATS[o.pale?1:0],spot.set(o.x,o.y,o.z),turned(.05*Math.sin(time*.9+i*.8),o.yaw,0))
    }
    for(let i=0;i<things.length;i++){
      const o=things[i]
      if(seen(o,600,5))scene.moving.parts(KINDS[o.kind],spot.set(o.x,o.y,o.z),turned(o.roll,o.yaw,o.roll*.7))
    }
    if(this.front)this.strew(scene)
    for(let i=0;i<fish.length;i++){
      const o=fish[i]
      if(!seen(o,120,1))continue
      // They still beat now and then.
      const beat=Math.max(0,Math.sin(time*.9+o.yaw*7)-.7)*3.3
      scene.moving.parts(FISHES,spot.set(o.x,o.y+beat*.12,o.z),turned(Math.PI/2+beat*.5*Math.sin(time*o.beat*5),o.yaw,beat*.3*Math.cos(time*o.beat*5)))
    }
  }
  // Branches, bushes and trunks lie in the mud wherever the wave has been. Each cell
  // knows by its number whether it has one, so that nobody needs a list of them.
  strew(scene){
    const {field:{deep,high,sea},front:{arrival,time}}=this,{eye}=scene
    const first=d=>Math.max(1,Math.floor((d-LIES)/CELL)),last=(d,most)=>Math.min(most-2,Math.floor((d+LIES)/CELL))
    const west=first(eye.x-left),east=last(eye.x-left,nx),south=last(eye.z-top,nz)
    for(let j=first(eye.z-top);j<=south;j++)for(let i=west;i<=east;i++){
      const n=j*nx+i
      if(high[n]<DEEP||deep[n]>.4||sea[n]||arrival[n]>time||chance(n,0)>STREWN)continue
      const x=left+(i+chance(n,1))*CELL,z=top+(j+chance(n,2))*CELL,y=groundAt(x,z)+.05
      if(scene.visible(x-eye.x,y-eye.y,z-eye.z,3))scene.moving.parts(LITTERS[n%LITTERS.length],spot.set(x,y,z),turned(0,n*1.7,0))
    }
  }
  dispose(){this.things.length=this.fish.length=this.splashes.length=this.built.length=0}
}
