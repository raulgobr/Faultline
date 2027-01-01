import {vec,rot,part,link,ID,MAT as M} from './common.js'
import {beam,join,ladder,lattice,railing,stairs} from './steelwork-parts.js'
import {HALF,PLATFORM,RAISED,STATIONS,TRACK,towersOf,trackOf} from './cableway-line.js'
import {shaped} from './cableway-shapes.js'
import {summitBuildings} from './cableway-summit.js'

// The three stations and the two towers of the cable cars, as structures of
// steelwork.js. In the frame of a station -Z looks up the line and y=0 is its floor.
// The ropes run 10.6 m over that, each cabin has a bay of its own, and one gets in from
// the platform between them.
export const NAMES={valley:'Valley Station',shoulder:'Shoulder Station',summit:'Summit Station',towers:['Cableway Tower 1','Cableway Tower 2']}
// What holds the ropes at the eight supports of supportsOf(), from the valley upwards.
export const HOLDERS=[
  {name:NAMES.valley,id:'ropes0'},{name:NAMES.valley,id:'ropes1'},{name:NAMES.towers[0],id:'head'},
  {name:NAMES.shoulder,id:'ropes0'},{name:NAMES.shoulder,id:'ropes1'},{name:NAMES.towers[1],id:'head'},
  {name:NAMES.summit,id:'ropes0'},{name:NAMES.summit,id:'ropes1'}]

// The wheels at the closed ends at which the haul ropes turn, in the frame of a station.
export const DRIVES=[['valley',1],['summit',-1]].flatMap(([station,back])=>[-1,1].map(side=>
  ({station,back,side,p:vec(side*TRACK,RAISED-.62-1.25,back*8.1)})))

const CONCRETE=0xa9a69e,KERB=0xc9c6bd,TIMBER=0x9c6d40,PLANK=0x8a5c36,STEEL=0x7e868a,DARK=0x353b40,RED=0x8f2a22,YELLOW=0xd9a92a,GLAZE=0x54707c,SHEET=0x4c565c,SNOW=0xeef2f5
const WIDE=7.2                       // of half the hall, to its columns
const BAYS=[9.7,4.85,0,-4.85,-9.7]   // z of its frames
const DEEP=14                        // metres that the foundations reach down
const EDGE=2.65                      // half of the platform
const DOORWAY=1.15
const PIT=1                          // floor of the bays: over the slope and what grows on it
const box=(x,y,z,w,h,d,color,mat=M.CONCRETE,q=ID,shape='box')=>part(x,y,z,w,h,d,color,mat,q,shape)
const fine=(...list)=>list.map(a=>Object.assign(a,{fine:true}))
const hull=(x,y,z,w,h,d,q=ID)=>({p:vec(x,y,z),s:vec(w,h,d),q})
const solid=(parts,mass,hulls=parts.map(a=>({p:a.p,s:a.s,q:a.q})))=>({parts,hulls,mass})

// From the world into the frame of a structure at `a`.
const inside=(a,x,y,z)=>vec(x-a.x,y-a.y,z-a.z).applyQuaternion(rot(0,-a.yaw))
// The shoe on which the thick rope lies, along the rope itself: `from` to `to` are
// metres along the line, uphill is positive.
function shoes(a,from,to,drop=.12){
  const parts=[]
  for(const side of [-1,1]){
    const track=trackOf(side),list=[]
    for(let i=0;i<track.count;i++){
      const p=inside(a,track.x[i],track.y[i],track.z[i])
      if(-p.z>=from&&-p.z<=to&&Math.abs(p.x)<9)list.push(p)
    }
    for(let i=2;i<list.length;i+=2){
      const p=list[i-2].clone(),q=list[i].clone()
      p.y-=drop;q.y-=drop
      parts.push(link(p,q,.17,DARK,M.METAL,'box'))
    }
  }
  return parts
}

// ---- a station
// `rise` is the height of the roof at its lower and at its upper end, `back` the end
// that is closed: 1 the one down the hill, -1 the one up the hill, 0 none.
function station(a,{rise,back,ground=0}){
  const top=z=>rise[0]+(rise[1]-rise[0])*(HALF-z)/(2*HALF),members=[footing(back),deck(back),...ropeways(a)]
  for(const [k,z] of BAYS.entries())for(const s of [-1,1])members.push(column(k,s,z,top(z)))
  for(let k=0;k<BAYS.length-1;k++){
    members.push(roofing(k,top,a.id==='summit'||a.id==='shoulder'))
    for(const s of [-1,1])members.push(glazing(k,s,top))
  }
  if(back)members.push(gable(a,back,top(back*HALF)),...DRIVES.filter(d=>d.station===a.id).map(drive))
  members.push(fittings(a,back))
  members.push(steps(a,back||-1,ground))
  return members
}
function footing(back){
  // The bays end early where the cabins come up from below.
  const low=back===-1?5.2:back?HALF:6.4,high=back===1?-HALF+1.5:-HALF,middle=(low+high)*.5,parts=[
    box(0,(PLATFORM-.3-DEEP)*.5,0,EDGE*2-.5,PLATFORM-.3+DEEP,2*HALF-.8,CONCRETE)]
  for(const s of [-1,1])parts.push(box(s*4.55,PIT-DEEP*.5,middle,4.3,DEEP,low-high,0x8f8c85),
    box(s*(WIDE-.05),(PLATFORM-.1-DEEP)*.5,0,.7,PLATFORM-.1+DEEP,2*HALF,CONCRETE))
  const trim=[]
  for(const s of [-1,1]){
    // Guide rails with rubber for the rollers of the cabins, and buffers.
    trim.push(box(s*(TRACK+1.62),PLATFORM-.3,0,.14,.22,17,STEEL,M.METAL),box(s*(TRACK-1.44),PLATFORM-.32,0,.1,.2,17,DARK,M.METAL))
    for(const z of [-8,-4.8,-1.6,1.6,4.8,8])trim.push(box(s*(TRACK+2),PLATFORM-.42,z,.7,.12,.12,STEEL,M.METAL))
    if(back)trim.push(box(s*TRACK,1.6,back*(HALF-1),1.8,1.1,.5,YELLOW,M.METAL),box(s*TRACK,1.6,back*(HALF-1.5),.5,.5,.7,DARK,M.METAL,ID,'drum'))
    for(let i=0;i<3;i++)trim.push(...fine(box(s*TRACK,PIT+.005,-5+i*5,2.6,.02,.16,0x6b6963)))
  }
  return {id:'foot',...solid([...parts,...trim],900,parts.map(b=>({p:b.p,s:b.s,q:b.q}))),hp:2600}
}
function deck(back){
  const slab=box(0,PLATFORM-.15,0,EDGE*2,.3,2*HALF-.4,KERB,M.PAVING),parts=[slab]
  for(const s of [-1,1]){
    parts.push(box(s*(EDGE-.06),PLATFORM+.006,0,.12,.014,2*HALF-.4,DARK,M.METAL),box(s*(EDGE-.36),PLATFORM+.005,0,.3,.012,2*DOORWAY,YELLOW,M.PLAIN))
    parts.push(...fine(...[-1,1].map(e=>box(s*(EDGE-.75),PLATFORM+.004,e*.62,.5,.01,.08,0xf0ede2,M.PLAIN))))
  }
  // Railings leave the doors free.
  const ends=back?[[back*DOORWAY,back*(HALF-.5)],[-back*DOORWAY,-back*(HALF-.5)]]:[[DOORWAY,HALF-.5],[-DOORWAY,-HALF+.5]]
  const rails=[]
  for(const s of [-1,1])for(const [from,to] of ends)rails.push(railing([vec(s*(EDGE-.08),PLATFORM,from),vec(s*(EDGE-.08),PLATFORM,to)],{gap:1.5,color:STEEL,h:1.12}))
  // The open end of the platform is a drop.
  if(back)rails.push(railing([vec(-EDGE+.08,PLATFORM,-back*(HALF-.5)),vec(EDGE-.08,PLATFORM,-back*(HALF-.5))],{gap:1.5,color:STEEL,h:1.12}))
  return {id:'deck',on:['foot'],...join(solid(parts,30,[{p:slab.p,s:slab.s,q:ID}]),...rails),hp:420}
}
function column(k,s,z,h){
  const x=s*WIDE,foot=PLATFORM-.1,parts=[box(x,(foot+h)*.5,z,.32,h-foot,.62,TIMBER,M.WOOD),
    box(x,foot+.2,z,.4,.4,.72,DARK,M.METAL),box(x,h-.35,z,.38,.5,.7,DARK,M.METAL)]
  // A strut carries the wide roof.
  parts.push(link(vec(x,h-3.1,z),vec(x-s*2.7,h-.25,z),.26,TIMBER,M.WOOD,'box'))
  return {id:`col${k}${s<0?'l':'r'}`,on:['foot'],...solid(parts,2.4,[hull(x,(foot+h)*.5,z,.4,h-foot,.66)]),hp:120}
}
function roofing(k,top,snowy){
  const last=k===BAYS.length-2,from=BAYS[k]+(k?0:.9),to=BAYS[k+1]-(last?.9:0),long=from-to,mid=(from+to)*.5,y=top(mid),lean=rot(Math.atan2(top(to)-top(from),long),0)
  const over=long+.02,parts=[box(0,y+.1,mid,2*WIDE+2.6,.12,over,PLANK,M.WOOD,lean),box(0,y+.29,mid,2*WIDE+2.9,.26,over,SHEET,M.METAL,lean)]
  // Rafters lie on the columns, purlins on the rafters.
  for(const z of last?[BAYS[k],BAYS[k+1]]:[BAYS[k]])parts.push(box(0,top(z)-.36,z,2*WIDE+1.9,.78,.3,TIMBER,M.WOOD))
  const near=[]
  for(let x=-7.5;x<=7.6;x+=2.5)near.push(box(x,y-.06,mid,.14,.2,over,TIMBER,M.WOOD,lean))
  for(let x=-8.4;x<=8.41;x+=1.2)near.push(box(x,y+.44,mid,.05,.07,over,0x5a656b,M.METAL,lean))
  if(snowy)parts.push(box(0,y+.53,mid,2*WIDE+2.3,.26,over,SNOW,M.PLAIN,lean))
  for(const s of [-1,1]){
    // Gutters, and lamps under the ridge.
    near.push(box(s*(WIDE+1.5),y+.2,mid,.16,.18,over,DARK,M.METAL,lean))
    parts.push(box(s*1.6,y-.62,mid,.12,.07,2.6,0xffe3b4,M.GLOW,lean),box(s*1.6,y-.54,mid,.2,.1,2.8,DARK,M.METAL,lean))
  }
  const cols=[k,k+1].flatMap(i=>[`col${i}l`,`col${i}r`])
  return {id:'roof'+k,on:cols,needs:2,...solid([...parts,...fine(...near)],7,[hull(0,y+.2,mid,2*WIDE+2.8,.5,over,lean)]),hp:130}
}
// Tall windows between the columns, over a parapet of boards.
function glazing(k,s,top){
  const from=BAYS[k]-.32,to=BAYS[k+1]+.32,long=from-to,mid=(from+to)*.5,low=PLATFORM-.1,sill=low+1.1,head=Math.min(top(from),top(to))-.72,x=s*WIDE,parts=[]
  parts.push(box(x,(low+sill)*.5,mid,.16,sill-low,long,PLANK,M.WOOD),box(x+s*.03,sill+.05,mid,.34,.1,long,DARK,M.METAL))
  parts.push(box(x,(sill+head)*.5,mid,.05,head-sill,long,GLAZE,M.GLASS),box(x,head+.08,mid,.2,.18,long,DARK,M.METAL))
  for(let i=0;i<=3;i++)parts.push(box(x,(sill+head)*.5,from-long*i/3,.15,head-sill,.09,DARK,M.METAL))
  for(const t of [.36,.7])parts.push(box(x,sill+(head-sill)*t,mid,.13,.08,long,DARK,M.METAL))
  const near=[]
  for(let z=to+.2;z<from;z+=.34)near.push(box(x+s*.09,(low+sill)*.5,z,.03,sill-low-.1,.3,(z*7|0)%2?0x915f38:0x7f5230,M.WOOD))
  return {id:`pane${k}${s<0?'l':'r'}`,on:['foot'],...solid([...parts,...fine(...near)],1.2,[hull(x,(low+head)*.5,mid,.2,head-low,long)]),hp:34,brittle:true}
}
// The steel in the middle that carries the ropes, in two halves.
function ropeways(a){
  return [0,1].map(i=>{
    const e=i?-1:1,parts=[],y=RAISED-.95,mid=e*(HALF*.5-.1)
    for(const s of [-1,1]){
      parts.push(box(s*(TRACK-.86),y,mid,.42,.7,HALF-.3,RED,M.METAL),box(s*(TRACK-.86),y+.36,mid,.56,.05,HALF-.3,RED,M.METAL),box(s*(TRACK-.86),y-.36,mid,.56,.05,HALF-.3,RED,M.METAL))
      for(const z of [2.6,8.4])parts.push(box(s*2.25,(PLATFORM+y)*.5,e*z,.34,y-PLATFORM,.34,RED,M.METAL),box(s*2.25,PLATFORM+.05,e*z,.62,.1,.62,DARK,M.METAL))
      for(const z of [1,3.2,5.4,7.6,9.4])parts.push(link(vec(s*(TRACK-.86),y+.2,e*z),vec(s*TRACK,RAISED-.2,e*z),.13,RED,M.METAL,'box'))
    }
    for(const z of [2.6,8.4])parts.push(box(0,y,e*z,2*TRACK-1.3,.56,.36,RED,M.METAL))
    parts.push(...shoes(a,i?-.4:-HALF-3.2,i?HALF+3.2:.4))
    // The wheel at which the haul rope turns, with its cover.
    const hulls=[-1,1].flatMap(s=>[hull(s*(TRACK-.86),y,mid,.6,.8,HALF-.3),...[2.6,8.4].map(z=>hull(s*2.25,(PLATFORM+y)*.5,e*z,.36,y-PLATFORM,.36))])
    return {id:'ropes'+i,on:['foot'],...solid(parts,9,hulls),hp:190}
  })
}
// The closed end: boards, a clock, the name, and the way in.
function gable(a,back,h){
  const z=back*(HALF+.1),low=-.2,door=1.7,head=PLATFORM+2.7,parts=[],near=[],hulls=[],out=back>0?ID:rot(0,Math.PI)
  const sill=PLATFORM+1,eave=PLATFORM+5.2,from=2.7,to=6.3
  // Boards around the door and around both windows.
  const wall=(x,y,w,d)=>{
    if(d<=0)return
    parts.push(box(x,y,z,w,d,.22,PLANK,M.WOOD))
    hulls.push(hull(x,y,z,w,d,.3))
    const n=Math.round(w/.34),step=w/n
    for(let i=0;i<n;i++)near.push(box(x-w*.5+(i+.5)*step,y,z+back*.12,step-.05,d,.04,i%2?0x94623a:0x7d5130,M.WOOD))
  }
  for(const s of [-1,1]){
    wall(s*(door+from)*.5,(low+h)*.5,from-door,h-low)
    wall(s*(to+WIDE+.15)*.5,(low+h)*.5,WIDE+.15-to,h-low)
    wall(s*(from+to)*.5,(low+sill)*.5,to-from,sill-low)
    wall(s*(from+to)*.5,(eave+h)*.5,to-from,h-eave)
    const x=s*(from+to)*.5,mid=(sill+eave)*.5
    parts.push(box(x,mid,z,to-from,eave-sill,.05,GLAZE,M.GLASS))
    for(const [dx,w] of [[-1.76,.1],[-.6,.08],[.6,.08],[1.76,.1]])parts.push(box(x+dx,mid,z+back*.04,w,eave-sill,.2,DARK,M.METAL))
    for(const y of [sill+.04,sill+1.5,eave-.04])parts.push(box(x,y,z+back*.04,to-from,.08,.2,DARK,M.METAL))
    parts.push(box(x,sill-.03,z+back*.18,to-from+.3,.08,.34,DARK,M.METAL),box(s*door,PLATFORM+1.3,z,.2,2.8,.44,DARK,M.METAL))
  }
  wall(0,(head+h)*.5,2*door,h-head)
  parts.push(box(0,head+.05,z+back*.6,4.4,.18,1.5,DARK,M.METAL),box(0,head-.06,z+back*.6,3.6,.05,.3,0xffe3b4,M.GLOW))
  return {id:'gable',on:['foot'],...solid([...parts,...fine(...near)],9,hulls),hp:150,sign:{x:0,y:head+2.05,z:z+back*.2,q:out}}
}
// The frame of such a wheel with its motor, bolted to the wall behind it.
function drive({back,side,p}){
  const q=rot(back*Math.PI/2,0)
  if(side<0)q.multiply(rot(0,Math.PI))
  const x=p.x-side*.5
  return {id:'drive'+(side<0?'l':'r'),on:['gable'],...solid([shaped('cableDrive',RED,{at:p,q})],1.8,[hull(x,p.y,p.z+back*.8,1.8,1.3,1.8)]),hp:70}
}
// Benches, the desk of whoever drives the cabins, the gates and the board with the map.
function fittings(a,back){
  const y=PLATFORM,at=(name,color,x,z,yaw=0,up=y)=>shaped(name,color,{at:vec(x,up,z),q:rot(0,yaw)}),e=back||1,parts=[
    at('cableBench',TIMBER,-.55,-e*5.2,Math.PI/2),at('cableBench',TIMBER,.55,-e*5.2,-Math.PI/2),at('cableDesk',0x8b9094,-1.55,e*5.6,e>0?Math.PI:0)]
  if(back){
    parts.push(at('cableGate',0xb0281f,0,back*8.6))
    parts.push(at('cableBoard',TIMBER,back>0?-9.4:-4.6,back*(HALF+(back>0?2.6:1.1)),back>0?0:Math.PI,0),at('cableSkis',TIMBER,back>0?9.4:4.4,back*(HALF+(back>0?2.4:1)),back>0?0:Math.PI,0))
  }else parts.push(at('cableSkis',TIMBER,-4.6,-HALF-.8,Math.PI,0))
  return {id:'fittings',on:['deck'],...solid(parts,1.2,[hull(-.55,y+.4,-e*5.2,.6,.8,1.8),hull(.55,y+.4,-e*5.2,.6,.8,1.8),hull(-1.55,y+.5,e*5.6,1.7,1,.6)]),hp:45}
}
// From the ground up to the platform: straight on, or down on both sides of a landing
// where a street begins in front of the door.
function steps(a,back,ground){
  const z=back*(HALF-.2),look={tread:0x8d8f8c,rail:STEEL}
  if(back<0)return {id:'steps',on:['foot'],...stairs(vec(0,ground,back*(HALF+5.6)),vec(0,PLATFORM,z),3.1,look),hp:140}
  const mid=HALF+1.15,y=PLATFORM,landing=[box(0,y-.12,mid+.05,4.4,.24,2.5,KERB,M.PAVING),box(0,y*.5-.2,mid-.3,3.6,y-.3,1.5,CONCRETE)]
  const rail=railing([vec(-2.1,y,mid+1.2),vec(2.1,y,mid+1.2)],{gap:1.4,color:STEEL})
  return {id:'steps',on:['foot'],...join(solid(landing,8),rail,...[-1,1].map(s=>stairs(vec(s*7,ground,mid+.05),vec(s*2.1,y,mid+.05),2.2,look))),hp:140}
}

// ---- a tower
// Lattice segments on top of each other, and a crossarm whose shoes hold the ropes.
function tower(t){
  const {height}=t,neck=height-9,n=Math.max(2,Math.round(neck/10.5)),wideAt=y=>2.1+Math.max(0,neck-y)*.105,step=neck/n,members=[]
  const base=wideAt(0),feet=[-1,1].flatMap(x=>[-1,1].map(z=>box(x*base*.5,-4.6,z*base*.5,2.1,10.4,2.1,CONCRETE)))
  members.push({id:'foot',...solid(feet,160),hp:900})
  for(let k=0;k<n;k++){
    const y=k*step,w=wideAt(y),next=wideAt(y+step)
    members.push({id:'mast'+k,on:[k?'mast'+(k-1):'foot'],joint:1.6,hp:150+30*(n-k),...lattice(vec(0,y,0),vec(0,y+step,0),w,{top:next/w,bay:w*1.02,chord:.3-.02*k,brace:.13,color:STEEL})})
  }
  members.push({id:'neck',on:['mast'+(n-1)],joint:1.5,hp:150,...join(lattice(vec(0,neck,0),vec(0,height-1.2,0),2.1,{bay:2.2,chord:.22,brace:.12,color:STEEL}),ladder(vec(0,0,1.3),height-2))})
  members.push(crossarm(t))
  return members
}
function crossarm(t){
  const y=t.height,parts=[box(0,y-1,0,5.5,.95,.85,RED,M.METAL),box(0,y-.48,0,5.6,.08,1.05,RED,M.METAL),box(0,y-1.5,0,5.6,.08,1.05,RED,M.METAL)]
  for(const s of [-1,1]){
    parts.push(box(s*3.1,y-.86,0,1.3,.5,.6,RED,M.METAL),link(vec(s*2.6,y-1.1,0),vec(s*TRACK,y-.3,0),.3,RED,M.METAL,'box'))
    parts.push(box(s*1.7,y-.05,0,.12,.9,.12,STEEL,M.METAL))
  }
  parts.push(...shoes({...t,y:t.foot},-3.2,3.2,.14))
  // A walkway for the fitters, a frame to lift a rope with, and the red lamp.
  const deck=box(0,y-.36,0,3.4,.06,2.6,0x55595b,M.METAL)
  parts.push(deck,link(vec(-1.7,y+.4,0),vec(-1.7,y+2.4,0),.14,STEEL,M.METAL,'box'),link(vec(1.7,y+.4,0),vec(1.7,y+2.4,0),.14,STEEL,M.METAL,'box'),
    link(vec(-3.6,y+2.4,0),vec(3.6,y+2.4,0),.18,STEEL,M.METAL,'box'),box(0,y+2.75,0,.3,.42,.3,0xff3d2a,M.GLOW,ID,'drum'))
  const rail=railing([vec(-1.65,y-.33,-1.25),vec(1.65,y-.33,-1.25),vec(1.65,y-.33,1.25),vec(-1.65,y-.33,1.25),vec(-1.65,y-.33,-1.25)],{gap:1.3})
  return {id:'head',on:['neck'],joint:1.4,hp:170,...join(solid(parts,5,[hull(0,y-1,0,6.4,1.1,1),hull(0,y-.36,0,3.4,.1,2.6)]),rail)}
}

const WAYS={
  valley:{rise:[12.7,15.3],back:1},
  shoulder:{rise:[12.7,15.3],back:0},
  summit:{rise:[13,14.4],back:-1}
}
export function cablewayBuildings(area){
  // Everything of the cable cars carries their mark, so that the village can tell it from its own.
  const kit={...area,structure:def=>area.structure({...def,owner:'cableway'})}
  const valley=STATIONS[0],court=vec(0,.03,HALF+3.3).applyQuaternion(rot(0,valley.yaw))
  kit.box(valley.x+court.x,.03,valley.z+court.z,25,.06,6.4,KERB,M.PAVING,rot(0,valley.yaw))
  for(const a of STATIONS){
    const members=station(a,WAYS[a.id]),end=members.find(m=>m.sign)
    if(end){
      const {x,y,z,q}=end.sign
      end.parts.push(box(x,y,z,6.6,1.15,.1,0x23303a,M.METAL,q),kit.sign(a.id==='summit'?'SUMMIT':'CABLEWAY',x,y,z+(z>0?.07:-.07),6,.9,0xf2efe6,q))
      delete end.sign
    }
    kit.structure({name:NAMES[a.id],category:'structure',x:a.x,y:a.y,z:a.z,yaw:a.yaw,members})
  }
  towersOf().forEach((t,i)=>kit.structure({name:NAMES.towers[i],category:'structure',x:t.x,y:t.foot,z:t.z,yaw:t.yaw,members:tower(t)}))
  summitBuildings(kit)
}
