import {ID,MAT as M,part,vec} from '../common.js'

// The shapes of Pinewood: middle and size of the box of each, in metres. The
// table is written by tools/models/pinewood.mjs whenever the set is baked.
export const PINE={
  pineAntlers:[0,0.264,0.162,1.409,1.128,0.325],
  pineBandWheel:[0,0,0,1.267,1.3,0.2],
  pineBark:[0.032,0,0.017,0.878,0.004,0.927],
  pineBarrel:[0,0.45,0.01,0.68,0.9,0.669],
  pineBoards:[0,0.609,0,4.2,1.218,1.2],
  pineBooth:[-0.59,1.89,0,3.98,3.9,2.2],
  pineBurner:[0,5.493,0,8.969,11.018,9.2],
  pineBus:[-0.006,1.78,0.005,2.521,2.5,10.65],
  pineCamper:[0.433,1.241,0.014,5.834,2.483,2.122],
  pineCanoe:[0,0.321,0,0.938,0.643,5.028],
  pineCanoeRack:[0,1.15,0,2.2,2.3,2.84],
  pineCarriage:[0,0.785,0.62,5.4,1.55,1.26],
  pineCorner:[0.08,1.415,0.09,0.741,2.831,0.72],
  pineCyclone:[0,2.775,-0.425,2.079,5.55,2.95],
  pineDoor:[0,1.125,0.05,1.34,2.27,0.16],
  pineDust:[-0.01,0,0.024,0.843,0.004,0.91],
  pineEdger:[0,1.7,0,2.379,3.4,1.8],
  pineFalseFront:[0,1.11,0.12,10.5,2.22,0.42],
  pineFireRing:[0.019,0.279,0.012,1.938,0.618,1.981],
  pineFirewood:[0,0.665,0,2.4,1.33,0.45],
  pineGrapple:[0,-0.626,0,2.068,2.652,0.9],
  pineGrit:[0.013,0,0,0.921,0.004,0.94],
  pineHarvester:[0,3.07,-1.732,2.82,5.261,10.865],
  pineHaul:[0,0,0,0.529,0.004,10],
  pineKennel:[0,0.885,0.005,1.968,1.649,1.109],
  pineLane:[-0.002,0,0,0.981,0.004,10],
  pineLogA:[0.008,0,0,0.519,6,0.527],
  pineLogB:[0.024,0,0,0.551,6,0.527],
  pineLogGable:[0,1.05,-0.005,5.964,2.1,0.27],
  pineLogSide:[0,1.35,-0.005,6.4,3,0.27],
  pineLogWall:[0,1.35,-0.005,6,2.7,0.27],
  pineMapBoard:[0,1.441,0,3.2,2.881,1.267],
  pineMud:[-0.007,0,-0.039,0.907,0.004,0.921],
  pineOuthouse:[0,1.245,0.04,1.71,2.49,1.889],
  pinePaddle:[0,0.764,0,0.18,1.508,0.036],
  pinePorchPost:[0,1.21,0,1.1,2.42,0.202],
  pinePorchRail:[0,0.583,0,2.2,0.839,0.101],
  pinePump:[0,1.195,0,1.5,2.39,1],
  pineRocker:[0,0.598,-0.093,0.61,1.17,1.04],
  pineRollers:[0,0.455,0,6,0.91,1.2],
  pineSaw:[0.35,1.817,-0.313,3,3.861,2.325],
  pineSheet:[0,0,0.068,6.12,9.885,0.245],
  pineShopWindow:[0,-0.01,0.1,2.7,1.72,0.22],
  pineSignpost:[0,1.35,0.022,1.52,2.7,0.197],
  pineSilo:[0,6.46,0,5.031,10.72,5.16],
  pineSiren:[0,0.36,0,0.989,1,1.6],
  pineSlabs:[0.005,0.652,0.077,3.653,1.556,2.843],
  pineStake:[0,1.55,0,0.5,3.1,0.5],
  pineStove:[0,1.371,0,0.74,2.758,0.62],
  pineTable:[0,0.38,0,1.9,0.805,1.59],
  pineTent:[0,0.66,0.29,2.7,1.32,3.28],
  pineTrailer:[0,1.711,0,11.4,3.421,2.6],
  pineTripod:[-0.245,0.95,0.012,1.598,1.928,1.808],
  pineTruss:[0,1.126,0,18.681,3.733,0.4],
  pineWallTent:[0,1.342,0.05,4.38,2.565,5.7],
  pineWatchCabin:[0,1.255,0.005,4.76,2.51,4.77],
  pineWatchRoom:[0,0.575,-0.77,4.2,1.15,2.46],
  pineYard:[-0.033,0,0.008,0.917,0.004,0.909]
}
// One of them as a part, with its own origin at (x,y,z). `k` stretches it.
export function pine(name,x,y,z,color=0x8a6a48,mat=M.WOOD,q=ID,k=null,param=0){
  const box=PINE[name]
  if(!box)throw Error('No shape '+name)
  const [a,b,c]=k??[1,1,1],p=vec(box[0]*a,box[1]*b,box[2]*c).applyQuaternion(q)
  return part(x+p.x,y+p.y,z+p.z,box[3]*a,box[4]*b,box[5]*c,color,mat,q,name,param)
}
