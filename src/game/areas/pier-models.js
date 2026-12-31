import {ID,MAT as M,part,placed,vec} from '../common.js'
import {nearParts} from '../close-ups.js'
import {pierShapes} from './pier-shapes.js'

// The close-ups of the pier (tools/models/pier.mjs). What consists of plain boxes gets
// a list of its own for whoever stands before it, `closeUp`, see close-ups.js. Each
// model has a box here, middle and size in metres, in the frame of its prop or
// member: it stands on y=0 and looks along +z. It may reach beyond its box.
export const MODELS={
  fairStall:[0,1.5,0,3.4,3,2.5],fairCorn:[0,1.5,0,3,1.4,2],fairIces:[0,1.5,0,3,1.4,2],fairCandy:[0,1.7,0,3,1.6,2],
  fairCans:[0,1.6,0,3,1.6,2],fairDough:[0,1.5,0,3,1.4,2],fairRings:[0,1.4,0,3,1.8,2],
  wheelBay:[0,12.5,0,6,25,16],wheelNave:[0,0,0,11,3.6,3.6],
  fairBench:[0,.47,0,2.1,.94,.66],fairBin:[0,.51,0,.56,1.02,.56],fairPost:[0,2.5,0,.34,5,.34],ticketHut:[0,1.5,0,2.1,3,2],beachHut:[0,1.5,0,2.1,3,2],
  fairPickets:[0,.5,0,1,1,.2],boardRail:[0,.55,0,2.4,1.1,.2],fairParasol:[0,1.2,0,2.7,2.4,2.7],fairChair:[0,.5,0,.7,1,1.4],boardPlanks:[0,0,0,4.4,1,4],fairBulb:[0,0,0,1,1,1],
  twistPole:[0,0,0,.4,3.7,.4],carouselBase:[0,.5,0,13.4,1,13.4],carouselColumn:[0,2.6,0,2.6,5.2,2.6],carouselRoof:[0,7,0,13.4,6,13.4],turntable:[0,0,0,12.4,1,12.4],teaFloor:[0,0,0,11.8,1,11.8],
  teaCup:[0,0,0,2.4,1,2.4],teaPot:[0,1.9,0,4,3,2.6],swingChair:[0,-3.2,0,1,6.6,1],swingCrown:[0,1,0,12.6,3,12.6],dropSeats:[0,1,0,5.6,3,5.6],
  coasterPlatform:[0,1.5,0,25,3,8],coasterPosts:[0,3,0,24,4,8],coasterCanopy:[0,5.5,0,26,3,9]
}
// Shapes that the far view has too keep the box that they have there.
export function boxOf(name){
  const own=MODELS[name]
  if(own)return {p:own.slice(0,3),s:own.slice(3)}
  const {p,s}=pierShapes().boxes[name]
  return {p:[p.x,p.y,p.z],s:[s.x,s.y,s.z]}
}
export function model(name,color=0xffffff,mat=M.PLAIN,{at=null,q=ID,sx=1,sy=1,sz=1}={}){
  const [x,y,z,w,h,d]=MODELS[name],p=vec(x*sx,y*sy,z*sz)
  if(q!==ID)p.applyQuaternion(q)
  if(at)p.add(at)
  return part(p.x,p.y,p.z,w*sx,h*sy,d*sz,color,mat,q,name)
}
// Gives a list of parts the one for close views. Its first part has to be a model.
export const withCloseUp=(list,parts)=>Object.assign(list,{closeUp:{model:parts[0].shape,parts}})
// The same for a whole prop, whose parts stand on y=0 as they do for kit.prop().
export function propCloseUp(o,parts){
  withCloseUp(o.parts,placed(parts,vec(0,-o.s.y*.5,0)))
  if(o.streetDetail)o.streetDetail.closeUp={model:parts[0].shape,parts:[]}
  return o
}
// Draws something that moves by itself, from its close-up if it is near.
export function placeMoving(scene,parts,p,q,tag,near){
  if(near)scene.moving.close.place(scene.model(nearParts(parts)),p,q,tag)
  else scene.moving.place(scene.model(parts),p,q,tag)
}
