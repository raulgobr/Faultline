import {seededChoice as pick} from './common.js'
import {adorn,fit,onSide,partAt} from './room-fittings.js'
import {windowRow} from './window-holes.js'

// What hangs at the windows of a room, what stands below them and what is
// screwed to its walls. It takes no ground from the furniture.
const BAY=5.2
const CLOTHS=[0xb9a88c,0x7d8b86,0xd9d2c2,0x8c5f4c,0x5d6b7c,0xa9b09a,0xc7b36f,0x6e5c6b]
const SLATS=[0xe9e7e0,0xcfd2d2,0xa27a50,0xd8cdb8]

// Middles and width of the openings that lie wholly in this wall.
function openings(r,b,f,side){
  const {count,pier}=windowRow(b,f),n=count>3?count/2:count,step=BAY/n,wide=step-2*pier
  const start=side%2?b.z-b.d/2:b.x-b.w/2,[from,to]=side%2?[r.z0,r.z1]:[r.x0,r.x1],list=[]
  for(let a=start+step/2;a<to;a+=step)if(a-wide/2>from-.05&&a+wide/2<to+.05)list.push(a)
  return {list,wide}
}
export function dressWindows(room,style,b,f){
  if(!f&&!b.plain)return
  const {r,rng,kit}=room,{sill,head}=windowRow(b,f),cloth=pick(rng,CLOTHS),slat=pick(rng,SLATS)
  const soft=style.home&&(r.use==='flat')&&rng()<.85,drop=.3+.5*rng()
  for(const side of r.windows){
    const {list,wide}=openings(r,b,f,side)
    for(const at of list){
      onSide(kit,r,side,at)
      if(soft)drape(room,side,at,wide,{sill,head,cloth})
      else kit.whole(k=>fit(k,'blind',0,Math.min(head+.06,r.high-.02),0,slat,
        {wide:(wide+.06)/1.2,high:(head-sill)*(rng()<.3?.2+.7*rng():drop)/1.7}))
    }
    if(sill>.6)for(const at of list)heat(room,side,at,wide)
  }
}
// Down to the floor where nothing stands in the way, else to the sill.
function drape(room,side,at,wide,{sill,head,cloth}){
  const {r,kit}=room,top=Math.min(head+.1,r.high-.05),along=at-(side%2?room.z:room.x)
  const long=room.isFree(room.strip(side,along,wide+.3,.16)),foot=long?0:sill-.12
  kit.whole(k=>fit(k,'curtains',0,foot,0,cloth,{wide:(wide+.3)/1.9,high:(top-foot)/2.88}))
}
function heat(room,side,at,wide){
  const w=Math.min(1.5,wide*.8),along=at-(side%2?room.z:room.x)
  if(!room.isFree(room.strip(side,along,w+.1,.16)))return
  onSide(room.kit,room.r,side,at)
  room.kit.whole(k=>fit(k,'radiator',0,0,0,0xe9e7df,{wide:w/1.2}))
}
// Sockets in the longer walls, away from the doors.
export function sockets(room,walls){
  const {r,kit,rng}=room
  for(const side of room.walls()){
    const L=room.length(side),middle=side%2?room.z:room.x
    if(L<2.4)continue
    for(const share of L>6?[-.32,.3]:[rng()<.5?-.3:.3]){
      if(room.r.doors.some(d=>Math.abs((side%2?d.p.z:d.p.x)-middle-share*L)<d.width/2+.3))continue
      onSide(kit,r,side,middle+share*L)
      const wall=partAt(walls,kit.ox,kit.oz)
      if(wall)adorn(kit,wall,()=>fit(kit,'socket',0,.31,0,0xffffff))
    }
  }
}
