import {ID,MAT as M,TAU,link,part,placed,rot,vec} from '../common.js'
import {box,member} from './hills-carpentry.js'
import {house} from './highmoor-houses.js'
import {moor} from './highmoor-models.js'
import {OAK,lamp,put,quarter,setts,skis} from './highmoor-square.js'
import {SNOW} from './highmoor-chalets.js'

// East of the pass road: mountain rescue with its pad, the brewery, the school,
// the ski jump. Beside the lane to the cable cars lies the ice.
const STEEL=0x4c5458,RED=0xb4322a,WHITE=0xf0f1ee,PINE=0x9c7a52

// ---- mountain rescue ----
// The pad lies beside the station, with a ring, a letter and lamps on the rim.
export const PAD=[238,-1489]
function pad(kit){
  const [x,z]=PAD,mark=(dx,dz,w,d,color=WHITE)=>kit.box(x+dx,.415,z+dz,w,.012,d,color,M.MARK)
  kit.fixed(part(x,.31,z,19,.2,19,0x6d7173,M.CONCRETE,ID,'barrel'),part(x,.4,z,17.6,.012,17.6,WHITE,M.PLAIN,ID,'barrel'),part(x,.406,z,16.8,.012,16.8,0x5f6466,M.CONCRETE,ID,'barrel'))
  mark(-1.6,0,.8,5);mark(1.6,0,.8,5);mark(0,0,2.4,.8)
  for(let k=0;k<12;k++){
    const a=k*TAU/12
    kit.fixed(part(x+Math.sin(a)*9.2,.46,z+Math.cos(a)*9.2,.2,.14,.2,0x8fd6ff,M.GLOW,ID,'ball'))
  }
  kit.vehicle('helicopter',x,z,TAU*.6)
}
function rescue(kit){
  const b=house(kit,{x:201,z:-1485,nx:4,nz:2,levels:2,front:0,gable:1,logs:1,color:0xeeeae0,wood:0x6b4a30,shutters:RED,roof:0x5a5d5e,name:'MOUNTAIN RESCUE',use:'office',
    shop:{name:'MOUNTAIN RESCUE',board:RED,ink:0xffffff},balcony:false})
  // An aerial, and a horn on the gable that is heard as far as the forest.
  b.crown.push(...placed([part(3,5.4,-3,.07,4.6,.07,STEEL,M.METAL,ID,'drum'),part(-6.5,4.4,2.2,.5,.5,1.1,0xd8d9d4,M.METAL),part(-6.5,4.4,2.95,.9,.9,.5,0xd8d9d4,M.METAL,rot(quarter),'cone')],vec(b.x,b.top,b.z)))
  setts(kit,206,-1471.4,60,14.6)
  setts(kit,226,-1489,8,3,.262)
  pad(kit)
  ;(kit.city.yards??=[]).push({area:kit.area.id,customers:[{p:vec(185,.25,-1473),turn:0,kind:'suv'},{p:vec(188.6,.25,-1473),turn:0,kind:'suv'},{p:vec(214,.25,-1472),turn:quarter,kind:'van'}]})
  kit.place('Mountain rescue',222,-1476)
}

// ---- brewery ----
function brewery(kit){
  const x=206,z=-1534
  house(kit,{x,z,nx:4,nz:3,levels:3,front:0,gable:0,logs:1,color:0x9a5a42,wood:0x4f3420,shutters:0x35624a,roof:0x4f4d49,name:'BREWERY',use:'works',shop:{name:'BREWERY',board:0x2c1d18,ink:0xffd37a},balcony:false,stack:false})
  setts(kit,x,z+13,26,10)
  // The stack is of brick, in three pieces that fall one after the other.
  const parts=(y,w,h)=>[part(0,y+h/2,0,w,h,w,0x94604a,M.BRICK),part(0,y+h-.2,0,w+.24,.4,w+.24,0xb9ad98,M.CONCRETE)]
  kit.structure({name:'Brewery stack',category:'structure',flue:{id:'top',at:vec(0,18.3,0)},x:x+14.6,y:.22,z:z-3,members:[
    {id:'low',parts:parts(0,2.4,7),mass:9,hp:150,on:[],hulls:[box(0,3.5,0,2.4,7,2.4)]},{id:'middle',parts:parts(7,2,6),mass:6,hp:110,on:['low'],hulls:[box(0,10,0,2,6,2)]},
    {id:'top',parts:parts(13,1.7,5),mass:4,hp:90,on:['middle'],hulls:[box(0,15.5,0,1.7,5,1.7)]}]})
  // Copper behind the house, casks in front.
  for(const s of [-1,1]){
    const copper=[part(0,1.5,0,2.6,2.2,2.6,0xb8693a,M.METAL,ID,'drum'),part(0,2.7,0,2.6,1.5,2.6,0xb8693a,M.METAL,ID,'ball'),part(0,3.9,0,.4,1.5,.4,0xb8693a,M.METAL,ID,'drum'),part(0,.25,0,1.6,.5,1.6,STEEL,M.CONCRETE)]
    kit.structure({name:'Copper',category:'structure',x:x-13,y:.22,z:z+s*3,members:[{id:'kettle',parts:copper,mass:3,hp:80,on:[],hulls:[box(0,1.7,0,2.2,3.2,2.2)]}]})
  }
  casks(kit,x-7,z+10.6);casks(kit,x+6.4,z+11);casks(kit,x+9.2,z+10.4)
}
export function casks(kit,x,z){
  const cask=(a,y,b,q=ID)=>[part(a,y,b,.72,.9,.72,0x7d5433,M.WOOD,q,'drum'),...[-.24,.24].map(e=>part(a,y,b,.755,.06,.755,0x2f3336,M.METAL,q,'drum')).map((h,i)=>{
    h.p.add(vec(0,i?.24:-.24,0).applyQuaternion(q))
    return h
  })]
  put(kit,'casks',x,z,vec(1.6,1.6,.9),[...cask(-.38,.45,0),...cask(.38,.45,0),...cask(0,1.27,0,rot(quarter))],.24)
}

// ---- school ----
function school(kit){
  house(kit,{x:206,z:-1424,nx:5,nz:2,levels:2,front:2,gable:1,logs:1,color:0xf0e3c4,wood:0x70492d,shutters:0x2f4f7a,name:'SCHOOL',use:'civic',shop:{name:'SKI SCHOOL',board:0x2f4f7a,ink:0xffffff},balcony:false})
  setts(kit,206,-1437.4,34,15)
  for(let i=0;i<3;i++)skis(kit,196+i*3.2,-1432.2,TAU/2)
  kit.place('School',206,-1440)
}

// ---- ski jump ----
// A trough of planks on frames of timber, ORIGIN at the edge from which they
// fly. It climbs towards -z. Each frame carries the trough on both sides of it.
export const JUMP=[262,-1512]
const EDGE=3.4,FRAMES=[[0,EDGE],[-8,5.6],[-16,10.4],[-24,15.9],[-32,21.4]],WIDE=4.4
function frame([z,top],i){
  const parts=[],h=top-.3,lean=.6+h*.07
  for(const s of [-1,1])parts.push(link(vec(s*(WIDE/2+lean),0,z),vec(s*WIDE/2,h,z),.36,PINE,M.WOOD,'box'))
  for(let y=2.6;y<h;y+=3.6){
    const half=WIDE/2+lean*(1-y/h),up=Math.min(h-.2,y+3.4),next=WIDE/2+lean*(1-up/h)
    parts.push(part(0,y,z,half*2+.5,.24,.24,PINE,M.WOOD))
    for(const s of [-1,1])parts.push(link(vec(s*half,y,z+.16),vec(-s*next,up,z+.16),.16,PINE,M.WOOD,'box'))
  }
  parts.push(part(0,h,z,WIDE+.9,.3,.4,PINE,M.WOOD))
  return member('frame'+i,parts,.5+h*.09,[box(-WIDE/2-lean/2,h/2,z,.6,h,.5),box(WIDE/2+lean/2,h/2,z,.6,h,.5),box(0,h,z,WIDE+.9,.3,.4)],[],{hp:60+h*2,joint:.35,brittle:true})
}
function trough(i){
  const [za,ya]=FRAMES[i],[zb,yb]=FRAMES[i+1],long=Math.hypot(za-zb,yb-ya),q=rot(Math.atan2(yb-ya,za-zb)),p=vec(0,(ya+yb)/2,(za+zb)/2)
  const list=[part(0,0,0,WIDE,.18,long+.06,PINE,M.WOOD),part(0,.12,0,WIDE-1,.08,long+.06,SNOW),...[-.45,.45].map(x=>part(x,.17,0,.16,.03,long+.06,0xaebfca))]
  for(const s of [-1,1])list.push(part(s*(WIDE/2-.08),.55,0,.1,1,long+.06,i%2?RED:0xc9b48e,i%2?M.PLAIN:M.WOOD))
  return member('trough'+i,placed(list,p,q),1.5,[{p,s:vec(WIDE,.4,long),q}],['frame'+i,'frame'+(i+1)],{needs:2,hp:56,joint:.3,brittle:true})
}
// The hill on which they land: earth under mats, so it stays. Its ridge lies in the
// middle, and snow covers the slope beyond it, where the skis touch down.
const HILL={wide:9,long:30,foot:.15,high:2.7}
function landing(kit,x,z){
  const {wide,long,foot,high}=HILL,half=long/2,tilt=Math.atan2(high,half),slope=Math.hypot(half,high),thick=.5
  kit.fixed(part(x,foot+high/2,z+half,long,high,wide,0x5f7440,M.PLAIN,rot(0,quarter),'gable'))
  kit.fixed(part(x,foot+high/2+.06,z+half*1.5,wide-3.4,.1,slope,SNOW,M.PLAIN,rot(tilt)))
  // A slab just below each slope carries whoever walks or drives over the hill.
  for(const s of [-1,1]){
    const q=rot(s*tilt),middle=vec(0,-thick/2-.03,0).applyQuaternion(q).add(vec(x,foot+high/2,z+half+s*half/2))
    kit.solid(kit.box(middle.x,middle.y,middle.z,wide-.1,thick,slope,0x5f7440,M.PLAIN,q))
  }
}
function skiJump(kit){
  const [x,z]=JUMP,last=FRAMES.length-1,[tz,ty]=FRAMES[last],members=[...FRAMES.map(frame),...FRAMES.slice(1).map((_,i)=>trough(i))]
  // The hut at the top, from which one sees all of the village.
  const y=ty+.1,hut=[part(0,y+.1,tz-2.4,5.4,.24,4.8,PINE,M.WOOD),part(0,y+1.6,tz-4.6,5,2.8,.2,0x6b4528,M.LOUVER),part(0,y+3.3,tz-2.2,6.2,.2,5.6,0x55585a,M.WOOD,rot(.1))]
  for(const s of [-1,1])hut.push(part(s*2.4,y+1.6,tz-2.6,.2,2.8,4,0x6b4528,M.LOUVER),part(s*2.35,y+1.6,tz-.5,.22,2.9,.22,PINE,M.WOOD))
  members.push(member('hut',hut,1.8,[box(0,y+.1,tz-2.4,5.4,.3,4.8),box(0,y+1.6,tz-4.6,5,2.8,.2),box(-2.4,y+1.6,tz-2.6,.2,2.8,4),box(2.4,y+1.6,tz-2.6,.2,2.8,4),box(0,y+3.3,tz-2.2,6.2,.2,5.6)],['frame'+last,'back'],{needs:2,hp:70}))
  members.push(frame([tz-4.6,y+.2],'back'))
  members.at(-1).id='back'
  members.push(member('flag',[moor('moorFlag',RED,M.PLAIN,{at:vec(2.4,y+3.2,tz-4),sy:.6})],.1,[box(2.4,y+5.8,tz-4,.14,5.2,.14)],['hut'],{hp:14}))
  kit.structure({name:'Ski jump',category:'structure',x,y:.22,z,members})
  landing(kit,x,z)
  kit.box(x,.3,z+38,16,.09,16,SNOW)
  // The edge of the run-out has melted into bays.
  for(let i=0;i<14;i++){
    const side=i%2?1:-1,along=(i>>1)*2.5-7.5,q=rot(-TAU/4).premultiply(rot(0,i*1.9)),across=i<12
    kit.fixed(moor('moorDrift',0xffffff,M.PLAIN,{at:vec(x+(across?side*8.2:side*4),.3,z+38+(across?along:8.2)),q,sx:1.1,sy:1.1}))
  }
  // The groomer that keeps it smooth waits beside the hill, for anybody who climbs in.
  kit.vehicle('groomer',x-9.4,z+24,.15)
  kit.place('Ski jump',x,z+44)
}

// ---- ice rink ----
export const RINK=[31,-1498]
function rink(kit){
  const [x,z]=RINK,w=24,d=40,rim=.36
  setts(kit,x,z,w+5,d+5,.262)
  kit.box(x,.29,z,w,.07,d,0xcfe3ea,M.GLASS)
  for(const s of [-1,1])kit.box(x,.327,z+s*d*.18,w,.004,.16,0x3d6fa8,M.MARK)
  kit.box(x,.328,z,w,.004,.2,RED,M.MARK)
  const board=(px,pz,long,turn)=>put(kit,'fence',px,pz,vec(long-.04,1.15,.12),[part(0,.6,0,long,1.1,.09,WHITE),part(0,.12,0,long+.01,.2,.11,0xd3a03a),part(0,1.17,0,long,.07,.14,0x3d6fa8)],.03*long,turn,{floor:.26})
  for(const s of [-1,1]){
    for(let i=0;i<8;i++)if(s>0||i!==3)board(x+s*(w/2+rim),z-d/2+(i+.5)*5,5,quarter)
    for(let i=0;i<4;i++)board(x-w/2+(i+.5)*6,z+s*(d/2+rim),6,0)
    lamp(kit,x+s*(w/2+1.6),z-12,s>0?-quarter:quarter)
    lamp(kit,x+s*(w/2+1.6),z+12,s>0?-quarter:quarter)
  }
  // Skates are for hire in a hut with an open counter.
  const hut=[part(0,1.3,-.9,5,2.6,.16,OAK,M.LOUVER),part(0,.55,.9,5,1.1,.16,OAK,M.LOUVER),part(0,1.13,1,5.2,.08,.5,PINE,M.WOOD),part(0,2.8,.1,6,.16,3,0x55585a,M.WOOD,rot(.12))]
  for(const s of [-1,1])hut.push(part(s*2.42,1.3,0,.16,2.6,1.9,OAK,M.LOUVER))
  hut.push(kit.sign('ICE RINK',0,2.32,1.62,2.8,.44,0xffffff),part(0,2.32,1.58,3.2,.6,.06,0x2f4f7a))
  put(kit,'hut',x-w/2-4.6,z-2.5,vec(5,2.9,2.1),hut,.9,-quarter+TAU/2,{hulls:[box(0,1.3,-.9,5,2.6,.16),box(0,.6,.9,5,1.2,.3),box(-2.42,1.3,0,.16,2.6,1.9),box(2.42,1.3,0,.16,2.6,1.9),box(0,2.8,.1,6,.2,3)]})
  kit.place('Ice rink',x+w/2+3,z,'crowd')
}

export function works(kit){
  rescue(kit)
  brewery(kit)
  school(kit)
  skiJump(kit)
  rink(kit)
}
