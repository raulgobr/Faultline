import {ID,MAT as M,part,vec} from './common.js'

// The boxes of the baked shapes of the cable cars: middle and size in metres, in the
// frame that each was drawn in. tools/models/cableway.mjs writes this table.
export const BOXES={
  cableAerials:[-0.167,-0.575,-0.057,3.193,10.35,3.256],
  cableBench:[0,0.463,-0.062,1.8,0.927,0.624],
  cableBoard:[0,1.198,0.05,3,2.395,0.5],
  cableCairn:[-0.03,1.332,-0.023,3.09,2.846,2.893],
  cableCarriage:[0.09,-0.005,0,0.44,1.29,3.6],
  cableCornice:[-0.103,-0.55,0.071,5.272,4.268,7.342],
  cableDesk:[0,0.71,0.007,1.7,1.42,0.614],
  cableDome:[0,3.072,0,13.52,7.144,13.52],
  cableDoor:[0,1.11,0.38,1.85,2.48,0.84],
  cableDrive:[-0.725,0.72,0,2.25,2.24,1.6],
  cableFence:[0,0.555,0,2.01,1.12,0.13],
  cableGable:[0,1.62,0.08,14.865,4.004,0.54],
  cableGate:[0,0.52,0,2.3,1.04,1.05],
  cableGlider:[0,-0.31,0.275,10.233,2.521,4.151],
  cableHanger:[0.376,4.856,0,1.848,4.548,1.52],
  cableLeaf:[0,1,-0.006,0.05,2.04,0.791],
  cableParasol:[0,1.31,0,3.1,2.62,3.1],
  cableSheave:[0,0,0,0.62,2.561,2.6],
  cableShell:[-0.025,1.356,0,2.84,2.732,4.89],
  cableShutter:[0,3.826,-2.559,2.96,5.813,8.291],
  cableSkis:[0,0.912,-0.099,2.4,1.846,0.718],
  cableSnow:[-0.24,0.134,0.009,6.524,3.917,8.205],
  cableTable:[0,0.371,0,1.95,0.783,1.69],
  cableTube:[0,0,-0.82,2.3,1.9,5.88],
  cableViewer:[0,0.695,-0.06,0.468,1.39,0.64],
  cableWindow:[0,-0.033,0.145,2.905,1.575,0.29],
  cableYoke:[0,-2.329,0,3.266,5.342,2.9]
}
// One of them as a part, with its origin at `at`, turned by `q` and scaled.
export function shaped(name,color,{at=null,q=ID,mat=M.METAL,sx=1,sy=1,sz=1,param=0}={}){
  const [x,y,z,w,h,d]=BOXES[name],p=vec(x*sx,y*sy,z*sz)
  if(q!==ID)p.applyQuaternion(q)
  if(at)p.add(at)
  return part(p.x,p.y,p.z,w*sx,h*sy,d*sz,color,mat,q,name,param)
}
