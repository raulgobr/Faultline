import {vec,part,ID,MAT as M} from '../common.js'

// Machines of the two reactors that are one mesh each, baked by tools/models/reactor.mjs
// as they are seen from afar, and with a + behind the name for a few metres. A box
// is that of the mesh, in metres, in the frame in which the machine was drawn.
export const REACTOR_BOX={
  nuHead:[[0,3.4,0],[6.6,8.4,6.6]],nuSteam:[[0,12.6,0],[5.2,25.2,5.2]],nuTrolley:[[0,1.2,0],[4.8,3,6]],nuGirder:[[0,.4,.2],[17.9,3.6,2]],
  nuMotor:[[0,2.3,0],[3.1,4.7,3.1]],nuCask:[[0,0,0],[3.3,5.7,3.3]],
  nuDesk:[[0,.86,0],[2.6,1.76,1.5]],nuPanel:[[0,1.24,0],[2.4,2.5,.7]],nuMimic:[[0,0,0],[9.6,3,.24]],
  nuCamera:[[0,-.08,.2],[.3,.46,.8]],nuHorns:[[0,-.04,0],[2.6,2.1,2.6]],nuTower:[[0,.9,0],[1.24,1.8,1.24]],
  nuTurbine:[[0,1.76,0],[17,3.56,4.3]]
}
export function machine(name,color,{at=null,q=ID,k=null,mat=M.METAL,param=0}={}){
  const [p,s]=REACTOR_BOX[name],a=part(p[0],p[1],p[2],s[0],s[1],s[2],color,mat,q,name,param)
  if(k){a.p.multiply(vec(...k));a.s.multiply(vec(...k))}
  a.p.applyQuaternion(q)
  if(at)a.p.add(at)
  return a
}
