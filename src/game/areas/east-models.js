import {ID,MAT as M,part,vec} from '../common.js'

// The baked models of the old quarter and the pier, see tools/models/east.mjs.
// Each has a box here, middle and size in metres, in the frame in which it was
// modelled: it stands on y=0 and looks along +z. The model may reach beyond its
// box. The baking tool reads the same list, so the two cannot drift apart.
export const EAST={
  // The lanes and the square
  marketStall:[0,1.36,0,3.2,2.72,2.3],marketBulbs:[0,2.16,.12,1.6,.12,.1],
  crateRound:[0,.12,0,.62,.24,.82],crateLong:[0,.12,0,.62,.24,.82],crateLeaf:[0,.12,0,.62,.24,.82],flowerBucket:[0,.28,0,.4,.56,.4],
  lampPost:[0,1.68,0,.32,3.36,.32],lampArms:[0,3.05,0,1.3,.4,.1],lampHead:[0,.45,0,.5,.9,.5],lampGlow:[0,.27,0,.3,.42,.3],
  paperString:[0,-.5,2.1,.24,1,3.8],bulbString:[0,-.8,5.9,.06,1.6,11.4],bulbStringLit:[0,-.85,5.9,.11,1.5,11.4],
  oldBench:[0,.49,0,1.9,.98,.62],cask:[0,.45,0,.66,.9,.66],washLines:[0,1.05,0,6.2,2.1,.5],
  // Small houses: z=0 is the face of the wall, y=0 the ground, or the top of the
  // wall for a gable
  houseDoorL:[0,1.8,.5,2,3.6,1.1],houseDoorR:[0,1.8,.5,2,3.6,1.1],houseUpper:[0,3.94,.06,8.3,.18,.14],socle:[0,.52,0,8.3,1.04,.08],
  quoins1:[0,1.95,0,.3,3.9,.4],quoins2:[0,3.9,0,.3,7.8,.4],quoinsPipe1:[0,1.95,0,.3,3.9,.4],quoinsPipe2:[0,3.9,0,.3,7.8,.4],
  smallGable:[0,1.95,-.1,8.3,3.9,.3],timberGable:[0,1.95,-.1,8.3,3.9,.3],eavesBoard:[0,0,0,16.8,.24,.42],
  // Tall houses: a bay of a storey, z=0 the face of the wall, y=0 its floor
  bayTrim:[0,2.1,.1,4.4,3.3,.3],bayShutters:[0,2.08,.04,5,2.72,.08],flowerBox:[0,.12,.12,1.36,.3,.26],oldCornice:[0,3.88,.28,5.24,.26,.62],belt:[0,0,0,5.22,.18,.3],
  oldPipe:[0,2,0,.13,4,.13],oriel:[0,2,.45,2.5,3.5,.9],orielFoot:[0,-.1,.4,2.1,.4,.7],orielRoof:[0,4.1,.45,2.8,.5,1.1],
  shopBoard:[0,3.4,.15,5.2,.8,.5],shopLamps:[0,2.925,.25,3.7,.1,.1],shopRiser:[0,.26,.06,5.16,.52,.16],shopDoor:[0,1.5,0,3.4,3,.2],
  awning:[0,2.98,.87,4.9,.12,1.62],bladeSign:[0,0,0,.1,.86,1],lanternArms:[0,2.8,.45,4.8,.6,.8],
  // Roofs
  gableStep:[0,0,0,1,1,1],atticWindow:[0,0,.04,1.5,2,.08],atticHoist:[0,.2,.5,1.5,2.4,1.4],
  stackTop:[0,.3,0,.98,.6,1.46],stackPot:[0,.3,0,.98,.6,1.46],dormer:[0,0,0,1.62,1.7,2.1],dormerRoof:[0,0,0,1.96,.16,2.5],ridgeTiles:[0,0,0,.34,.16,10.4],
  // Landmarks: what is part of a wall has its face at z=0
  clockFace:[0,0,.13,3.5,3.5,.26],archDoor:[0,2.1,.06,2.9,4.2,.12],slitWindow:[0,0,.09,.8,2.2,.16],lancet:[0,.3,.08,1.8,4,.16],roseWindow:[0,0,.08,2.04,2.04,.16],
  louvres:[0,0,.1,2.3,3,.4],churchBell:[0,.3,0,1.7,1.7,1.7],weatherCock:[0,.4,0,1.2,2.4,.6],
  marketPost:[0,2.5,0,.62,5,.62],marketBracket:[-.75,4.35,0,1.5,1.5,.1],marketRoof:[0,0,0,7.4,.14,5.36],marketTruss:[-3.2,1.1,0,6.4,2.5,.14],
  spoutFish:[0,.7,.1,.6,1.4,1.1],fountainBasin:[0,.48,0,7.8,.96,7.8],fountainBowl:[0,1.76,0,2.5,1.8,2.5],fountainCrown:[0,3.45,0,1.1,1.7,1.1],
  gatePost:[0,2.6,0,.8,5.2,.8],gateBeam:[0,5.33,0,8.2,1.2,.42],gateRoof:[0,6.6,0,9,.9,2.6],lamplighter:[.2,2.5,.1,1.9,5,1],plinth:[0,1.36,0,2.9,2.72,2.9],
  bandPost:[0,1.95,0,.3,3.9,.3],bandRail:[0,.55,0,3.1,1,.1],bandRoof:[0,4.8,0,8.6,1.9,8.6],flutedShaft:[0,0,0,1,4,1],columnFoot:[0,.24,0,1.12,.48,1.12],columnHead:[0,0,0,1.16,.3,1.16]
}
export const boxOf=name=>{const [x,y,z,w,h,d]=EAST[name];return {p:[x,y,z],s:[w,h,d]}}
// A model where it stands. `at` is the place of its origin, sx, sy and sz stretch it.
export function model(name,color=0xffffff,mat=M.PLAIN,{at=null,q=ID,sx=1,sy=1,sz=1,param=0}={}){
  const [x,y,z,w,h,d]=EAST[name],p=vec(x*sx,y*sy,z*sz)
  if(q!==ID)p.applyQuaternion(q)
  if(at)p.add(at)
  return part(p.x,p.y,p.z,w*sx,h*sy,d*sz,color,mat,q,name,param)
}
