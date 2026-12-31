import {H} from './common.js'
import {floorPlan,CLEAR} from './floor-plan.js'
import {windowRow} from './window-holes.js'

// What lights the rooms of one storey, worked out once when it opens or
// breaks. Daylight comes through the windows and, much weaker, through open
// doors. What the walls throw back is one even level for each room, after the
// split flux rule: light that enters, times reflectance, over all surfaces.
export const APERTURES=6,LAMPS=24
// Two towers can be open at once, each with up to five storeys.
export const STOREYS=10
const REFLECT=.52,BACK=REFLECT/(1-REFLECT),GLASS=.86
// Sill, head and the share of a bay that is glass.
export function glazing(b,f){
  const {count,pier,sill,head}=windowRow(b,f)
  return [sill,head,(1-2*pier*count/5.2)*.93]
}
const near=(r,x,z)=>Math.hypot(Math.max(r.x0-x,0,x-r.x1),Math.max(r.z0-z,0,z-r.z1))
const same=(a,b)=>Math.abs(a.p.x-b.p.x)<.02&&Math.abs(a.p.z-b.p.z)<.02

// Rooms that join without a wall share their lamps and windows.
function zones(rooms){
  const zone=rooms.map((_,i)=>i),find=i=>zone[i]===i?i:find(zone[i])
  for(let i=0;i<rooms.length;i++)for(let k=i+1;k<rooms.length;k++)
    if(rooms[i].doors.some(d=>d.open&&rooms[k].doors.some(e=>e.open&&same(d,e))))zone[find(k)]=find(i)
  return zone.map((_,i)=>find(i))
}
function windowsOf(b,f,y,rooms){
  const [sill,head,share]=glazing(b,f),list=[]
  rooms.forEach((r,room)=>{for(const side of r.windows??[]){
    const along=side%2?r.z1-r.z0:r.x1-r.x0
    list.push({room,side,x:side===1?r.x1:side===3?r.x0:(r.x0+r.x1)/2,y:y+(sill+head)/2,z:side===0?r.z1:side===2?r.z0:(r.z0+r.z1)/2,
      half:along/2,high:(head-sill)/2,strength:share*GLASS,area:along*(head-sill)*share*GLASS})
  }})
  return list
}
const surface=r=>{
  const w=r.x1-r.x0,d=r.z1-r.z0
  return 2*w*d+2*(w+d)*CLEAR
}
const sideOf=dir=>dir.z>.5?0:dir.x>.5?1:dir.z<-.5?2:3

// The stairwell is no room of the plan, but it needs light like one.
export function litRooms(b,f){
  const plan=floorPlan(b),{x,z,w,d}=plan.core,well={x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,use:'stairs',doors:[],windows:[]}
  return [...plan.rooms(f),well]
}
export function roomLight(b,f,lamps){
  const y=b.base+f*H,rooms=litRooms(b,f),zone=zones(rooms),windows=windowsOf(b,f,y,rooms)
  const size=new Map(),glass=new Map()
  rooms.forEach((r,i)=>size.set(zone[i],(size.get(zone[i])??0)+surface(r)))
  for(const w of windows)glass.set(zone[w.room],(glass.get(zone[w.room])??0)+w.area)
  // Share of the light outside the windows that a wall in here gets back.
  const day=rooms.map((_,i)=>Math.min(.4,(glass.get(zone[i])??0)*BACK/size.get(zone[i])))
  const doors=rooms.map(()=>[])
  rooms.forEach((r,i)=>{for(const d of r.doors)if(!d.open&&!d.street){
    const k=rooms.findIndex((o,n)=>n!==i&&o.doors.some(e=>same(d,e)))
    if(k>=0)doors[i].push({d,k})
  }})
  // Lamps of each zone. One in a doorway shines on both sides.
  const lit=new Map(zone.map(z=>[z,[]]))
  for(const l of lamps)for(let k=0;k<rooms.length;k++){
    const list=lit.get(zone[k])
    if(list.at(-1)!==l&&near(rooms[k],l.p.x,l.p.z)<.08)list.push(l)
  }
  const flux=new Map([...lit].map(([z,list])=>[z,list.reduce((sum,l)=>sum.map((v,c)=>v+l.color[c]*l.power*Math.PI*[4,1,.62][l.down??1]),[0,0,0])]))
  const direct=rooms.map((_,i)=>day[i]>.004?.1:0)
  const spill=rooms.map((_,i)=>doors[i].reduce((sum,{d,k})=>sum+d.width*2.1*(day[k]+direct[k]),0)*BACK/size.get(zone[i]))
  return rooms.map((r,i)=>{
    const mine=windows.filter(w=>zone[w.room]===zone[i]).map(w=>({...w,far:near(r,w.x,w.z)})).filter(w=>w.far<15)
    const through=doors[i].map(({d,k})=>({side:sideOf(d.dir),x:d.p.x,y:y+1.06,z:d.p.z,half:d.width/2,high:1.06,strength:day[k]+direct[k],door:true,far:20}))
      .filter(o=>o.strength>.03&&!mine.length)
    const apertures=[...mine.sort((a,b)=>a.far-b.far),...through].slice(0,APERTURES)
    // Light outside is read at the closest window of the storey.
    let probe=windows[0],least=Infinity
    for(const w of windows){
      const d=near(r,w.x,w.z)
      if(d<least){least=d;probe=w}
    }
    return {r,day:day[i]+spill[i],bounce:flux.get(zone[i]).map(v=>v*BACK/size.get(zone[i])),apertures,probe,
      lamps:lit.get(zone[i]).map(l=>({l,far:near(r,l.p.x,l.p.z)})).filter(a=>a.far<a.l.reach).sort((a,b)=>a.far-b.far).slice(0,LAMPS).map(a=>a.l)}
  })
}

// Lamps go out when a tower has lost much of what holds it, and flicker
// shortly before that. A storey that has been hit loses its light sooner.
export function lampHarm(b,f){
  const row=b.rows[f]
  if(!row)return 1
  let left=0
  for(const t of row.tiles)if(t.alive)left++
  const lost=1-b.rows.length/(b.floorsAtStart??b.levels??b.rows.length)
  return (1-left/(row.tiles.length||1))*2.6+lost*2+(row.scar?.12:0)+(row.harm??0)
}
export function lampPower(b,f,time,harm=lampHarm(b,f)){
  if(harm<.1)return 1
  if(harm>.62)return 0
  // Mostly on, with short failures that get longer and more frequent.
  const beat=Math.sin(time*7.3+f*3.1)+Math.sin(time*17.9+b.index)*.7+Math.sin(time*2.3+f)*.8
  return beat>2.1-harm*4.2?.12:1
}
