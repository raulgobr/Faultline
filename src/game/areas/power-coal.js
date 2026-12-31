import {vec,part,placed,link,rot,ID,TAU,MAT as M} from '../common.js'
import {WATER} from '../world.js'
import {HEAP,model} from './power-shapes.js'
import {hull,galvanised} from './power-yard.js'

// From the ship to the boilers: a grab crane on the quay, conveyor bridges, the
// heap, and the stacker that spreads and digs it.
export const SHEET=100          // corrugated steel, see render/materials/plant.js
export const cladding=0x707c81,pale=0xa9afac,rust=0x8a4a2c
export const COAL=293           // loose coal, 292 is gravel
const steel=0x4e595e,dark=0x32393d,red=0xb23a2c,white=0xdcd9cf,concrete=0xa9a498,glass=0x26363c
const Z90=rot(0,0,TAU/4)
const sheet=(x,y,z,w,h,d,color,q=ID)=>part(x,y,z,w,h,d,color,M.LOUVER,q,'box',SHEET)

// --- conveyor bridges --------------------------------------------------------

// Turns z towards b, without a tilt to the side.
export function heading(a,b){
  const d=b.clone().sub(a),long=d.length()
  return {long,q:rot(-Math.asin(d.y/long),Math.atan2(d.x,d.z)),yaw:Math.atan2(d.x,d.z),middle:a.clone().lerp(b,.5)}
}
// A closed gallery from a to b, both at the middle of its floor.
function gallery(id,a,b,on,needs){
  const {long,q,middle}=heading(a,b),w=3.1,h=2.7
  const parts=[
    part(0,-.12,0,w+.2,.34,long,steel,M.METAL),sheet(0,h/2+.05,0,w,h,long-.12,cladding),
    sheet(0,h+.16,0,w+.35,.16,long-.05,pale),
    ...[-1,1].map(s=>part(s*(w/2+.02),h*.62,0,.05,.62,long-2.4,glass,M.GLASS))
  ]
  for(const s of [-1,1])for(const z of [-.5,.5])parts.push(part(s*(w/2+.04),h/2,z*(long-.5),.16,h+.3,.24,steel,M.METAL))
  const turned=placed(parts,middle,q)
  return {id,parts:turned,hulls:[{p:vec(0,h/2,0).applyQuaternion(q).add(middle),s:vec(w,h,long-.5),q}],mass:Math.round(long*.55),hp:34,on,needs,burst:'dust'}
}
// Legs below a joint of the bridge, `high` metres to its floor.
function trestle(id,p,yaw,high){
  const q=rot(0,yaw),a=model('trestle',steel),wide=1+Math.max(0,high-12)/34
  a.p.y*=high/10;a.s.set(a.s.x*wide,a.s.y*high/10,a.s.z*(1+Math.max(0,high-12)/50))
  const parts=[a],hulls=[]
  for(const s of [-1,1]){
    parts.push(part(s*2.5*wide,.2,0,1.2,.8,2.9,concrete,M.CONCRETE))
    const leg=link(vec(s*2.5*wide,0,0),vec(s*1.5*wide,high-.2,0),.55,0)
    hulls.push({p:leg.p.applyQuaternion(q).add(p),s:leg.s.setZ(2),q:q.clone().multiply(leg.q)})
  }
  return {id,parts:placed(parts,p,q),hulls,mass:Math.round(2+high*.22),hp:28,on:[]}
}
// A house on legs where one belt drops onto the next.
function junction(id,x,z,high,w=6){
  const parts=[sheet(x,high-3.4,z,w,6.8,w,cladding),sheet(x,high+.12,z,w+.6,.26,w+.6,pale),part(x,high-7,z,w+.2,.4,w+.2,steel,M.METAL),
    part(x+w*.12,high+.9,z-w*.15,w*.42,1.4,w*.42,galvanised,M.LOUVER)]
  for(const s of [-1,1])for(const t of [-1,1])parts.push(part(x+s*(w/2-.3),(high-7)/2,z+t*(w/2-.3),.5,high-7,.5,steel,M.METAL),
    part(x+s*(w/2-.3),.15,z+t*(w/2-.3),1.2,.7,1.2,concrete,M.CONCRETE))
  for(const t of [-1,1])parts.push(link(vec(x-w/2+.3,.6,z+t*(w/2-.3)),vec(x+w/2-.3,high-7.2,z+t*(w/2-.3)),.22,steel,M.METAL,'box'),
    part(x+t*(w/2+.02),high-3,z,.05,1.3,w*.5,glass,M.GLASS))
  return {id,parts,hulls:[hull(x,high-3.5,z,w,7,w),...[-1,1].flatMap(s=>[-1,1].map(t=>hull(x+s*(w/2-.3),(high-7)/2,z+t*(w/2-.3),.6,high-7,.6)))],mass:34,hp:48,on:[],burst:'dust'}
}

// A bridge along `points` (floor heights), with legs under every joint and
// something of its own at the two ends.
export function conveyor(points,first=null,last=null){
  const members=[],ids=[]
  points.forEach((p,i)=>{
    const end=i===0?first:i===points.length-1?last:undefined
    if(end!==undefined){ids.push(end);return}
    ids.push('legs'+i)
    members.push(trestle('legs'+i,p.clone().setY(0),heading(points[i-1],points[i+1]).yaw,p.y-.25))
  })
  for(let i=0;i<points.length-1;i++){
    const on=[ids[i],ids[i+1]].filter(Boolean)
    members.push(gallery('gallery'+i,points[i],points[i+1],on,on.length))
  }
  return members
}
export function pierBelt(x0,x1,z0,z1){
  // Along the quay, up into a junction, and over the street into the next one.
  const low=[0,1,2,3,4].map(i=>vec(x0,3.2+i*.95,z0+(z1-3-z0)*i/4))
  const over=[vec(x0+3,10.4,z1),vec(x1-3,11.2,z1)]
  const members=[junction('shore',x0,z1,14,6),junction('yard',x1,z1,15,6),...conveyor(low,undefined,'shore')]
  members.push({...gallery('crossing',over[0],over[1],['shore','yard'],2),hp:40})
  return {name:'Pier conveyor',category:'structure',role:'conveyor',x:0,z:0,yaw:0,members}
}
export function boilerBelt(x,zs,low,high,feed){
  const points=zs.map(z=>vec(x,low+(high-low)*(zs[0]-z)/(zs[0]-zs.at(-1)),z)),middle=feed[0].clone().lerp(feed[1],.5)
  const {yaw}=heading(...feed)
  return {name:'Boiler conveyor',category:'structure',role:'conveyor',x:0,z:0,yaw:0,
    members:[junction('crusher',x,zs[0]+2,low+6.4,7.4),...conveyor(points,'crusher',null),
      trestle('feedLegs',middle.clone().setY(0),yaw,middle.y-.25),
      gallery('feed0',feed[0],middle,['feedLegs'],1),gallery('feed1',middle,feed[1],['feedLegs','crusher'],1)]}
}
// The belt that lies on the ground beside the heap, below the stacker.
export function yardBelt(x,z0,z1,n){
  const members=[],long=(z1-z0)/n
  for(let i=0;i<n;i++){
    const z=z0+(i+.5)*long,parts=[part(x,1.05,z,1.5,.16,long-.1,0x23272a,M.TIRE),part(x,.93,z,1.7,.12,long-.1,steel,M.METAL)]
    for(const s of [-1,1])parts.push(part(x+s*.8,.95,z,.12,.24,long-.1,steel,M.METAL))
    for(let k=0;k<4;k++)parts.push(part(x,.5,z+(k-1.5)*long/4,1.6,.8,.16,steel,M.METAL))
    members.push({id:'belt'+i,parts,hulls:[hull(x,.6,z,1.7,1.1,long-.3)],mass:4,hp:18,on:[]})
  }
  return members
}

// --- the heap ----------------------------------------------------------------

export function coalHeap(x,z,lengths){
  const members=[],{long,wide,high}=HEAP,coal=0x1b1c1f
  const lump=(id,name,at,turn)=>{
    const body=placed([model(name,coal,M.CONCRETE,COAL)],vec(0,0,at),rot(0,turn)),end=name==='coalEnd'
    const hulls=[.2,.5,.8].map((v,i)=>{
      const narrow=1-v,deep=end?long*.8*narrow:long
      return hull(0,high*v*.55+(i?high*.12*i:0),at+(end?Math.cos(turn)*deep/2:0),wide*narrow*.96,high*(i?.3:.34),deep)
    })
    members.push({id,parts:body,hulls,mass:1400,hp:2400,on:[],burst:'dust'})
  }
  for(let i=0;i<lengths;i++)lump('ridge'+i,i%2?'coalB':'coal',(i-(lengths-1)/2)*long,i%3?0:Math.PI)
  lump('north','coalEnd',-lengths*long/2,Math.PI)
  lump('south','coalEnd',lengths*long/2,0)
  return {name:'Coal heap',category:'structure',role:'heap',x,z,yaw:0,members}
}

// Straddles the yard belt on two rails and swings its boom over the heap.
export function stacker(x,z){
  const yellow=0xc99a35,tilt=.3,lift=rot(0,0,tilt)
  // The middle of the boom. It rises over the crest of the heap.
  const mid=vec(.4+15*Math.cos(tilt),7.7+15*Math.sin(tilt),0)
  const portal=[part(0,5.6,0,7.6,.9,8.4,yellow,M.METAL)],rails=[]
  for(const s of [-1,1]){
    portal.push(part(s*3,.75,0,.9,1,9.6,dark,M.METAL))
    for(const t of [-1,1]){
      portal.push(link(vec(s*3,1,t*3.9),vec(s*2.7,5.4,t*3.2),.7,yellow,M.METAL,'box'))
      for(const k of [-.7,.7])portal.push(part(s*3,.45,t*3.7+k,.34,.8,.8,dark,M.METAL,Z90,'drum'))
    }
    rails.push(hull(s*3,2.9,0,1,5.4,8.6))
  }
  const house=[part(0,6.35,0,4.6,.7,4.6,dark,M.METAL,ID,'drum'),part(-1.6,8.5,0,6.4,3.4,3.8,yellow,M.METAL),part(-1.6,10.35,0,6.8,.25,4.2,pale,M.METAL),
    part(2.2,8.6,2.7,1.9,2.2,1.7,white,M.METAL),part(2.6,9,2.7,1.4,1.1,1.75,glass,M.GLASS),
    link(vec(-.6,10.3,1.4),vec(-1.4,17.5,0),.42,yellow,M.METAL,'box'),link(vec(-.6,10.3,-1.4),vec(-1.4,17.5,0),.42,yellow,M.METAL,'box')]
  const boom=placed([model('boom',yellow),part(0,-.9,0,29.6,.14,1.3,0x23272a,M.TIRE)],mid,lift)
  const ends=[.4,14].map(l=>vec(l,1.2,0).applyQuaternion(lift).add(mid))
  for(const p of ends)boom.push(link(vec(-1.4,17.4,0),p,.13,dark,M.METAL,'rod'))
  const tip=vec(15.6,-.4,0).applyQuaternion(lift).add(mid),wheel=[part(tip.x,tip.y,1.7,5.4,.9,5.4,dark,M.METAL,rot(TAU/4),'barrel')]
  for(let i=0;i<8;i++){
    const a=i/8*TAU
    wheel.push(part(tip.x+Math.cos(a)*2.8,tip.y+Math.sin(a)*2.8,1.7,.9,.9,1.2,yellow,M.METAL,rot(0,0,a)))
  }
  const weight=[link(vec(-4,9,0),vec(-12,10.2,0),1.1,yellow,M.METAL,'box'),part(-12.6,9.4,0,3,3.4,4,concrete,M.CONCRETE),link(vec(-1.4,17.4,0),vec(-12,11,0),.13,dark,M.METAL,'rod')]
  return {name:'Stacker',category:'crane',role:'stacker',x,z,yaw:0,members:[
    {id:'portal',parts:portal,hulls:[...rails,hull(0,5.6,0,7.6,1,8.4)],mass:46,hp:52,on:[]},
    {id:'house',parts:house,hulls:[hull(-1.2,8.4,0,7.2,4.2,4.6),hull(-1.1,14,0,.9,7,1.2)],mass:38,hp:40,on:['portal']},
    {id:'boom',parts:boom,hulls:[{p:mid,s:vec(30,2.4,2.1),q:lift}],mass:19,hp:26,on:['house']},
    {id:'wheel',parts:wheel,hulls:[hull(tip.x,tip.y,1.7,4.6,4.6,1.2)],mass:9,hp:24,on:['boom']},
    {id:'weight',parts:weight,hulls:[hull(-12.6,9.4,0,3,3.4,4),hull(-7.8,9.5,0,7,1.1,1.1)],mass:42,hp:36,on:['house']}
  ]}
}

// --- the grab crane on the quay ----------------------------------------------

// Its boom reaches out over the water, towards -x.
export function unloader(x,z){
  const blue=0x5a6d74,members=[],span=13,high=26
  for(const [id,s] of [['west',-1],['east',1]]){
    const px=s*span/2,parts=[part(px,.8,0,1.2,1.1,13,dark,M.METAL),part(px,high-1,0,1.3,1.8,12.4,blue,M.METAL),part(px,12.5,0,1,1.2,11.6,blue,M.METAL)]
    for(const t of [-1,1]){
      parts.push(link(vec(px,1.2,t*5.6),vec(px,high-1.6,t*5),1.15,blue,M.METAL,'box'))
      for(const k of [-1.1,0,1.1])parts.push(part(px,.42,t*5+k,.4,.84,.84,dark,M.METAL,Z90,'drum'))
    }
    parts.push(link(vec(px,1.6,-5.4),vec(px,12,5.1),.45,blue,M.METAL,'box'))
    members.push({id,parts,hulls:[-1,1].map(t=>hull(px,high/2,t*5.3,1.3,high,1.3)).concat(hull(px,high-1,0,1.3,1.8,12)),mass:42,hp:58,on:[]})
  }
  const deck=[part(1,high+.7,0,span+6,1.6,3.4,blue,M.METAL),part(1,high+.7,-4.4,span+4,1.1,1,blue,M.METAL),part(1,high+.7,4.4,span+4,1.1,1,blue,M.METAL),
    part(6.4,high+3.2,0,7.6,3.6,5.4,white,M.METAL),part(6.4,high+5.1,0,8,.26,5.8,cladding,M.METAL)]
  const top=vec(-span/2+1,high+15,0)
  const mast=[...[-1,1].map(t=>link(vec(-span/2+.6,high+1.4,t*3.6),top,.8,blue,M.METAL,'box')),link(vec(5,high+1.6,0),top,.55,blue,M.METAL,'box'),
    part(top.x,top.y+.6,0,.6,.9,.6,0xff3f19,M.GLOW,ID,'drum')]
  const boom=[],root=-span/2-.6,reach=34,lattice=model('boom',blue)
  // The same lattice as on the stacker, with warning colours at its tip.
  boom.push({...lattice,p:vec(root-reach/2+3,high+.9,0),s:vec(reach-6,lattice.s.y*1.15,lattice.s.z*1.3)})
  for(let i=0;i<4;i++)boom.push(part(root-reach+(i+.5)*1.7,high+.9,0,1.7,1.6,2.7,i%2?white:red,M.METAL))
  for(const l of [.45,.95])boom.push(link(top,vec(root-reach*l,high+1.6,0),.16,dark,M.METAL,'rod'))
  // The grab hangs over the barge, see barge().
  const over=GRAB-x,grab=[part(over,high-.6,0,3,1.4,3.4,white,M.METAL),...[-1,1].map(s=>link(vec(over+s*.6,high-1.2,0),vec(over+s*.5,8.6,0),.07,dark,M.METAL,'rod')),
    part(over,8.2,0,1.6,.8,1.6,rust,M.METAL),...[-1,1].map(s=>part(over+s*.8,7.1,0,.4,2.4,3,rust,M.METAL,rot(0,0,s*.5)))]
  const hopper=[sheet(span/2-3.4,7.4,0,5,2.6,6,0x7a8a90),part(span/2-3.4,5.6,0,3.4,1.4,4,dark,M.METAL)]
  for(const s of [-1,1])for(const t of [-1,1])hopper.push(part(span/2-3.4+s*2,3.6,t*2.5,.4,7,.4,steel,M.METAL))
  members.push(
    {id:'deck',parts:deck,hulls:[hull(1,high+.8,0,span+6,1.7,6),hull(6.4,high+3.4,0,7.6,3.6,5.4)],mass:64,hp:50,on:['west','east'],needs:2},
    {id:'mast',parts:mast,hulls:[hull(-span/2+.8,high+8,0,1.2,14,3)],mass:14,hp:28,on:['deck']},
    {id:'boom',parts:boom,hulls:[hull(root-reach/2,high+.9,0,reach,1.6,2.6)],mass:31,hp:30,on:['deck']},
    {id:'grab',parts:grab,hulls:[hull(over,high-.6,0,3,1.6,3.4),hull(over,7.4,0,2.4,2.8,3)],mass:12,hp:22,on:['boom']},
    {id:'hopper',parts:hopper,hulls:[hull(span/2-3.4,6.4,0,5,4.6,6)],mass:18,hp:32,on:[],burst:'dust'})
  return {name:'Coal unloader',category:'crane',role:'unloader',x,z,yaw:0,members}
}

// A lighter with three holds, moored where the grab reaches it. It lies in the
// water, so its deck is lower than the quay.
export const GRAB=453
export function barge(z){
  const wide=13.4,long=58,side=0x343a3d,deck=0x6c706d,quay=463-GRAB,parts=[]
  const at=(x,y,z,w,h,d,color,mat=M.METAL)=>parts.push(part(x,WATER+y,z,w,h,d,color,mat))
  at(0,.5,0,wide,3.2,long-11,side)
  at(0,.05,0,wide+.08,.55,long-10.9,0x7c3529)
  for(const s of [-1,1]){
    at(0,1.05,s*(long/2-3.4),wide,2.1,6.8,side)
    at(0,.12,s*(long/2-3.4),wide+.08,.42,6.86,0x7c3529)
    at(s*(wide/2-1.1),2.75,-3.6,.24,1.5,40,deck)
    for(const t of [-1,1])at(s*(wide/2-.6),2.35,t*(long/2-3),.42,.6,.42,dark)
  }
  at(0,2.13,0,wide,.08,long,deck)
  for(let i=0;i<4;i++)at(0,2.75,-23.6+i*13.33,wide-2.2,1.5,.24,deck)
  // The one in the middle is half empty.
  for(const [i,h] of [[0,2.7],[1,1.4],[2,2.9]])parts.push({...model('coal',0x1b1c1f,M.CONCRETE,COAL),p:vec(0,WATER+2.05+h/2,-16.9+i*13.33),s:vec(wide-2.5,h,13)})
  for(const s of [-1,1])parts.push(link(vec(wide/2-.6,WATER+2.6,s*(long/2-3)),vec(quay,.62,s*(long/2+4)),.09,0x2b2925,M.METAL,'rod'))
  const home=[part(0,WATER+3.75,22.2,7.6,3.2,6,white,M.METAL),part(0,WATER+4.3,22.2,7.68,.95,6.08,glass,M.GLASS),part(0,WATER+5.45,22.2,8.2,.22,6.6,0x7c3529,M.METAL),
    part(2.2,WATER+6.5,23.6,.8,2,.8,dark,M.METAL,ID,'drum'),part(-1.6,WATER+7.3,21.4,.14,3.6,.14,galvanised,M.METAL,ID,'drum'),part(-1.6,WATER+9.2,21.4,.3,.3,.3,0xfff0cf,M.GLOW,ID,'ball')]
  return {name:'Coal barge',category:'machine',role:'barge',x:GRAB,z,yaw:0,members:[
    {id:'hull',parts,hulls:[hull(0,WATER+.55,0,wide,3.3,long-4)],mass:520,hp:260,on:[],burst:'dust'},
    {id:'house',parts:home,hulls:[hull(0,WATER+3.8,22.2,7.6,3.4,6)],mass:12,hp:24,on:['hull']}
  ]}
}
