import {Batch} from './geometry.js'
import {SurfaceHistory} from './history-map.js'
import {groundAt,onLand} from './world.js'
import {above,earthAt,groundUnder,inCountry} from './terrain-contact.js'
import {lightOf,lighting} from './looks.js'
import {vec,rand,clamp,pick,seeded,UP,FORWARD,CYAN} from './common.js'
import {SMOKE,GLOW,CORE,WAVE,ASH,signed} from './effects-kinds.js'
import {Shards} from './effects-shards.js'
import {puff,trimSprites,moveSprites,shadeClouds,drawClouds} from './effects-sprites.js'
import {spray,trimChips,breakSurface,chipWall,collide,moveChip,moveChips,drawSpalls,drawChips} from './effects-chips.js'
import {billow,dust,collapseDust,shedDust,guideDust,downwash} from './effects-dust.js'
import {pressure,explosion,ignite,kindleRuins,advanceFires,trajectory} from './effects-fire.js'
import {mist,splash,advanceFoam,bowSpray,drawJet} from './effects-water.js'
import {LightList} from './effects-lights.js'
import {beam,billboard,writer,drawWeapons} from './effects-draw.js'
import {Streamers} from './effects-streamers.js'
import {followJets,drawJets,launched} from './effects-jets.js'
import {petrolBurn,petrolBlast,burnTorches,lightTorches} from './effects-petrol.js'
import {muzzleBlast,openBreech,buckshot} from './effects-shotgun.js'
import {bloodSpray} from './effects-blood.js'
import {moreCues,stepMore,drawMore,drawBehind} from './effects-more.js'

const temp=vec(),flow=vec(),still=vec()
const camera={forward:vec(),right:vec(),up:vec(),sun:vec(),tanX:1,tanY:1}

// Everything that burns, smokes, sparks or crumbles. The simulation sends
// cues to emit(), step() advances one fixed tick and build() fills the draw
// lists for one view. The work itself is in the effects-*.js files, which
// all take this object as their first argument.
export class Effects{
  constructor(){
    this.opaque=new Batch()
    this.alpha=new Batch()
    this.glow=new Batch()
    this.sprites=[]
    this.spare=[]
    this.visible=[]
    this.chips=[]
    this.shards=new Shards()
    this.spalls=[]
    this.fires=[]
    this.unpaid=false            // whether nobody is to blame for what emit() is told of
    this.torches=[]
    this.sooty=-1                // until then an explosion burns petrol
    this.kindled=new WeakSet()
    this.history=new SurfaceHistory()
    this.lit=new LightList()
    this.lights=this.lit.lights
    this.flashes=this.lit.flashes
    this.bursts=[]
    this.contacts=[]
    this.trails=new WeakMap()
    this.streamers=new Streamers()
    this.silt=seeded(72631)
    // How long fires last. The work of the crews depends on it, so it may not
    // differ from run to run.
    this.rng=seeded(51907)
    this.shedding=0
    this.shedPhase=0
    this.descending=0
    this.banks=new WeakSet()
    this.breakPoint=vec()
    this.breakTime=-1
    this.cloudCount=0
    this.ripples=new Float32Array(32)
    this.foam=[]
    this.eye=vec()
    this.hit=this.burst=this.time=this.probe=this.wash=this.shading=this.kindle=0
    this.quality=this.setting=2
    this.spawned=0
    this.dustCursor=0
    // True while a renderer draws collapse dust as a volume (dust.js).
    this.volumetric=false
    // Compatibility graphics draw sprites and chips only.
    this.software=false
    this.sun=vec(...lighting().sun).normalize()
  }
  // Drawing helpers shared by the modules.
  beam(...args){beam(...args)}
  billboard(...args){billboard(...args)}
  writer(...args){return writer(...args)}
  // Entry points used by the simulation, the crowd and the tests.
  puff(...args){return puff(this,...args)}
  spray(...args){spray(this,...args)}
  mist(...args){mist(this,...args)}
  splash(...args){splash(this,...args)}
  billow(...args){billow(this,...args)}
  dust(...args){dust(this,...args)}
  collapseDust(...args){collapseDust(this,...args)}
  downwash(arena){downwash(this,arena)}
  ignite(...args){return ignite(this,...args)}
  collide(...args){collide(this,...args)}
  moveChip(...args){moveChip(this,...args)}
  chipWall(...args){chipWall(this,...args)}
  drawSpalls(eye){drawSpalls(this,eye,camera.forward)}
  // Height of the ground: the street with its craters, or a hillside.
  street(p){return groundUnder(this,p.x,p.z)}
  flash(p,power,life){
    this.bursts.push({p:p.clone(),power,age:0,life,seed:rand(0,9)})
    if(this.bursts.length>32)this.bursts.shift()
  }
  trim(){
    trimSprites(this)
    trimChips(this)
  }
  breakSurface(group,velocity){
    if(breakSurface(this,group,velocity)>0){
      flow.copy(velocity).multiplyScalar(.23)
      flow.y=Math.min(flow.y,-1.7)
      billow(this,group.p,flow,Math.min(17,group.s.length()*.75),3.7+this.silt(),.39,.99,.09*this.silt())
    }
    this.trim()
  }
  emit(kind,p,r=1,eye=this.eye,dir=null,obj=null){
    if(!p)return
    if((kind==='blast'||kind==='impact')&&r>2.7){
      const high=p.y-groundAt(p.x,p.z)
      if(high<r*.92&&onLand(p.x,p.z))this.history.scorch(p,r*.85-high*.42,kind==='blast'?1:.45,this.time)
    }
    if((kind==='dust'||kind==='slabLand')&&r>2&&above(p)<9&&onLand(p.x,p.z))this.history.fall(p,r)
    this.eye.copy(eye)
    ;(cues[kind]??moreCues[kind])?.(this,p,r,dir,obj)
    this.trim()
  }
  step(dt,arena){
    this.craters=arena.craters?.list?.length?arena.craters:null
    advanceFoam(this,dt)
    if(arena.physics?.driven?.kind==='boat')bowSpray(this,arena.physics.driven,dt)
    this.time+=dt
    this.quality=Math.min(this.setting,arena.detail??2)
    this.burst=Math.max(0,this.burst-dt)
    this.hit=Math.max(0,this.hit-dt*4.3)
    let n=0
    for(const l of this.bursts)if((l.age+=dt)<l.life)this.bursts[n++]=l
    this.bursts.length=n
    if(this.contacts.length)this.contacts=this.contacts.filter(c=>this.time-c.time<.14)
    advanceFires(this,dt,arena)
    if(this.torches.length)burnTorches(this,dt,arena)
    stepMore(this,dt,arena)
    for(const shot of arena.projectiles)trajectory(this,shot,dt)
    followJets(this,arena)
    if((this.wash-=dt)<=0){
      downwash(this,arena)
      kindleRuins(this,arena)
      this.wash=.16
    }
    if((this.shedding-=dt)<=0){
      shedDust(this,arena)
      this.shedding=.22-this.quality*.035
    }
    moveSprites(this,dt,arena)
    guideDust(this,arena)
    if((this.shading-=dt)<=0){
      shadeClouds(this,this.sun)
      this.shading=.06
    }
    this.history.update(this.time,this.sprites,arena,this.quality,this.eye)
    moveChips(this,dt,arena)
    this.trim()
    this.spawned=0
    this.cloudCount=0
  }
  build(arena,view,player){
    this.setting=view.quality==='low'?0:view.quality==='medium'?1:2
    this.quality=Math.min(this.setting,arena.detail??2)
    this.software=!!view.software
    const look=lightOf(view)
    this.sun.set(...look.sun).normalize()
    camera.tanY=Math.tan((view.fov||72)*Math.PI/360)
    camera.tanX=camera.tanY*(view.aspect||globalThis.innerWidth/globalThis.innerHeight||16/9)
    camera.sun.copy(this.sun)
    camera.forward.copy(FORWARD).applyQuaternion(view.q)
    camera.up.copy(UP).applyQuaternion(view.q)
    camera.right.set(1,0,0).applyQuaternion(view.q)
    this.eye.copy(view.eye)
    this.opaque.reset();this.alpha.reset();this.glow.reset()
    this.lit.begin(view.eye,look.night)
    drawBehind(this,arena,view,camera)
    drawClouds(this,view,camera)
    drawSpalls(this,view.eye,camera.forward)
    drawChips(this,view,camera)
    for(const person of arena.crowd?.jets||[])drawJet(this,person)
    for(const truck of arena.ramp?.brigade.jets||[])drawJet(this,truck)
    drawWeapons(this,arena,view,player,camera)
    if(this.torches.length)lightTorches(this)
    drawJets(this,arena,view)
    drawMore(this,arena,view,camera)
    this.lightCount=this.lit.finish()
    return this
  }
}

function bladeHit(fx,p,r,dir,obj){
  const saw=obj?.kind==='chainsaw'
  if(obj?.material==='person'){fx.hit=1;return}
  const start=p.clone().addScaledVector(dir,.019)
  if(obj?.material==='metal'){
    fx.spray('spark',start,saw?8:5,.039,6.8,dir)
    fx.flash(start,.75,.054)
    return
  }
  const wood=obj?.material==='wood',glass=obj?.material==='glass',from=fx.chips.length
  // Shavings are far smaller than masonry, so none join the swarm.
  const software=fx.software
  fx.software=true
  spray(fx,glass?'glass':'stone',start,saw&&wood?8:3,.068,wood?4.7:glass?3.8:2.9,dir)
  fx.software=software
  for(let i=from;i<fx.chips.length;i++){
    const a=fx.chips[i]
    a.s.multiplyScalar(.13)
    a.life=Math.min(a.life,.99)
    if(wood){a.color=0xba8856;a.s.y*=.26}
  }
  if(!glass)fx.puff(start,flow.copy(dir).multiplyScalar(.35),.32,.37,wood?0xc99a60:0xab9c88,SMOKE,.38)
}
// A low skirt of dust escapes the broken lip. Disturb loose fragments
// above the new floor even when they were at rest.
function excavate(fx,p,r){
  const rng=fx.silt
  for(const a of fx.chips){
    if((a.sleeping||a.slide)&&a.p.distanceToSquared(p)<r*r&&a.p.y>fx.street(a.p)+.2){
      a.sleeping=false
      a.slide=null
      a.checked.copy(a.p)
    }
  }
  fx.shards.relaunch(p.x,p.y,p.z,r*1.3,fx.time,fx.craters,s=>{s.vx=(s.x-p.x)*.2;s.vy=1.2;s.vz=(s.z-p.z)*.2})
  const count=3+fx.quality*2,phase=rng()*Math.PI*2
  for(let i=0;i<count&&fx.cloudCount<15+fx.quality*9;i++){
    const angle=phase+Math.PI*2*(i+rng()*.6)/count
    flow.set(Math.cos(angle),0,Math.sin(angle))
    temp.copy(p).addScaledVector(flow,r*(.58+rng()*.22))
    temp.y=fx.street(temp)+.23
    flow.multiplyScalar(2.27+rng()*2.9).y=1.6+rng()*2.4
    const before=fx.sprites.length
    billow(fx,temp,flow,Math.min(7,r*.48),1.25+rng()*1.23,.56,.58,.03+rng()*.18)
    if(fx.sprites.length>before)fx.sprites.at(-1).color=0x89715c
  }
}
function shatter(fx,p,r,dir,obj){
  const glaze=obj?.glazing??1,count=clamp(r*8,5,60)
  if(glaze>0)fx.spray('glass',p,count*glaze,r*.56,rand(12,21),dir)
  if(glaze>=.88)return
  // What breaks in a room is thin: boards, plaster, cushions.
  if(obj?.colors)return fx.spray('stone',p,count,r*.4,rand(3,8),dir,{colors:obj.colors,scale:.24})
  const first=fx.chips.length
  fx.spray('stone',p,count*(1-glaze),r*.47,rand(5,12),dir)
  if(obj?.brick)for(let i=first;i<fx.chips.length;i++)fx.chips[i].color=pick([0x924e37,0x694839,0xa37e6e])
}
function strike(fx,p,r,dir,cutter){
  fx.flash(p,cutter?11:22,.14)
  fx.puff(p,still,fx.software?(cutter?3.7:5.7):(cutter?.7:1.1),.16,0xff792e,GLOW,.72)
  fx.spray('spark',p,cutter?9:8+3*r,.17,cutter?25:32,dir)
  if(cutter)fx.puff(p,flow.set(0,1.9,0),1.68,.64,0x786e62,SMOKE,.4)
  else{
    fx.spray('stone',p,r*4,.42,20,dir)
    dust(fx,p,r*.86,dir)
  }
}
function gunshot(fx,p,dir,heavy){
  if(dir)flow.copy(dir).multiplyScalar(heavy?12:5);else flow.set(0,0,0)
  fx.flash(p,heavy?42:5,heavy?.21:.078)
  const flare=fx.software?1:.62
  fx.puff(p,flow,(heavy?4.7:1.16)*flare,heavy?.16:.081,0xffc686,CORE,.88)
  fx.puff(p,flow,heavy?5.4:1.5,heavy?1.87:.65,0xa89e90,SMOKE,heavy?.64:.3)
  if(heavy)fx.spray('spark',p,7,.25,18,dir)
}
function teleport(fx,p,r){
  pressure(fx,p,r)
  fx.flash(p,-63,.32)
  fx.puff(p,still,r*3.83,.34,CYAN,WAVE,.53)
  fx.spray('ion',p,38,.51,19)
  dust(fx,p,r,null,.71)
}
function crash(fx,p,r,dir,obj,speed){
  fx.spray('stone',p,Math.min(r*3.8,67),r*.62,speed,dir)
  // Bars and beams tear where a structure breaks.
  if(r>4&&!fx.software)fx.spray('spark',p,Math.min(26,r*1.7),r*.5,16,dir)
  if(r>=6)collapseDust(fx,p,r,dir,obj)
  else dust(fx,p,r,dir,.95)
}
const attack=length=>fx=>{fx.burst=length}
const struck=fx=>{fx.hit=1}

// One entry per cue of the simulation: (fx, point, size, direction, source).
const cues={
  bladeHit,excavate,shatter,
  splash:(fx,p,r)=>splash(fx,p,r),
  snap(fx,p,r,dir){
    fx.spray('spark',p,6+r*2,.23,18,dir)
    fx.puff(p,flow.set(0,.84,0),1.53,.61,0xb3b6b7,SMOKE,.43)
  },
  contact:struck,hit:struck,
  exhaust(fx,p,r,dir){
    flow.set(rand(.4,1.5),rand(1.7,3.8),signed())
    if(dir)flow.addScaledVector(dir,.12)
    fx.puff(p,flow,rand(2.9,4.7)*r,rand(2.4,3.6),pick(ASH),SMOKE,.84,.68)
  },
  shoot:attack(.106),throw:attack(.106),auto:attack(.066),shotgun:muzzleBlast,pump:openBreech,
  blast:(fx,p,r,dir)=>explosion(fx,p,r,dir),
  well:(fx,p)=>fx.flash(p,-445,.74),
  spark:(fx,p,r,dir)=>strike(fx,p,r,dir,true),
  pierce:(fx,p,r,dir,obj)=>obj?.pellets&&!fx.software?buckshot(fx,p,r,dir,obj):strike(fx,p,r,dir,false),
  crumple(fx,p,r,dir){
    fx.spray('spark',p,Math.min(22,r*3.5),.3,18,dir)
    if(r>1.32)fx.spray('glass',p,r*2.8,.33,12,dir)
    dust(fx,p,clamp(r*.55,.6,3),dir,.72)
  },
  creak(fx,p,r,dir){
    fx.spray('stone',p,Math.min(17,r*2),r*.52,6,dir)
    if(!fx.software)fx.spray('spark',p,Math.min(12,r*1.4),r*.4,9,dir)
    dust(fx,p,clamp(r*.65,.8,4.5),dir,.68)
  },
  impact:(fx,p,r,dir,obj)=>crash(fx,p,r,dir,obj,21),
  collapse:(fx,p,r,dir,obj)=>crash(fx,p,r,dir,obj,15),
  // Arena also sends a dust cue at the same seam or contact point.
  dust(fx,p,r,dir){if(fx.time!==fx.breakTime||fx.breakPoint.distanceToSquared(p)>.01)dust(fx,p,r,dir)},
  fire:(fx,p,r,dir,obj)=>ignite(fx,p,r,obj,!obj&&p.y-groundAt(p.x,p.z)>4.5),
  cannon:(fx,p,r,dir)=>gunshot(fx,p,dir,true),
  tankShot(fx,p,r,dir){
    gunshot(fx,p,dir,true)
    dust(fx,p,2.6,null,.7)
  },
  // Low, grey-brown and soon gone, so that it never hides the street behind.
  trackDust(fx,p,r,v){
    flow.set(v.x*.22+signed()*.5,.5+r*.35,v.z*.22+signed()*.5)
    fx.puff(p,flow,(1.1+r*.5)*rand(.8,1.2),rand(.8,1.3)+r*.2,
      inCountry(p.x,p.z)?earthAt(p.x,p.z):r>1.5?0xa89a86:0x9a948a,SMOKE,.2+r*.12)
  },
  enemyShot:(fx,p,r,dir)=>gunshot(fx,p,dir,false),
  rifle:(fx,p,r,dir)=>gunshot(fx,p,dir,false),
  arrival:teleport,vanish:teleport,
  missileLaunch:(fx,p,r,dir)=>launched(fx,p,dir),
  petrolBurn,petrolBlast,
  blood:bloodSpray
}
