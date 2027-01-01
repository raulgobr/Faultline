import {vec,rot,part,link,ID,TAU,MAT as M} from '../common.js'
import {chimney,cylinder,fuelTank,ladder,platform,railing,stairs} from '../steelwork-parts.js'
import {piece} from './quarry-models.js'
import {belt,hull,sheet,STEEL,DARK,PALE,WARN} from './quarry-plant.js'
import {CEMENT} from './quarry-plan.js'

// The cement works: ground stone climbs into the preheater tower, sixty metres high,
// falls through its cyclones into the kiln, is burnt while the kiln turns, and waits as
// cement in four silos under which tank trucks fill up. The kiln is drawn by
// quarry-works.js for as long as it turns.
const STONE=0xaaa497,SHELL=0x9aa19d,HOT=0x8a6f5f,GLASS=0x26363c
const steel=(x,y,z,w,h,d,color=STEEL,q=ID,shape='box')=>part(x,y,z,w,h,d,color,M.METAL,q,shape)
const block=(x,y,z,w,h,d,color=STONE,q=ID)=>part(x,y,z,w,h,d,color,M.CONCRETE,q)
const SIDES=[-1,1]

// --- preheater --------------------------------------------------------------------
const FLOORS=5,STOREY=12,WIDE=13
// Two cyclones on every floor but the lowest, one beside the next, and the ducts between.
function cyclones(f,y){
  const s=f%2?1:-1,r=2.3-f*.12,k=[r,1.75,r],parts=[]
  for(const t of SIDES){
    parts.push(piece('qrCyclone',f<2?HOT:SHELL,{x:t*2.9,y:y+.6,z:s*1.6,k,q:rot(0,t<0?2.4:.7)}))
    parts.push(link(vec(t*2.9,y+7.8,s*1.6),vec(t*1.4,y+STOREY+1.4,-s*1.2),r*.95,f<2?HOT:SHELL,M.METAL,'drum'))
  }
  return {id:'cyclones'+f,parts,hulls:SIDES.map(t=>hull(t*2.9,y+4.3,s*1.6,r*1.7,7.2,r*1.7)),mass:32,hp:130,on:['deck'+f],burst:'cement'}
}
// Legs, stairs, ladders and pipes come off by themselves. Rigid with the tower that falls,
// a flight of stairs would stand on the next one and prop it up like a crutch.
const CRUMBLES={joint:0}
export function preheater(){
  const members=[],half=WIDE/2-.5
  for(let f=0;f<FLOORS;f++){
    const y=f*STOREY,on=f?['deck'+f]:[]
    for(let k=0;k<4;k++){
      const x=[-1,1,1,-1][k]*half,z=[-1,-1,1,1][k]*half,nx=[1,1,-1,-1][k]*0+[-1,1,1,-1][(k+1)%4]*half,nz=[-1,-1,1,1][(k+1)%4]*half
      const parts=[f<2?block(x,y+STOREY/2,z,1.1,STOREY,1.1):steel(x,y+STOREY/2,z,.7,STOREY,.7,STEEL)]
      // Braces belong to the leg from which they start.
      if(f>=1)parts.push(link(vec(x,y+.4,z),vec((x+nx)/2,y+STOREY-1,(z+nz)/2),.3,STEEL,M.METAL,'box'),link(vec(nx,y+.4,nz),vec((x+nx)/2,y+STOREY-1,(z+nz)/2),.3,STEEL,M.METAL,'box'))
      members.push({id:`leg${f}-${k}`,parts,hulls:[hull(x,y+STOREY/2,z,1.1,STOREY,1.1)],mass:f<2?34:9,hp:f<2?210:120,on,...f<2?CRUMBLES:{}})
    }
    const top=y+STOREY,deck=platform(0,top,0,WIDE+1.6,WIDE+1.6,{thick:.6})
    members.push({id:'deck'+(f+1),on:[0,1,2,3].map(k=>`leg${f}-${k}`),needs:3,hp:200,...deck,mass:38})
    members.push({id:'stairs'+f,on:['deck'+(f+1)],hp:60,...CRUMBLES,...stairs(vec(half+1.9,y+.1,f%2?-4.6:4.6),vec(half+1.9,top,f%2?4.6:-4.6),1.1),mass:3})
    if(f)members.push({...cyclones(f-1,y),on:['deck'+f]})
  }
  // The uppermost pair stands under a roof, the gas goes down to the filter outside.
  const y=FLOORS*STOREY
  members.push({...cyclones(FLOORS-1,y),on:['deck'+FLOORS]})
  members.push({id:'crown',on:['deck'+FLOORS],mass:16,hp:110,hulls:[hull(0,y+10.6,0,WIDE,1.2,WIDE)],parts:[sheet(0,y+10.9,0,WIDE+.6,.24,WIDE+.6,PALE),sheet(0,y+9.6,0,WIDE,2.2,WIDE,0x7f918b),
    ...[0,1,2,3].map(k=>steel([-1,1,1,-1][k]*half,y+5,[-1,-1,1,1][k]*half,.4,10,.4)),part(half,y+12.2,half,.24,.34,.24,0xff3a26,M.GLOW,ID,'ball'),part(-half,y+12.2,-half,.24,.34,.24,0xff3a26,M.GLOW,ID,'ball')]})
  const down=[vec(-3,y+9,-half),vec(-half-2.6,y+9,-half),vec(-half-2.6,4,-half)]
  members.push({id:'downpipe',on:['deck2','deck4'],needs:1,mass:26,hp:120,...CRUMBLES,hollow:.1,parts:[link(down[0],down[1],2.2,SHELL,M.METAL,'barrel'),link(down[1],down[2],2.2,SHELL,M.METAL,'barrel'),part(down[1].x,down[1].y,down[1].z,2.4,2.4,2.4,SHELL,M.METAL,ID,'ball'),
    ...[14,26,38,50].map(h=>steel(-half-1.4,h,-half,2.6,.3,.5,DARK))],hulls:[hull(-half-2.6,y/2+4,-half,2,y-2,2)]})
  return {name:'Preheater tower',category:'structure',role:'preheater',key:'preheater',x:CEMENT.tower.x,y:.2,z:CEMENT.tower.z,yaw:0,members}
}

// --- kiln -------------------------------------------------------------------------
// The axis falls a little towards the burner. Lengths of 15 m rest on their own piers.
export const kilnAt=i=>{
  const {x,z,high,fall,long}=CEMENT.kiln
  return vec(x,high-fall*(i+.5),z+(i+.5)*long)
}
export const KILN_TILT=rot(Math.asin(CEMENT.kiln.fall/CEMENT.kiln.long))
export const lengthOfKiln=i=>[piece('qrKiln',i===CEMENT.kiln.count-1?HOT:0x9b8f80,{})]
export function kiln(){
  const {x,z,count,long}=CEMENT.kiln,members=[],o=vec(x,.2,z+long*count/2)
  for(let i=0;i<count;i++){
    const p=kilnAt(i).sub(o),low=p.y-2.55
    members.push({id:'pier'+i,on:[],mass:140,hp:260,hulls:[hull(0,low/2,p.z,5.6,low,3)],parts:[block(0,low/2,p.z,5.4,low,2.6),block(0,.3,p.z,7,.8,4.2),
      ...SIDES.flatMap(s=>[steel(s*1.45,low+.35,p.z,.9,1,1.1,0x9aa0a2,rot(TAU/4),'barrel'),steel(s*1.45,low+.25,p.z,1.3,.6,.3,DARK),steel(s*2.45,low+.6,p.z+1.1,.06,1,.06,WARN)]),
      ...i===1?[steel(-3.2,low+.5,p.z,1.5,1.2,2.2,0x3d5a6b),steel(-2.2,low+.6,p.z+.9,.9,.5,.9,DARK,rot(0,0,TAU/4),'drum')]:[]]})
    members.push({id:'kiln'+i,on:i?['pier'+i,'kiln'+(i-1)]:['pier0'],needs:1,mass:120,hp:230,joint:'weld',hollow:.2,burst:'steam',
      parts:lengthOfKiln(i).map(a=>({...a,p:a.p.clone().applyQuaternion(KILN_TILT).add(p),q:KILN_TILT.clone()})),hulls:[{p,s:vec(3.8,3.8,long-.1),q:KILN_TILT.clone()}]})
  }
  // The hood with the burner at the lower end.
  const end=kilnAt(count-1).sub(o),far=end.z+long/2
  members.push({id:'hood',on:[],mass:60,hp:220,hulls:[hull(0,end.y-.6,far+2.4,6,9,4.6)],fuel:9,parts:[block(0,(end.y-4)/2,far+2.4,5.8,end.y-4,4.4),steel(0,end.y,far+2.4,5.8,5.6,4.4,HOT),part(0,end.y,far+4.63,1.5,1.5,.06,0xffa04a,M.GLOW,ID,'box'),
    link(vec(0,end.y,far+4.6),vec(0,end.y+.3,far+9),.55,DARK,M.METAL,'drum'),steel(0,end.y-2.4,far+7,2.6,.2,4.6,0x5b6062),...SIDES.flatMap(s=>[steel(s*1.2,(end.y-2.4)/2,far+8.9,.2,end.y-2.4,.2),steel(s*1.3,end.y-1.4,far+7,.05,.05,4.6,WARN)])]})
  return {name:'Rotary kiln',category:'structure',role:'kiln',key:'kiln',x:o.x,y:o.y,z:o.z,yaw:0,members}
}

// --- silos ------------------------------------------------------------------------
// One group of cement silos on legs: a road runs through below them.
export function silos(kit){
  const {pitch,count,r,legs,high}=CEMENT.silos,members=[],top=legs+.85+high
  for(let i=0;i<count;i++){
    const z=(i-(count-1)/2)*pitch
    // Four columns, between which the trucks drive through, and a slab on top. Without the
    // two on one side the silo topples over them.
    const feet=[0,1,2,3].map(k=>`foot${i}-${k}`)
    feet.forEach((id,k)=>{
      const x=[-1,1,1,-1][k]*(r-1),at=z+[-1,-1,1,1][k]*(r-1.3)
      members.push({id,on:[],mass:42,hp:240,...CRUMBLES,hulls:[hull(x,legs/2,at,1.6,legs,2.2)],parts:[block(x,legs/2,at,1.6,legs,2.2),block(x,.3,at,2.1,.6,2.8),
        steel(x+Math.sign(x)*.82,1.1,at,.05,1.6,2.1,k%2?WARN:0x2a2c2d)]})
    })
    members.push({id:'table'+i,on:feet,needs:3,mass:130,hp:380,hulls:[hull(0,legs+.4,z,r*2,.9,r*2)],parts:[block(0,legs+.4,z,r*2,.9,r*2),
      // The bellows through which cement falls into the truck.
      steel(0,legs-.6,z,1.1,1.2,1.1,DARK,ID,'drum'),steel(0,legs-1.5,z,.7,.8,.7,0x2a2c2d,ID,'drum')]})
    const h=high/3
    for(let k=0;k<3;k++)members.push({id:`silo${i}-${k}`,on:[k?`silo${i}-${k-1}`:'table'+i],hp:300,burst:'cement',...cylinder(0,legs+.85+k*h,z,r,h,{color:k===2?0xc9c4b8:0xb9b3a6})})
    // Two boards on the side of the street.
    const text=['','GREYROCK','CEMENT'][i]
    if(text)members.at(-1).parts.push(steel(r+.22,top-3.4,z,.16,2.2,8.6,0x2c4a3e),kit.sign(text,r+.33,top-3.4,z,7.6,1.5,0xf0ece0,rot(0,TAU/4)),...SIDES.map(s=>steel(r-.15,top-3.4,z+s*3,.9,.2,.2,DARK)))
  }
  const long=pitch*count,edge=[vec(-2.6,top+1.1,-long/2),vec(2.6,top+1.1,-long/2),vec(2.6,top+1.1,long/2),vec(-2.6,top+1.1,long/2),vec(-2.6,top+1.1,-long/2)]
  members.push({id:'bridge',on:Array.from({length:count},(_,i)=>`silo${i}-2`),needs:2,mass:40,hp:170,hulls:[hull(0,top+.9,0,5.2,.5,long)],parts:[steel(0,top+.9,0,5.4,.4,long),...railing(edge).parts,
    sheet(0,top+3.2,-long*.28,4.4,4.2,6.4,0x7f918b),sheet(0,top+5.4,-long*.28,4.8,.2,6.8,PALE),...[-1,0,1].map(k=>steel(0,top+1.9,k*pitch*.5+3,1.5,1.7,1.5,WARN,ID,'drum'))]})
  members.push({id:'climb',on:['silo0-2'],mass:4,hp:60,...CRUMBLES,...ladder(vec(r+.35,.3,-(count-1)/2*pitch),top+.6,{yaw:TAU/4})})
  return {name:'Cement silos',category:'structure',role:'silos',key:'silos',x:CEMENT.silos.x,y:.2,z:CEMENT.silos.z,yaw:0,members}
}
// The round store of clinker, under a cone of sheet steel.
export function clinker(){
  const {x,z,r,high}=CEMENT.clinker,h=high/3,members=[]
  for(let k=0;k<3;k++)members.push({id:'ring'+k,on:k?['ring'+(k-1)]:[],hp:360,burst:'cement',...cylinder(0,k*h,0,r,h,{color:0xb1aa9c})})
  members.push({id:'roof',on:['ring2'],mass:34,hp:150,hulls:[hull(0,high+1.6,0,r*1.7,3.2,r*1.7)],parts:[steel(0,high+2.6,0,r*2.12,5.2,r*2.12,0x8b9793,ID,'cone'),steel(0,high+5.3,0,3.4,2.4,3.4,WARN,ID,'drum')]})
  return {name:'Clinker store',category:'structure',role:'clinker',key:'clinker',x,y:.2,z,yaw:0,members}
}
export function stack(){
  const {x,z,high}=CEMENT.stack
  return {name:'Kiln stack',category:'structure',role:'chimney',key:'stack',x,y:.2,z,yaw:0,members:chimney('stack',0,0,high,{r:3.1})}
}
// Filter between preheater and stack: a tall box of sheet steel on legs with hoppers.
export function filter(){
  const parts=[sheet(0,12.4,0,9,9,13,0x8b9793),sheet(0,17.1,0,9.6,.3,13.6,PALE),...[-3.6,0,3.6].map(z=>steel(0,6.4,z,6,3,3,STEEL,rot(0,TAU/8),'cone'))]
  const roof=railing([vec(-4.6,17.3,-6.6),vec(4.6,17.3,-6.6),vec(4.6,17.3,6.6),vec(-4.6,17.3,6.6),vec(-4.6,17.3,-6.6)]).parts
  const legs=SIDES.flatMap(s=>SIDES.map(t=>({id:`leg${s}${t}`,on:[],mass:6,hp:90,parts:[steel(s*4,4,t*5.8,.5,8,.5),block(s*4,.2,t*5.8,1.3,.6,1.3)],hulls:[hull(s*4,4,t*5.8,.6,8,.6)]})))
  return {name:'Dust filter',category:'structure',role:'filter',key:'filter',x:CEMENT.filter.x,y:.2,z:CEMENT.filter.z,yaw:0,members:[...legs,
    {id:'box',on:legs.map(l=>l.id),needs:3,mass:58,hp:170,burst:'cement',parts:[...parts,...roof,link(vec(-4.4,13,-4),vec(-9.4,13,-9),2,SHELL,M.METAL,'barrel')],hulls:[hull(0,12.4,0,9,9,13)]}]}
}
export function fuel(){
  const {x,z}=CEMENT.fuel
  return {name:'Fuel tank',category:'tank',role:'fuel',key:'fuel',x,y:.2,z,yaw:0,members:[{id:'basin',on:[],mass:60,hp:400,parts:[...SIDES.flatMap(s=>[block(s*5.6,.5,0,.4,1,11.6),block(0,.5,s*5.6,11.6,1,.4)]),block(0,.06,0,11,.12,11)],
    hulls:SIDES.flatMap(s=>[hull(s*5.6,.5,0,.4,1,11.6),hull(0,.5,s*5.6,11.6,1,.4)])},...fuelTank('tank',0,0,3.4,6.6,{y:.12,on:['basin'],color:0xc9c4b4})]}
}
// The belts of the works, each with a line for the stones on it.
export function cement(kit){
  const belts=[],run=(key,a,b,look={})=>{
    kit.structure({name:'Conveyor',category:'structure',role:'belt',key,x:0,y:.2,z:0,yaw:0,members:belt(key,a,b,look)})
    belts.push({key,a,b,look:look.look??0})
  }
  for(const build of [preheater,kiln,silos,clinker,stack,filter,fuel])kit.structure(build(kit))
  // Raw stone over Quarry Road, and hot clinker from the cooler up to its store.
  const {tower,kiln:k,clinker:c,silos:s}=CEMENT,end=k.z+k.long*k.count+7
  run('raw',vec(863.4,19,-1561),vec(tower.x+7.4,25.6,tower.z+2),{wide:1.4,cover:true,stops:[.2,.47,.74,.93]})
  run('clinker',vec(k.x+3.4,1.5,end),vec(c.x,c.high+7,c.z),{wide:1.2,look:2,stops:[.33,.66]})
  run('cement',vec(c.x+c.r-1,c.high+1,c.z+4),vec(s.x-1,s.legs+s.high+4.6,s.z-s.pitch*1.4),{wide:1,look:3,cover:true,stops:[.18,.68]})
  return belts
}
