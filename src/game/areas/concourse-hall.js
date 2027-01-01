import {MAT as M,ID,clamp,part,rot,vec} from '../common.js'
import {BACK,BAY,BOARDS,CLIMBS,COUNT,DECK,FORK,FRONT,GALLERY,LINE,PIER,PLAY,ROOFS,SLAB,THICK,TREES,brow,centre,isWing,roofOf,wave} from './concourse-plan.js'
import {stand} from './concourse-shapes.js'
import {CHALK,FLOOR,GALV,SIDES,STONE,WHITE,hull,member,quarter,trim} from './airport-parts.js'
import {FOOT,RIDES,flights} from './concourse-stairs.js'
import {boards,edgeSigns,houses,racer,signs} from './concourse-inside.js'
import {back,label} from './concourse-things.js'

// The great hall. Every bay is a structure of its own: two trees of steel, three
// lengths of roof on them, two walls of glass, the floors with their legs, and its
// share of the raised drive. A tree that is cut takes its roof along and no other.
const B=BAY/2,LOW=DECK-SLAB
export const TIMBER=0xc08f58,CLEAR=0xa9ccd0,FRAME=0xdfe4e4
const LIGHT=0xfff0d8
// The trees change their colour from one end of the hall to the other, so that one
// knows where one is.
const TONES=[0x12808c,0x37a08a,0x8fb84a,0xe6b32f,0xe9802e,0xd1493f]
export function toneOf(i){
  const at=clamp(i/(COUNT-1),0,1)*(TONES.length-1),n=Math.min(TONES.length-2,Math.floor(at)),t=at-n
  return [16,8,0].reduce((sum,k)=>sum|Math.round((TONES[n]>>k&255)*(1-t)+(TONES[n+1]>>k&255)*t)<<k,0)
}
const pane=(x,y,z,w,h,d=.05)=>part(x,y,z,w,h,d,CLEAR,M.GLASS)

// ---- the roof ----
// Slanted plates that follow the wave: what one can stand on and shoot at. `y` is the
// lowest line of the bay, `tilt` how far it leans.
function shell(n,y,tilt){
  const [z0,z1]=ROOFS[n],across=6,long=n?1:2,list=[],lean=rot(0,0,tilt),wide=BAY/across
  for(let i=0;i<across;i++)for(let j=0;j<long;j++){
    const u0=-B+i*wide,u1=u0+wide,a=z0+(z1-z0)*j/long,b=z0+(z1-z0)*(j+1)/long
    const roll=Math.atan2(wave(u1)-wave(u0),wide),pitch=Math.atan2(brow(a)-brow(b),b-a)
    const p=vec((u0+u1)/2,(wave(u0)+wave(u1)+brow(a)+brow(b))/2+THICK*.5,(a+b)/2).applyQuaternion(lean).add(vec(0,y,0))
    // A leaning plate must not reach into the next bay, or it would hang there.
    const c=Math.cos(tilt+roll),t=Math.abs(Math.sin(tilt+roll))*THICK*.4,full=Math.hypot(wide,wave(u1)-wave(u0))+.12,over=Math.max(0,Math.abs(p.x)+full*.5*c+t-B+PLAY*.5)
    p.x-=Math.sign(p.x)*over*.5
    list.push({p,s:vec(full-over/c,THICK*.8,Math.hypot(b-a,brow(a)-brow(b))+.05),q:rot(pitch,0,tilt+roll)})
  }
  return list
}
function roofs(add,i,{y,tilt}){
  const q=rot(0,0,tilt),color=toneOf(i)
  for(const [k,z] of TREES.entries()){
    const fork=y-FORK,limbs=SIDES.flatMap(s=>SIDES.map(t=>[s,t]))
    add('trunk'+k,13,250,[stand('cncTrunk',0,0,z,WHITE,{ky:fork/12,raw:'drum'})],[],{crumbles:2,hulls:[hull(0,fork/2,z,.8,fork,.8)]})
    add('crown'+k,8,150,[stand('cncCrown'+'FB'[k],0,fork,z,color,{q})],['trunk'+k],{joint:'weld',whole:true,
      hulls:[hull(0,fork+.2,z,.8,1.2,.8),...limbs.map(([s,t])=>hull(s*2.9,fork+FORK*.52,z+t*3.4,.55,FORK*1.18,.55,limb(s,t)))]})
  }
  for(const [n,id] of ['A','B','C'].entries())add('roof'+id,[24,20,30][n],[210,200,230][n],[
    stand('cncRoof'+id,0,y,0,WHITE,{q}),trim(stand('cncCeil'+id,0,y,0,TIMBER,{q,mat:M.WOOD})),
    ...n===2?[trim(stand('cncSlot',0,y,0,CLEAR,{q,mat:M.GLASS}))]:n?disc(y):[]
  ],['crown'+(n===2?1:0)],{joint:'weld',whole:true,hulls:shell(n,y,tilt)})
}
// A disc of light below the crest of each wave. Whatever glows and is this flat lights
// the floor at night, see lamp-field.js.
const disc=y=>[trim(part(0,y+.9,-8,3,.14,3,LIGHT,M.GLOW,ID,'drum')),trim(part(0,y+1.03,-8,3.24,.14,3.24,0xe9ece9,M.PLAIN,ID,'drum')),
  ...[-1.1,1.1].map(x=>trim(part(x,y+2.1,-8,.03,2.2,.03,0x8f989b,M.METAL,ID,'rod')))]
const limb=(s,t)=>{
  const way=vec(s*4.9,FORK*.9,t*5.6).normalize()
  return ID.clone().setFromUnitVectors(vec(0,1),way)
}

// ---- walls of glass ----
const GAPS=[-6.5,0,6.5]
function doorRow(y,z){
  const free=[-B,...GAPS.flatMap(d=>[d-1.5,d+1.5]),B],parts=[],hulls=[]
  for(let k=0;k<free.length;k+=2){
    const w=free[k+1]-free[k],x=(free[k]+free[k+1])/2
    parts.push(pane(x,y+1.5,z,w,3))
    hulls.push(hull(x,y+1.5,z,w,3,.16))
  }
  parts.push(pane(0,y+3.9,z,BAY,1.9))
  hulls.push(hull(0,y+3.85,z,BAY,2,.2))
  return {parts:[stand('cncDoors',0,y,z,FRAME),...parts],hulls}
}
// The panes between `foot` and the roof. Their top follows the wave and hangs from it.
function wall(add,id,z,foot,on,{y,tilt},halves){
  const high=y+brow(z)-foot,q=rot(0,0,tilt)
  for(const s of halves?SIDES:[0]){
    const name=id+(s<0?'L':s>0?'R':''),x=s*B/2,wide=halves?B:BAY
    add(name,halves?2.2:3.6,halves?60:80,[...(halves?[x]:[-B/2,B/2]).map(a=>stand('cncGrid',a,foot,z,FRAME,{ky:high/14})),pane(x,foot+high/2,z,wide-.1,high)],on,
      {joint:.4,brittle:true,whole:true,crumbles:true,hulls:[hull(x,foot+high/2,z,wide-PLAY,high,.2)]})
  }
  add(id+'Top',2,60,[stand('cncBrow',0,y+brow(z),z,FRAME,{q}),trim(stand('cncLens',0,y+brow(z),z,CLEAR,{q,mat:M.GLASS}))],['roof'+(halves?'A':'C')],
    {joint:.4,brittle:true,whole:true,crumbles:true,hulls:[hull(0,y+brow(z)+.2,z,(BAY-PLAY-2.4*Math.abs(Math.sin(tilt)))/Math.cos(tilt),2.4,.3,q),hull(0,y+brow(z)+2.1,z,BAY*.5,1.6,.3,q)]})
}
function fronts(add,i,roof){
  const doors=isWing(i)?i%2===0:i%2===1
  if(doors)add('doors',2.4,80,...Object.values(shape(doorRow(0,FRONT))))
  else add('doors',2.2,70,[stand('cncLow',0,0,FRONT,FRAME),pane(0,LOW/2,FRONT,BAY-.1,LOW-.1)],[],{brittle:true,whole:true,crumbles:true,hulls:[hull(0,LOW/2,FRONT,BAY,LOW,.2)]})
  let foot=LOW
  if(isWing(i)){
    // Out of the hall to the drive, on the upper floor.
    const up=doorRow(DECK,FRONT)
    add('upper',2.4,80,up.parts,['deck1'],{brittle:true,whole:true,joint:.4,hulls:up.hulls})
    foot=DECK+LOW
  }
  wall(add,'pane',FRONT,foot,[isWing(i)?'upper':'doors'],roof,true)
}
const shape=({parts,hulls})=>({parts,on:[],more:{brittle:true,whole:true,crumbles:true,hulls}})

// ---- the side of the aircraft ----
export const isGate=i=>i===3||i===15
function rear(kit,add,i,roof){
  add('wall',9,170,[stand('cncBack',0,0,BACK,0xc9ced0)],[],{whole:true,crumbles:true,hulls:[hull(-10,LOW/2,BACK,1.7,LOW,.34),hull(-4.8,LOW/2,BACK,1,LOW,.34),
    hull(5.17,LOW/2,BACK,11.3,LOW,.34),hull(-4.8,4.2,BACK,9,1.4,.34)]})
  if(!isGate(i))return wall(add,'view',BACK,DECK,['wall','deck2'],roof,false)
  // The way into a pier: a deep white frame below the last panes.
  const top=PIER.crown+.9,wide=8.2
  add('portal',7,190,[...SIDES.map(s=>part(s*(wide+B)/2,(DECK+top)/2,BACK+1,B-wide,top-DECK,2.2,WHITE,M.PLAIN)),part(0,(top+10.2)/2,BACK+1,wide*2,top-10.2,2.2,WHITE,M.PLAIN),
    part(0,DECK-SLAB/2,BACK+1,wide*2,SLAB,2.2,CHALK,M.CONCRETE),...signs(kit,i)],['wall'],
    {whole:true,hulls:[...SIDES.map(s=>hull(s*(wide+B)/2,(DECK+top)/2,BACK+1,B-wide,top-DECK,2.2)),hull(0,(top+10.2)/2,BACK+1,wide*2,top-10.2,2.2),hull(0,DECK-SLAB/2,BACK+1,wide*2,SLAB,2.2)]})
  wall(add,'view',BACK,top,['portal'],roof,false)
}

// ---- floors ----
const railing=(x,z,long,q=ID)=>[trim(part(x,DECK+.55,z,long,1.02,.04,CLEAR,M.GLASS,q)),part(x,DECK+1.09,z,long,.06,.08,GALV,M.METAL,q)]
// Pieces of the railing at the edge of the gallery: middle and length. It leaves the
// heads of the stair and of the escalators open.
const HEAD=3.4
const edge=i=>CLIMBS.includes(i)?SIDES.map(s=>[s*(B+HEAD)/2,B-HEAD-.01]):[[0,BAY-PLAY]]
function brink(s,z0,z1){
  if(!s)return [[],[]]
  const x=s*(B-.07),z=(z0+z1)/2,long=z1-z0
  return [railing(x,z,long,rot(0,quarter)),[hull(x,DECK+.55,z,.1,1.1,long)]]
}
function deck(add,id,z0,z1,legs,rail,more=[],walls=[]){
  const z=(z0+z1)/2,long=z1-z0,columns=legs.flatMap(v=>SIDES.map(s=>[s*7.2,v]))
  add('legs'+id,12,220,columns.map(([x,v])=>part(x,LOW/2,v,.62,LOW,.62,0xd6d4cc,M.CONCRETE,ID,'drum')),[],{crumbles:true,hulls:columns.map(([x,v])=>hull(x,LOW/2,v,.6,LOW,.6))})
  add('deck'+id,long*2.6,260,[part(0,DECK-SLAB/2-.01,z,BAY-.01,SLAB-.02,long,STONE,M.CONCRETE),trim(stand('cncFloor',0,DECK,z,CHALK,{kz:long/20})),trim(stand('cncSoffit',0,LOW,z,0xe4e2da,{kz:long/20,mat:M.PLAIN})),
    ...lamps(z,long),...more,
    ...rail.flatMap(([x,wide])=>railing(x,z0+.06,wide))],['legs'+id],{whole:true,brittle:true,hulls:[hull(0,DECK-SLAB/2,z,BAY-PLAY,SLAB,long),...walls,...rail.map(([x,wide])=>hull(x,DECK+.55,z0+.06,wide,1.1,.1))]})
}
// Two lines of light in the ceiling of the lower floor. They go out with the power.
const lamps=(z,long)=>SIDES.map(s=>trim(part(s*BAY*3.5/12,LOW-.045,z,.5,.125,long-.8,LIGHT,M.GLOW)))
function floors(kit,add,i){
  if(isWing(i)){
    // The last bay of a wing ends at the open middle of the hall.
    const open=i===5?1:i===13?-1:0
    deck(add,1,FRONT,3,[-18,-3],[],...brink(open,FRONT,3))
    deck(add,2,3,BACK,[7,23],[],...brink(open,3,GALLERY))
  }else deck(add,2,GALLERY,BACK,[11,23],edge(i),edgeSigns(kit,i))
}

// ---- the raised drive in front ----
export const DRIVE={z0:-34.5,z1:FRONT-.4}
function drive(add,i){
  const {z0,z1}=DRIVE,z=(z0+z1)/2,wide=z1-z0,kerb=3.2
  add('pylons',11,200,[-31,-25.5].flatMap(v=>[part(3.25,LOW/2-.2,v,.9,LOW-.4,.9,0xd6d4cc,M.CONCRETE,ID,'drum')]),[],{crumbles:true,hulls:[-31,-25.5].map(v=>hull(3.25,LOW/2,v,.85,LOW,.85))})
  add('drive',58,280,[part(0,DECK-.45,z,BAY+.01,.86,wide,0xc4c0b6,M.CONCRETE),trim(part(0,DECK-.005,z-kerb/2,BAY+.01,.03,wide-kerb,0x5b5e62,M.ROAD,ID,'box',42)),
    trim(part(0,DECK+.06,z1-kerb/2,BAY+.01,.12,kerb,0xbdb7ab,M.PAVING)),part(0,DECK+.4,z0+.12,BAY+.01,.95,.24,0xe6e7e3,M.CONCRETE),
    trim(part(0,DECK-.42,z0-.03,BAY+.01,.7,.06,i%2?0x0f6f78:0x0d656e,M.PLAIN)),part(0,DECK+1.12,z0+.12,BAY,.07,.07,GALV,M.METAL,ID,'box')],['pylons'],
    {whole:true,brittle:true,hulls:[hull(0,DECK-.45,z,BAY-PLAY,.9,wide),hull(0,DECK+.5,z0+.12,BAY-PLAY,1.2,.26),hull(0,DECK+.06,z1-kerb/2,BAY-PLAY,.12,kerb)]})
}

// The name in letters of more than two metres, on a frame over the edge of the drive.
function title(kit,add,i){
  if(i!==9)return
  const y=DECK+1.5,z=DRIVE.z0-.05,long=46,color=0xf7f6f0
  add('title',3,90,[...[0,2.5].map(h=>part(0,y+h,z+.24,long,.09,.09,0x3a444a,M.METAL)),...[-21,-14,-7,0,7,14,21].map(x=>part(x,DECK+2.3,z+.24,.09,3.5,.09,0x3a444a,M.METAL)),
    label(kit,'BREAKWATER',13.4,y+1.25,z,18.4,2.5,color,back),label(kit,'INTERNATIONAL',-9.9,y+1.25,z,23.6,2.5,color,back)],['drive'],
    {joint:.6,whole:true,hulls:[hull(0,y+1.25,z+.12,long,2.7,.4)]})
}

// ---- the two ends of the hall ----
function end(add,side,roof){
  const high=roof.y-Math.abs(Math.tan(roof.tilt))*B+.6,q=rot(0,quarter),wide=(BACK-FRONT)/4
  for(let n=0;n<4;n++){
    const z=FRONT+(n+.5)*wide,tall=high+brow(z)*.9
    add('end'+n,3.4,80,[stand('cncGrid',side*(B-.12),0,z,FRAME,{q,kx:wide/B,ky:tall/14}),{...pane(side*(B-.12),tall/2,z,wide-.1,tall),q}],[],
      {joint:.4,brittle:true,whole:true,hulls:[hull(side*(B-.12),tall/2,z,.2,tall,wide)]})
  }
}

// What concourse-life.js moves or writes on, with the member that carries it.
function moving(kit,i,def){
  const {stairs,boards}=kit.city.concourse,x=centre(i)
  if(CLIMBS.includes(i))for(const [n,[u,way]] of RIDES.entries())stairs.push({def,id:'flight'+n*2,x:x+u,y:FLOOR,z:LINE+FOOT,way})
  if(BOARDS[i])boards.push({def,id:'board',x:x+BOARDS[i][0],y:FLOOR+BOARDS[i][1],z:LINE+BOARDS[i][2]})
}
export function hall(kit){
  for(let i=0;i<COUNT;i++){
    const members=[],roof=roofOf(i)
    const add=(id,mass,hp,parts,on=[],more={})=>members.push(member(id,mass,hp,parts,on,more))
    roofs(add,i,roof)
    fronts(add,i,roof)
    rear(kit,add,i,roof)
    floors(kit,add,i)
    houses(kit,add,i)
    boards(add,i,roof)
    racer(add,i,roof)
    drive(add,i)
    title(kit,add,i)
    if(!i||i===COUNT-1)end(add,i?1:-1,roof)
    flights(add,i)
    moving(kit,i,kit.structure({name:'Breakwater International',category:'structure',drops:true,x:centre(i),y:FLOOR,z:LINE,yaw:0,members}))
  }
}
