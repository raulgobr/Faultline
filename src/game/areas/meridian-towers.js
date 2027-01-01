import {H,MAT as M,TAU,link,part,vec} from '../common.js'
import {BASE,hull,plateTower} from './meridian-towers-plates.js'
import {needle} from './meridian-towers-needle.js'

// The towers of Meridian that are no straight blocks. Each one is a structure of
// steelwork.js, built of floor plates or, for the needle, of rings.
const list=(n,f)=>Array.from({length:n},(_,i)=>f(i,i/(n-1)))
const WHITE=0xe9e6df,STEEL=0xdfe2e2

// A name as it stands over the four doors of a tower.
const title=(kit,name)=>q=>kit.sign(name,0,0,0,name.length*.42,.64,0xfff0cf,q)

// A square tower that turns by 2.6 degrees from floor to floor, 180 m high.
export function helix(kit,{x,z}){
  const lobby=2,plates=list(46,i=>{const w=26-.07*i;return {x:0,z:0,w,d:w,yaw:Math.max(0,i-lobby)*.0454}})
  const members=plateTower({plates,lobby,title:title(kit,'HELIX HOUSE'),look:{style:0,color:0x6f9aa6,lot:104,band:WHITE,deep:1.05},rim:WHITE})
  return kit.structure({name:'Helix House',category:'structure',role:'tower',snaps:2,x,z,yaw:.12,members})
}

// A round tower in a net of white steel that carries its floors.
export function net(kit,{x,z}){
  const n=12,r=15.4,reach=r+1.5,FIELD=4,plates=list(37,()=>({x:0,z:0,r,n,yaw:0}))
  // The knots of the net: every four storeys, each ring half a field further round.
  const roof=BASE+36*H+1.2,knot=(ring,i)=>{const a=(i+(ring%2)*.5)/n*TAU;return vec(Math.sin(a)*reach,Math.min(roof,BASE+8+ring*FIELD*H),Math.cos(a)*reach)}
  const extra=(k,f,storeys,on)=>{
    if((f-2)%FIELD)return []
    const ring=(f-2)/FIELD,parts=[],hulls=[],bar=(a,b,w)=>{
      const p=link(a,b,w,STEEL,M.METAL)
      parts.push(p)
      hulls.push(hull(p.p.clone(),p.s.clone(),p.q.clone()))
    }
    for(let i=0;i<n;i++){
      const a=knot(ring,i),odd=ring%2
      bar(a,knot(ring+1,i),.62)
      bar(a,knot(ring+1,i+(odd?1:-1)),.62)
      bar(a,knot(ring,i+1),.4)
    }
    return [{id:'net'+ring,on:[on],parts,hulls,mass:46,hp:260,joint:1}]
  }
  const members=plateTower({plates,group:4,title:title(kit,'LATTICE HOUSE'),look:{style:0,color:0x3f5f68,lot:101,band:0x2f3a40,deep:.5,thick:.3},extra,rim:0x394247})
  return kit.structure({name:'Lattice House',category:'structure',role:'tower',snaps:2,x,z,yaw:0,members})
}

// A hotel like a sail before the wind: the mast in the north, the other edge
// bows down to the south.
export function sail(kit,{x,z}){
  const n=28,mast=-27,plates=list(n,(i,t)=>{const long=54-43*t**2.4;return {x:0,z:mast+long*.5,w:15.6-3*t,d:long,yaw:0}})
  const extra=(k,f,storeys,on)=>{
    const parts=[],hulls=[],a=plates[f],b=plates[f+storeys]??plates.at(-1),bar=(p,q,w)=>{
      const o=link(p,q,w,WHITE,M.PLAIN)
      parts.push(o)
      hulls.push(hull(o.p.clone(),o.s.clone(),o.q.clone()))
    }
    const y0=BASE+f*H,y1=y0+storeys*H,edge=(c,y,s)=>vec(s*(c.w*.5+.9),y,c.z+c.d*.5+1.1)
    for(const s of [-1,1]){
      bar(edge(a,y0,s),edge(b,y1,s),1.1)
      bar(vec(s*(a.w*.5+.9),y0,mast-1.2),vec(s*(b.w*.5+.9),y1,mast-1.2),1.1)
    }
    bar(edge(b,y1,-1),edge(b,y1,1),.5)
    bar(vec(-b.w*.5-.9,y1,mast-1.2),vec(b.w*.5+.9,y1,mast-1.2),.5)
    return [{id:'rib'+k,on:[on],parts,hulls,mass:22,hp:200,joint:1}]
  }
  const members=plateTower({plates,rooms:'hotel',title:title(kit,'HOTEL MAINSAIL'),core:{x:0,z:mast+6},extra,rim:WHITE,
    look:(f,s)=>s%2?{style:1,color:0xdfe3e1,lot:103,band:WHITE,deep:1.9,thick:.42}:{style:0,color:0x8fb0b8,lot:103,band:WHITE,deep:.7}})
  return kit.structure({name:'Hotel Mainsail',category:'structure',role:'tower',snaps:2,x,z,yaw:0,members})
}

// Two towers that lean towards each other, with a bridge between their upper floors.
export function twins(kit,{x,z}){
  const n=33,members=[],LEAN=.42,gap=17
  for(const s of [-1,1]){
    const pre=s<0?'a-':'b-',plates=list(n,i=>({x:s*(gap+11-Math.max(0,i-2)*LEAN),z:0,w:22,d:26,yaw:0}))
    members.push(...plateTower({pre,plates,group:3,title:title(kit,'TWIN GATE'),core:{x:s*(gap+11-6),z:0},look:{style:5,color:s<0?0x7b6a58:0x5d6f7a,lot:s<0?108:109,band:0x3a3f42,deep:.7},rim:0x4b5154}))
  }
  members.push(...skyBridge(gap,LEAN))
  return kit.structure({name:'Twin Gate',category:'structure',role:'tower',snaps:2,x,z,yaw:0,members})
}
// Three lengths of a glazed walkway. The outer ones rest on the towers.
function skyBridge(gap,lean){
  const f=23,k=(f-2)/3,y=BASE+f*H,half=gap-(f-2)*lean,long=2*half+.4,wide=6.4,members=[]
  for(const [i,name] of ['west','middle','east'].entries()){
    const at=(i-1)*long/3,parts=[],hulls=[],w=long/3-.02
    const add=(h,dz,sx,sy,sz,color,mat,solid=true)=>{
      parts.push(part(at,y+h,dz,sx,sy,sz,color,mat))
      if(solid)hulls.push(hull(vec(at,y+h,dz),vec(sx,sy,sz)))
    }
    add(-.3,0,w,.6,wide,0xd9d5cb,M.PLAIN);add(4.3,0,w,.4,wide+.8,WHITE,M.PLAIN)
    for(const s of [-1,1]){
      add(2,s*(wide*.5-.1),w,4,.09,0xa6c6c8,M.GLASS)
      for(const e of [-1,0,1])parts.push(part(at+e*w*.33,y+2,s*(wide*.5+.1),.18,4.2,.3,STEEL,M.METAL))
      parts.push(link(vec(at-w*.5,y-.2,s*(wide*.5+.2)),vec(at+w*.5,y+4.1,s*(wide*.5+.2)),.3,STEEL,M.METAL))
    }
    parts.push({...part(at,y+4.05,0,w*.8,.06,.4,0xffe2b0,M.GLOW),fine:true})
    members.push({id:'bridge-'+name,parts,hulls,mass:38,hp:240,joint:1.2,
      on:i===1?['bridge-west','bridge-east']:[(i?'b':'a')+'-core'+k],needs:i===1?2:1})
  }
  return members
}

// A glass wedge: straight in the north, the south face runs back to a ridge.
export function wedge(kit,{x,z}){
  const n=29,back=-18,plates=list(n,(i,t)=>{const d=38-27*Math.max(0,i-2)/(n-3);return {x:0,z:back+d*.5,w:32,d,yaw:0}})
  const members=plateTower({plates,title:title(kit,'WEDGE'),core:{x:0,z:back+5.4},rim:0x394247,
    look:(f,s)=>s===0?{style:0,color:0x557f92,lot:102,band:0x4a555b,deep:.45,thick:.2}:{style:3,color:0x8a9296,lot:102}})
  return kit.structure({name:'The Wedge',category:'structure',role:'tower',snaps:2,x,z,yaw:0,members})
}

// Five boxes that somebody has put on top of each other without much care.
export function stack(kit,{x,z}){
  const looks=[{style:3,color:0xb9b2a4,lot:106},{style:0,color:0x5b7f8c,lot:107,band:0x323b40,deep:.5},{style:1,color:0xc7b08c,lot:110},
    {style:5,color:0x54616a,lot:111},{style:4,color:0xd3cbb9,lot:112}]
  const boxes=[[0,0,24,30,7],[4,-2,34,20,5],[-3,3,21,33,6],[3,1,31,20,5],[-1,-2,20,26,6]],plates=[],box=[]
  for(const [b,[bx,bz,w,d,storeys]] of boxes.entries())for(let i=0;i<storeys;i++){plates.push({x:bx,z:bz,w,d,yaw:0});box.push(b)}
  plates.push(plates.at(-1))
  const members=plateTower({plates,stepped:true,title:title(kit,'STACK HOUSE'),look:f=>looks[box[f]],rim:0xb7b2a8})
  return kit.structure({name:'Stack House',category:'structure',role:'tower',snaps:2,x,z,yaw:0,members})
}

export function towers(kit,lots){
  needle(kit,lots.needle)
  helix(kit,lots.helix)
  net(kit,lots.net)
  sail(kit,lots.sail)
  twins(kit,lots.twins)
  wedge(kit,lots.wedge)
  stack(kit,lots.stack)
}
