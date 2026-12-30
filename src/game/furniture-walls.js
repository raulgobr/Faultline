import {rot,MAT as M,TAU} from './common.js'
import {ROOM,COVER,wallCode,wallParam} from './room-kinds.js'
import {CLEAR,WALL} from './floor-plan.js'

// The shell of a storey: partitions, floor coverings, ceilings, doors and
// the lamps in the ceiling. Skirting boards are drawn by the wall material.
const WARM=[1,.76,.5],SOFT=[1,.86,.68],COOL=[.93,.97,1]
export const TINTS={warm:WARM,soft:SOFT,cool:COOL}
const BAY=5.2,CEILING_BARE=CLEAR
const inRoom=(r,x,z,m=.07)=>x>r.x0-m&&x<r.x1+m&&z>r.z0-m&&z<r.z1+m
export const roomAt=(rooms,x,z)=>rooms.find(r=>inRoom(r,x,z,0))??rooms.find(r=>inRoom(r,x,z))

// What covers floor, walls and ceiling of a room, by its use and the style.
export function finishes(use,style,rng,ground){
  const wall=wallCode(style.wall),accent=wallCode(style.accent)
  if(style.state==='renovation'&&!ground)return {floor:[ROOM.RAW,0x8d8a84],wall:wallCode(15,COVER.BOARDS),ceiling:null,lamps:'work'}
  if(use==='bath')return {floor:[ROOM.TILE,style.bathFloor,1],wall:wallCode(style.bathWall,COVER.TILES),ceiling:'plaster',lamps:'down'}
  if(use==='kitchen')return {floor:style.home?[ROOM.TILE,style.kitchenFloor,2]:[ROOM.WOOD,style.wood],wall,ceiling:'plaster',lamps:style.home?'down':'pendant'}
  if(use==='lobby')return {floor:[ROOM.STONE,style.stone,style.home?1:0],wall:wallCode(style.wall,style.home?COVER.DADO:style.lobbyWall),ceiling:'coffer',lamps:'down'}
  if(use==='corridor')return ground?{floor:[ROOM.STONE,style.stone,style.home?1:0],wall:wallCode(style.wall,style.home?COVER.DADO:COVER.PAINT),ceiling:style.home?'plaster':'panels',lamps:'down'}
    :{floor:style.home?[ROOM.CARPET,style.runner,2]:[ROOM.CARPET,style.carpet,1],wall:wallCode(style.wall,style.home?COVER.DADO:COVER.PAINT),ceiling:style.home?'plaster':'panels',lamps:style.home?'globe':'panel'}
  if(use==='store')return {floor:[ROOM.RAW,0x9a978f],wall:wallCode(0),ceiling:'plaster',lamps:'strip'}
  if(use==='flat')return {floor:[ROOM.WOOD,style.wood],wall:rng()<.3?accent:wall,ceiling:'plaster',lamps:'globe'}
  if(use==='shop')return {floor:[ROOM.WOOD,style.wood],wall,ceiling:'plaster',lamps:'pendant'}
  if(style.kind==='loft')return {floor:[ROOM.RAW,0x8f8c86],wall:wallCode(style.wall,rng()<.5?COVER.BRICK:COVER.PAINT),ceiling:'deck',lamps:'strip'}
  return {floor:use==='meeting'?[ROOM.CARPET,style.carpet2,0]:style.kind==='warm'?[ROOM.WOOD,style.wood]:[ROOM.CARPET,style.carpet,1],
    wall:use==='meeting'?accent:wall,ceiling:'panels',lamps:'panel'}
}

// Stands just in front of the plain walls that indoors.js builds with their
// colliders.
const SKIN=.006
export function partitions(kit,plan,f,rooms){
  for(const a of plan.walls(f)){
    const w=a.x1-a.x0,d=a.z1-a.z0,x=(a.x0+a.x1)/2,z=(a.z0+a.z1)/2,thinX=w<d
    const front=thinX?roomAt(rooms,x+.2,z):roomAt(rooms,x,z+.2),back=thinX?roomAt(rooms,x-.2,z):roomAt(rooms,x,z-.2)
    kit.at(x,z).put('box',0,(a.y0+a.y1)/2,0,w+SKIN,a.y1-a.y0+SKIN,d+SKIN,0xffffff,M.ROOM,wallParam(front?.look.wall??0,back?.look.wall??0))
  }
}
// The columns get the finish of the room they stand in. Bare concrete stays
// where the ceiling is bare as well.
export function columns(kit,plan,rooms){
  for(const {x,z,w} of plan.pillars??[]){
    const look=roomAt(rooms,x,z)?.look
    if(look?.ceiling&&look.ceiling!=='deck')kit.at(x,z).put('box',0,CLEAR/2,0,w+.03,CLEAR,w+.03,0xffffff,M.ROOM,wallParam(look.wall,look.wall))
  }
}
// Pieces of a room, cut where the bays of the tower meet, so that a floor
// covering or a ceiling breaks with the bay that carries it.
function byBay(b,r,each){
  const cuts=(from,to,middle,half)=>{
    const list=[from]
    for(let x=middle-half+BAY;x<to-.3;x+=BAY)if(x>from+.3)list.push(x)
    return [...list,to]
  }
  const xs=cuts(r.x0,r.x1,b.x,b.w/2),zs=cuts(r.z0,r.z1,b.z,b.d/2)
  for(let i=1;i<xs.length;i++)for(let k=1;k<zs.length;k++)each((xs[i-1]+xs[i])/2,(zs[k-1]+zs[k])/2,xs[i]-xs[i-1],zs[k]-zs[k-1])
}
// Height of the ceiling and its finish. It hangs lower where no window
// reaches up to it.
const CEILINGS={panels:[3.62,2.78,0xe9e7e0,0],coffer:[3.62,3.1,0xece8de,2],plaster:[3.66,2.9,0xeeebe3,1]}
export function floorAndCeiling(kit,r,b){
  const {floor:[kind,color,variant=0],ceiling}=r.look,hung=CEILINGS[ceiling]
  r.high=hung?hung[r.windows.length?0:1]:CEILING_BARE
  // A runner is woven in one piece.
  if(variant===2&&kind===ROOM.CARPET)kit.at((r.x0+r.x1)/2,(r.z0+r.z1)/2).box(kind,0,.006,0,r.x1-r.x0,.012,r.z1-r.z0,color,variant)
  byBay(b,r,(x,z,w,d)=>{
    kit.at(x,z)
    if(!(variant===2&&kind===ROOM.CARPET))kit.box(kind,0,.006,0,w,.012,d,color,variant)
    if(hung)kit.box(ROOM.CEILING,0,r.high+.02,0,w,.04,d,hung[2],hung[3])
  })
  if(!hung)ducts(kit,r,r.x1-r.x0,r.z1-r.z0)
}
// Without a ceiling the bare deck shows its pipes and an air duct.
function ducts(kit,r,w,d){
  const long=w>d,L=(long?w:d)-.1,q=rot(0,0,TAU/4)
  kit.at((r.x0+r.x1)/2,(r.z0+r.z1)/2,long?0:TAU/4)
  const side=(long?d:w)*.27
  kit.put('drum',0,3.36,side,.42,L,.42,0xb4b8b8,M.METAL,0,q)
  for(let i=0;i<3;i++)kit.put('rod',0,3.6-i*.02,-side-.12*i,.05,L,.05,[0x9c3a2c,0xb9bcbc,0x6d7274][i],M.METAL,0,q)
}

// Frame, threshold and a leaf that stands open. Where the wall beside the
// door is long enough the leaf rests against it, out of the way. The room
// keeps that strip of wall free, see Room.
export function doorway(kit,r,door,style){
  const {p,dir,width}=door,turn=Math.atan2(dir.x,dir.z)
  kit.at(p.x,p.z,turn)
  kit.model('doorFrame',0,0,0,style.trim,{wide:width+.02,variant:1})
  kit.box(ROOM.PAINT,0,.0125,0,width,.013,WALL+.01,style.threshold)
  if(width>1.3)return
  // The hinge is at one end of the opening, the leaf turns into the room.
  const leaf=width-.03,ax=dir.z,az=-dir.x
  const spare=s=>{
    const x=p.x+s*ax*(width/2+leaf+.04)-dir.x*.2,z=p.z+s*az*(width/2+leaf+.04)-dir.z*.2
    return x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1
  }
  const first=r.rng()<.5?-1:1,s=spare(first)?first:-first,flat=spare(s),open=flat?3.02:1.62
  const hinge=kit.place(s*(width/2-.012),0,-.066)
  kit.at(hinge.x,hinge.z,turn+(s>0?TAU/2+open:-open))
  kit.model('doorLeaf',0,0,0,style.door,{wide:leaf/.9,variant:style.home?2:3})
  if(!flat)return
  const x0=p.x+s*ax*width/2,z0=p.z+s*az*width/2,x1=x0+s*ax*leaf-dir.x*.24,z1=z0+s*az*leaf-dir.z*.24
  ;(r.leaves??=[]).push([Math.min(x0,x1),Math.max(x0,x1),Math.min(z0,z1),Math.max(z0,z1)])
}

const every=(length,step)=>Math.max(1,Math.round(length/step))
function grid(r,stepX,stepZ,each){
  const w=r.x1-r.x0,d=r.z1-r.z0,nx=every(w,stepX),nz=every(d,stepZ)
  for(let i=0;i<nx;i++)for(let k=0;k<nz;k++)each(r.x0+(i+.5)*w/nx,r.z0+(k+.5)*d/nz,i,k)
}
// Every fitting is a lamp as well. Its power follows the floor that it lights.
export function ceilingLamps(kit,r,style){
  const kind=r.look.lamps,w=r.x1-r.x0,d=r.z1-r.z0,y=r.high,long=w>=d
  if(kind==='panel'){
    const corridor=r.use==='corridor'
    grid(r,corridor&&!long?9:2.9,corridor&&long?9:2.9,(x,z)=>{
      kit.at(x,z,long?0:TAU/4)
      kit.box(ROOM.LAMP,0,y-.006,0,1.2,.014,.3,0xfff4e2,0)
      kit.lamp(0,y-.08,0,style.light,corridor?1.15:1.9,{reach:7.5})
    })
  }else if(kind==='down'){
    const lobby=r.use==='lobby'
    grid(r,lobby?2.1:1.5,lobby?2.1:1.7,(x,z)=>{
      kit.at(x,z)
      kit.drum(ROOM.STEEL,0,y-.004,0,.17,.014,.17,0xd8d6d0)
      kit.drum(ROOM.LAMP,0,y-.009,0,.125,.014,.125,0xffe6c0,1)
      kit.lamp(0,y-.06,0,WARM,lobby?1.5:.95,{reach:6.5,down:2})
    })
  }else if(kind==='globe'){
    const step=r.use==='corridor'?3.4:4.2
    grid(r,w<2.6?9:step,d<2.6?9:step,(x,z)=>{
      kit.at(x,z)
      kit.model('globe',0,y,0,0xfff0da,{variant:1,high:r.use==='corridor'?.42:.8})
      kit.lamp(0,y-(r.use==='corridor'?.4:.7),0,WARM,.85,{reach:6.5,down:0})
    })
  }else if(kind==='pendant'){
    grid(r,2.6,2.6,(x,z)=>{
      kit.at(x,z)
      kit.model('pendant',0,y,0,style.metal,{variant:1})
      kit.lamp(0,y-.96,0,WARM,1.25,{reach:6.5})
    })
  }else{
    // Linear fittings on wires, a bare work light in a storey under repair.
    grid(r,long?3.4:9,long?9:3.4,(x,z,i)=>{
      if(kind==='work'&&i%2)return
      kit.at(x,z,long?0:TAU/4)
      const h=r.look.ceiling?y-.03:y-.45
      kit.box(ROOM.STEEL,0,h+.03,0,1.5,.05,.09,0xc9cbc9)
      kit.box(ROOM.LAMP,0,h,0,1.46,.02,.075,0xfdf6ea,0)
      kit.lamp(0,h-.05,0,style.light,kind==='work'?1.1:1.75,{reach:7.5})
    })
  }
}
// One lamp on the wall of each flight. The stairs themselves come from
// stairs.js.
export function stairLight(kit,core){
  const {x,z,w,d,along}=core,turn=Math.atan2(along.x,along.z),long=Math.abs(along.x)>.5?w:d,wide=Math.abs(along.x)>.5?d:w
  for(const s of [-1,1]){
    kit.at(x+along.x*long*.12,z+along.z*long*.12,turn+s*TAU/4)
    kit.box(ROOM.LAMP,0,2.55,-wide/2+.05,.5,.12,.07,0xffe9c8,1)
    kit.lamp(0,2.5,-wide/2+.2,SOFT,.5,{reach:6,down:0})
  }
}
