import {vec,part,ID,MAT as M} from '../common.js'

// Shapes of Greyrock Quarry. tools/models/quarry.mjs bakes each of them twice, as it
// is seen from afar and with a + behind its name for a few metres, and writes the
// boxes below: the middle and the size of the mesh in metres, in the frame in which it
// was drawn. Machines look to -z, their foot at y=0.
export const QUARRY={
  qrBerm:[0,0.648,0.029,8,1.296,3.134],
  qrBoulderA:[0.055,0,-0.07,0.932,0.951,0.765],
  qrBoulderB:[0.007,-0.005,-0.016,0.808,0.744,0.84],
  qrBoulderC:[-0.003,-0.015,-0.061,0.918,0.907,0.782],
  qrCone:[-0.234,3.45,0.025,19.634,6.9,19.739],
  qrCyclone:[0.003,2.1,0.025,2.054,4.2,2.15],
  qrDigBoom:[0,0.88,-3.968,1.57,3.586,7.936],
  qrDigBucket:[0,-0.434,-0.739,2.2,2.882,1.801],
  qrDigHouse:[-0.025,1.935,1.175,5.08,3.871,7.95],
  qrDigStick:[0,0.29,-1.528,0.95,1.44,5.557],
  qrDigTracks:[0,0.915,0,5.5,1.95,8.185],
  qrDozer:[0,1.682,-0.271,4.17,3.485,6.759],
  qrDrill:[0.122,5.545,-0.15,3.195,11.21,5.3],
  qrDumper:[0,3.085,-0.2,5.75,4.57,9.6],
  qrFaceA:[0.027,4.952,-1.999,8.841,9.904,6.003],
  qrFaceB:[0.055,4.969,-2.183,8.872,9.938,5.633],
  qrFaceC:[-0.02,4.974,-2.226,8.864,9.949,5.547],
  qrFaceD:[0.039,4.965,-2.278,8.989,9.931,5.444],
  qrKiln:[0,0,0,4.845,4.92,15],
  qrLoader:[0,1.148,-0.601,3.446,5.404,8.402],
  qrMuck:[0.132,1.667,-0.184,15.396,3.867,9.946],
  qrMuckB:[-0.006,1.487,0.027,16.153,3.893,9.685],
  qrShelter:[0,1.123,-0.158,4.8,2.255,5.317],
  qrStones:[0.005,0.102,0.037,0.68,0.317,3.051],
  qrStore:[0,1.4,-0.01,2.47,2.62,6.08],
  qrTanker:[0,2,-0.187,2.443,4,12.375],
  qrTray:[0,0.77,-2.101,5.26,2.8,8.782]
}
// The part that shows a model, turned by `q` around its own origin and set down at
// (x,y,z), stretched by `k`.
export function piece(name,color,{x=0,y=0,z=0,q=ID,k=null,mat=M.METAL,param=0}={}){
  const [a,b,c,w,h,d]=QUARRY[name],o=part(a,b,c,w,h,d,color,mat,q,name,param)
  if(k){o.p.multiply(vec(...k));o.s.multiply(vec(...k))}
  o.p.applyQuaternion(q).add(vec(x,y,z))
  return o
}
// Rock that was broken not long ago, without moss: see `rocky` in finishes-nature.js.
export const BROKEN=280
export const stone=(name,color,at)=>piece(name,color,{mat:M.CONCRETE,param:BROKEN,...at})
