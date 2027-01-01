// What people do at the things that stand around, by the name of the model: metres in
// the frame of the thing, x to its side, z ahead, and the direction in which they look.
// A thing has several sets of places, and `open` is the share of the sets in use.
const SIDES=[-1,1],GAP=.86
const at=(x,z,dx,dz,sits=false)=>({x,z,dx,dz,sits})
// A line that begins at (x,z) and goes on towards (dx,dz). `serve`: seconds for one.
const line=(x,z,dx,dz,n,more)=>({line:true,serve:11,share:.7,places:Array.from({length:n},(_,k)=>at(x+dx*k*GAP,z+dz*k*GAP,-dx,-dz)),...more})
const seats=(places,share=.4)=>({share,stay:[40,160],places})
const staff=(x,z,dx,dz,sits=true)=>({staff:true,trade:'aircrew',places:[at(x,z,dx,dz,sits)]})
const row=(n,pitch,z,dz)=>Array.from({length:n},(_,i)=>at((i-(n-1)/2)*pitch,z,0,dz,true))

const DESKS=[-2,-1,0,1,2],AROUND=[.6,2.7,4.8]
export const FURNITURE={
  // Check-in: five desks on both sides of the belt.
  cncIsland:()=>SIDES.flatMap(s=>DESKS.map(n=>({open:.42,groups:[staff(s*.98,n*2.1+.45,s,0),line(s*2.75,n*2.1+.45,s,0,4)]}))),
  // Security: the line ends at the frame that one walks through.
  cncLane:()=>[{open:.8,groups:[line(1.55,-1.4,0,-1,5,{serve:7}),staff(-1.75,-.25,1,0),staff(1.95,1.75,0,-1,false)]}],
  cncCarousel:()=>SIDES.map(s=>({open:1,groups:[{share:.5,busy:true,stay:[25,90],places:Array.from({length:9},(_,i)=>at((i-4)*1.2+s*.2,s*3.2,0,-s))}]})),
  cncKiosk:()=>[{open:.7,groups:[line(0,.76,0,1,2,{serve:18,share:.5})]}],
  cncInfo:()=>AROUND.map(a=>({open:1,groups:[line(Math.sin(a)*2.95,Math.cos(a)*2.95,Math.sin(a),Math.cos(a),2),staff(Math.sin(a)*1.25,Math.cos(a)*1.25,Math.sin(a),Math.cos(a))]})),
  // Boarding: the line comes from the desk, turns, and ends beside the walkway.
  cncGateDesk:()=>[{open:1,groups:[{...line(3.1,1.45,0,1,9,{gate:true,serve:0,share:.55}),places:[0,1,2,3,4].map(k=>at(3.1,1.45+k*GAP,0,-1))
    .concat([1,2,3,4].map(k=>at(3.1-k*GAP,1.45+4*GAP,1,0)))},staff(.85,-.95,0,1)]}],
  hallDesk:()=>SIDES.map(s=>({open:1,groups:[staff(s*1.2,.05,0,-1,false),line(s*1.2,-1.62,0,-1,4)]})),
  hallSeats:()=>SIDES.map(s=>({open:1,groups:[seats(row(4,.78,s*.33,s))]}))
}
// A bench of any other kind. Its back is on the side where its parts reach higher than
// the seat, and people sit along it looking the other way.
const SEAT=.62
export function benchPlaces({s,parts}){
  const along=s.x>=s.z,long=along?s.x:s.z,high=parts.filter(a=>a.p.y>s.y*.12)
  if(!high.length||long<1.2)return null
  const back=high.reduce((sum,a)=>sum+(along?a.p.z:a.p.x),0)/high.length
  if(Math.abs(back)<.04)return null
  const n=Math.min(4,Math.floor((long-.1)/SEAT)),way=-Math.sign(back),pitch=(long-.1)/n
  const places=Array.from({length:n},(_,i)=>{
    const u=(i-(n-1)/2)*pitch,v=way*.04
    return along?at(u,v,0,way,true):at(v,u,way,0,true)
  })
  return [{open:.75,groups:[seats(places,.45)]}]
}
