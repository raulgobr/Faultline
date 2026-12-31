import {vec,rot,part,placed,ID,MAT as M} from './common.js'
import {inscriptions} from './labels.js'
import {along,heading,PLATFORM,BEAM} from './viaduct-route.js'
import {BACK,BAY,EAVES,EDGE,FLIGHTS,FOOT,GLOBE,GOING,LAMPS,RISE,ROOF,RUN,STAIR,stand} from './station-shapes.js'

// The stations of the elevated railway: a platform of planks beside the track, its roof
// on iron columns, and the stairs down to the kerb strip. Every function gives one member
// of the structure, laid out along -Z with +X to the right of the train, then turned into
// the street. What it looks like is in the baked shapes, see station-shapes.js.
const PAINT=0x46685d,SHEET=0x5d6a64,TIMBER=0x9a8871,SIGN=0x20362f,CREAM=0xd9cfb4,GLASS=0x90a5a8,LIT=0xffe2ad,KIOSK=0x5b2a22
// Metres between what is solid of two neighbours. Tight ones would wedge into an
// arch and stay up there without the girder between them.
const OPEN=.3
const QUARTER=rot(0,Math.PI/2),HALF=rot(0,Math.PI)
const hull=(x,y,z,w,h,d,q=ID)=>({p:vec(x,y,z),s:vec(w,h,d),q})
const fine=a=>Object.assign(a,{detail:true})
const trim=a=>Object.assign(a,{detail:true,cosmetic:true})
const lay=({parts,hulls},s)=>{
  const c=along(s),p=vec(c.x,0,c.z),q=rot(0,heading(c.dx,c.dz))
  return {parts:placed(parts,p,q),hulls:placed(hulls,p,q)}
}
const letters=(text,x,y,z,h,q,color=CREAM)=>trim(part(x,y,z,h*.66*text.length*.92,h,.018,color,M.SIGN,q,'box',inscriptions.indexOf(text)))
const TO_TRACK=rot(0,-Math.PI/2)

// What the posters sell, on which ground.
const ADS=[['BRIGHTWATER PIER',0x2f6f7d],['OYSTERS',0x8c3a2c],['HOTEL SEAGLASS',0x3b5d49],['COFFEE',0x7a5230],['STARLIGHT ARCADE',0x3a3560],['CLOCKS',0x9c7b2e]]
function poster(z,n){
  const [text,color]=ADS[n%ADS.length],y=PLATFORM+.98,x=BACK-.085
  return [fine(stand('staPoster',x,y,z,color)),letters(text,x-.034,y+.18,z,Math.min(.15,1.25/(text.length*.607)),TO_TRACK,0x2a2320)]
}
// The part of a platform on one span. `end` is -1 where the stairs of the
// front end begin, 1 at the rear end, 0 in the middle.
export function platform({from,length},end,name){
  const parts=[],bays=Math.round(length/BAY),step=length/bays,mid=(BACK+EDGE)/2
  const hulls=[hull(mid,PLATFORM-.3,0,BACK-EDGE,.6,length-OPEN),hull(BACK-.03,PLATFORM+1.02,0,.12,2.04,length-OPEN)]
  for(let i=0;i<bays;i++){
    const z=(i+.5-bays/2)*step,at={long:step}
    parts.push(stand('staDeck',0,0,z,PAINT,at),stand('staPlanks',0,0,z,TIMBER,{...at,mat:M.WOOD}),stand('staScreen',0,0,z,PAINT,at),
      part(BACK-.02,PLATFORM+1.505,z,.008,.9,step-.16,GLASS,M.GLASS))
    if((i+end+9)%4===1)parts.push(...poster(z,i+(end+1)*2+name.length))
  }
  for(const z of [-1,1])parts.push(stand('staTrestle',0,0,z*(length/2-.4),PAINT))
  const bench=z=>[fine(stand('staBench',4.44,PLATFORM,z,PAINT)),fine(stand('staBin',4.5,PLATFORM,z+1.55,PAINT))]
  if(!end)for(const z of [-7.4,0,7.4])parts.push(...bench(z))
  else{
    const z=-end*3.2,edge=end*length/2
    parts.push(...bench(z),part(BACK-.09,PLATFORM+1.52,z,.03,.4,2.36,SIGN,M.METAL),letters(name,BACK-.115,PLATFORM+1.52,z,.24,TO_TRACK))
    // Whoever comes up passes the turnstiles. The clerk sits at the front end.
    for(const x of [2.08,2.84])parts.push(fine(stand('staGate',x,PLATFORM,edge-end*.75,PAINT)))
    if(end<0)booth(parts,hulls,edge+3)
  }
  return {...lay({parts,hulls},from+length/2),brittle:true}
}
function booth(parts,hulls,z){
  parts.push(stand('staBooth',4.22,PLATFORM,z,KIOSK),letters('TICKETS',3.655,PLATFORM+2.16,z,.13,TO_TRACK))
  hulls.push(hull(4.22,PLATFORM+1,z,1.16,2,1.82))
}

// A name board that is read from both sides of the platform.
const board=(text,z,long)=>[stand('staBoard',0,0,z,SIGN,{long}),
  ...[-1,1].map(side=>letters(text,3.6+side*.04,10.42,z,.34,rot(0,side*Math.PI/2)))]
// The roof over a platform on its own columns, with lamps, names and a clock.
export function canopy({from,length},end,name){
  const parts=[],long=end?length-5.5:length,shift=end?-end*2.75:0,bays=Math.round(long/ROOF),step=long/bays
  for(let i=0;i<bays;i++){
    const z=shift+(i+.5-bays/2)*step
    parts.push(stand('staCanopy',0,0,z,PAINT,{long:step}),stand('staRoof',0,0,z,SHEET,{long:step}))
    // One bulb of a bay lights the platform at night, the other one only glows.
    LAMPS.forEach(([x,d],k)=>{
      const size=k===i%2?.15:.18
      parts.push(part(x,EAVES-.345,z+d,size,size,size,LIT,M.GLOW,ID,'ball'))
    })
  }
  for(const z of end?[shift]:[-8.6,0,8.6])parts.push(...board(name,z,end?3.6:4.4))
  if(!end)parts.push(fine(stand('staClock',0,0,-3.12,PAINT)))
  const hulls=[hull((1.95+BACK+.2)/2,EAVES+.08,shift,BACK+.2-1.95,.2,long-OPEN)]
  return lay({parts,hulls},from+length/2)
}

// Stairs from the end of a platform down to the kerb strip. `end` 1 leads
// away against the traffic of the trains, -1 ahead of them.
export function stairs(s,end){
  const {from,run,x,width}=STAIR,parts=[],hulls=[],top=PLATFORM,q=end>0?ID:HALF
  const left=EDGE+.2,right=x+width/2
  // The landing that leads out over the pavement, and the leg that carries it.
  parts.push(stand('staLanding',(left+right)/2,top,end*from/2,PAINT,{wide:right-left}),stand('staLeg',right-.12,0,end*from/2,PAINT))
  hulls.push(hull((left+right)/2,top-.14,end*from/2,right-left,.28,from),hull(right-.12,(top-.2)/2+.1,end*from/2,.24,top-.3,from))
  const fence=(x0,x1,z)=>{
    const n=Math.round((x1-x0)/RUN*.95),long=(x1-x0)/n
    for(let i=0;i<n;i++)parts.push(stand('staRailing',x0+(i+.5)*long,top,z,PAINT,{long,q:QUARTER}))
  }
  fence(left,x-width/2-.02,end*(from-.03))
  fence(BACK,right,end*.03)
  parts.push(stand('staRailing',right,top,end*from/2,PAINT,{long:from}))
  for(let i=0;i<FLIGHTS;i++)parts.push(stand('staFlight',x,FOOT+i*RISE,end*(from+run-i*GOING),PAINT,{q}))
  parts.push(part(x,FOOT+.03,end*(from+run+.35),width+.3,.07,.9,0x8d8b84,M.CONCRETE))
  // One leaning slab is enough to walk on: the treads are only drawn.
  const slope=Math.atan2(top-FOOT,run),long=Math.hypot(top-FOOT,run)
  hulls.push(hull(x,(top+FOOT)/2-.16,end*(from+run/2),width,.24,long,rot(end*slope)))
  const gate=end*(from+run-.4)
  parts.push(stand('staPortal',x,0,gate,SIGN))
  for(const side of [-1,1])parts.push(part(x+side*GLOBE.x,GLOBE.y,gate,GLOBE.r*2,GLOBE.r*2,GLOBE.r*2,LIT,M.GLOW,ID,'ball'),
    letters('TRAINS',x,3.07,gate+side*.056,.3,rot(0,side<0?Math.PI:0)))
  // The slab stays the second hull: whoever climbs is guided by it.
  return {...lay({parts,hulls:[hulls[0],hulls[2],hulls[1]]},s),brittle:true}
}
export {STAIR}
