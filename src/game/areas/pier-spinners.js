import {vec,quat,clamp,part,placed,rot,ID,TAU,UP,MAT as M} from '../common.js'
import {displayed} from '../motion.js'
import {blame} from '../score.js'
import {TAG} from '../tracks.js'
import {model,placeMoving,withCloseUp} from './pier-models.js'
import {piece} from './pier-shapes.js'

// The small rides: what turns, swings or falls on a structure that stands still.
// As long as that member stands it is only drawn in its place. When it falls, the
// horses, chairs and seats come loose as ordinary bodies.
const G=9.81,FAR=340,SHADOW=130
const BRASS=0xc99a3f,CREAM=0xf0e6cf,BULB=0xffce7a
const HIDES=[0xf0e9da,0x8d5a3c,0x3e3a38,0xc9a06a],SADDLES=[0xc9503d,0x3f7f9f,0xdba23a,0x4f8a5c]
const SEATS=[0xd5604a,0xe2a93b,0x3f9a96,0x4c7fb0]
const DIPS=[0,.9,2.1,3.3,4.4,5.2]
const HALT=1.2                    // seconds in which its clock stops without current
const LOWERED=.25                 // how fast a crew lets the drop ride down again, as a share of its way up

const spot=vec(),tilt=quat(),Z=vec(0,0,1)

// ---- What each ride carries: `items` move on their own, `crown` as one piece.

function carousel(){
  const items=[]
  for(const [n,r,k] of [[8,5.05,0],[6,3.45,1]])for(let i=0;i<n;i++)items.push({r,a:(i+.5*k)/n*TAU,dip:DIPS[(i*2+k)%6],mass:.12,size:vec(.5,1.5,1.7),
    parts:[piece('mare',HIDES[(i+k)%4],M.PLAIN,{at:vec(0,-.75,0)}),piece('tack',SADDLES[(i+k*2)%4],M.PLAIN,{at:vec(0,-.75,0)}),
      part(0,.55,.0,.055,3.7,.055,BRASS,M.METAL,ID,'rod')]})
  for(const o of items)withCloseUp(o.parts,[model('twistPole',BRASS,M.METAL,{at:vec(0,.55,0)}),...o.parts.slice(0,2)])
  const crown=[part(0,.04,0,12.3,.1,12.3,0xb98d55,M.WOOD,ID,'barrel'),part(0,-.08,0,12.5,.18,12.5,0xb5493c,M.PLAIN,ID,'barrel')]
  for(let i=0;i<12;i++){const a=i/12*TAU;crown.push(part(Math.sin(a)*6.13,.02,Math.cos(a)*6.13,.13,.13,.13,BULB,M.GLOW,ID,'ball'))}
  return {items,crown:withCloseUp(crown,[model('turntable',0xb5493c,M.PLAIN,{at:vec(0,.09,0)})]),height:.72,pace:.42}
}
function swings(){
  const items=[]
  for(let i=0;i<16;i++)items.push({r:i%2?5.3:3.7,a:i/16*TAU,mass:.05,size:vec(.6,.9,.55),hang:6.4,parts:[
    part(0,-6.42,0,.52,.07,.46,SEATS[i%4],M.PLAIN),part(0,-6.12,.21,.52,.56,.06,SEATS[i%4],M.PLAIN),
    ...[-1,1].map(s=>part(s*.25,-3.1,0,.035,6.3,.035,0x9aa09f,M.METAL,ID,'rod'))]})
  const crown=[part(0,.5,0,12.6,.5,12.6,0x3f8f97,M.PLAIN,ID,'barrel'),part(0,1.5,0,11.4,1.7,11.4,CREAM,M.PLAIN,ID,'cone'),
    part(0,.16,0,11.6,.2,11.6,0xe2a93b,M.PLAIN,ID,'barrel')]
  for(let i=0;i<20;i++){const a=i/20*TAU;crown.push(part(Math.sin(a)*6.32,.5,Math.cos(a)*6.32,.2,.2,.2,BULB,M.GLOW,ID,'ball'))}
  for(const [i,o] of items.entries())withCloseUp(o.parts,[model('swingChair',SEATS[i%4])])
  return {items,crown:withCloseUp(crown,[model('swingCrown',0x3f8f97)]),height:12.2,pace:.95}
}
function drop(){
  const crown=[part(0,0,0,4.6,.35,4.6,0x3a4a5c,M.METAL,ID,'barrel'),part(0,2.1,0,4.5,.2,4.5,0xd5604a,M.PLAIN,ID,'barrel')]
  for(let i=0;i<12;i++){
    const a=i/12*TAU,q=rot(0,a),at=(r,y)=>[Math.sin(a)*r,y,Math.cos(a)*r]
    crown.push(part(...at(2.72,.32),.6,.12,.56,SEATS[i%4],M.PLAIN,q),part(...at(2.42,.98),.6,1.3,.14,SEATS[i%4],M.PLAIN,q),
      part(...at(2.78,1.05),.44,.5,.07,0x24282b,M.PLAIN,q),part(...at(2.26,2.24),.16,.16,.16,BULB,M.GLOW,ID,'ball'))
  }
  return {items:[],crown:withCloseUp(crown,[model('dropSeats',0xd5604a)]),height:1.1,pace:0,mass:2.6}
}
// Cups that turn about themselves while the floor carries them around.
function cups(){
  const items=[],crown=[part(0,0,0,11.8,.08,11.8,0xd9c9a4,M.WOOD,ID,'barrel')]
  for(let i=0;i<8;i++){
    const color=SEATS[i%4]
    items.push({r:4.1,a:i/8*TAU,cup:true,turn:i%2?1:-1,mass:.3,size:vec(2,1.1,2),parts:[part(0,-.45,0,2.3,.07,2.3,CREAM,M.PLAIN,ID,'barrel'),part(0,.02,0,1.9,.86,1.9,color,M.PLAIN,ID,'barrel'),
      part(0,.46,0,2,.07,2,CREAM,M.PLAIN,ID,'barrel'),part(0,.5,0,1.62,.02,1.62,0x3b2f2a,M.PLAIN,ID,'barrel'),part(1.12,.04,0,.62,.62,.9,color,M.PLAIN,ID,'ring'),part(0,.62,0,.5,.06,.5,BRASS,M.METAL,ID,'barrel'),part(0,.55,0,.07,.3,.07,BRASS,M.METAL,ID,'rod')]})
  }
  for(let i=0;i<16;i++){const a=i/16*TAU;crown.push(part(Math.sin(a)*5.8,.08,Math.cos(a)*5.8,.12,.12,.12,BULB,M.GLOW,ID,'ball'))}
  for(const [i,o] of items.entries())withCloseUp(o.parts,[model('teaCup',SEATS[i%4])])
  return {items,crown:withCloseUp(crown,[model('teaFloor',0x46958f,M.PLAIN,{at:vec(0,.04,0)})]),height:.45,pace:.5}
}
const KINDS={carousel,swings,drop,cups}
// The drop ride: seconds to load, to be pulled up, to wait and to fall.
const TOP=36,UPWARDS=2.7,LOAD=7,HOLD=2.6,BRAKE=13
const fallTime=Math.sqrt(2*(TOP-BRAKE)/G),fallSpeed=G*fallTime,brakeTime=2*BRAKE/fallSpeed
const ROUND=LOAD+TOP/UPWARDS+HOLD+fallTime+brakeTime
const falls=t=>t%ROUND>=ROUND-fallTime-brakeTime
export function dropHeight(t){
  t%=ROUND
  if(t<LOAD)return 0
  t-=LOAD
  if(t<TOP/UPWARDS)return t*UPWARDS
  t-=TOP/UPWARDS
  if(t<HOLD)return TOP
  t-=HOLD
  if(t<fallTime)return TOP-.5*G*t*t
  t-=fallTime
  return BRAKE-fallSpeed*t+.5*fallSpeed/brakeTime*t*t
}

export class Spinner{
  constructor(arena,{kind,x,z,def,member,holds,foreign,seed=0}){
    Object.assign(this,{arena,kind,def,member,holds,foreign,...KINDS[kind]()})
    this.name=kind
    // Without current its bulbs are out. Those on the close-up always shine, see finishes.js.
    this.dull=Object.assign(this.crown.filter(o=>o.mat!==M.GLOW),{closeUp:this.crown.closeUp})
    this.p=vec(x,this.height,z)
    this.q=quat()
    this.s=vec(13,3,13)
    this.time=seed*7.3
    this.angle=seed
    this.speed=0
    this.lit=true                 // whether it has current, see pier-rides.js
    this.rate=1                   // of its clock
    this.crank=this.empty=false   // whether a crew is at work, and has brought everybody down
    this.gallop=0                 // how far the horses are
    this.sway=0
    this.gone=false
    this.near=false
    for(const o of this.items){o.p=vec();o.q=quat();o.s=o.size}
    this.pose()
  }
  // Up in the air, where nobody gets off.
  get stuck(){return !this.lit&&this.rate<=0&&!this.gone&&!this.empty&&this.p.y>this.height+1}
  step(dt,near,check){
    if(this.gone)return
    const {arena,def}=this
    if(check&&!this.holds(arena,def,this.member))return blame(arena,this.foreign(arena,def),()=>this.scatter())
    this.near=near
    if(!near)return
    // Without current the winch of the drop ride holds it where it is. Once it falls
    // nothing does, and the brakes at the foot of the tower are magnets.
    const drop=this.kind==='drop',runs=this.lit||drop&&falls(this.time),back=drop&&this.crank&&this.time%ROUND>LOAD
    this.rate+=clamp((runs?1:back?-LOWERED:0)-this.rate,-dt/HALT,dt/HALT)
    this.time+=dt*this.rate
    // Runs for a while, slows down, lets people off and starts again.
    const t=this.time%52,goal=drop||!this.lit||t>40?0:this.pace
    this.speed+=(goal-this.speed)*Math.min(1,.35*dt)
    if(!goal&&this.speed<.004)this.speed=0
    this.angle=(this.angle+this.speed*dt)%TAU
    this.gallop+=2.1*Math.min(1,this.speed*3)*dt
    this.pose()
  }
  pose(){
    const {p,q,height,items,speed}=this
    if(this.kind==='drop'){p.y=height+dropHeight(this.time);return}
    q.setFromAxisAngle(UP,this.angle)
    for(let i=0;i<items.length;i++){
      const o=items[i],a=o.a+this.angle,s=Math.sin(a),c=Math.cos(a)
      if(o.hang){
        // The chairs fly out until their chains point along weight and swing.
        const out=Math.min(1.15,Math.atan(speed*speed*(o.r+o.hang*.55)/G))
        o.p.set(p.x+s*o.r,height+.3,p.z+c*o.r)
        o.q.setFromAxisAngle(UP,a+Math.PI/2).multiply(tilt.setFromAxisAngle(Z,out))
      }else if(o.cup){
        o.p.set(p.x+s*o.r,height+.53,p.z+c*o.r)
        o.q.setFromAxisAngle(UP,o.a*3+this.angle*2.6*o.turn)
      }else{
        o.p.set(p.x+s*o.r,height+.98+Math.sin(this.gallop+o.dip)*.22,p.z+c*o.r)
        o.q.setFromAxisAngle(UP,a+Math.PI/2+Math.PI)
      }
    }
  }
  // Half of them are enough to see that all of it has come down.
  scatter(){
    const {arena,items,p}=this
    this.gone=true
    const loose=(o,at,q,s,mass,parts,out)=>{
      const body={kind:'rubble',ride:true,rubble:true,active:true,p:at,q,s,mass,parts}
      arena.addRubble(body,out,true)
    }
    items.forEach((o,i)=>{
      if(i%2)return
      const out=vec(o.p.x-p.x,0,o.p.z-p.z).setLength(1.5+this.speed*o.r)
      if(o.hang){
        // Only the seat: its chains stay with the crown.
        const at=spot.set(0,-6.2,.1).applyQuaternion(o.q).add(o.p).clone()
        loose(o,at,o.q.clone(),o.size,o.mass,placed(o.parts.slice(0,2),vec(0,6.2,-.1)),out)
      }else loose(o,o.p.clone(),o.q.clone(),o.size,o.mass,o.parts,out)
    })
    const flat=this.kind==='swings'?vec(12.6,2.2,12.6):this.kind==='drop'?vec(5.6,2.4,5.6):null
    if(flat)loose(null,p.clone().setY(p.y+1),this.q.clone(),flat,this.mass??1.8,placed(this.crown,vec(0,-1,0)),vec())
    arena.emit('steelBreak',p.clone(),4,UP,null)
  }

  draw(scene,view,cast){
    if(this.gone)return
    const {eye}=scene,x=this.p.x-eye.x,y=this.p.y-eye.y,z=this.p.z-eye.z,far=x*x+y*y+z*z
    if(far>FAR*FAR||!scene.visible(x,y,z,9)&&!(cast&&far<SHADOW*SHADOW))return
    const shadow=cast&&far<SHADOW*SHADOW,near=far<190*190
    const place=(o,parts,radius)=>{
      const {p,q}=displayed(o,view)
      placeMoving(scene,parts,p,q,scene.tracks.follow(o,p,q)*TAG,scene.closeTo(p.distanceToSquared(eye),radius))
      if(shadow)scene.shadowObjects.place(scene.model(parts),p,q)
    }
    place(this,this.lit?this.crown:this.dull,6.5)
    if(near)for(const o of this.items)place(o,o.parts,o.hang??1.2)
  }
}
