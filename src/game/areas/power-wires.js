import {blame} from '../score.js'
import {vec,quat,part,MAT as M} from '../common.js'
import {Batch} from '../batches.js'
import {onLand,WATER} from '../world.js'
import {gravity} from '../gravity.js'
import {spans,wireParts,wirePoint} from './power-lines.js'

// The wires of the overhead line and the busbars of the switchyard. While both
// holders of a span stand it is one mesh in the lists of what never moves, and
// costs nothing. When one of them falls, its wires become short chains of
// points: they are dragged along, tear when they are drawn tight, whip down,
// and lie where they fell.
const HANGING=0,FALLING=1,LYING=2
const LINKS=9,TAUT=1.035,REST=.16,LONGEST=11      // links, share of the length, m/s, seconds
const TUG=3                                       // damage to what the other end hangs on
const draft=new Batch(),d=vec(),up=vec(0,1),hung=vec()

// The place where a wire is tied, in the frame of the piece that falls.
const inFrame=(w,p)=>p.clone().sub(w.p).applyQuaternion(w.q.clone().invert())

class Wire{
  constructor(w,color){
    this.points=Array.from({length:LINKS+1},(_,i)=>wirePoint(w,i/LINKS))
    this.last=this.points.map(p=>p.clone())
    this.link=0
    for(let i=0;i<LINKS;i++)this.link+=this.points[i].distanceTo(this.points[i+1])/LINKS
    this.pins=[null,null]
    // Each link needs a turn of its own: without one a part gets the shared ID,
    // and shape() writes into it.
    this.parts=Array.from({length:LINKS},()=>part(0,0,0,w.thick,1,w.thick,color,M.METAL,quat(),'rod'))
  }
  // Verlet: the speed is the way since the last step.
  step(dt){
    const {points,last,pins}=this,fall=gravity*dt*dt
    let fastest=0
    for(let i=0;i<points.length;i++){
      const p=points[i],l=last[i],x=p.x-l.x,y=p.y-l.y,z=p.z-l.z
      l.copy(p)
      p.x+=x*.994;p.y+=y*.994-fall;p.z+=z*.994
      const floor=onLand(p.x,p.z)?.06:WATER+.02
      if(p.y<floor){
        // Wire does not slide or bounce.
        p.y=floor
        l.x=p.x-x*.35;l.z=p.z-z*.35;l.y=floor
      }
    }
    for(let k=0;k<5;k++){
      if(pins[0])points[0].copy(pins[0].at)
      if(pins[1])points[LINKS].copy(pins[1].at)
      for(let i=0;i<LINKS;i++){
        const a=points[i],b=points[i+1],length=d.subVectors(b,a).length()
        if(length<=this.link)continue
        d.multiplyScalar((length-this.link)/length*.5)
        a.add(d);b.sub(d)
      }
    }
    for(let i=0;i<points.length;i++)fastest=Math.max(fastest,points[i].distanceToSquared(last[i]))
    return Math.sqrt(fastest)/dt
  }
  shape(){
    for(let i=0;i<LINKS;i++){
      const a=this.points[i],b=this.points[i+1],o=this.parts[i],length=d.subVectors(b,a).length()
      o.p.lerpVectors(a,b,.5)
      o.s.y=length+.02
      if(length>1e-4)o.q.setFromUnitVectors(up,d.divideScalar(length))
    }
    return this.parts
  }
}

class Span{
  constructor(def,ends){
    this.def=def
    this.ends=ends           // the two members that hold it
    this.state=HANGING
    this.wires=null
    this.until=0
    this.quiet=0
    this.live=true
  }
}

function pack(s){
  const batch=draft.reset()
  batch.parts(s.state===HANGING?wireParts(s.def):s.wires.flatMap(w=>w.shape()))
  return batch
}

export class Lines{
  constructor(find){
    this.spans=[]
    this.changed=[]          // spans whose picture is out of date
    for(const def of spans){
      const ends=[def.a,def.b].map(h=>find(h.key)?.ids.get(h.member))
      if(ends[0]&&ends[1])this.spans.push(new Span(def,ends))
    }
    this.moving=0
    this.scene=null
  }
  step(plant,dt){
    for(let i=0;i<this.spans.length;i++){
      const s=this.spans[i]
      if(s.state===LYING)continue
      if(s.state===HANGING){
        if(s.ends[0].standing&&s.ends[1].standing)continue
        this.drop(plant,s)
      }
      this.swing(plant,s,dt)
    }
  }
  drop(plant,s){
    s.state=FALLING
    s.until=plant.arena.time+LONGEST
    s.wires=s.def.wires.map(w=>new Wire(w,0x33393c))
    s.pieces=s.ends.map(m=>m.standing?null:m.structure.ids.get(m.id)?.wreck??null)
    for(const wire of s.wires)wire.pins=s.ends.map((m,n)=>{
      const p=wire.points[n?LINKS:0]
      if(m.standing)return {at:p.clone(),w:null,own:null}
      const w=s.pieces[n]
      return w?.body?{at:p.clone(),w,own:inFrame(w,p)}:null
    })
    this.moving++
    this.changed.push(s)
  }
  swing(plant,s,dt){
    let fastest=0
    for(const wire of s.wires){
      for(let n=0;n<2;n++){
        const pin=wire.pins[n]
        if(!pin)continue
        if(pin.w){
          if(!pin.w.body){wire.pins[n]=null;continue}
          pin.at.copy(pin.own).applyQuaternion(pin.w.q).add(pin.w.p)
        }else if(!s.ends[n].standing)wire.pins[n]=null
      }
      this.tear(plant,s,wire)
      fastest=Math.max(fastest,wire.step(dt))
    }
    // The first wire to touch the ground while there is power goes off.
    if(s.live&&s.wires.some(w=>w.points[LINKS>>1].y<.3)){
      s.live=false
      plant.spark(s.wires[0].points[LINKS>>1],1.4)
    }
    s.quiet=fastest<REST?s.quiet+dt:0
    if(s.quiet<.6&&plant.arena.time<s.until)return
    s.state=LYING
    this.moving--
    this.changed.push(s)
  }
  // Drawn tight between two holders a wire breaks at the one that falls, and
  // the jerk goes into the one that stands.
  tear(plant,s,wire){
    const [a,b]=wire.pins
    if(!a||!b||a.at.distanceTo(b.at)<wire.link*LINKS*TAUT)return
    const n=a.w?0:1
    wire.pins[n]=null
    const other=s.ends[1-n]
    if(other.standing)blame(plant.arena,(a.w??b.w)?.unpaid,()=>plant.arena.structures.strike(other,TUG,hung.copy(wire.pins[1-n].at),null))
  }
  draw(scene){
    // Another setup of the scene has emptied its lists.
    if(this.scene!==scene.props){
      this.scene=scene.props
      this.changed=this.spans.slice()
      for(const s of this.spans)s.entry={}
    }
    if(this.changed.length){
      for(const s of this.changed)scene.world.put(s.entry,s.state===FALLING?null:pack(s))
      this.changed.length=0
    }
    if(!this.moving)return
    for(const s of this.spans)if(s.state===FALLING)for(const w of s.wires)scene.moving.parts(w.shape())
  }
}
export {HANGING,FALLING,LYING}
