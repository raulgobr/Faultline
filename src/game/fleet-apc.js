import {ID,MAT as M,rot} from './common.js'

// The eight-wheeled carrier of the army. Its body, turret and gun are baked
// models (tools/models/apc.mjs), each of them with a close-up that shows every
// bolt. y=0 is the road and -z the front, as in fleet.js. The boxes are what a
// part covers without its fittings, and the scale of its model.
export const APC={
  hull:{p:[0,1.36,-.09],s:[2.9,1.72,7]},
  turret:{p:[0,2.56,-.42],s:[1.76,.62,1.76]},
  gun:{p:[0,2.5664,-2.33],s:[.6,.48,2.62]}
}
// The paint of materials/army.js: camouflage that goes on from part to part,
// paint of one colour, and the cloth of tents and uniforms.
export const ARMY={CODE:150,HULL:150,TURRET:151,TRUCK:152,PLAIN:153,CLOTH:154}
const PAINT=0x636d58,HUB=0x434a3c,RUBBER=0x15181c,DARK=0x2a3136
const LAMP=0xffefcb,STOP=0xe4271b,AMBER=0xffa426
const SIDES=[-1,1],AXLES=[-2.395,-1.082,1.048,2.393]
const FORWARD=rot(Math.PI*.5),FACE_UP=rot(Math.PI)
// Turret axis, the pin of the gun and how far its muzzle is from there.
const AXIS=[0,2.239,-.511],PIN=[0,2.5664,-1.3237],REACH=2.329

export function carrier(m,wheel){
  const {u,box,hull,joint,muzzle}=m
  hull(0,.93,0,2.77,.832,7.143,44)
  hull(0,1.719,.139,2.502,.989,6.426,23)
  hull(0,2.452,-.366,1.813,.638,2.05,9)
  for(const z of [-2.016,1.998])hull(0,.39,z,2.796,.78,2.47,12)
  const model=(name,{p,s},paint)=>{box(...p,...s,PAINT,M.METAL,ID,name).param=paint}
  model('apcHull',APC.hull,ARMY.HULL)
  for(const side of SIDES){
    for(const z of AXLES)wheel(m,side,1.267,z,.578,.414,HUB)
    // What shines sits in the bowls and cages of the hull.
    box(side*1.005,1.415,-3.418,.112,.03,.112,LAMP,M.GLOW,FORWARD,'drum')
    box(side*1.095,1.563,3.518,.177,.084,.02,STOP,M.GLOW)
    box(side*1.095,1.472,3.518,.177,.061,.02,AMBER,M.GLOW)
  }
  // The spare wheel lies on the roof, on the left behind the hatches.
  box(-.5,2.40,2.70,1.152,.3,1.152,RUBBER,M.TIRE,FACE_UP,'tyreLug')
  box(-.5,2.40,2.70,.71,.3,.71,DARK,M.METAL,FACE_UP,'rim')
  box(-.5,2.40,2.70,.3,.69,.69,HUB,M.METAL,rot(0,0,Math.PI*.5),'armyR')
  u.recoil=.132
  u.turret=joint(...AXIS,()=>{
    model('apcTurret',APC.turret,ARMY.TURRET)
    u.gun=joint(...PIN,()=>{
      model('apcGun',APC.gun,ARMY.TURRET)
      muzzle(PIN[0],PIN[1],PIN[2]-REACH)
    })
  })
}

