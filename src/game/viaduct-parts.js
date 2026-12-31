import {vec,rot,part,link,placed,ID,MAT as M} from './common.js'
import {inscriptions} from './labels.js'
import {along,heading,LEGS,RAIL,BEAM,UNDERSIDE,PLATFORM,COLUMN} from './viaduct-route.js'

// The steel of the elevated railway, piece by piece: what one member of the
// structure looks like and which boxes it is solid with. Everything is laid
// out along -Z with +X to the right of the train, then turned into the street.
export const PAINT=0x46685d,SHADE=0x395449,RUST=0x6d4f3c,TIMBER=0x5b4a3b,STEEL=0x8a8f90,DARK=0x2a2f33
const GRATE=0x3b4340
const LIT=0xffe2ad,CREAM=0xd9cfb4,TILE=0x9c9a92,SIGN=0x20362f,YELLOW=0xd9a92b
// Half the length of a sleeper, and how far the walkway beside it reaches.
const TIE=1.36,WALK=2.42
// Metres between what is solid of two neighbours. Tight ones would wedge into an
// arch and stay up there without the girder between them.
const OPEN=.3
const hull=(x,y,z,w,h,d,q=ID)=>({p:vec(x,y,z),s:vec(w,h,d),q})
const fine=a=>Object.assign(a,{detail:true})
const trim=a=>Object.assign(a,{detail:true,cosmetic:true})

function turned({parts,hulls},p,yaw){
  const q=rot(0,yaw)
  return {parts:placed(parts,p,q),hulls:placed(hulls,p,q)}
}

// A box column on a concrete foot, with a bracket up to the girder.
export function column(portal,side){
  const x=side*COLUMN,parts=[
    part(x,.36,0,1.0,.52,1.0,0x8d8b84,M.CONCRETE),
    part(x,.67,0,.82,.10,.82,SHADE,M.METAL),
    part(x,2.98,0,.46,4.56,.40,PAINT,M.METAL),
    link(vec(x-side*.1,4.05,0),vec(x-side*1.5,UNDERSIDE+.05,0),.24,PAINT,M.METAL,'box')
  ]
  for(const z of [-1,1])parts.push(fine(part(x,2.98,z*.215,.56,4.56,.05,SHADE,M.METAL)))
  for(const y of [1.1,2.2,3.3,4.4])parts.push(trim(part(x,y,0,.58,.09,.49,SHADE,M.METAL)))
  // The warning stripes that keep lorries off.
  parts.push(trim(part(x,1.3,0,.59,.9,.5,0xc8a13a,M.STRIPE)))
  return turned({parts,hulls:[hull(x,.36,0,1,.52,1),hull(x,2.98,0,.5,4.76,.45)]},vec(portal.x,0,portal.z),heading(portal.dx,portal.dz))
}

// The plate girder across the street.
export function girder(portal){
  const long=2*COLUMN+.9,h=BEAM-UNDERSIDE,y=(BEAM+UNDERSIDE)/2
  const parts=[
    part(0,y,0,long,h-.08,.14,PAINT,M.METAL),
    part(0,BEAM-.05,0,long,.1,.52,PAINT,M.METAL),
    part(0,UNDERSIDE+.05,0,long,.1,.52,PAINT,M.METAL)
  ]
  for(let i=-4;i<=4;i++)parts.push(fine(part(i*2.05,y,0,.09,h-.18,.44,SHADE,M.METAL)))
  for(const x of [-COLUMN,COLUMN])parts.push(fine(part(x,y,0,.52,h-.1,.5,SHADE,M.METAL)))
  return turned({parts,hulls:[hull(0,y,0,long,h,.5)]},vec(portal.x,0,portal.z),heading(portal.dx,portal.dz))
}

// The two shoes on a girder in which the next structure begins. They come off whole.
export function bearing(portal){
  const parts=[-1,1].map(side=>part(side*.94,BEAM+.03,0,.5,.07,.44,DARK,M.METAL))
  return {...turned({parts,hulls:[hull(0,BEAM+.03,0,2.3,.06,.4)]},vec(portal.x,0,portal.z),heading(portal.dx,portal.dz)),whole:true}
}

// Straight pieces that follow the rails. Curves are cut into short chords.
function chords(from,length){
  const cuts=[0]
  for(const leg of [...LEGS,{...LEGS[0],from:LEGS.at(-1).from+LEGS.at(-1).length}]){
    const d=leg.from-from
    if(d>.01&&d<length-.01)cuts.push(d)
  }
  cuts.push(length)
  const list=[]
  for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i],bent=along(from+(a+b)/2).curve
    const n=bent?Math.ceil((b-a)/2.7):1
    for(let k=0;k<n;k++){
      const s0=from+a+(b-a)*k/n,s1=from+a+(b-a)*(k+1)/n
      const p=along(s0),q=along(s1),dx=q.x-p.x,dz=q.z-p.z,l=Math.hypot(dx,dz)
      list.push({x:(p.x+q.x)/2,z:(p.z+q.z)/2,length:l,yaw:heading(dx/l,dz/l),bent:!!bent,at:s0})
    }
  }
  return list
}

// One span: two long girders, sleepers, rails, the live rail and the walkway
// for the track workers. Daylight falls between the sleepers.
export function span({from,length,cross}){
  const parts=[],hulls=[],spacing=.78
  for(const c of chords(from,length)){
    const list=[],long=c.length+(c.bent?.16:0)
    for(const side of [-1,1]){
      const x=side*.94
      list.push(part(x,BEAM+.3,0,.12,.6,long,PAINT,M.METAL),
        part(x,BEAM+.05,0,.36,.08,long,PAINT,M.METAL),part(x,BEAM+.58,0,.36,.08,long,PAINT,M.METAL),
        part(side*.7525,RAIL-.075,0,.075,.15,long,STEEL,M.METAL))
      // Over a crossing the girders are deeper between their feet.
      if(cross)for(const [z,l,d] of [[0,long*.5,.62],[-long*.34,long*.18,.36],[long*.34,long*.18,.36]])
        list.push(part(x,BEAM-d/2+.02,z,.14,d,l,PAINT,M.METAL),part(x,BEAM-d+.04,z,.34,.08,l+.05,SHADE,M.METAL))
    }
    list.push(part(1.27,RAIL-.02,0,.09,.14,long,RUST,M.METAL),part(-(TIE+WALK)/2-.02,RAIL-.15,0,WALK-TIE-.06,.05,long,GRATE,M.LOUVER))
    list.push(part(-WALK+.04,RAIL+.9,0,.05,.05,long,PAINT,M.METAL),fine(part(-WALK+.04,RAIL+.4,0,.04,.04,long,PAINT,M.METAL)))
    const posts=Math.max(1,Math.round(long/2.6))
    for(let i=0;i<posts;i++)list.push(fine(part(-WALK+.04,RAIL+.38,(i+.5-posts/2)*long/posts,.06,1.06,.06,PAINT,M.METAL)))
    const ties=Math.round(long/spacing)
    for(let i=0;i<ties;i++)list.push(part(0,RAIL-.24,(i+.5-ties/2)*long/ties,2*TIE,.18,.25,(i*7+ties)%5?TIMBER:0x6b5947,M.WOOD))
    // Bracing that is only seen from below.
    const bays=Math.max(1,Math.round(long/4))
    for(let i=0;i<bays;i++){
      const z=(i-bays/2)*long/bays,sign=i%2?1:-1
      list.push(fine(link(vec(-.9*sign,BEAM+.12,z),vec(.9*sign,BEAM+.12,z+long/bays),.08,SHADE,M.METAL,'box')))
    }
    const deck=hull((TIE-WALK)/2,(BEAM+RAIL)/2,0,TIE+WALK,RAIL-BEAM,long-OPEN)
    const at=turned({parts:list,hulls:[deck]},vec(c.x,0,c.z),c.yaw)
    parts.push(...at.parts)
    hulls.push(...at.hulls)
  }
  return {parts,hulls}
}

const letters=(text,x,y,z,h,q)=>trim(part(x,y,z,h*.66*text.length*.92,h,.018,CREAM,M.SIGN,q,'box',inscriptions.indexOf(text)))
// A name board that is read from both sides of the platform.
function board(text,z,long){
  const list=[part(3.6,10.42,z,.1,.62,long,SIGN,M.METAL)]
  for(const side of [-1,1])list.push(letters(text,3.6+side*.062,10.42,z,.36,rot(0,side*Math.PI/2)))
  for(const e of [-1,1])list.push(trim(part(3.6,10.88,z+e*long*.4,.05,.36,.05,DARK,M.METAL)))
  return list
}
const EDGE=1.66,BACK=4.95,EAVES=11.32
// The part of a platform on one span. `end` is -1 where the stairs of the
// front end begin, 1 at the rear end, 0 in the middle.
export function platform({from,length},end,name){
  const c=along(from+length/2),wide=BACK-EDGE,mid=(BACK+EDGE)/2
  const parts=[
    part(mid,PLATFORM-.09,0,wide,.18,length,TILE,M.CONCRETE),
    part(EDGE+.23,PLATFORM+.006,0,.44,.014,length,YELLOW,M.STRIPE),
    part(EDGE+.04,PLATFORM-.32,0,.08,.32,length,SHADE,M.METAL)
  ]
  for(const x of [EDGE+.55,BACK-.35])parts.push(part(x,PLATFORM-.4,0,.2,.46,length,PAINT,M.METAL))
  for(const z of [-1,1])for(const x of [EDGE+.55,BACK-.35])
    parts.push(part(x,(BEAM+PLATFORM-.6)/2,z*(length/2-.4),.24,PLATFORM-.6-BEAM,.24,PAINT,M.METAL))
  // Screens against the wind, with glass in their upper half.
  const bays=Math.round(length/2.6),step=length/bays
  for(let i=0;i<=bays;i++)parts.push(part(BACK-.03,PLATFORM+1.02,(i-bays/2)*step*.996,.09,2.04,.09,PAINT,M.METAL))
  for(let i=0;i<bays;i++){
    const z=(i+.5-bays/2)*step
    parts.push(part(BACK-.03,PLATFORM+.56,z,.05,1,step-.1,(i+end)%4?CREAM:0x9a4634,M.METAL),
      part(BACK-.03,PLATFORM+1.52,z,.03,.86,step-.12,0x90a5a8,M.GLASS))
  }
  parts.push(part(BACK-.03,PLATFORM+2.05,0,.14,.08,length,PAINT,M.METAL))
  const hulls=[hull(mid,PLATFORM-.3,0,wide,.6,length-OPEN),hull(BACK-.03,PLATFORM+1.02,0,.12,2.04,length-OPEN)]
  if(!end)for(const z of [-7.4,7.4])parts.push(...bench(z))
  else parts.push(...bench(end*3.2),letters(name,BACK-.075,PLATFORM+1.03,-end*3.2,.3,rot(0,-Math.PI/2)))
  return turned({parts,hulls},vec(c.x,0,c.z),heading(c.dx,c.dz))
}
function bench(z){
  const list=[]
  for(const x of [4.12,4.3,4.48])list.push(fine(part(x,PLATFORM+.46,z,.15,.05,2.1,0x8a6440,M.WOOD)))
  for(const y of [.68,.86])list.push(fine(part(4.62,PLATFORM+y,z,.05,.13,2.1,0x8a6440,M.WOOD)))
  for(const e of [-.85,.85])list.push(fine(part(4.36,PLATFORM+.24,z+e,.5,.44,.07,DARK,M.METAL)))
  return list
}

// The roof over a platform on its own posts, with lamps and the name.
export function canopy({from,length},end,name){
  const c=along(from+length/2),long=end?length-5.5:length,shift=end?-end*2.75:0
  const parts=[
    part((1.95+BACK+.2)/2,EAVES+.1,shift,BACK+.2-1.95,.1,long,0x4a5450,M.LOUVER,rot(0,0,.07)),
    part(1.98,EAVES,shift,.08,.3,long,CREAM,M.METAL),part(4.4,EAVES-.06,shift,.16,.2,long,PAINT,M.METAL)
  ]
  const posts=Math.max(2,Math.round(long/6.2))
  for(let i=0;i<posts;i++){
    const z=shift+(i+.5-posts/2)*long/posts
    parts.push(part(4.4,(PLATFORM+EAVES)/2,z,.15,EAVES-PLATFORM,.15,PAINT,M.METAL),
      link(vec(4.4,EAVES-.9,z),vec(2.5,EAVES,z),.09,PAINT,M.METAL,'box'))
    const lamp=part(3,EAVES-.12,z+long/posts*.5*(i%2?-1:1)*.6,.2,.05,1.5,LIT,M.GLOW)
    parts.push(lamp)
  }
  parts.push(...board(name,shift,end?3.6:4.4))
  if(!end)parts.push(...board(name,shift-8.6,4.4),...board(name,shift+8.6,4.4))
  const hulls=[hull((1.95+BACK+.2)/2,EAVES+.08,shift,BACK+.2-1.95,.2,long-OPEN)]
  return turned({parts,hulls},vec(c.x,0,c.z),heading(c.dx,c.dz))
}

// Stairs from the end of a platform down to the kerb strip. `end` 1 leads
// away against the traffic of the trains, -1 ahead of them.
export const STAIR={from:1.1,run:12.7,x:8.42,width:1.5}
export function stairs(s,end){
  const c=along(s),{from,run,x,width}=STAIR,parts=[],hulls=[]
  const top=PLATFORM,foot=.22,steps=42,rise=(top-foot)/steps,tread=run/steps
  // The landing that leads out over the pavement.
  const left=EDGE+.2,right=x+width/2
  parts.push(part((left+right)/2,top-.09,end*from/2,right-left,.18,from,TILE,M.CONCRETE),
    part((BACK+right)/2,top-.32,end*from/2,right-BACK,.3,.14,PAINT,M.METAL))
  hulls.push(hull((left+right)/2,top-.14,end*from/2,right-left,.28,from))
  for(const z of [.03,from-.03]){
    if(z>1)for(const [a,b] of [[left,x-width/2]])parts.push(...rail(vec(a,top,end*z),vec(b,top,end*z)))
    else parts.push(...rail(vec(BACK,top,end*z),vec(right,top,end*z)))
  }
  parts.push(...rail(vec(right,top,0),vec(right,top,end*from)))
  for(let i=0;i<steps;i++)
    parts.push(fine(part(x,top-(i+1)*rise+rise*.5,end*(from+(i+.5)*tread),width-.12,.05,tread+.03,0x59605e,M.METAL)))
  const slope=Math.atan2(top-foot,run),long=Math.hypot(top-foot,run)
  for(const side of [-1,1]){
    const sx=x+side*width/2
    parts.push(part(sx,(top+foot)/2-.02,end*(from+run/2),.07,.36,long,PAINT,M.METAL,rot(end*slope)))
    parts.push(...rail(vec(sx,top,end*from),vec(sx,foot,end*(from+run)),6))
  }
  parts.push(part(x,foot+.03,end*(from+run+.35),width+.3,.07,.9,0x8d8b84,M.CONCRETE))
  // One leaning slab is enough to walk on: the treads are only drawn.
  hulls.push(hull(x,(top+foot)/2-.16,end*(from+run/2),width,.24,long,rot(end*slope)))
  // The posts that carry the landing, and the lamp over the last step.
  for(const z of [.2,from-.2])parts.push(part(right-.12,(top-.2)/2+.1,end*z,.2,top-.3,.2,PAINT,M.METAL))
  hulls.push(hull(right-.12,(top-.2)/2+.1,end*from/2,.24,top-.3,from))
  const gate=end*(from+run-.4)
  for(const side of [-1,1])parts.push(part(x+side*(width/2+.04),1.6,gate,.12,2.8,.12,SIGN,M.METAL))
  parts.push(part(x,3.05,gate,width+.4,.5,.14,SIGN,M.METAL),part(x,3.36,gate,.3,.26,.3,LIT,M.GLOW,ID,'ball'))
  for(const side of [-1,1])parts.push(letters('TRAINS',x,3.05,gate+side*.082,.3,rot(0,side<0?Math.PI:0)))
  return turned({parts,hulls},vec(c.x,0,c.z),heading(c.dx,c.dz))
}
// A handrail on posts along any line.
function rail(a,b,posts=2){
  const up=(p,h)=>vec(p.x,p.y+h,p.z),list=[link(up(a,1.02),up(b,1.02),.06,PAINT,M.METAL),fine(link(up(a,.55),up(b,.55),.04,PAINT,M.METAL))]
  for(let i=0;i<posts;i++){
    const p=a.clone().lerp(b,posts<2?0:i/(posts-1))
    list.push(fine(part(p.x,p.y+.5,p.z,.055,1.04,.055,PAINT,M.METAL)))
  }
  return list
}
