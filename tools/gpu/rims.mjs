// The wheels from knee height, one and a half to three metres away: a front
// wheel from ahead, one from the side, and the rear ones from behind.
const stage=[224,0,40]
const spots={
  car:[.785,-1.4,1.45,.335],cab:[.785,-1.4,1.45,.335],suv:[.815,-1.4,1.43,.365],hatch:[.75,-1.27,1.24,.31],van:[.86,-1.7,1.62,.345],patrol:[.862,-1.52,1.51,.372],
  tanker:[1.02,-3.37,2.68,.51],engine:[1.05,-3.58,2.61,.545],apc:[1.267,-2.395,1.048,.578]
}
export function rimViews(name){
  const [x,front,rear,r]=spots[name],k=r/.335
  const at=(shot,[dx,y,dz],z,fov=40)=>({shot:name+'-'+shot,eye:[stage[0]-x-dx*k,y*k,stage[2]+z+dz*k],target:[stage[0]-x,r*.98,stage[2]+z],fov})
  return [at('rim',[1.35,.62,-.62],front),at('tread',[.75,.75,-1.5],front,44),at('axle',[1.35,.7,.95],rear,44)]
}
