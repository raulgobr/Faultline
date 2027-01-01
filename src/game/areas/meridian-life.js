import {MAT as M,SHOT_OUT,clamp,vec} from '../common.js'
import {OpenFloors} from './meridian-floors.js'
import {Lift} from './meridian-lift.js'

// What goes on in Meridian, the system `arena.meridian`: the lift of the needle, its
// mast that carries the radar and the radio of the police, and the glass of the
// towers that are no blocks of bays. Blasts and the shock wave of the reactor break
// it, the side that looks at them first.
//   .silent       seconds that radar and radio are still dead, 0 as a rule
//   .rod(eye,rng) the top of the mast for a thunderstorm, or null
const SILENCE=60                 // seconds without the mast
const FLICKER=1.1                // after lightning
const CATCH=900,LUCK=.4          // metres from which the storm finds the mast, and how often
const REACH=2.3                  // how much further than its damage a blast breaks glass
const WAVE=1500                  // metres that the shock wave of the reactor breaks glass
const BUDGET=6                   // sheets of glass that may break in one step
const MARGIN=40
const isGlass=a=>a.mat>=M.FACADE&&a.mat<M.ROOF
const spot=vec(),away=vec()

class Meridian{
  constructor(arena,player,towers){
    this.name='meridian'
    this.arena=arena
    this.player=player
    this.silent=0
    this.dead=false              // the mast is down, and that has been told
    this.shaken=false            // the needle has lost a piece: look at the mast
    this.cut=false               // its shaft is broken, and that has been told
    this.needle=towers.find(s=>s.def.role==='needle')
    this.mast=this.needle?.members.filter(m=>m.id.startsWith('mast'))??[]
    this.lift=this.needle?new Lift(arena,this.needle):null
    this.floors=new OpenFloors(towers,arena.physics)
    this.open=[]                 // storeys that have just lost a part of their front, or stand no more
    // Every sheet of glass with the side that it looks to.
    this.sheets=[]
    this.box={x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity}
    for(const s of towers)for(const m of s.members){
      const pane=m.parts.find(isGlass)
      if(!pane)continue
      const p=m.p,out=vec(0,0,1).applyQuaternion(pane.q).applyQuaternion(s.q),{box}=this
      this.sheets.push({m,p,out,whole:true})
      box.x0=Math.min(box.x0,p.x);box.x1=Math.max(box.x1,p.x);box.z0=Math.min(box.z0,p.z);box.z1=Math.max(box.z1,p.z)
    }
    this.wave=null               // sheets that the shock wave still has to reach, the near ones last
    this.queue=[]                // broken by a blast, a few in each step
  }
  // Glass stays in the frame or falls out of it. The sheet itself goes on standing.
  shatter(sheet,way,loud){
    if(!sheet.whole||!sheet.m.standing)return false
    sheet.whole=false
    for(const a of sheet.m.parts)if(isGlass(a)&&!a.glassEdge)a.glassEdge=SHOT_OUT
    sheet.m.structure.revision++
    if(loud)this.arena.emit('shatter',spot.copy(sheet.p).clone(),4.5,way.clone(),{glazing:1})
    return true
  }
  blast(p,size){
    const {box}=this,r=size*REACH
    if(p.x<box.x0-r||p.x>box.x1+r||p.z<box.z0-r||p.z>box.z1+r)return
    for(const sheet of this.sheets){
      if(!sheet.whole||sheet.p.distanceToSquared(p)>(r+4)**2)continue
      // Only what looks at it, and what is very near.
      away.subVectors(p,sheet.p)
      if(away.dot(sheet.out)>-1||away.length()<size)this.queue.push(sheet)
    }
  }
  // The wave runs from the core over the town. Sheets with their back to it are spared.
  sweep(reactor){
    if(!(reactor?.front>0)||!reactor.p){this.wave=null;return}
    if(!this.wave){
      this.wave=[]
      for(const sheet of this.sheets){
        away.subVectors(reactor.p,sheet.p)
        const d=away.length()
        if(sheet.whole&&d<WAVE&&away.dot(sheet.out)/d>.12)this.wave.push({sheet,d})
      }
      this.wave.sort((a,b)=>b.d-a.d)
    }
    while(this.wave.length&&this.wave.at(-1).d<reactor.front)this.queue.push(this.wave.pop().sheet)
  }
  step(dt){
    const {arena,player,queue}=this
    if(this.silent>0&&!(this.silent=Math.max(0,this.silent-dt))&&this.dead&&player)
      arena.emit('notice',player.eye.clone(),1,null,{text:'Radio is back',sub:'Police and radar use the spare mast on the island',tone:'info'})
    if(this.shaken)this.listen()
    while(this.open.length)this.floors.furnish(this.open.pop())
    this.sweep(arena.reactor)
    for(let i=0;i<BUDGET&&queue.length;i++)this.shatter(queue.pop(),away.set(0,0,1),i<2)
    this.lift?.step(dt,player)
    // Nobody looks into the storeys of a town without a player.
    if(player)this.floors.step(dt,player.eye)
  }
  event(kind,p,size,dir,obj){
    if(kind==='blast')this.blast(p,size)
    else if(kind==='lightning')this.struck(p)
    else if(kind==='steelBreak'&&obj?.structure){
      if(obj.parts&&obj.joint!==undefined&&obj.parts.some(isGlass))this.arena.emit('shatter',p.clone(),clamp(size*2,3,7),dir?.clone?.()??null,{glazing:1})
      if(obj.on?.[0]?.rooms)this.open.push(obj.on[0])
      if(obj.boxes)this.open.push(obj)
      // The pieces come loose only after this has been told.
      if(obj.structure===this.needle)this.shaken=true
    }
  }
  // Three hundred metres come down: everybody runs, and the police hear of it.
  fell(){
    const {needle,arena}=this
    this.cut=true
    arena.emit('collapse',needle.p.clone().setY(8),13,vec(0,1,0),{kind:'structure',p:needle.p,s:vec(20,needle.height,20),materialVolume:2400,materialMass:9000,layers:{length:14}})
  }
  // Has the mast lost its top?
  listen(){
    this.shaken=false
    if(!this.cut&&this.needle.members.some(m=>m.id.startsWith('shaft')&&!m.standing))this.fell()
    if(this.dead||this.mast.every(m=>m.standing))return
    this.dead=true
    this.silent=SILENCE
    this.arena.emit('notice',this.needle.p.clone().setY(200),1,null,{text:'Radio silence',sub:'The mast of the Needle is down. No radar and no police radio for a minute',tone:'warn'})
  }
  struck(p){
    const {needle,arena}=this
    if(this.dead||!needle||Math.hypot(p.x-needle.p.x,p.z-needle.p.z)>12)return
    this.silent=Math.max(this.silent,FLICKER)
    for(const m of this.mast)arena.emit('spark',m.p.clone(),1.6,vec(0,1,0))
  }
  rod(eye,rng){
    const {needle}=this
    if(this.dead||!needle||rng()>LUCK||Math.hypot(eye.x-needle.p.x,eye.z-needle.p.z)>CATCH)return null
    return {structure:needle,p:vec(needle.p.x,needle.p.y+needle.height,needle.p.z)}
  }
  draw(scene){this.lift?.draw(scene)}
  hud(){
    if(this.silent>FLICKER)return {id:'silence',title:'Radio silence',text:'No radar. The police lose sight of you sooner',timer:this.silent,tone:'info'}
    return this.lift?.card()??null
  }
  dispose(){this.sheets.length=this.queue.length=0;this.wave=null}
}
export function createMeridian(arena,player){
  const towers=arena.structures?.list.filter(s=>s.area==='meridian'&&(s.def.role==='tower'||s.def.role==='needle'))??[]
  return towers.length?new Meridian(arena,player,towers):null
}
