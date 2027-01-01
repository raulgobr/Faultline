import {H,vec,clamp} from './common.js'
import {ROOM} from './room-kinds.js'
import {wreckageOf} from './indoor-wreckage.js'
import {bayAt,breaks,intact,ready} from './indoor-pieces.js'

// What a blow does inside an open storey before a whole bay gives way. A hit
// brings its `fitting`, the piece that was met, and the `storey` it is in. A
// partition gets a hole that one can climb through in the end, furniture
// breaks into boards and cushions, light things fly and lamps go out. Floors,
// stairs and the front break bay by bay as everywhere, see structure.js.
//
// `amount` counts rounds of the 50 mm gun. A full close blast of the shotgun
// is .56 of one, a pellet .06.
const PLASTER=.15,MASONRY=.6         // what opens a partition
const TOUGH=.3                       // what breaks an ordinary piece of furniture
const GYPSUM=[0xe6e3da,0xcfcbc1,0xb9b5ab]
const LIFT=vec(0,1.2,0)

// `glazing` 0 keeps glass out of the cue, `colors` paint its chips.
const burst=(arena,p,size,normal,colors)=>arena.emit('shatter',p.clone(),size,normal,{glazing:0,colors})
const against=(hit,dir)=>hit.normal?.lengthSq()>.1?hit.normal:dir.clone().negate()

function toughness(piece){
  if(piece.tough)return piece.tough
  let most=TOUGH
  for(const {shape,s,param} of piece.parts){
    const kind=param%64
    if(shape==='sofa'||shape==='bedding')most=Math.max(most,.7)
    else if(shape==='desk')most=Math.max(most,.42)
    else if(kind===ROOM.STONE&&s.x*s.y*s.z>.02)most=Math.max(most,1.4)
    else if(kind===ROOM.CABINET||kind===ROOM.SHELF)most=Math.max(most,.5)
  }
  return piece.tough=most
}

// A round, a beam or an axe that ends in something inside. Returns whether it
// is dealt with. Stairs and floors are left to the bay.
export function strikeInside(arena,hit,dir,amount=1){
  const {fitting:piece,storey:s}=hit
  if(!breaks(piece))return false
  if(!ready(s)||!intact(s,piece)||!piece.solid)return true
  const w=wreckageOf(arena,s)
  if(piece.wall)strikeWall(arena,w,hit,dir,amount)
  else if(piece.lamp)shootLamp(arena,w,hit)
  else if(piece.thing)knock(arena,w,hit,dir,amount)
  else strikePiece(arena,w,hit,dir,amount)
  w.done()
  return true
}
function strikeWall(arena,w,hit,dir,amount){
  const k=hit.fitting.solid.wall,torn=w.walls.get(k),brick=w.isBrick(k),wear=(w.wear.get(k)??0)+amount
  if(wear<(brick?MASONRY:PLASTER)*(torn?.6:1)){
    w.wear.set(k,wear)
    burst(arena,hit.p,.4+.5*amount,against(hit,dir),GYPSUM)
    return
  }
  w.wear.set(k,0)
  const wide=Math.min(.62,.14+.44*amount)*(brick?.75:1),area=w.tear(k,hit.p,wide,wide*1.15,dir)
  if(!area)return
  w.strain(.012)
  if(area>.3)w.chunk(k,hit.p,wide,dir.clone().multiplyScalar(2+3*arena.random()))
  burst(arena,hit.p,.7+2*wide,against(hit,dir),GYPSUM)
  arena.award(hit.p,torn?5:20,'structure',undefined,hit.storey.b)
}
function strikePiece(arena,w,hit,dir,amount){
  const piece=w.pieces.get(hit.fitting.solid.piece)
  if(!piece)return
  piece.wear+=amount
  if(piece.wear<toughness(piece)){
    // What stands near the place that was hit jumps off.
    let light=2
    for(const thing of w.s.made.loose)if(light&&thing.on===piece.n&&!w.gone(thing)&&thing.p.distanceTo(hit.p)<.35+.9*amount){
      light--
      w.toss(thing,dir.clone().multiplyScalar(1+4.3*amount).add(LIFT))
    }
    if(amount>.1)w.strew(w.chips(piece,3),hit.p,.7,dir)
    burst(arena,hit.p,.6+amount,against(hit,dir),w.colors(piece))
    return
  }
  const colors=w.colors(piece),left=w.wreck(piece,dir.clone().multiplyScalar(1.6+2.8*amount),2,2)
  w.strain(.008)
  burst(arena,left?.p??hit.p,1.3+.9*Math.min(1.2,amount),against(hit,dir),colors)
  arena.award(hit.p,35,'structure',undefined,hit.storey.b)
}
function knock(arena,w,hit,dir,amount){
  w.toss(hit.fitting.thing,dir.clone().multiplyScalar(1.4+Math.min(9,8*amount)).add(vec(0,.8+2*Math.min(1,amount),0)))
  arena.award(hit.p,10,'structure',undefined,hit.storey.b)
}
function shootLamp(arena,w,hit){
  w.douse(hit.fitting.lamp)
  arena.emit('spark',hit.p.clone(),.7,vec(0,-1,0))
  arena.emit('shatter',hit.p.clone(),.8,vec(0,-1,0),{glazing:1})
}

// A body has landed on it, or was thrown against it: `energy` in kilojoules.
// A chair that falls over does nothing. When a ceiling comes down there are
// dozens of them, and every one would have the storey built again. Returns
// whether the bay behind it is spared.
const DENT=1.2,APART=.25,CALM=.1
export function crushInside(arena,body,target,p,normal,v,energy){
  const {fitting:piece,storey:s}=target
  if(!breaks(piece))return false
  if(energy<DENT||body.struckUntil>arena.time||s.calm>arena.time)return true
  s.calm=arena.time+CALM
  body.struckUntil=arena.time+APART
  return strikeInside(arena,{...target,p:p.clone(),normal},vec(v.x,v.y,v.z).normalize(),Math.min(1.3,energy*.06))
}

// Makes a body of a chair, or of a whole counter with what is on it. Null when
// it has already gone.
export function loosen(arena,s,piece,velocity=vec(),spin=true){
  if(!ready(s)||!intact(s,piece))return null
  const w=wreckageOf(arena,s),obj=piece.thing?w.toss(piece.thing,velocity,spin):w.lift(w.pieces.get(piece.solid?.piece),velocity,spin)
  w.done()
  return obj
}
// What a grab pulls off: the thing itself, or a slab of the partition.
export function takeInside(arena,hit,dir){
  const {fitting:piece,storey:s}=hit
  if(!ready(s)||!intact(s,piece)||!piece.solid)return null
  if(piece.goods)return loosen(arena,s,piece,vec(),false)
  const w=wreckageOf(arena,s),out=hit.p.clone().addScaledVector(against(hit,dir),.4)
  let obj=null
  if(piece.lamp){
    const a=w.douse(piece.lamp,true)
    obj=a&&w.fling(a,out,vec())
  }else if(piece.wall){
    const k=piece.solid.wall
    if(w.tear(k,hit.p,.42,.5,dir))obj=w.fling(w.slab(k),out,vec())
    burst(arena,hit.p,1.4,against(hit,dir),GYPSUM)
  }
  w.done()
  return obj
}

// A mark that somebody else has made, a thin part in world coordinates. It is
// drawn for as long as the piece is there that was hit. Light things fly off
// and take none.
export function markInside(arena,hit,part){
  const {fitting:piece,storey:s}=hit
  if(!ready(s)||!piece?.solid||piece.thing||piece.lamp)return
  const w=wreckageOf(arena,s)
  w.mark(piece.solid,part,piece.bay)
  w.done()
}

// --- blasts --------------------------------------------------------------------
// Bays break up to about `radius` from the middle of a large blast. Around
// that crater partitions and ceilings tear, furniture breaks, light things fly
// or fall over and lamps go out, less and less with the distance.
const BODIES=9,THINGS=8,SLABS=4      // that one blast sets flying
const nearest=vec(),off=vec()
function toPart(center,{p,s}){
  nearest.set(clamp(center.x,p.x-s.x/2,p.x+s.x/2),clamp(center.y,p.y-s.y/2,p.y+s.y/2),clamp(center.z,p.z-s.z/2,p.z+s.z/2))
  return nearest.distanceTo(center)
}
// Whether anything of the blast gets into this storey: straight away, through
// floors that it has broken, or through a hole in the front.
function reaches({b,f,row},p){
  const bay=bayAt(b,p)
  if(Math.abs(p.x-b.x)>b.w/2||Math.abs(p.z-b.z)>b.d/2)return !row.tiles[bay].alive
  const from=clamp(Math.floor((p.y-b.base)/H),0,b.rows.length-1)
  for(let k=Math.min(f,from);k<Math.max(f,from);k++)if(b.rows[k].tiles[bay].alive)return false
  return true
}
export function blastInside(arena,storeys,center,radius){
  const size=Math.min(1,radius/9),range={edge:radius*clamp(.35+.08*radius,.5,1.1),rim:2.3*size,crush:2.2*size,push:5.2*size,dark:4.2*size}
  const left={bodies:BODIES,things:THINGS,slabs:SLABS},height=s=>Math.abs(s.b.base+s.f*H+1.8-center.y)
  for(const s of [...storeys].sort((a,b)=>height(a)-height(b))){
    const {b}=s,x=Math.max(0,Math.abs(center.x-b.x)-b.w/2),z=Math.max(0,Math.abs(center.z-b.z)-b.d/2)
    if(!ready(s)||Math.hypot(x,Math.max(0,height(s)-2),z)>range.edge+range.push||!reaches(s,center))continue
    const w=wreckageOf(arena,s)
    throwThings(arena,w,center,range,left)
    breakPieces(arena,w,center,range,left)
    openWalls(arena,w,center,range,left)
    w.strain(.06*size)
    w.done()
  }
}
const away=(arena,p,center,speed)=>off.subVectors(p,center).normalize().multiplyScalar(speed).clone().add(vec(0,1.5+1.5*arena.random(),0))
// Those next to the crater get the bodies, the others fall over.
function throwThings(arena,w,center,{edge,push},left){
  const near=[]
  for(const thing of w.s.made.loose)if(!w.gone(thing)){
    const d=thing.p.distanceTo(center)
    if(d<edge+push)near.push({thing,d})
  }
  near.sort((p,q)=>p.d-q.d)
  for(const {thing,d} of near){
    const force=clamp((edge+push-d)/push,0,1),falls=!w.stands(bayAt(w.s.b,thing.p))
    if((falls||force>.3)&&left.things>0){
      left.things--
      w.toss(thing,away(arena,thing.p,center,2.5+6*force))
    }else if(falls)w.lose(thing)
    else if(force>.12)w.topple(thing,off.subVectors(thing.p,center).setY(0).normalize().clone())
  }
}
function breakPieces(arena,w,center,{edge,crush},left){
  for(const piece of [...w.pieces.values()]){
    const a=piece.solids[0]??piece.parts[0]
    if(!a)continue
    const falls=!w.stands(bayAt(w.s.b,a.p)),d=toPart(center,a)
    if(!falls&&d>edge+crush*(.6+.8*arena.random()))continue
    const fly=Math.min(left.bodies,falls?1:2)
    left.bodies-=fly
    w.wreck(piece,away(arena,a.p,center,3.5),fly,0)
  }
}
function openWalls(arena,w,center,{edge,rim,dark},left){
  const {s}=w
  for(const {solid,wall} of s.shell.slice())if(wall&&solid){
    const over=edge+rim-toPart(center,solid)
    if(over<.1||!w.stands(w.bayOf(solid)))continue
    const p=nearest.clone(),wide=.4+over*.85
    if(w.tear(solid.wall,p,wide,.5+over*1.05,off.subVectors(solid.p,center))&&left.slabs-->0)
      w.chunk(solid.wall,p,Math.min(1,wide),away(arena,p,center,4))
  }
  for(const a of s.made.parts)if(a.param%64===ROOM.CEILING&&a.s.y<.05){
    const over=edge+rim*1.25-toPart(center,a)
    if(over>.2&&w.stands(bayAt(s.b,a.p)))w.tearCeiling(a,nearest.clone(),.4+over)
  }
  for(const lamp of s.made.lamps.slice())if(lamp.p.distanceTo(center)<edge+dark*(.7+.5*arena.random()))w.douse(lamp)
}
