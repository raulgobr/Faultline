import {H,vec} from './common.js'
import {NORMALS,crownOf,frontOf,frontsOf} from './close-bays.js'
import {closeUps,loaded} from './close-ups.js'
import {rowParts} from './district.js'
import {isPane,wallAround,windowRow} from './window-holes.js'
import './masonry-bays.js'
import './shop-bays.js'
import './close-towers.js'

// Which bays of which towers are drawn as close-ups. A tower near the player
// is split in two: the storeys around his height, the `zone`, are an owner of
// their own in the resident lists and packed again as he walks, the rest stays
// as it is. In the zone every bay that he can see from near by is a close-up
// and all others keep their usual parts, so nothing is ever missing or double.
const REACH=[18,30,45]               // metres at low, medium and high detail
const STEP=4.5                       // metres he walks before a zone is chosen again
const JUMP=20                        // metres in one picture: a cut, everything at once
const FLOORS=4                       // the zone grows and shrinks by so many storeys
const SLACK=5                        // metres by which a tower has to be left again
const sq=x=>x*x
const beside=(d,half)=>Math.max(0,Math.abs(d)-half)
// The richer twin of a named shape, or of a whole panel that names one in `near`.
const twin=a=>{
  const {near,s}=a,shape=closeUps.get(near?s.x===near.x&&s.y===near.y?near.shape:'':a.shape)
  return shape?{...a,shape}:a
}
const same=(a,b)=>a===b||!!a&&!!b&&a.from===b.from&&a.to===b.to

// The storeys of a tower within reach, or null.
export function zoneOf(b,eye,reach,old=null){
  const levels=b.rows.length,aside=sq(beside(eye.x-b.x,b.w*.5))+sq(beside(eye.z-b.z,b.d*.5))
  const far=reach+(old?SLACK:0)
  if(!levels||aside>=far*far)return null
  const high=Math.sqrt(sq(Math.max(reach,Math.sqrt(aside)))-aside)+STEP
  const low=(eye.y-high-b.base)/H,up=(eye.y+high-b.base)/H
  if(up<=0||low>=levels)return null
  // It keeps its storeys as long as they still are what he needs.
  if(old&&old.to<=levels&&old.from<=Math.max(0,low)&&old.to>=Math.min(levels,up)&&old.to-old.from<up-low+3*FLOORS)return old
  return {from:Math.max(0,Math.floor(low/FLOORS)*FLOORS),to:Math.min(levels,Math.ceil(up/FLOORS)*FLOORS)}
}

export class CloseFacades{
  constructor(){this.reset()}
  reset(){
    this.last=null
    this.budget=0
    this.free=true
  }
  // Begins a picture. After a cut every tower may be packed in it.
  begin(eye,detail){
    this.free=!this.last||this.last.distanceToSquared(eye)>JUMP*JUMP||this.detail!==detail||this.edition!==loaded.edition
    this.edition=loaded.edition
    this.detail=detail
    this.reach=REACH[detail]
    this.budget=1
    ;(this.last??=vec()).copy(eye)
  }
  // Whether this tower gets another zone, or its zone other bays, now. One
  // tower a picture has its turn, the nearest first as far as they are sorted.
  turn(entry,eye){
    const wanted=entry.lod===0&&this.fits(entry)?zoneOf(entry.b,eye,this.reach,entry.zone):null
    entry.next=wanted
    const other=!same(wanted,entry.zone)||wanted&&entry.packed!==loaded.edition
    const moved=wanted&&(!entry.from||entry.from.distanceToSquared(eye)>STEP*STEP)
    if(!other&&!moved||!this.free&&this.budget<1)return false
    this.budget--
    return true
  }
  // Whether a maker has anything for this tower. Without that it is never split
  // and never packed again. Asked once, and anew when other models are loaded.
  fits(entry){
    if(entry.fitted===loaded.edition)return entry.fit
    const {b}=entry
    this.refresh(entry)
    entry.fitted=loaded.edition
    return entry.fit=crownOf(b).some(a=>a.shape.endsWith('+'))||b.rows.some(row=>row.tiles.some(tile=>tile.wall&&this.frontsAt(entry,row,tile).some(f=>f.parts)))
  }
  refresh(entry){
    if(entry.edition!==loaded.edition)entry.fronts=null
    entry.edition=loaded.edition
  }
  frontsAt(entry,row,tile){
    const known=entry.fronts??=new Map()
    let fronts=known.get(tile)
    if(!fronts)known.set(tile,fronts=frontsOf(entry.b,row,tile))
    return fronts
  }
  // The parts of the zone, and which fronts of the tower are open to view.
  pack(batch,entry,eye){
    const {b,zone}=entry,parts=[]
    entry.sides=new Set()
    entry.from=(entry.from??vec()).copy(eye)
    entry.packed=loaded.edition
    this.refresh(entry)
    for(let f=zone.from;f<zone.to;f++){
      const row=b.rows[f]
      rowParts(parts,b,row,tile=>tile.wall?this.bays(entry,row,tile,eye):tile.parts)
    }
    if(zone.to===b.rows.length)for(const a of crownOf(b))parts.push(a.p.distanceToSquared(eye)<sq(this.reach)?twin(a):a)
    batch.parts(parts)
    return batch
  }
  bays(entry,row,tile,eye){
    const out=[],fronts=this.frontsAt(entry,row,tile)
    // On a corner one of the two walls is enough to see what hangs there.
    const seen=fronts.map(({site})=>this.near(site,eye)),any=seen.includes(true)
    fronts.forEach(({site,usual,parts},k)=>{
      const near=parts&&seen[k]
      if(near)entry.sides.add(site.side)
      for(const a of near?parts:usual)out.push(any?twin(a):a)
    })
    return out
  }
  near({p,normal:[x,z]},eye){
    const dx=eye.x-p.x,dy=eye.y-p.y,dz=eye.z-p.z
    return dx*x+dz*z>-STEP&&dx*dx+dy*dy+dz*dz<sq(this.reach+STEP*.5)
  }
}

const at=vec(),size=vec()
// Sun has to reach the glass and the frames of a close-up, which lie behind the
// face of the wall. The solid box of a closed storey ends there, and in front
// of it stand its piers and the wall between two storeys, with the windows open.
export function castFronts(batch,b,rows,sides){
  const front=frontOf(b,rows[0].f)
  if(!front?.recess||!sides?.size)return false
  const deep=side=>sides.has(side)?front.recess+.05:0
  const x0=b.x-b.w*.5+deep(3),x1=b.x+b.w*.5-deep(1),z0=b.z-b.d*.5+deep(2),z1=b.z+b.d*.5-deep(0)
  const low=b.base+rows[0].f*H,high=b.base+(rows.at(-1).f+1)*H,mid=(low+high)*.5
  const box=(x,y,z,w,h,d)=>batch.add('box',at.set(x,y,z),size.set(w,h,d))
  box((x0+x1)*.5,mid,(z0+z1)*.5,x1-x0,high-low,z1-z0)
  if(!rows[0].f&&!b.plain){
    for(const t of rows[0].tiles)if(t.wall)for(const a of t.parts)if(isPane(a))wallAround(a,b,0,(p,s,q)=>batch.add('box',p,s,q))
    return true
  }
  const {count,pier,sill,head}=windowRow(b,rows[0].f)
  for(const side of sides){
    const [nx,nz]=NORMALS[side],long=side%2?b.d:b.w,n=count*Math.max(1,Math.round(long/5.2)),span=long/n,deepness=front.recess
    const out=(side%2?b.w:b.d)*.5-deepness*.5
    const slab=(along,y,width,h)=>side%2?box(b.x+nx*out,y,b.z+along,deepness,h,width):box(b.x+along,y,b.z+nz*out,width,h,deepness)
    for(let i=0;i<=n;i++){
      const from=Math.max(0,i*span-pier),to=Math.min(long,i*span+pier)
      slab((from+to)*.5-long*.5,mid,to-from,high-low)
    }
    if(front.strip)continue
    for(let f=rows[0].f;f<=rows.at(-1).f+1;f++){
      const y=b.base+f*H,from=Math.max(low,y-(H-head)),to=Math.min(high,y+sill)
      slab(0,(from+to)*.5,long,to-from)
    }
  }
  return true
}
