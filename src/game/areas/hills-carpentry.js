import {vec,rot,part,placed,ID,TAU,MAT as M} from '../common.js'
import {hillShapes} from './hills-shapes.js'

// Timber building for Fernhill: walls of boards with their windows and doors,
// slopes of a roof, and the members of a structure made of them. A house stands
// at its own origin, metres, y=0 on the ground and its front toward +z.
export const T=.16                // thickness of a timber wall
export const SIDING=M.LOUVER,SHINGLES=M.WOOD
export const QUARTER=[0,1,2,3].map(k=>rot(0,k*TAU/4))
export const GLASS=0x6f8791,WHITE=0xe9e6dc,IRON=0x2f373b,STONE=0x9d988d,PINE=0xa98a62

// Only drawn close by, see steelwork-view.js.
export const fine=a=>Object.assign(a,{fine:true})
export const turned=(parts,k,x=0,z=0,y=0)=>placed(parts,vec(x,y,z),QUARTER[k&3])
export const box=(x,y,z,w,h,d,q=ID)=>({p:vec(x,y,z),s:vec(w,h,d),q})
export const turnBox=({p,s,q},k,x=0,z=0)=>({p:p.clone().applyQuaternion(QUARTER[k&3]).add(vec(x,0,z)),s,q:QUARTER[k&3].clone().multiply(q)})

// One piece that stands or falls as a whole. `mass` in tonnes.
export const member=(id,parts,mass,hulls,on=[],more={})=>({id,parts,mass,hulls,on,...more})

// ---- walls ----
// The faces of a house are models, see tools/models/hills-*.mjs: one part holds
// the boards, the foot and the plaster of a wall, one part a window with frame,
// sill, curtains and shutters. `skins` tells which wall goes with which look.
export const GLASS_AT={w:1.05,h:1.35,d:.12}
const DOOR_AT={w:1,h:2.06,d:.14}
// A wall in its own frame: x along it, y up, outside at +z. `holes` are windows
// {x,y,w,h} by their middle, or doors {x,door:colour}.
function pane({x,y,w=GLASS_AT.w,h=GLASS_AT.h},look,out){
  if(look.window){
    // The shape has room for shutters, so a wide window is one without them.
    out.push(part(x,y,T/2+GLASS_AT.d/2,w,h,GLASS_AT.d,look.shutter||GLASS,M.GLASS,ID,w<1.3?look.window:'hillCasement'),
      fine(part(x,y,-T/2-.045,w+.2,h+.2,.02,0xdcd8cc)),fine(part(x,y,-T/2-.06,w,h,.02,GLASS,M.GLASS)))
    return
  }
  const z=T/2,wide=w+.2,list=[
    part(x,y,z+.02,wide,h+.2,.07,look.trim),
    part(x,y,z+.05,w,h,.03,GLASS,M.GLASS),
    part(x,y-h/2-.12,z+.06,wide+.14,.07,.17,look.trim),
    fine(part(x,y,z+.068,.05,h,.02,look.trim)),fine(part(x,y+h*.04,z+.068,w,.05,.02,look.trim)),
    // The room side of it.
    fine(part(x,y,-z-.045,wide,h+.2,.02,0xdcd8cc)),fine(part(x,y,-z-.06,w,h,.02,GLASS,M.GLASS))
  ]
  if(look.shutter&&w<1.3)for(const s of [-1,1])list.push(part(x+s*(wide/2+.2),y,z+.025,.36,h+.14,.05,look.shutter,M.LOUVER))
  out.push(...list)
}
function door({x,door:color,w=DOOR_AT.w,back=false},look,out){
  out.push(part(x,DOOR_AT.h/2+.03,T/2+DOOR_AT.d/2,w,DOOR_AT.h,DOOR_AT.d,color,M.PLAIN,ID,back?'hillBackDoor':'hillDoor'),
    fine(part(x,1.05,-T/2-.05,w+.2,2.2,.03,0xe4dfd2)))
}
export function wall(w,h,look,holes=[],{corners=[1,1]}={}){
  const z=T/2,list=look.skin?[part(0,h/2,0,w,h,T,look.clad,look.siding??SIDING,ID,look.skin)]:[
    part(0,h/2,0,w,h,T,look.clad,look.siding??SIDING),
    part(0,.15,z+.012,w,.3,.035,look.foot??STONE,M.CONCRETE),
    fine(part(0,h/2,-z-.018,w-.03,h-.03,.03,look.lining??0xdad3c2))
  ]
  if(!look.skin)for(const [i,s] of [-1,1].entries())if(corners[i])list.push(part(s*(w/2-.07),h/2,z+.014,.15,h,.04,look.trim))
  return list.concat(openings(holes,look))
}
// Windows and doors on their own, for a gable that is no box.
export function openings(holes,look){
  const list=[]
  for(const a of holes)(a.door!==undefined?door:pane)(a,look,list)
  return list
}
// The triangle over a wall of width w.
export const gable=(w,rise,look,y,shape=look.gable??'gable')=>[part(0,y+rise/2,0,w,rise,T,look.clad,look.siding??SIDING,ID,shape)]

// ---- roofs ----
// One slope from its eave to the ridge, over x0 to x1. Heights and distances
// from the ridge line are those of the underside. `ends` are the open gables
// with a board along them, `cap` covers the ridge.
// `shingles` takes the model of a shingle roof: courses, sheathing, rafters and
// gutter are one part then, or two where the slope is much wider than the model;
// `look.sheet` asks for narrower ones.
export function slope({x0,x1,eaveY,eaveZ,ridgeY,ridgeZ=0,look,ends=[1,1],cap=true,rafters=true,gutter=true,thick=.1,shingles=look.shingles}){
  hillShapes()
  const w=x1-x0,run=eaveZ-ridgeZ,rise=ridgeY-eaveY,long=Math.hypot(run,rise),angle=Math.atan2(rise,run)
  const q=rot(angle-TAU/4),p=vec((x0+x1)/2,(eaveY+ridgeY)/2,(eaveZ+ridgeZ)/2),list=[]
  if(shingles){
    const n=Math.max(1,Math.round(w/(look.sheet??(long<3.6?5.6:7.2))))
    for(let i=0;i<n;i++)list.push(part((i+.5)*w/n-w/2,0,.05,w/n,long,.1,look.roof,look.roofing??SHINGLES,ID,long<3.6?'hillEave':'hillRoof'))
  }else{
    list.push(part(0,0,thick/2,w,long,thick,look.roof,look.roofing??SHINGLES),part(0,0,-.025,w-.04,long-.04,.05,PINE,M.WOOD))
    if(gutter)list.push(part(0,-long/2-.04,-.01,w,.1,.17,look.trim))
    if(rafters){
      const n=Math.max(2,Math.round(w/1.3))
      for(let i=0;i<n;i++)list.push(fine(part(-w/2+(i+.5)*w/n,-.1,-.12,.07,long-.3,.14,PINE,M.WOOD)))
    }
  }
  for(const [i,s] of [-1,1].entries())if(ends[i])list.push(part(s*(w/2+.02),0,-.01,.05,long,.25,look.trim,M.PLAIN,ID,shingles?'hillRake':'box'))
  if(cap&&!shingles)list.push(part(0,long/2-.03,thick+.012,w,.3,.05,look.ridge??look.roof))
  const parts=placed(list,p,q)
  // The caps ride on both slopes: as high as the roof falls over their width.
  if(cap&&shingles)parts.push(part(p.x,ridgeY+thick/Math.cos(angle)-.2*Math.tan(angle)+.1*Math.tan(angle),ridgeZ,w,.2*Math.tan(angle),.4,look.ridge??look.roof,look.roofing??SHINGLES,ID,'hillRidge'))
  return {parts,hull:{p,s:vec(w,long,thick+.12),q}}
}
// The same slope on the other side of the house, or over a wing that is turned.
export function turnSlope({parts,hull},k,x=0,z=0){
  return {parts:turned(parts,k,x,z),hull:turnBox(hull,k,x,z)}
}

export function chimney(x,z,top,brick=0x8d5646){
  return member('chimney',[
    part(x,1.15,z,1,2.3,1.7,brick,M.BRICK,ID,'hillHearth'),
    part(x,(top+.76)/2,z,.85,top-2.44,1.15,brick,M.BRICK),
    part(x,top-.25,z,.85,1.2,1.15,brick,M.BRICK,ID,'hillStack')
  ],2.1,[box(x,top/2,z,.9,top,1.25)])
}
