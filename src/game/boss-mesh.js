// Where the bodies of Goliath hang on each other, and the boxes of its meshes. The meshes
// themselves are baked: tools/models/boss.mjs builds them, src/assets/models/boss.bin
// holds them, in a version for the distance and one for close by.
//
// Every body is made round its own joint: the hull round its middle, the gun deck on its
// ring, limbs hanging down from the hip, the knee and the ankle. x points right, y up,
// z back. On a limb +z is the outside of the bend.
export const THIGH=7.8,SHIN=12.6,ANKLE=1.25
export const HIPS=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,z])=>[x*4.7,.9,z*5.6])
export const RING=[0,2.3,.4],TRUNNION=[0,1.9,-3.9],HINGES=[-1,1].map(s=>[s*3.62,1.95,4.3]),NECK=[0,-.25,-7.7]
export const BORE=[0,0,-12.7],LENS=[0,-.35,-4.55],RACKS=[-1,1].map(s=>[s*2.3,4.35,1.3]),CHIN=[-1,1].map(s=>[s*2.55,-2.35,-5.9])
// The knee, where the ram inside the leg is held, and where it pushes.
export const RAM={from:[0,-2.3,-1.25],to:[0,-3.1,-1.3]}
// Middle and size of every mesh, in metres round its joint. Two of them are three metres
// long and set to their length by poseRam().
export const BOXES={
  goHull:{p:[0,-.5,.2],s:[12.6,7.4,17]},
  goHullPlates:{p:[0,0,-.7],s:[8.7,4.8,14.8]},
  goHullLamps:{p:[0,1.86,-6.6],s:[6.92,.34,.08]},
  goHullBeacons:{p:[0,.6,7.8],s:[6.8,1.42,.54]},
  goHullGlow:{p:[0,-.15,8.13],s:[3.8,1.4,.02]},
  goChin:{p:[0,-.07,-1.2],s:[1.3,1,3.6]},
  goDeck:{p:[0,4,-.4],s:[7.6,7.9,9.8]},
  goDeckPlates:{p:[0,2.8,-1.3],s:[7.2,4.8,6.6]},
  goFunnelGlow:{p:[0,6.9,3.55],s:[2.18,.05,.74]},
  goGun:{p:[0,0,-5.7],s:[2,1.9,14]},
  goWing:{p:[.25,0,-2.4],s:[.5,2.6,4.6]},
  goGrilleHeat:{p:[.15,0,-2.4],s:[.02,2.24,4.2]},
  goHead:{p:[0,.7,-2],s:[4,4.4,6]},
  goHeadPlates:{p:[0,.34,-2.7],s:[3.8,1.9,3]},
  goVisor:{p:[0,.36,-4.21],s:[2,.12,.06]},
  goLens:{p:[0,-.35,-4.59],s:[1.56,1.56,.1]},
  goThigh:{p:[0,-3.5,.3],s:[2.6,9.2,4]},
  goThighPlates:{p:[0,-3.7,.2],s:[2.5,5,2.5]},
  goCylinder:{p:[0,0,0],s:[.66,3,.66]},
  goPiston:{p:[0,0,0],s:[.36,3,.36]},
  goShin:{p:[0,-6,-.1],s:[2.9,14.6,2.7]},
  goShinPlates:{p:[0,-4.9,.7],s:[2.2,11.7,1.6]},
  goFoot:{p:[0,-.35,0],s:[5.2,1.8,7.1]}
}
// Parameters of its painted parts, the shader adds dust and wear by them: the body, a
// shin, a foot, a thigh. BURNT is taken off each of them when it has burnt out.
export const WORN={BODY:-7,SHIN:-8,FOOT:-9,THIGH:-10},BURNT=10
