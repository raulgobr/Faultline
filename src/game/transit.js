import {EDGE,clamp,quat,vec} from './common.js'
import {flatAt} from './world.js'
import {end as DECK_END} from './harbor.js'
import {course,distance,flows,streetTarget} from './corridor.js'
import {legAt,paceLimit} from './route-legs.js'
import {TRACKS} from './street-graph.js'
import {seekAnotherWay} from './arrivals.js'
import {crossings} from './street-net.js'

// What a unit does on the long part of its way that it does not do in its last
// street: hurry, cross a bridge, stop before a gap and look for another way.
// The land is flat, and so are the dams. The roads to the tunnels lie a little
// higher.
const PIER=.042
const point={x:0,z:0,fx:0,fz:0,scale:1}
const X=vec(1),tilt=quat()

const outward=(x,z)=>Math.max(Math.abs(x),Math.abs(z))
function bridgeAt(arena,x,z){
  const d=outward(x,z),k=Math.abs(x)>Math.abs(z)?x<0?1:3:z<0?0:2
  return d<EDGE||d>DECK_END?null:arena.bridges?.find(b=>b.k===k)??null
}
const inland=(x,z,margin)=>!!flatAt(x,z)&&(!margin||
  !!(flatAt(x-margin,z)&&flatAt(x+margin,z)&&flatAt(x,z-margin)&&flatAt(x,z+margin)))
function heightAt(arena,x,z){
  if(inland(x,z,0))return 0
  const bridge=bridgeAt(arena,x,z)
  return bridge?bridge.surfaceAt(point.x===x&&point.z===z?point:{x,z}):PIER
}
const breaking=(bridge,at,reach)=>{
  if(bridge?.moving.size)for(const panel of bridge.moving){
    if(panel.failure&&at+reach>=panel.start&&at-reach<=panel.end)return true
  }
  return false
}

// Follow the road over a deck. False when the ground under one of the axles is
// gone: then the vehicle has to fall.
export function ride(arena,u,r){
  const {x,z}=u.p
  // The landing craft holds the wheels on its ramp, see landing-deck.js.
  if(r.travel<r.ramp)return true
  if(inland(x,z,u.s.z*.5)){
    if(r.lifted){
      u.p.y=u.s.y*.5+.035
      r.lifted=false
    }
    return true
  }
  r.lifted=true
  const fx=-2*u.q.y*u.q.w,fz=2*u.q.y*u.q.y-1,axle=u.s.z*.31
  const bridge=bridgeAt(arena,x,z)
  if(breaking(bridge,outward(x,z),u.s.z*.5+.1))return false
  const front=heightAt(arena,x+fx*axle,z+fz*axle),rear=heightAt(arena,x-fx*axle,z-fz*axle)
  if(front===null||rear===null||Math.abs(front-rear)>.8)return false
  u.p.y=u.s.y*.5+.035+(front+rear)*.5
  if(front!==rear)u.q.multiply(tilt.setFromAxisAngle(X,Math.atan2(front-rear,2*axle)))
  return true
}

// Where the deck ahead ends, measured along the route.
function gapOn(r,{bridge,from,to},side=0){
  const width=r.width*.9
  for(let d=Math.max(from,r.travel-r.half);d<=to;d+=2){
    const p=course(r,d,point),{fx,fz}=p
    p.x-=fz*side
    p.z+=fx*side
    if(bridge.surfaceAt(p,width)===null||breaking(bridge,Math.abs(crossings[bridge.k].axis?p.x:p.z),3))return d
  }
  return Infinity
}
// A hole that covers only some of the lanes leaves room to drive around it.
const SWING=14
function aroundHole(r,deck){
  if(r.bypass||deck.gap-r.travel<r.half+SWING+3)return
  let end=deck.gap
  while(end<deck.to&&gapOn({...r,travel:end+r.half},{...deck,from:end,to:end+.5})<Infinity)end+=2
  for(const offset of TRACKS){
    if(!offset||gapOn({...r,travel:deck.gap-6},{...deck,from:deck.gap-6,to:Math.min(deck.to,end+6)},offset)<Infinity)continue
    r.bypass={from:deck.gap-r.half-SWING-2,to:end+r.half+SWING+2,offset,ramp:SWING}
    deck.gap=gapOn(r,deck)
    return
  }
}
// Does the deck carry the vehicle on the track that it wants to take now?
export function holds(r){
  for(const deck of r.decks??[])if(deck.bridge.revision&&deck.to>r.travel&&deck.from<r.bypass.to&&
    gapOn(r,{...deck,to:Math.min(deck.to,r.bypass.to)})<Infinity)return false
  return true
}
// Metres of road that are left. A deck is looked at again when it changes.
export function deckRoom(r){
  let room=Infinity
  for(const deck of r.decks){
    const {revision}=deck.bridge
    if(!revision||r.travel>deck.to+r.half)continue
    if(deck.seen!==revision){
      deck.seen=revision
      deck.gap=gapOn(r,deck)
      if(deck.gap<Infinity)aroundHole(r,deck)
    }
    room=Math.min(room,deck.gap-r.travel-r.half-2.5)
  }
  return Math.max(0,room)
}

// Speed for the road ahead: bends, and the calmer pace of the last street.
// Whoever was called before the star fell due does not get there before it.
const NO_SLOWER=8
export function hurry(r,due=0,swift=1){
  if(r.travel>=r.lead)return r.cruise
  const calm=Math.sqrt(r.cruise**2+1.3*r.brake*(r.lead-r.travel))
  let top=paceLimit(r,Math.min(r.haste*swift,calm),r.brake*.8,r.grip)
  if(due>0)top=Math.min(top,Math.max(NO_SLOWER,(r.length-r.travel)/due))
  if(r.bypass)top=Math.min(top,Math.max(9,r.bypass.ramp*Math.sqrt(r.grip/(6*Math.abs(r.bypass.offset)))))
  return top
}
// The tunnels are far out. So whoever comes in drives faster up to where the
// player can make him out, and at the pace of the city from there on.
const SWIFT=.65,NEAR=240,FAR=400
// Where the signals are dead a siren clears no crossing any more. Everybody feels his
// way over, at this share of the pace.
const GROPING=.6
export function swiftness(arena,u){
  const player=arena.trafficGrid?.player
  if(!player||u.route.out||u.errand)return 1
  const far=clamp((Math.hypot(player.eye.x-u.p.x,player.eye.z-u.p.z)-NEAR)/(FAR-NEAR),0,1)
  const swift=(1+SWIFT*far)*(arena.response?.lines?.pace(u.kind)??1)
  return arena.power&&!arena.power.signalled(u.p.x,u.p.z)?swift*GROPING:swift
}
export const reversing=r=>legAt(r,r.travel).way<0

// Give up on a street after some seconds, later when only the traffic is in the
// way. A road that has been cut is no reason to wait at all. Everybody looks
// at most this often.
const PATIENCE=3.5,QUEUED=11,BEAT=.8,MOVED=48,PINNED=1.8
const RESCUE={engine:true,ambulance:true}
function goal(arena,u){
  // `bound` is where it is wanted, if a landing craft found no way there. Whoever has an
  // errand drives to its own place, see missions-convoy.js.
  if(RESCUE[u.kind]||u.errand)return u.bound??u.route.target
  const {response}=arena
  return response&&!response.hidden&&response.lastKnown||u.route.target
}
// The deck ahead has a gap that nobody gets around.
const cutOff=r=>!r.bypass&&r.decks.some(d=>d.gap<Infinity&&d.gap>r.travel-r.half)
// Whoever is boxed in for this long gives up. In front of a gap there is less
// to wait for, once no other way was found.
const BOXED_IN=20,NO_WAY=5
export const givenUp=r=>r.waiting>NO_WAY&&(r.waiting>BOXED_IN||!!r.decks&&cutOff(r))
export function reconsider(arena,u){
  const r=u.route,{time}=arena
  if(time<r.nextLook||r.out)return false
  r.nextLook=time+BEAT+(u.order??0)%5*.07
  if(arena.planned===time)return false
  const cut=cutOff(r)
  // Knocked out of its line and held there by a wreck, a unit goes on from
  // where it stands.
  const pinned=!!r.skid&&r.waiting>PINNED
  const stuck=!pinned&&(r.waiting>(r.block&&flows(r.block)?QUEUED:PATIENCE)||cut&&u.speed<.5)
  const target=goal(arena,u),moved=pinned||distance(streetTarget(target,arena.areas),r.target)>MOVED&&r.travel<r.lead-20
  if(!stuck&&!moved)return false
  arena.planned=time
  if(!seekAnotherWay(arena,u,target,stuck))return false
  u.bound=null
  return true
}
