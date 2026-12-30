import {vec,UP,FORWARD,seededChoice} from './common.js'
import {CrowdRig,FallPose} from './crowd-model.js'
import {displayWalk} from './crowd-motion.js'
import {CrowdSim} from './crowd-sim.js'
export {crewHeight,hostileCrew} from './crowd-person.js'

const SKIN=[0x8c5841,0xc18965,0xe3ab86,0xf1c6a5,0xa66b4d,0x68422f]
const HAIR=[0x302a2b,0x533933,0x211c1a,0x795b43,0xac8c58,0x867c6f]
const COATS=[0x354968,0x273b4b,0xcdcbc4,0x94372c,0x46584b,0x201e24,0x92816d,0xbc843e,0x748e9f,0x57524c]
const PANTS=[0x283143,0x504d49,0x2d2929,0x63554a,0x485a73,0x1f2226]
const UNIFORM={engine:0x493d32,patrol:0x20324c,apc:0x687052}
const forward=vec(), right=vec(), up=vec(), shift=vec()
const hitPose=new CrowdRig()

const layers=[
  {full:8,medium:17,far:80,nearTick:30,farTick:67},
  {full:15,medium:31,far:113,nearTick:47,farTick:95},
  {full:24,medium:48,far:158,nearTick:62,farTick:118}
]

function wardrobe(role,rng){
  const pick=list=>seededChoice(rng,list)
  const suit=rng()<.24, uniform=UNIFORM[role], pants=uniform||pick(PANTS)
  return {skin:pick(SKIN),hair:pick(HAIR),pants,coat:uniform||(suit?pants:pick(COATS)),
    shoe:uniform||rng()<.81?0x242326:0xb6b4ae,long:rng()<.3,short:!suit&&rng()<.29,
    guard:rng()<.41,suit,bag:!suit&&rng()<.27?pick(PANTS):0,
    size:.926+rng()*.161,width:uniform?.415:.356+rng()*.081}
}

// Outfits and the drawn pose. Everything that people decide and do is in
// CrowdSim, which knows nothing about cameras or limbs.
export class Crowd extends CrowdSim{
  constructor(arena){
    super(arena,{wardrobe,layers})
    this.rig=new CrowdRig()
    this.parts=this.rig.parts
    this.jets=[]
  }
  captureReaction(a){
    const sample=new FallPose(a)
    this.capturePose(a,sample)
    a.reactionPose=sample
  }
  // Record the limb positions that are on screen right now.
  capturePose(a,sample){
    hitPose.begin()
    hitPose.draw(a,0,displayWalk(a,{alpha:1},this.dt,0,this.arena.craters),sample)
  }
  build(view){
    const {rig}=this
    rig.begin()
    this.jets.length=0
    const detail=Math.min(this.arena.detail??2,view.quality==='low'?0:view.quality==='medium'?1:2)
    const {full,medium,far}=layers[detail]
    const field=this.cutCount?this.arena.craters:null
    const vertical=Math.tan((view.fov||72)*Math.PI/360)
    const horizontal=vertical*(view.aspect||globalThis.innerWidth/globalThis.innerHeight||16/9)
    forward.copy(FORWARD).applyQuaternion(view.q)
    up.copy(UP).applyQuaternion(view.q)
    right.set(1,0,0).applyQuaternion(view.q)
    this.occupants.build(view,detail,this.time,forward,right,up,horizontal,vertical)
    for(const person of this.people){
      if(view.resetMotion&&person.motion)person.motion.span=0
      const d=shift.subVectors(person.p,view.eye).lengthSq()
      if(d>far*far)continue
      const depth=shift.dot(forward)
      if(!person.jet&&(depth< -1.7 || Math.abs(shift.dot(up))>depth*vertical+2.6 ||
        Math.abs(shift.dot(right))>depth*horizontal+2))continue
      if(d>144&&!person.jet&&this.occupants.sight.hidden(shift.x,shift.y+.87,shift.z,1.3,1.48,1.3))continue
      const lod=d<full*full?0:d<medium*medium?1:2
      rig.draw(person,lod,displayWalk(person,view,this.dt,lod,field))
      if(person.jet){
        rig.hose(person)
        this.jets.push(person)
      }
    }
    return this.parts
  }
}
