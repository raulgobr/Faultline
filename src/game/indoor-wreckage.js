import {H,MAT as M,ID,vec,quat,rot,clamp} from './common.js'
import {ROOM,PAINTS,finish,dead} from './room-kinds.js'
import {TornWall,TornCeiling} from './wall-tear.js'
import {bitsOf,chipColors,lying} from './room-wreck.js'
import {bodyOf,runOf,bayAt,WALLS,GOODS,LOOSE} from './indoor-pieces.js'

// What has been done to one open storey. Made at the first hit. It works on
// the two lists of indoor-pieces.js. A tank takes entries out of them as well,
// so nothing here counts on their order.
const REST=230            // bits that lie about on one storey
const BITS=15             // that one piece leaves
const GYPSUM=0xdedbd2,BRICK=0x9a5644,PLASTER=0xd9d5cb
const sideways=quat(),axis=vec()
const volume=a=>a.s.x*a.s.y*a.s.z

export class Wreckage{
  constructor(arena,s){
    this.arena=arena
    this.s=s
    this.entries=new Map()       // a part or a solid, and its entry
    for(const list of [s.shell,s.goods])for(const e of list){
      if(e.drawn)this.entries.set(e.drawn,e)
      if(e.solid)this.entries.set(e.solid,e)
    }
    this.pieces=new Map()        // number of a piece: {parts,solids,wear}
    for(const a of s.made.parts)if(a.piece)this.pieceOf(a.piece).parts.push(a)
    for(const a of s.made.solids)if(a.piece)this.pieceOf(a.piece).solids.push(a)
    this.walls=new Map()         // number of a partition: {torn,entries,bay,looks}
    this.ceilings=new Map()      // the part of a ceiling: {torn,entries}
    this.rest=[]                 // entries of what lies about, oldest first
    this.wear=new Map()          // number of a partition: hits that have not opened it yet
    this.marks=new Map()         // a partition or a piece: entries of the marks on it
    this.changed=0               // collision meshes that are out of date
    this.shell=s.shell
    this.goods=s.goods
    this.floor=s.b.base+s.f*H+(s.f?0:.01)
  }
  pieceOf(n){
    if(!this.pieces.has(n))this.pieces.set(n,{n,parts:[],solids:[],wear:0})
    return this.pieces.get(n)
  }
  // --- the lists ---------------------------------------------------------
  // Notes what a tank has cleared away since the last hit.
  sync(){
    const {s}=this
    if(this.shell===s.shell&&this.goods===s.goods)return
    this.shell=s.shell
    this.goods=s.goods
    const left=new Set(s.shell)
    for(const e of s.goods)left.add(e)
    for(const [a,e] of this.entries)if(!left.has(e)){
      this.entries.delete(a)
      if(a.wall!==undefined)this.walls.get(a.wall)?.torn.clear(a)
    }
  }
  hide(a){
    const e=this.entries.get(a)
    if(!e)return false
    if(e.drawn===a)e.drawn=null
    else{
      e.solid=null
      this.changed|=e.wall?WALLS:e.thing||e.lamp?LOOSE:GOODS
    }
    this.entries.delete(a)
    return true
  }
  // `of` says what the new part belongs to.
  draw(a,bay=bayAt(this.s.b,a.p),of=null){
    const e={bay,drawn:a,solid:null,...of}
    this.s.goods.push(e)
    this.entries.set(a,e)
    return e
  }
  // A stretch of partition number `a.wall`.
  block(a,bay){
    const e={bay,drawn:null,solid:a,wall:true}
    this.s.shell.push(e)
    this.entries.set(a,e)
    this.changed|=WALLS
    return e
  }
  drop(entries){
    for(const e of entries){
      if(e.drawn)this.hide(e.drawn)
      if(e.solid)this.hide(e.solid)
    }
  }
  // The next step draws the storey again, with new colliders where something
  // solid has changed.
  done(){
    const {s}=this,left=e=>e.drawn||e.solid
    this.shell=s.shell=s.shell.filter(left)
    this.goods=s.goods=s.goods.filter(left)
    s.layers=(s.stale?s.layers:0)|this.changed
    s.stale=true
    this.changed=0
  }
  stands(bay){return this.arena.indoors.holds(this.s,bay)}
  bayOf(a){return this.entries.get(a)?.bay??bayAt(this.s.b,a.p)}
  // Hits wear down the wiring of the storey: its lamps flicker, then fail.
  strain(amount){
    const {row}=this.s
    row.harm=Math.min(.3,(row.harm??0)+amount)
  }
  // Marks belong to a partition or to a piece of furniture.
  mark(owner,part,bay){
    const key=owner.wall===undefined?owner:owner.wall
    if(!this.marks.has(key))this.marks.set(key,[])
    this.marks.get(key).push(this.draw(part,bay))
  }
  roomAt(p){return this.s.made.rooms.find(r=>p.x>r.x0&&p.x<r.x1&&p.z>r.z0&&p.z<r.z1)}

  // --- what lies on the floor ----------------------------------------------
  // Strews bits around a place, at most `spread` metres off and further along
  // `push`. They stay in the room that they fell in.
  strew(bits,at,spread,push=null){
    const rng=this.arena.random,room=this.roomAt(at)
    bits.forEach((a,i)=>{
      const angle=rng()*Math.PI*2,out=spread*Math.sqrt(rng()),far=push?rng()*1.1:0
      const p=vec(at.x+Math.cos(angle)*out+(push?.x??0)*far,0,at.z+Math.sin(angle)*out+(push?.z??0)*far)
      const m=Math.min(.35,Math.max(a.s.x,a.s.z)*.5)
      if(room){
        p.x=clamp(p.x,room.x0+m,Math.max(room.x0+m,room.x1-m))
        p.z=clamp(p.z,room.z0+m,Math.max(room.z0+m,room.z1-m))
      }
      // The middle of a heap is higher than its rim.
      const heap=Math.max(0,1-out/(spread+.01))*Math.min(1,i/5)
      p.y=this.floor+.014+a.s.y*.5+heap*.16*rng()
      const e=this.draw({...a,p,q:lying(rng,heap),piece:0})
      if(!this.stands(e.bay)){this.drop([e]);return}
      this.rest.push(e)
    })
    while(this.rest.length>REST)this.drop([this.rest.shift()])
  }
  // A bit that flies as a body of its own.
  fling(a,p,velocity){
    const q=rot(this.arena.random()*3,this.arena.random()*6,0)
    const obj={kind:'rubble',p:p.clone(),q,s:a.s.clone(),mass:clamp(volume(a)*.4,.006,.09),rubble:true,active:true,
      parts:[{...a,p:vec(),q:ID}]}
    return this.release(obj,velocity,true)
  }

  // --- things that come loose -------------------------------------------------
  gone(thing){return !!this.s.gone?.has(thing)}
  lose(thing){
    ;(this.s.gone??=new Set()).add(thing)
    for(const a of runOf(thing,this.s.made.parts))this.hide(a)
    this.hide(thing)
  }
  // A chair, a plant or a screen as a body.
  toss(thing,velocity,spin=true){
    if(this.gone(thing))return null
    const obj=bodyOf(thing,runOf(thing,this.s.made.parts))
    this.lose(thing)
    return this.release(obj,velocity,spin)
  }
  release(obj,velocity,spin){
    for(const k of 'xyz')obj.s[k]=Math.max(.05,obj.s[k])
    this.arena.addRubble(obj,velocity,false)
    if(spin)obj.body.setAngvel(this.arena.scatter(4),true)
    return obj
  }
  // A whole piece as one body, with everything that stands on it.
  lift(piece,velocity=vec(),spin=false){
    const box=piece?.solids[0],{made}=this.s
    if(!box)return null
    const parts=piece.parts.filter(a=>this.entries.has(a))
    for(const thing of made.loose)if(thing.on===piece.n&&!this.gone(thing)){
      parts.push(...runOf(thing,made.parts))
      this.lose(thing)
    }
    this.remove(piece)
    return this.release(bodyOf(box,parts),velocity,spin)
  }
  // The same without a body: it lies on its side from now on, a little way
  // off. For what a blast throws over when no more bodies are to be had.
  topple(thing,away){
    if(this.gone(thing))return
    const {made}=this.s,{p,s}=thing,bay=this.bayOf(thing)
    axis.set(away.z,0,-away.x)
    if(axis.lengthSq()<1e-6)axis.set(1,0,0)
    sideways.setFromAxisAngle(axis.normalize(),Math.PI/2*(.92+.12*this.arena.random()))
    const middle=vec(p.x+away.x*(.2+s.y*.4),this.floor+Math.min(s.x,s.z)*.5+.01,p.z+away.z*(.2+s.y*.4))
    for(let i=thing.first;i<thing.first+thing.count;i++){
      const a=made.parts[i]
      if(!this.hide(a))continue
      made.parts[i]={...a,param:dead(a),p:a.p.clone().sub(p).applyQuaternion(sideways).add(middle),q:sideways.clone().multiply(a.q)}
      this.draw(made.parts[i],bay,{thing})
    }
    thing.p=middle
    thing.q=sideways.clone().multiply(thing.q)
    thing.on=0
    this.changed|=LOOSE
  }

  // --- furniture ----------------------------------------------------------------
  remove({n,parts,solids}){
    const {made}=this.s
    this.pieces.delete(n)
    for(const a of parts)this.hide(a)
    for(const a of solids){
      this.hide(a)
      this.drop(this.marks.get(a)??[])
    }
    made.lamps=made.lamps.filter(lamp=>lamp.piece!==n)
  }
  colors(piece){return chipColors(piece.parts)}
  chips(piece,n){return piece.parts.length?bitsOf(piece.parts[0],this.arena.random).slice(-n):[]}
  // Breaks a piece. What stood on it falls, `fly` of its bits become bodies
  // that leave with `velocity`, the others lie where it stood.
  wreck(piece,velocity,fly=2,things=2){
    const {arena,s}=this,rng=arena.random,{parts,solids,n}=piece
    const middle=vec(),shown=parts.filter(a=>this.entries.has(a)),there=shown.length||solids.some(a=>this.entries.has(a))
    this.remove(piece)
    if(!there)return null
    for(const a of solids.length?solids:shown)middle.add(a.p)
    middle.multiplyScalar(1/(solids.length||shown.length))
    for(const thing of s.made.loose)if(thing.on===n&&!this.gone(thing)){
      if(things-->0)this.toss(thing,velocity.clone().multiplyScalar(.5+.5*rng()).add(vec(0,1+rng(),0)))
      else this.topple(thing,vec(rng()-.5,0,rng()-.5))
    }
    const bits=shown.sort((a,b)=>volume(b)-volume(a)).slice(0,7).flatMap(a=>bitsOf(a,rng)).slice(0,BITS+fly)
    bits.sort((a,b)=>volume(b)-volume(a))
    const wide=solids[0]?.s??shown[0].s
    for(const a of bits.splice(0,fly)){
      const p=vec(middle.x+(rng()-.5)*wide.x*.6,middle.y+.3+rng()*.5,middle.z+(rng()-.5)*wide.z*.6)
      this.fling(a,p,velocity.clone().multiplyScalar(.6+.7*rng()).add(vec((rng()-.5)*2,1+2*rng(),(rng()-.5)*2)))
    }
    if(this.stands(bayAt(s.b,middle)))this.strew(bits,middle,Math.min(1.3,.35+Math.max(wide.x,wide.z)*.45),vec(velocity.x,0,velocity.z).multiplyScalar(.16))
    return {p:middle,colors:chipColors(shown)}
  }

  // --- partitions and ceilings ------------------------------------------------
  // A piece of a partition to fly off, thick as the wall.
  slab(k){
    const {brick,paint}=this.walls.get(k).torn
    return {shape:'box',s:vec(.8,.9,.12),color:brick?BRICK:PAINTS[paint],mat:M.ROOM,param:finish(ROOM.PAINT,1)}
  }
  // A body of this size out of it, as long as there are not too many already.
  chunk(k,p,size,velocity){
    if(this.arena.rubble.size>150)return
    const rng=this.arena.random,a=this.slab(k)
    a.s.set(size*(.5+.5*rng()),size*(.6+.6*rng()),.1)
    this.fling(a,p,velocity)
  }
  isBrick(k){
    const a=this.s.made.parts[k]
    return this.walls.get(k)?.torn.brick??(!!a?.bay&&new TornWall(a).brick)
  }
  // Opens a partition around a point. Returns the square metres that fell.
  tear(k,p,wide,tall,push){
    const {s}=this,rng=this.arena.random
    let wall=this.walls.get(k)
    if(!wall){
      const drawn=s.made.parts[k],solid=s.shell.find(e=>e.wall&&e.solid?.wall===k)
      if(!drawn?.bay||!solid)return 0
      const mine=this.entries.get(drawn)
      this.walls.set(k,wall={torn:new TornWall(drawn),entries:mine?[mine,solid]:[solid],bay:solid.bay,looks:rng()})
    }
    const {torn}=wall,[u,v]=torn.at(p),area=torn.sheet.open(u,v,wide,tall,rng)
    if(area<.004)return 0
    this.drop(wall.entries)
    wall.entries=[]
    for(const a of torn.pieces())wall.entries.push(this.draw(a,wall.bay,{wall:true}))
    for(const a of torn.blocks())wall.entries.push(this.block({...a,color:PLASTER,mat:M.WALL,wall:k},wall.bay))
    let turn=wall.looks
    for(const a of torn.trim(()=>turn=(turn*7.13+.371)%1))wall.entries.push(this.draw(a,wall.bay,{wall:true}))
    this.unhook(torn,u,v,wide,tall)
    const kept=[]
    for(const e of this.marks.get(k)??[]){
      const [x,y]=torn.at(e.drawn.p),gap=torn.sheet.gap(x)
      if(gap&&y>gap[0]-.02&&y<gap[1]+.02)this.drop([e])
      else kept.push(e)
    }
    this.marks.set(k,kept)
    // What fell lies at its foot, most of it on the far side.
    const {part,brick,paint,thinX}=torn,sheets=Math.min(11,Math.round(2+area*3.2)),foot=vec(p.x,0,p.z)
    if(thinX)foot.x=part.p.x+Math.sign(push?.x||1)*.45
    else foot.z=part.p.z+Math.sign(push?.z||1)*.45
    this.strew(Array.from({length:sheets},()=>rubble(rng,brick,paint,wide)),foot,Math.min(1.5,.35+wide*.7),push)
    return area
  }
  // Pictures, boards and signs fall with the wall behind them.
  unhook(torn,u,v,wide,tall){
    const {part,thinX}=torn
    for(const piece of [...this.pieces.values()]){
      const a=piece.parts[0]
      if(!a||piece.solids.length||Math.abs(thinX?a.p.x-part.p.x:a.p.z-part.p.z)>.3)continue
      const [x,y]=torn.at(a.p)
      if(((x-u)/(wide+.2))**2+((y-v)/(tall+.25))**2<1)this.wreck(piece,vec(),0,0)
    }
  }
  tearCeiling(a,p,wide){
    const rng=this.arena.random
    let sky=this.ceilings.get(a)
    if(!sky)this.ceilings.set(a,sky={torn:new TornCeiling(a),entries:[this.entries.get(a)].filter(Boolean),bay:bayAt(this.s.b,a.p)})
    if(!sky.entries.length)return 0
    const {torn}=sky,area=torn.sheet.open(p.x-torn.x,p.z-torn.z,wide,wide,rng)
    if(!area)return 0
    this.drop(sky.entries)
    sky.entries=[...torn.pieces(),...torn.trim(rng)].map(part=>this.draw(part,sky.bay))
    this.strew(Array.from({length:Math.min(6,1+Math.round(area))},()=>({...a,shape:'box',s:vec(.3+.3*rng(),.016,.25+.35*rng())})),p,Math.min(1.6,wide))
    return area
  }

  // --- lamps ------------------------------------------------------------------------
  // Puts a lamp out. Its fitting stays dark, or hangs by one end, or somebody
  // has pulled it off. Returns that fitting.
  douse(lamp,off=false){
    const {s}=this,rng=this.arena.random,tilt=rng()<.45?.2+.3*rng():0
    if(!s.made.lamps.includes(lamp))return null
    s.made.lamps=s.made.lamps.filter(l=>l!==lamp)
    for(const e of s.goods)if(e.lamp===lamp)this.hide(e.solid)
    for(const list of [s.goods,s.shell])for(const e of list){
      const a=e.drawn
      if(!a||a.piece||a.mat!==M.ROOM||Math.abs(a.p.y-lamp.p.y)>1.2||Math.hypot(a.p.x-lamp.p.x,a.p.z-lamp.p.z)>.3)continue
      if(dead(a)===a.param&&a.param%64!==ROOM.STEEL)continue
      if(off){this.hide(a);continue}
      const part={...a,param:dead(a)},long=Math.max(a.s.x,a.s.z)
      if(tilt&&long>1){
        // It hangs by the wire of its other end.
        part.p=a.p.clone().add(vec(0,-Math.sin(tilt)*long*.5,0))
        part.q=a.q.clone().multiply(a.s.x>a.s.z?rot(0,0,tilt):rot(tilt))
      }
      this.entries.delete(a)
      this.entries.set(part,e)
      e.drawn=part
      // It can belong to something that comes loose later.
      const i=s.made.parts.indexOf(a)
      if(i>=0)s.made.parts[i]=part
    }
    return lamp.fitting?{...lamp.fitting,param:dead(lamp.fitting)}:null
  }
}
function rubble(rng,brick,paint,wide){
  if(brick&&rng()<.8)return {shape:'rock',s:vec(.12+.1*rng(),.07+.04*rng(),.09+.06*rng()),color:BRICK,mat:M.ROOM,param:finish(ROOM.RAW)}
  const size=Math.min(.75,.1+wide*(.25+.5*rng()))
  return {shape:rng()<.45?'rock':'box',s:vec(size,.014+.02*rng(),size*(.4+.5*rng())),color:rng()<.4?PAINTS[paint]:GYPSUM,mat:M.ROOM,param:finish(ROOM.PAINT,1)}
}
export function wreckageOf(arena,s){
  s.wreckage??=new Wreckage(arena,s)
  s.wreckage.sync()
  return s.wreckage
}
