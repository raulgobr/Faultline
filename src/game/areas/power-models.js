import {vec,part,ID,MAT as M} from '../common.js'

export const SHEET=100          // corrugated steel, see render/materials/plant.js
export const cladding=0x707c81,pale=0xa9afac   // the paint of the halls

// Machines of Dynamo Flats that are one mesh each. tools/models/power.mjs bakes
// every one of them twice: as it is seen from afar, and with a + behind its name
// for a few metres. A box here is that of the mesh, in metres, in the frame in
// which the machine was drawn: its foot at y=0, or as its builder says.
export const BOX={
  pwTrafo:[[0,3.1,0],[7.2,5.2,4]],
  pwTurret:[[0,0,0],[.5,.36,.5]],pwCap:[[0,0,0],[.3,.24,.3]],
  pwBreaker:[[0,2.5,0],[1.1,5,4.2]],pwIsolator:[[0,2.5,0],[.6,5,3.2]],
  pwCage:[[0,5,0],[.7,10,.62]],
  pwLeg:[[0,0,0],[1.02,7.3,1.02]],pwShoe:[[0,0,0],[2.3,1.4,1.7]],
  pwMain:[[-.4,1.4,0],[12.9,3,5]],pwRack:[[0,4.8,0],[1.2,9.8,5.6]],pwSteam:[[0,10.2,0],[13.2,1.9,5.2]],
  // Around the vent stack: drawn for a radius of 4 m, the gallery for 5, and stretched to fit.
  pwDeck:[[0,0,0],[10,2.4,10]],pwRods:[[0,.5,0],[8,3,8]],
  pwFence:[[0,1.33,0],[7.8,2.66,.12]],
  // Bays of the halls, in the frame of a wall: x to the right, y up from its middle.
  pwSheet:[[0,0,0],[5.2,4,.36]],pwGlazed:[[0,0,0],[5.2,4,.36]],pwGlazedOpen:[[0,0,0],[5.2,4,.36]],
  pwGrille:[[0,.35,.2],[2.7,1.8,.2]],pwDownpipe:[[0,0,.3],[.3,4,.3]],pwWallLadder:[[0,0,.6],[.8,4,1]],pwTrays:[[0,.2,.35],[5.2,1.4,.5]],
  pwPlinth:[[0,0,.3],[5.2,4,.4]],pwRoller:[[0,0,.4],[5.2,4,.6]],pwDoor:[[0,0,.8],[5.2,4,1.6]]
}
// The part that shows a model at a place, turned by q and stretched by k.
export function piece(name,color,{at=null,q=ID,k=null,mat=M.METAL,param=0}={}){
  const [p,s]=BOX[name],a=part(p[0],p[1],p[2],s[0],s[1],s[2],color,mat,q,name,param)
  if(k){a.p.multiply(vec(...k));a.s.multiply(vec(...k))}
  a.p.applyQuaternion(q)
  if(at)a.p.add(at)
  return a
}
