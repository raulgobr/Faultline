import {MAT as M,TAU,part,placed,rot,vec} from '../common.js'
import {house} from './highmoor-houses.js'
import {moor} from './highmoor-models.js'
import {box} from './hills-carpentry.js'

// The square between the hotel and the shops, the lanes that lead to it and what
// stands about there. Everything loose is a prop: a car or a blast takes it along.
const quarter=TAU/4,SETTS=0xa39b8e,DARK=0x7f786c,IRON=0x2b3033,OAK=0x8a6647
export const CENTRE=vec(112,.22,-1414)
export const CLOTHS=[0xb23a2c,0x35624a,0x2f4f7a,0xc08a2e]

// ---- ground ----
export function setts(kit,x,z,w,d,top=.262,color=SETTS,high=.03){
  kit.box(x,top-high/2,z,w,high,d,color,M.PAVING).param=1
}
// Cobbles over the asphalt of a lane, with a darker gutter on both sides. The
// ends keep clear of the zebra crossings of the wide roads.
const OVER_ROAD=.045
function lane(kit,axis,line,from,to){
  const mid=(from+to)/2,long=to-from,put=(off,w,color)=>axis?setts(kit,mid,line+off,long,w,OVER_ROAD,color):setts(kit,line+off,mid,w,long,OVER_ROAD,color)
  put(0,10.4,SETTS)
  for(const s of [-1,1])put(s*6.3,2.2,DARK)
}
export const LANES=[[0,56,-1554,-1463.6],[0,56,-1448.4,-1358],[1,-1456,-98,48.4],[1,-1456,63.6,154],[1,-1456,182,266]]
export function lanes(kit){
  for(const a of LANES)lane(kit,...a)
  setts(kit,56,-1456,15.2,15.2,OVER_ROAD,DARK)
  setts(kit,56,-1456,9,9,OVER_ROAD+.006,SETTS)
}

// ---- things ----
const put=(kit,kind,x,z,size,parts,mass,turn=0,{hulls=null,detail=null,floor=.22}={})=>{
  const o=kit.prop(kind,x,z,size,parts,rot(0,turn),detail,floor)
  o.mass=mass
  if(hulls)o.hulls=hulls.map(h=>({...h,p:h.p.clone().setY(h.p.y-size.y/2)}))
  return o
}
// Lamps of wrought iron that light the ground like those of the city.
const lampParts=()=>[moor('moorLamp',IRON),part(0,3.24,.52,.13,.24,.13,0xffc46b,M.GLOW)]
export const lamp=(kit,x,z,turn=0,more=[])=>Object.assign(put(kit,'lamp',x,z,vec(.36,3.9,.36),[...lampParts(),...more],.17,turn),{reach:0})
export const bench=(kit,x,z,turn=0)=>put(kit,'bench',x,z,vec(1.9,.96,.7),[moor('moorBench',OAK,M.WOOD)],.09,turn)
export const stall=(kit,x,z,turn,n)=>put(kit,'stall',x,z,vec(3.4,2.8,2.4),[moor('moorStall',CLOTHS[n%4])],.24,turn,
  {hulls:[box(0,.55,.9,3.3,1.1,.8),box(0,1.15,-1.05,3.3,2.3,.1),box(-1.62,1.15,-.3,.1,2.3,1.4),box(1.62,1.15,-.3,.1,2.3,1.4),box(0,2.55,0,3.7,.5,2.9)]})
export const skis=(kit,x,z,turn=0)=>put(kit,'rack',x,z,vec(2.6,1.9,.8),[moor('moorRack',0xffffff)],.06,turn)
export const sledge=(kit,x,z,turn=0)=>put(kit,'sledge',x,z,vec(.5,.44,1.15),[moor('moorSledge',OAK,M.WOOD)],.006,turn)
export const flag=(kit,x,z,n,turn=0)=>put(kit,'flag',x,z,vec(.34,9.2,.34),[moor('moorFlag',CLOTHS[n%4])],.12,turn)
export const signpost=(kit,x,z,turn=0)=>put(kit,'sign',x,z,vec(.3,2.8,.3),[moor('moorPost',0xffffff)],.05,turn)
export const gun=(kit,x,z,turn=0)=>put(kit,'machine',x,z,vec(1.6,2.6,1.9),[moor('moorGun',0xffffff)],.42,turn)
// A run between two points, in pieces of about nine metres of fence or six of wall.
export function run(kit,kind,x0,z0,x1,z1){
  const stone=kind==='wall',each=stone?2:3,long=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(long/each/3)),turn=Math.atan2(-(z1-z0),x1-x0),one=long/n,sx=one/each/3
  for(let i=0;i<n;i++){
    const t=(i+.5)/n,x=x0+(x1-x0)*t,z=z0+(z1-z0)*t,at=Array.from({length:each},(_,k)=>vec(((k+.5)/each-.5)*one,0,0))
    if(stone)put(kit,'wall',x,z,vec(one-.03,1,.55),at.map(p=>moor('moorDry',0x99958a,M.PLAIN,{at:p,sx})),3.6*sx,turn)
    else put(kit,'fence',x,z,vec(one-.05,1.1,.16),at.map(p=>moor('moorRail',OAK,M.WOOD,{at:p,sx})),.13,turn)
  }
}

// ---- the fountain ----
function fountain(kit,{x,z}){
  const basin=moor('moorFountain',0xffffff),water=part(0,.66,0,4.7,.04,4.7,0x6fa3b0,M.WATER,rot(0,TAU/16),'barrel')
  kit.structure({name:'Fountain',category:'structure',x,y:.22,z,yaw:0,members:[
    {id:'basin',parts:[basin,Object.assign(water,{cosmetic:true})],mass:6.5,hp:170,on:[],hulls:[box(0,.45,0,4.9,.9,4.9),box(0,1.4,0,1,2.4,1),box(0,2.5,.1,.6,1.4,1.2)]}
  ]})
}

// The pole of the village stands before the town hall and falls as one.
function maypole(kit,x,z){
  kit.structure({name:'Village pole',category:'structure',x,y:.22,z,yaw:.3,members:[
    {id:'pole',parts:[moor('moorPole',0xffffff)],mass:1.1,hp:44,brittle:true,on:[],hulls:[box(0,7.4,0,.36,14.8,.36),box(0,.25,0,1.1,.5,1.1)]}]})
}
// The lamps of the city along the lanes make way for lanterns of iron.
const PLAIN=8           // small parts of a lamp without traffic lights or street names
export function ironLamps(kit){
  const back=rot(0,-quarter)
  for(const o of kit.city.props){
    if(o.kind!=='lamp'||o.s.y<7||o.p.x<-100||o.p.x>276||o.p.z<-1560||o.p.z>-1352||o.streetDetail?.length>PLAIN)continue
    if(!(Math.abs(o.p.x-56)<14||Math.abs(o.p.z+1456)<14))continue
    Object.assign(o,{parts:placed(lampParts(),vec(0,-1.95,0)),s:vec(.36,3.9,.36),q:o.q.clone().multiply(back),mass:.17,reach:0})
    delete o.streetDetail
    o.p.y=.22+1.95
  }
}

// ---- the shops ----
const shop=(name,board,awning,ink)=>({name,board,awning,ink})
function shops(kit){
  const row=[
    {x:76.5,name:'BAKERY',shop:shop('BAKERY',0x6e3a1e,0xc08a2e),color:0xf0e2c0,wood:0x6b4528,shutters:0x35624a},
    {x:98.5,name:'CHEESE',shop:shop('CHEESE',0x35564a,0xd3a03a),color:0xefe9dc,wood:0x51351f,shutters:0x9c2f26,roof:0x54585b},
    {x:120.5,name:'SKI HIRE',shop:shop('SKI HIRE',0x2f4f7a,0x2f4f7a),color:0xe3d6bd,wood:0x7a5435,shutters:0x2f4f7a,logs:2},
    {x:142.5,name:'POST OFFICE',shop:shop('POST OFFICE',0xb98a1e,null,0x2b2418),color:0xf1e8d2,wood:0x5c3d27,shutters:0x35624a,roof:0x5d5852}
  ]
  for(const {x,...a} of row)house(kit,{x,z:-1376,front:2,...a})
  // The town hall closes the square in the east.
  const hall=house(kit,{x:151.4,z:-1413,nx:2,nz:4,levels:3,front:3,gable:3,logs:1,color:0xeaddbf,wood:0x573a24,shutters:0x9c2f26,roof:0x565a5c,name:'TOWN HALL',use:'civic',
    shop:shop('TOWN HALL',0x4a2c1c,null)})
  hall.crown.push(...placed([part(-3.4,3.2,0,.5,1.1,1.1,0xefe8d8)],vec(hall.x,hall.top,hall.z)))
}

// ---- all of it ----
export function square(kit){
  const {x,z}=CENTRE
  lanes(kit)
  ironLamps(kit)
  // One floor of setts from the lane to the shops, a ring around the fountain.
  setts(kit,x,-1415.3,86,66.4)
  setts(kit,x,z,15,15,.268,DARK)
  setts(kit,x,z,11.6,11.6,.274,SETTS)
  fountain(kit,CENTRE)
  shops(kit)
  for(const a of [-1,1])for(const c of [-1,1]){
    lamp(kit,x+a*9.5,z+c*9.5,a>0?-quarter:quarter)
    bench(kit,x+a*6.2,z+c*7.4,c>0?TAU/2:0)
    kit.tree(x+a*16,z+c*13,.92,'linden')
  }
  // Two rows of the market, their counters towards each other.
  for(let i=0;i<4;i++){
    stall(kit,x-34+i*4.6,z-9,0,i)
    stall(kit,x-34+i*4.6,z-1.6,TAU/2,i+2)
  }
  for(let i=0;i<3;i++)stall(kit,x+17+i*4.6,z-16,0,i+1)
  for(const [a,b] of [[-40,-22],[-40,12],[-24,20],[24,-26],[-22,-24]])kit.tree(x+a,z+b,.85+(a&3)*.07,'linden')
  for(const [a,b] of [[-27,8],[27,4]])kit.fixed(moor('moorBed',0xffffff,M.PLAIN,{at:vec(x+a,.24,z+b),sx:1.5,sz:1.7}))
  for(let i=0;i<4;i++)flag(kit,x-32+i*16,-1446.6,i,.2)
  for(let i=0;i<6;i++)lamp(kit,x-40+i*16,-1447.4,TAU/2)
  for(let i=0;i<3;i++)skis(kit,114.6+i*3.1,-1385.2,TAU/2+.04*(i-1))
  for(const [a,b,t] of [[125.6,-1384.6,.3],[126.4,-1384.2,.5],[67.4,-1386,1.2],[96,-1384.5,2.8]])sledge(kit,a,b,t)
  table(kit,81.5,-1386.6,0xc08a2e);table(kit,85,-1388,0xc08a2e,.5);table(kit,105.6,-1387,0x35624a,.3)
  for(const [a,b,t] of [[74,-1385.6,TAU/2],[101,-1385.6,TAU/2],[146,-1385.6,TAU/2]])bench(kit,a,b,t)
  signpost(kit,66.4,-1445.6,.6)
  maypole(kit,134,-1402)
  carriage(kit,133,-1441,-quarter)
}
export function carriage(kit,x,z,turn=0){
  put(kit,'carriage',x,z,vec(1.8,2.1,3.6),[moor('moorCarriage',0x6e1f22)],.38,turn,{hulls:[box(0,.95,-.2,1.6,.9,2.8),box(0,.4,0,1.7,.7,2.7),box(0,.3,2.2,.8,.3,1.4)]})
}
const table=(kit,x,z,color,turn=0)=>put(kit,'cafe',x,z,vec(2.2,2.5,2.2),[moor('moorTable',color)],.07,turn)
export {put,quarter,IRON,OAK,table}
