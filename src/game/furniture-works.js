import {rot,TAU,MAT as M} from './common.js'
import {ROOM,STOCK} from './room-kinds.js'
import {machine} from './areas/reactor-models.js'
import {shelf,picture,wallSign,loosePlant} from './furniture-basics.js'
import {tableFor} from './furniture-office.js'
import {inscriptions} from './labels.js'

// The halls of the power station from inside: the turbine, the pumps, the switch
// gear above them, and the room from which all of it is run. floor-works.js draws
// their floors, `b.works` says which of them a tower holds.
const OUT=[0,TAU/4,TAU/2,-TAU/4],inward=[[0,-1],[-1,0],[0,1],[1,0]]
const teal=0x6f8f8a,cream=0xd8d3c2,blue=0x3f6b84,grey=0x9aa6a4,red=0xa8392c

// A baked machine in the frame of the kit. It is drawn finer from close by.
function set(k,name,x,y,z,color,turn=0){
  const a=machine(name,color)
  return k.near(name,k.put(name,x+a.p.x*Math.cos(turn)+a.p.z*Math.sin(turn),y+a.p.y,z-a.p.x*Math.sin(turn)+a.p.z*Math.cos(turn),a.s.x,a.s.y,a.s.z,color,M.METAL,0,turn?rot(0,turn):undefined))
}
// The same at another size, on its foot.
function small(k,name,x,y,z,color,scale){
  const a=set(k,name,x,y,z,color),foot=k.oy+y
  a.s.multiplyScalar(scale)
  a.p.y=foot+(a.p.y-foot)*scale
}
const panel=(room,side,want,color=teal)=>room.against(side,2.4,.62,k=>set(k,'nuPanel',0,0,.3,color),{want,h:2.4,front:.9})
// Panels side by side along a wall, as many as fit.
function panels(room,side,color,most=6){
  const n=Math.min(most,Math.floor((room.length(side)-1.2)/2.44))
  for(let i=0;i<n;i++)panel(room,side,(i-(n-1)/2)*2.42,color)
}

// The wall diagram at one end, two rows of consoles that look at it, and panels on
// both sides. Everybody has a chair, and most of the chairs somebody in them.
function control(room,style){
  const {kit,rng}=room,ends=room.long()?[1,3]:[0,2],side=ends.find(s=>room.hasWindow(s)&&!room.doorOn(s))??ends[0]
  // A frame on that wall: `a` metres to the right, `d` metres into the room.
  const [ix,iz]=inward[side],reach=room.depth(side)/2,turn=OUT[side]+TAU/2
  const at=(a,d)=>[room.x+iz*a+ix*(d-reach),room.z-ix*a+iz*(d-reach)]
  room.island(...at(0,.5),9.7,.5,turn,k=>{
    set(k,'nuMimic',0,2.02,0,cream)
    k.box(ROOM.STEEL,0,.26,-.06,9.5,.5,.2,0x3c4449)
    for(const s of [-1,1])k.box(ROOM.STEEL,s*4.7,1.8,-.16,.12,3.6,.12,0x3c4449)
  },{h:3.5,gap:.02})
  const desk=(a,d,lean)=>{
    const [x,z]=at(a,d)
    room.island(x,z,2.7,1.5,turn,k=>{
      set(k,'nuDesk',0,0,0,cream,lean)
      k.solid(0,.6,-.2,2.6,1.2,1)
      if(rng()<.8){
        const p=k.place(Math.sin(lean)*1.05,0,Math.cos(lean)*1.05),{ox,oz,turn:base}=k
        k.at(p.x,p.z,base+TAU/2+lean+(rng()-.5)*.3)
        k.free(.6,1.1,.6,()=>k.model('officeChair',0,0,0,style.chair))
        k.person(0,.04)
        k.at(ox,oz,base)
      }
    },{gap:.02,solid:false})
  }
  for(let i=0;i<3;i++)desk((i-1)*2.95,3.9-Math.abs(i-1)*.35,(i-1)*.3)
  for(let i=0;i<2;i++)desk((i-.5)*3.1,7.3,(i-.5)*.2)
  for(const s of [(side+1)%4,(side+3)%4])panels(room,s,teal)
  for(let i=0;i<2;i++)room.corner(.6,k=>loosePlant(k,rng,1.2+rng()*.6))
}

// Under the turbine floor of a hall runs one machine on each floor above the other:
// the turbine below, its condensate pumps, cables and switch gear higher up.
function turbine(room){
  const long=!room.long(),turn=long?TAU/4:0,off=(long?room.w:room.d)/2-3.75
  const place=(a,b)=>long?[room.x+b,room.z+a]:[room.x+a,room.z+b]
  // On the side that has more room, away from the stairs.
  for(const s of [1,-1])if(room.island(...place(0,s*off),16.9,4.2,turn,k=>{
    set(k,'nuTurbine',0,0,0,0x7fa09a)
    k.solid(0,1.4,0,16.2,2.8,2.8)
  },{gap:.6,solid:false}))break
  pumpRow(room,turn,3,blue)
  racks(room)
  overhead(room)
}
function pumpRow(room,turn,count,color){
  let left=count
  for(let i=0;i<14&&left>0;i++){
    const x=room.r.x0+2.2+(room.w-4.4)*((i*5)%7)/6,z=room.r.z0+2.2+(room.d-4.4)*((i*3)%5)/4
    if(room.island(x,z,2.4,2.4,turn,k=>{
      // The ceiling is lower than the pumps at the quay are high.
      small(k,'nuMotor',0,.08,0,color,.72)
      k.box(ROOM.RAW,0,.05,0,2.3,.1,2.3,0xa7a196)
      k.box(ROOM.STEEL,1.6,.45,0,1.4,.34,.34,blue)
    },{gap:.95,h:3.3}))left--
  }
}
// Pipes and cable trays under the ceiling, along the hall, on hangers.
function overhead(room){
  const {kit}=room,long=!room.long(),L=long?room.d:room.w,W=long?room.w:room.d,lie=rot(TAU/4)
  kit.at(room.x,room.z,long?0:TAU/4)
  for(const [at,wide,color,drop] of [[-.36,.34,0xb9bfbd,.36],[-.30,.34,0xb9bfbd,.36],[-.22,.2,red,.3],[.12,.26,blue,.32],[.17,.16,0xd2a03a,.28]])
    kit.put('drum',at*W,room.r.high-drop,0,wide,L-.3,wide,color,M.METAL,0,lie)
  for(const at of [-.06,.42]){
    kit.box(ROOM.STEEL,at*W,room.r.high-.3,0,.5,.06,L-.4,0x7f8b90)
    kit.box(ROOM.RAW,at*W,room.r.high-.24,0,.4,.06,L-.4,0x24272a)
  }
  const n=Math.round(L/3.4)
  for(let i=0;i<n;i++){
    const z=((i+.5)/n-.5)*L
    kit.box(ROOM.STEEL,-.29*W,room.r.high-.58,z,.24*W,.06,.06,0x4e595e)
    for(const x of [-.4,-.18,.1,.19])kit.box(ROOM.STEEL,x*W,room.r.high-.3,z,.03,.58,.03,0x4e595e)
  }
}
function racks(room){
  for(const side of room.walls({windows:true}).slice(0,2))for(const s of [-1,1])room.against(side,2.2,.5,k=>shelf(k,2.2,1.9,.45,0x6f7d80,STOCK.BOXES,3+s),{want:s*room.length(side)*.3,h:1.9})
  room.somewhere(1.2,.05,k=>wallSign(k,1.9,1.1,.34,inscriptions.indexOf('HARD HATS ONLY'),0xe2b53a),{solid:false,front:0})
}
// Rows of cabinets back to back, with lanes between them.
function switchgear(room){
  const long=room.long(),L=long?room.w:room.d,W=long?room.d:room.w,turn=long?0:TAU/4
  const rows=Math.floor((W-1.2)/3.6),n=Math.floor((L-2.4)/2.44)
  for(let r=0;r<rows;r++)for(let i=0;i<n;i++){
    const a=(i-(n-1)/2)*2.44,b=((r+.5)/rows-.5)*(W-.6),x=room.x+(long?a:b),z=room.z+(long?b:a)
    room.island(x,z,2.42,1.3,turn,k=>{
      set(k,'nuPanel',0,0,.33,r%2?grey:teal)
      set(k,'nuPanel',0,0,-.33,r%2?grey:teal,TAU/2)
    },{h:2.4,gap:.01})
  }
}
// What visitors come for: the diagram, a cooling tower as high as themselves, a pump.
function visitors(room,style){
  const {rng}=room,side=room.walls({windows:true}).find(s=>room.length(s)>10)??0
  room.against(side,9.7,.4,k=>set(k,'nuMimic',0,2,.2,cream),{h:3.5,front:1.6})
  const show=(x,z,draw)=>room.island(room.x+x,room.z+z,2.2,2.2,0,k=>{k.box(ROOM.WOOD,0,.2,0,2.1,.4,2.1,0x8d6b52);draw(k)},{gap:1.1,h:2})
  const spots=[[-4.6,-3],[4.6,3],[-4.6,3],[4.6,-3],[0,-3],[0,3]]
  let next=0
  const put=draw=>{while(next<spots.length)if(show(...spots[next++],draw))return}
  put(k=>set(k,'nuTower',0,.4,0,0xe0ddd3))
  put(k=>small(k,'nuMotor',0,.4,0,red,.6))
  put(k=>set(k,'nuCask',0,1.6,0,cream).s.multiplyScalar(.42))
  for(const s of room.walls().slice(0,2))for(let i=-1;i<2;i++)room.against(s,1.6,.05,k=>picture(k,1.6,1.4,.95,Math.floor(rng()*64)),{solid:false,front:0,want:i*2.2})
  for(let i=0;i<2;i++)room.corner(.6,k=>loosePlant(k,rng,1.3))
}
// The watch of the fire brigade: lockers, hoses on shelves, a table for the coffee.
function brigade(room,style){
  for(const side of room.walls({windows:true}).slice(0,3))for(const i of [-1.5,-.5,.5,1.5])
    room.against(side,1.8,.5,k=>k.box(ROOM.CABINET,0,1,.25,1.76,2,.46,Math.abs(i)>1?red:grey,34),{want:i*2.6,h:2})
  for(const [x,z] of [[-2.8,0],[2.8,0]])room.island(room.x+x,room.z+z,2.6,2.6,0,k=>tableFor(k,room.rng,style,4),{gap:.8,solid:false})
  room.somewhere(1.8,.05,k=>wallSign(k,1.9,1.7,.4,inscriptions.indexOf('FIRE BRIGADE'),0xf0ece0,red),{solid:false,front:0})
}

export function works(room,style,b,f){
  const kind=b.works
  if(kind==='turbine'&&!f)return turbine(room)
  if(kind==='turbine'&&f%2){overhead(room);return pumpRow(room,0,9,f>2?teal:blue)}
  if(kind==='turbine')return switchgear(room)
  if(kind==='control')return f===1?control(room,style):switchgear(room)
  if(kind==='visitors')return f?control(room,style):visitors(room,style)
  if(kind==='brigade')return brigade(room,style)
  return f?switchgear(room):pumpRow(room,0,6,blue)
}
