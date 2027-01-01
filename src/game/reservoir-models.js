import {ID,MAT as M,part,vec} from './common.js'

// The boxes of the baked shapes of Stillwater Dam: middle and size in metres, in the
// frame that each was drawn in. tools/models/reservoir.mjs writes this table.
export const BOXES={
  damDesk:[0,1.275,-0.154,3.5,2.55,1.032],
  damFloat:[0,0.05,0.013,3.263,0.857,0.844],
  damHoist:[0,-0.443,0.014,4.5,5.515,1.932],
  damHorn:[0,0.03,0,1.76,0.98,1.76],
  damLamp:[0,2.13,0.72,0.59,4.26,1.78],
  damPortal:[0,1.575,0.645,3.5,3.45,1.89],
  damRail:[0,0.566,0,7.02,1.132,0.064],
  damTurbine:[0.49,1.93,0.24,6.22,3.86,5.72],
  damWindow:[0,0.03,0.16,1.9,2.22,0.56]
}
// A part that shows a shape at a place, turned by `q`.
export function shaped(name,color,{at=null,q=ID,mat=M.METAL,param=0}={}){
  const [x,y,z,w,h,d]=BOXES[name],p=vec(x,y,z)
  if(q!==ID)p.applyQuaternion(q)
  if(at)p.add(at)
  return part(p.x,p.y,p.z,w,h,d,color,mat,q,name,param)
}
