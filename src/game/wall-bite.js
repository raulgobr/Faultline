import {MAT,vec,quat,part,clamp} from './common.js'

// Marks that pellets leave on a building: one thin box each, in which the
// shader (materials/wounds.js) draws the damage. The box is cut to the solid
// face around the hit, so that no hole hangs in front of a window.
const MARKS=60           // per bay
const SMALL=.09,SPOT=.04 // metres that a hole in a wall, or in metal, needs
const WIDE=5.2,TALL=4    // one bay of one storey
// What the shader reads out of the seed, on top of the number of the building:
// bricks or stone, one pellet or many, and what lies behind the face. SHEET is
// metal with nothing in it, SOLID is deeper than any hole, PANE is glass, and
// a DEEP sheet hangs behind the face, .3 m with STONE and .17 m without.
const STONE=128,PELLET=256,SOLID=1024,PANE=2048,DEEP=4096
export const SHEET=512
const FAR_IN=SHEET+DEEP+STONE,VIEW=.36   // metres around a deep hole, to see it slantwise
const PALE=0xa79c89,PLASTER=0xd9d5cb,GRANITE=0x968f88

// The openings of a bay as facade-layout.js draws them: how many, half the
// wall between two of them, sill and head in metres, and what fills the strip
// from one window to the next one above it, where that is not the wall. x and
// y are the random numbers of the building.
const openings={
  brick:x=>[2,.56+.12*x,.69,3.46],
  0:(x,y)=>[x<.5?3:4,.032,y<.55?.05:.78,3.14,PANE],
  1:(x,y)=>[2,.24+.1*x,.68+.42*y,3.3],
  2:(x,y)=>[2,.45+.17*x,.8,3.02+.2*y],
  3:x=>x<.55?[2,.3,.74,3.1,FAR_IN]:[4,.17,.74,3.1,FAR_IN],
  4:x=>[2,.4+.08*x,.92,3.2,FAR_IN],
  5:()=>[4,.055,.42,3.04,SHEET+DEEP]
}
// The street front as facade-street.js draws it: a post to the left of the
// middle of each bay, glass up to the lintel, and a painted board above shops.
const LINTEL=3.18,BOARD=3.77,POST=.5,LEFT=2.02
const polished=style=>style===0||style===3||style===5
const fract=x=>x-Math.floor(x)
// hash12 of the shaders.
function dice(x,y){
  const a=fract(x*.1031),b=fract(y*.1031),turn=a*(b+33.33)+b*(a+33.33)+a*(a+33.33)
  return fract((a+b+2*turn)*(a+turn))
}
const isFacade=a=>a.mat>=MAT.FACADE&&a.mat<MAT.ROOF

// Turns that bring z out of the side, the top or the front of a part.
const turns=[quat().setFromAxisAngle(vec(0,1,0),Math.PI/2),quat().setFromAxisAngle(vec(1,0,0),-Math.PI/2),quat()]
// The solid face around a hit: its axes, the place on it, how far it reaches
// from there and what it is made of. Null where the pellet went through glass.
export function solidWall({part:a,p,normal,obj:b,row}){
  if(!a||a.mat===MAT.GLASS||(a.shape??'box')!=='box')return null
  const back=a.q.clone().invert(),n=normal.clone().applyQuaternion(back)
  const x=Math.abs(n.x),y=Math.abs(n.y),z=Math.abs(n.z),turn=turns[x>y&&x>z?0:y>z?1:2]
  const q=a.q.clone().multiply(turn),undo=turn.clone().invert()
  const at=p.clone().sub(a.p).applyQuaternion(back).applyQuaternion(undo),size=a.s.clone().applyQuaternion(undo)
  const w=Math.abs(size.x),h=Math.abs(size.y),u=at.x+w*.5,v=at.y+h*.5
  const wall={q,at,left:u,right:w-u,down:v,up:h-v,kind:STONE,color:a.color}
  if(!isFacade(a)){
    if(a.mat!==MAT.WALL)wall.kind=a.mat===MAT.CONCRETE?SOLID:SHEET
    return wall
  }
  const lot=b.index||0,brick=b.residential,layout=openings[brick?'brick':b.style]
  // The rooms behind any front are plastered.
  if(at.z<0)wall.color=PLASTER
  else if(brick)wall.kind=0
  else wall.color=PALE
  if(!(row?.f>0))return street(wall,u,v,w,brick||lot%3===0,!brick&&polished(b.style))
  if(!layout)return null
  const [count,pier,sill,head,strip]=layout(dice(lot,3.7),dice(lot,19.1))
  const cell=w/(count*Math.max(1,Math.floor(w/WIDE+.5))),across=((u%cell)+cell)%cell,level=v%TALL
  const between=Math.min(across,cell-across)>pier
  if(between&&level>=sill&&level<=head)return null
  if(between){
    // Below or above a window.
    if(level<sill)wall.up=Math.min(wall.up,sill-level)
    else wall.down=Math.min(wall.down,level-head)
    if(strip)fit(wall,across-pier,cell-pier-across).kind=strip
  }else{
    const past=across<=pier?across:across-cell
    if(strip||level>=sill&&level<=head)fit(wall,pier+past,pier-past)
    if(strip===PANE||b.style===5)wall.kind=SHEET
  }
  return wall
}
function fit(wall,left,right){
  wall.left=Math.min(wall.left,left)
  wall.right=Math.min(wall.right,right)
  return wall
}
function street(wall,u,v,w,shop,granite){
  const W=w/Math.max(1,Math.floor(w/WIDE+.5)),x=(fract(u/W-.5+LEFT/W)-.5)*W,half=W*.5-POST
  if(granite&&wall.color===PALE)wall.color=GRANITE
  if(v>LINTEL){
    wall.down=Math.min(wall.down,v-LINTEL)
    if(!shop)return wall
    if(v<BOARD)return Object.assign(wall,{up:Math.min(wall.up,BOARD-v),kind:SHEET})
    return Object.assign(wall,{down:v-BOARD})
  }
  if(Math.abs(x)<=half)return null
  wall.up=Math.min(wall.up,LINTEL-v)
  // Half a metre of stone or brick on either side of the joint of two bays.
  fit(wall,x>0?x-half:x+W-half,x>0?W-half-x:-x-half)
  if(wall.kind===STONE&&wall.color!==PLASTER)wall.kind=SOLID+STONE
  return wall
}

// Where the middle of a blow is in a box that the edges of the wall have cut,
// in steps of a seventh of its half size. They go into the low bits of red and
// green, so the outline stays around the place that was hit.
const skew=(a,b)=>Math.round((a-b)/(a+b)*7)+7
export const CENTRED=0x070700
function mark({tile,obj,part:a},wall,wide,tall,kind,rng){
  const {q,at}=wall
  if((tile.marks||0)>=MARKS)return null
  const left=Math.min(wide,wall.left),right=Math.min(wide,wall.right),down=Math.min(tall,wall.down),up=Math.min(tall,wall.up)
  if(Math.min(left+right,down+up)<(wall.kind&SHEET?SPOT:SMALL))return null
  const n=tile.marks=(tile.marks||0)+1
  // Later marks lie in front of earlier ones.
  const p=vec(at.x+(right-left)*.5,at.y+(up-down)*.5,at.z+Math.sign(at.z||1)*(.002+n%9*.0006)).applyQuaternion(q).add(a.p)
  const color=wall.color&0xf0f0ff|skew(left,right)<<16|skew(down,up)<<8
  return Object.assign(part(p.x,p.y,p.z,left+right,down+up,.004,color,MAT.WOUND,q,'box',(obj.index||0)%128+wall.kind+kind+.05+.9*rng()),
    {detail:true,cosmetic:true,pitting:true})
}
// Close pellets tear one wide and shallow bite out of a wall. Metal only takes
// them one by one.
export const bites=wall=>!(wall.kind&SHEET)
// Both return a part for whoever draws the wall, or null when there is no
// room for a mark.
export function bite(hit,wall,share,rng){
  const reach=.34+.34*clamp(share,0,1)
  return mark(hit,wall,reach*(1+.24*rng()),reach*(.8+.24*rng()),0,rng)
}
// One pellet: a small crater with the pellet hole in its middle.
export function pit(hit,wall,rng){
  if(wall.kind&SHEET){
    const reach=wall.kind&DEEP?VIEW:.032+.016*rng()
    return mark(hit,wall,reach,reach,0,rng)
  }
  const reach=.06+.035*rng()
  return mark(hit,wall,reach,reach*(.85+.3*rng()),PELLET,rng)
}
