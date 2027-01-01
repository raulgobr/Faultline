import {vec,rot,part,link,placed,ID,TAU,MAT as M} from '../common.js'
import {join,ladder,legs,platform,stairs} from '../steelwork-parts.js'
import {stone} from './quarry-models.js'
import {CRUSHER,FLOOR,HEAPS,PAD,PILES,TOWER} from './quarry-plan.js'

// What makes stones out of rock: the crusher below the pad, belts, the screening tower
// and the heaps. Every belt has a line in `belts`, along which quarry-works.js lets
// the stones run while there is current.
export const SHEET=100            // corrugated steel, see render/materials/plant.js
export const STEEL=0x66726f,DARK=0x33393b,PALE=0xa7ada9,WARN=0xc8952c,CONCRETE=0xa39e92
const RUBBER=0x1d1f20
export const hull=(x,y,z,w,h,d,q=ID)=>({p:vec(x,y,z),s:vec(w,h,d),q})
export const sheet=(x,y,z,w,h,d,color=PALE,q=ID)=>part(x,y,z,w,h,d,color,M.LOUVER,q,'box',SHEET)
const steel=(x,y,z,w,h,d,color=STEEL,q=ID,shape='box')=>part(x,y,z,w,h,d,color,M.METAL,q,shape)
const block=(x,y,z,w,h,d,color=CONCRETE,q=ID)=>part(x,y,z,w,h,d,color,M.CONCRETE,q)
const fine=a=>Object.assign(a,{fine:true})
const SIDES=[-1,1]

// --- belts ------------------------------------------------------------------------
export function heading(a,b){
  const d=b.clone().sub(a),long=d.length(),yaw=Math.atan2(d.x,d.z)
  return {long,yaw,q:rot(-Math.asin(d.y/long),yaw),middle:a.clone().lerp(b,.5)}
}
// One field of an open belt bridge: two girders, rollers, the belt and a way beside it.
function field(id,a,b,on,{wide=1.3,cover=false,color=STEEL}){
  const {long,q,middle}=heading(a,b),w=wide+.5,parts=[
    part(0,.12,0,wide,.06,long,RUBBER,M.TIRE),part(0,-.62,0,wide,.05,long,RUBBER,M.TIRE)]
  for(const s of SIDES){
    parts.push(steel(s*w/2,-.1,0,.12,.34,long,color),steel(s*w/2,-1,0,.1,.16,long,color),part(s*(wide/2-.12),.2,0,.3,.05,long,RUBBER,M.TIRE,rot(0,0,s*.5)))
    const n=Math.max(2,Math.round(long/2.6))
    for(let i=0;i<n;i++){
      const z=(i/n-.5)*long,next=((i+1)/n-.5)*long
      parts.push(link(vec(s*w/2,i%2?-.95:-.2,z),vec(s*w/2,i%2?-.2:-.95,next),.08,color,M.METAL,'box'))
      if(s>0)parts.push(fine(steel(0,.02,z+.6,wide+.2,.11,.11,0x8a8f90,ID,'box')))
    }
  }
  // The walkway with its handrail.
  parts.push(steel(-w/2-.5,-.24,0,.85,.06,long,0x5b6062))
  for(const y of [.8,.3])parts.push(fine(link(vec(-w/2-.92,y,-long/2),vec(-w/2-.92,y,long/2),.045,WARN,M.METAL,'rod')))
  for(let i=0;i<=long/2.2;i++)parts.push(fine(steel(-w/2-.92,.28,-long/2+i*2.2,.05,1.08,.05,WARN)))
  if(cover)parts.push(sheet(0,1.05,0,w+.3,.08,long,color),...SIDES.map(s=>sheet(s*(w/2+.13),.62,0,.06,.9,long,color)))
  return {id,parts:placed(parts,middle,q),hulls:[{p:vec(-.2,-.35,0).applyQuaternion(q).add(middle),s:vec(w+1.2,1.4,long-.2),q}],
    mass:1.2+long*.28,hp:70,on,needs:on.length,burst:'cement'}
}
// Two legs that lean together, below a joint of the belt.
function trestle(id,p,yaw,on=[]){
  const q=rot(0,yaw),high=p.y-1.1,out=.9+high*.09,parts=[]
  for(const s of SIDES)parts.push(link(vec(s*out),vec(s*.85,high),.26,STEEL,M.METAL,'box'),block(s*out,.15,0,1,.5,1.3))
  for(let y=2;y<high-1;y+=3.2){
    const at=k=>out+(.85-out)*k/high
    parts.push(link(vec(-at(y),y),vec(at(Math.min(high,y+2.6)),Math.min(high,y+2.6)),.11,STEEL,M.METAL,'box'),link(vec(at(y),y),vec(-at(y),y),.11,STEEL,M.METAL,'box'))
  }
  parts.push(steel(0,high+.02,0,2.4,.2,.3))
  return {id,parts:placed(parts,p.clone().setY(0),q),hulls:SIDES.map(s=>{
    const l=link(vec(s*out),vec(s*.85,high),.4,0)
    return {p:l.p.applyQuaternion(q).add(p.clone().setY(0)),s:l.s,q:q.clone().multiply(l.q)}
  }),mass:1+high*.16,hp:55,on}
}
// A belt from a to b. Its legs stand at `stops`, shares of the way: clear of roads and of
// whatever the belt leads into, which is a structure of its own. Both ends hang over.
export function belt(name,a,b,{stops,...look}){
  const {yaw}=heading(a,b),shares=[0,...stops,1],n=shares.length-1,at=i=>a.clone().lerp(b,shares[i]),members=[],ids=[null]
  for(let i=1;i<n;i++){
    ids.push(name+'Leg'+i)
    members.push(trestle(name+'Leg'+i,at(i),yaw))
  }
  for(let i=0;i<n;i++)members.push(field(name+i,at(i),at(i+1),[ids[i],ids[i+1]].filter(Boolean),look))
  // The drum at its head throws the stones off.
  const {q}=heading(a,b),head=members.at(-1),drum=rot(0,0,TAU/4)
  head.parts.push(steel(b.x,b.y-.25,b.z,.7,1.7,.7,DARK,q.clone().multiply(drum),'drum'),...placed([steel(0,.45,.1,2,1.1,1.5,WARN)],b,q))
  return members
}

// --- the crusher ------------------------------------------------------------------
// Its hopper opens at the height of the pad, west of which it stands.
export function crusher(){
  const top=PAD.y+.2,members=[],plate=(x,z,w,yaw,lean)=>steel(x,top-1.7,z,w,4.2,.16,STEEL,rot(0,yaw).multiply(rot(lean)))
  members.push({id:'base',on:[],mass:260,hp:420,hulls:SIDES.map(s=>hull(s*5.6,1.6,0,2.4,3.2,11)),parts:[...SIDES.flatMap(s=>[block(s*5.6,1.7,0,2.2,3.2,11.4),block(s*4.2,.3,0,1.2,.5,11.4)]),
    block(0,3.35,0,13.6,.5,11.8)]})
  members.push({id:'mill',on:['base'],mass:85,hp:300,hulls:[hull(0,5,0,6,3,6)],parts:[steel(0,4.9,0,5.6,2.7,5.4,WARN),steel(0,3.9,0,6.4,.4,6.2,DARK),
    ...SIDES.map(s=>steel(s*3.3,5,0,2.6,.5,2.6,DARK,rot(0,0,TAU/4),'drum')),...SIDES.map(s=>steel(s*3.62,5,0,.4,.3,.4,0xb8bcbd,rot(0,0,TAU/4),'drum')),
    steel(-4.6,4.3,3.2,1.6,1.2,2.2,0x3d5a6b)]})
  members.push({id:'hopper',on:['base'],mass:64,hp:260,hulls:[hull(6.6,top-1.6,0,.5,4,11.4),hull(-6.6,top-1.6,0,.5,4,11.4),hull(0,top-1.6,5.5,13,4,.5),hull(0,top-1.6,-5.5,13,4,.5)],parts:[
    plate(0,4.3,13,0,-.5),plate(0,-4.3,13,0,.5),plate(5.4,0,11,TAU/4,-.5),plate(-5.4,0,11,TAU/4,.5),
    ...SIDES.flatMap(s=>[steel(s*6.7,top+.05,0,.5,.5,11.9,WARN),steel(0,top+.05,s*5.7,13.9,.5,.5,WARN)]),
    ...Array.from({length:7},(_,i)=>steel(0,top-1.1,-3+i,9,.35,.2,DARK)),steel(8.2,top-.1,0,3,.25,9.6,DARK)]})
  // A roof against the dust, open towards the trucks, and the cabin that watches them.
  members.push({id:'roof',on:['base'],mass:22,hp:120,hulls:[hull(-1,top+8.2,0,12,.5,13),...SIDES.map(s=>hull(-1,top+4,s*6.3,11.5,8,.3)),hull(-6.9,top+4,0,.3,8,12.6)],parts:[
    sheet(-1,top+8.3,0,12.6,.2,13.4,0x8fa09a),...SIDES.map(s=>sheet(-1,top+4.6,s*6.4,11.6,7.4,.14,0x7f918b)),sheet(-6.9,top+4.6,0,.14,7.4,12.8,0x7f918b),
    ...[-6.8,-1,4.7].flatMap(x=>SIDES.map(s=>steel(x,top+3,s*6.3,.32,11,.32,DARK))),...SIDES.map(s=>steel(4.8,top+7.7,s*3.2,.3,.6,6.4,WARN))]})
  const deck=platform(2.6,top+1.6,-8.6,5.4,3.6)
  members.push({id:'cabin',on:['base'],mass:9,hp:90,...join(deck,ladder(vec(5.1,top-6,-9.6),7.5),{parts:[
    ...[[.3,-7.2],[4.9,-7.2],[.3,-10.1],[4.9,-10.1]].map(([x,z])=>steel(x,top*.5+.7,z,.2,top+1.4,.2)),
    sheet(2.2,top+2.95,-8.8,3.4,2.5,2.6,0xd6d2c4),part(3.92,top+3.25,-8.8,.05,1.2,2.2,0x26363c,M.GLASS),part(2.2,top+3.25,-7.47,2.9,1.2,.05,0x26363c,M.GLASS),
    steel(2.2,top+4.3,-8.8,3.8,.16,3,DARK)],hulls:[hull(2.2,top+3,-8.8,3.4,2.5,2.6)],mass:3})})
  // The arm that breaks what is stuck between the bars.
  members.push({id:'breaker',on:['base'],mass:7,hp:80,hulls:[hull(-4,top+2.6,-4.6,1,3,1)],parts:[steel(-5,top+.9,-4.7,1.2,1.8,1.2,WARN),
    link(vec(-5,top+1.6,-4.7),vec(-2.4,top+4.2,-2.4),.42,WARN,M.METAL,'box'),link(vec(-2.4,top+4.2,-2.4),vec(-.3,top+1.4,-.4),.34,WARN,M.METAL,'box'),link(vec(-.3,top+1.4,-.4),vec(-.2,top-.5,-.3),.2,DARK,M.METAL,'box')]})
  return {name:'Primary crusher',category:'structure',role:'crusher',key:'crusher',x:CRUSHER.x,y:.2,z:CRUSHER.z,yaw:0,members}
}

// --- the screening tower ----------------------------------------------------------
export const SCREENS=[8.5,14,19.5]
export function screens(){
  const members=[...legs('leg',10,10,24,{thick:.46}),...SCREENS.map((y,i)=>({id:'deck'+i,on:['leg0','leg1','leg2','leg3'],needs:3,hp:150,...join(platform(0,y,0,11.6,11.6),
    {parts:screen(y+1.7,i),hulls:[hull(0,y+1.7,0,3.6,2.4,7.4)],mass:12})}))]
  members.push({id:'head',on:['leg0','leg1','leg2','leg3'],needs:3,mass:26,hp:140,hulls:[hull(0,26.4,0,11,5,11)],parts:[
    sheet(0,26.3,0,10.8,4.8,10.8,0x7f918b),sheet(0,28.9,0,11.6,.24,11.6,PALE),steel(0,23.8,0,11.2,.4,11.2),
    ...SIDES.map(s=>part(s*5.43,26.8,0,.05,1,6.4,0x26363c,M.GLASS)),part(0,26.8,5.43,6.4,1,.05,0x26363c,M.GLASS),steel(2.6,29.8,-2.4,3,1.6,3,DARK)]})
  // Stairs zigzag up the eastern side.
  let from=vec(6.8,0,-4.4)
  SCREENS.forEach((y,i)=>{
    const to=vec(6.8,y,i%2?-4.4:4.4)
    members.push({id:'stairs'+i,on:['deck'+i],mass:2.4,hp:60,joint:0,...stairs(from,to,1.1)})
    from=to
  })
  return {name:'Screening tower',category:'structure',role:'screens',key:'screens',x:TOWER.x,y:.2,z:TOWER.z,yaw:0,members}
}
function screen(y,i){
  const q=rot(.22,i*TAU/3),list=[steel(0,0,0,3.4,1.5,7,WARN),steel(0,.82,0,3,.12,6.8,DARK),...SIDES.flatMap(s=>[steel(s*1.9,-.3,2.4,.5,1,.6,DARK),steel(s*1.9,-.3,-2.4,.5,1,.6,DARK)]),
    steel(0,.1,-4,2.6,1.2,1.2,STEEL),steel(1.95,.2,0,.5,1.1,1.1,0x3d5a6b,rot(0,0,TAU/4),'drum')]
  return placed(list,vec(0,y,0),q)
}

// --- heaps ------------------------------------------------------------------------
const TONES=[0x9a958b,0xa49e92,0x8e897f,0xb9ab8c,0xb9a27a,0x8b8479,0x6c6d6f,0x93705c,0xb8b4aa]
const REST=.69                    // height over radius: 34 degrees
// Heap i around `at`, lower and wider than it was after it has slid: see quarry-heaps.js.
export function gravel(i,at,tall=1,wide=1){
  const {r,look}=PILES[i],k=r/10,high=10*REST*k*tall,w=r*wide
  const hulls=[[1.55,.24,.1],[1.12,.26,.34],[.66,.26,.58],[.28,.2,.8]].map(([a,h,y])=>hull(at.x,(y+h/2)*high,at.z,a*w,h*high,a*w,rot(0,y*3)))
  return {id:'heap'+i,parts:[stone('qrCone',TONES[look],{x:at.x,y:FLOOR-.05,z:at.z,k:[k*wide,k*tall,k*wide]})],hulls,mass:r*r*5,hp:1e7,on:[],joint:0,whole:true}
}
export function heaps(){
  return {name:'Gravel heaps',category:'structure',role:'heap',key:'heaps',x:TOWER.x,y:0,z:TOWER.z,yaw:0,
    members:PILES.map(({x,z},i)=>gravel(i,vec(x-TOWER.x,0,z-TOWER.z)))}
}
export function plant(kit){
  const c=vec(CRUSHER.x,0,CRUSHER.z),t=vec(TOWER.x,0,TOWER.z),belts=[]
  const run=(key,a,b,look={})=>{
    kit.structure({name:'Conveyor',category:'structure',role:'belt',key,x:0,y:.2,z:0,yaw:0,members:belt(key,a,b,look)})
    belts.push({key,a,b,look:look.look??0})
  }
  kit.structure(crusher())
  kit.structure(screens())
  run('feed',c.clone().add(vec(-3.4,2.3,-8)),t.clone().add(vec(2.4,24.6,5.8)),{wide:1.6,stops:[.3,.6,.88]})
  kit.structure(heaps())
  HEAPS.forEach((h,i)=>{
    // One leg beside the tower, one before the foot of the heap.
    const d=vec(h.x-t.x,0,h.z-t.z),far=d.length(),share=v=>(v-5.4)/(far-6),y=SCREENS[i%3]-.2
    d.divideScalar(far)
    run('out'+i,t.clone().addScaledVector(d,5.4).setY(y),vec(h.x,Math.max(h.r*REST+2.4,y+1),h.z).addScaledVector(d,-.6),{wide:1,look:i,stops:[share(10),share(far-h.r-1.2)]})
  })
  return belts
}
