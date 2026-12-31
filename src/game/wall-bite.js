import {MAT,vec,quat,part,clamp} from './common.js'

// Marks that pellets leave on a wall: one thin box each, in which the shader
// (materials/wounds.js) draws a ragged hole. The box is cut to the solid wall
// around the hit, so that no hole hangs in front of a window.
const MARKS=60           // per bay
const SMALL=.045         // metres of wall that a mark needs on every side
const WIDE=5.2,TALL=4    // one bay of one storey
const STONE=128,PELLET=256
export const SHEET=512    // a hole in sheet metal
const PALE=0xa79c89,PLASTER=0xd9d5cb

// The openings of a bay as facade-layout.js draws them: how many, half the
// wall between two of them, sill and head in metres. x and y are the random
// numbers of the building. Other styles are glass from edge to edge.
const openings={
  brick:x=>[2,.56+.12*x,.69,3.46],
  1:(x,y)=>[2,.24+.1*x,.68+.42*y,3.3],
  2:(x,y)=>[2,.45+.17*x,.8,3.02+.2*y],
  3:x=>x<.55?[2,.3,.74,3.1]:[4,.17,.74,3.1],
  4:x=>[2,.4+.08*x,.92,3.2]
}
const fract=x=>x-Math.floor(x)
// hash12 of the shaders.
function dice(x,y){
  const a=fract(x*.1031),b=fract(y*.1031),turn=a*(b+33.33)+b*(a+33.33)+a*(a+33.33)
  return fract((a+b+2*turn)*(a+turn))
}
const isFacade=a=>a.mat>=MAT.FACADE&&a.mat<MAT.ROOF

// Turns that bring z out of the side, the top or the front of a part.
const turns=[quat().setFromAxisAngle(vec(0,1,0),Math.PI/2),quat().setFromAxisAngle(vec(1,0,0),-Math.PI/2),quat()]
// The solid wall around a hit: its axes, the place on it, and how far it
// reaches from there. Null where the pellet went through glass.
export function solidWall({part:a,p,normal,obj:b,row}){
  if(!a||a.mat===MAT.GLASS||(a.shape??'box')!=='box')return null
  const back=a.q.clone().invert(),n=normal.clone().applyQuaternion(back)
  const x=Math.abs(n.x),y=Math.abs(n.y),z=Math.abs(n.z),turn=turns[x>y&&x>z?0:y>z?1:2]
  const q=a.q.clone().multiply(turn),undo=turn.clone().invert()
  const at=p.clone().sub(a.p).applyQuaternion(back).applyQuaternion(undo),size=a.s.clone().applyQuaternion(undo)
  const w=Math.abs(size.x),h=Math.abs(size.y),u=at.x+w*.5,v=at.y+h*.5
  const wall={q,at,left:u,right:w-u,down:v,up:h-v,brick:false,color:a.color}
  if(!isFacade(a))return wall
  const layout=row?.f>0&&openings[b.residential?'brick':b.style]
  if(!layout)return null
  // The rooms behind the bricks are plastered.
  wall.brick=!!b.residential&&at.z>0
  if(!wall.brick)wall.color=at.z>0?PALE:PLASTER
  const lot=b.index||0,[count,pier,sill,head]=layout(dice(lot,3.7),dice(lot,19.1))
  const cell=w/(count*Math.max(1,Math.floor(w/WIDE+.5))),across=((u%cell)+cell)%cell,level=v%TALL
  if(level<sill)return Object.assign(wall,{up:Math.min(wall.up,sill-level)})
  if(level>head)return Object.assign(wall,{down:Math.min(wall.down,level-head)})
  if(across<pier)return Object.assign(wall,{right:Math.min(wall.right,pier-across)})
  if(across>cell-pier)return Object.assign(wall,{left:Math.min(wall.left,across-cell+pier)})
  return null
}

function mark({tile,part:a,obj},wall,wide,tall,kind,rng){
  const {q,at}=wall
  if((tile.marks||0)>=MARKS)return null
  const left=Math.min(wide,wall.left),right=Math.min(wide,wall.right),down=Math.min(tall,wall.down),up=Math.min(tall,wall.up)
  if(Math.min(left+right,down+up)<SMALL*2)return null
  const n=tile.marks=(tile.marks||0)+1
  // Later marks lie in front of earlier ones.
  const p=vec(at.x+(right-left)*.5,at.y+(up-down)*.5,at.z+Math.sign(at.z||1)*(.002+n%9*.0006)).applyQuaternion(q).add(a.p)
  return Object.assign(part(p.x,p.y,p.z,left+right,down+up,.004,wall.color,MAT.WOUND,q,'box',(obj.index||0)%128+(wall.brick?0:STONE)+kind+.05+.9*rng()),
    {detail:true,cosmetic:true,pitting:true})
}
// Both return a part for whoever draws the wall, or null when there is no
// room for a mark.
// Pellets that arrive close together tear out one wide and shallow bite.
export function bite(hit,wall,share,rng){
  const reach=.34+.34*clamp(share,0,1)
  return mark(hit,wall,reach*(1+.24*rng()),reach*(.8+.24*rng()),0,rng)
}
// One pellet: a small crater with the pellet hole in its middle.
export function pit(hit,wall,rng){
  const reach=.06+.035*rng()
  return mark(hit,wall,reach,reach*(.85+.3*rng()),PELLET,rng)
}
