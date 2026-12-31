import {H,ID,MAT,clamp,part,vec} from './common.js'

// Shows which columns carry a house, for as long as the tool is in hand: thin
// rings around the columns of the storey at hand, three red ones for the
// strongest, one in amber for a stretch of wall, grey where a charge next door
// has left little. A white frame stands around the column that a click would
// cut. Seven times a second one ray and a look at the 36 bays of one storey find
// them; a picture costs a dozen placements.
const SIGHT=17,NEAR=11,MOST=14
const STRONG=0xff4a26,WALL=0xffb02e,WORN=0x7d8a92,AIMED=0xf4f7ff
const HEIGHTS=[1.05,1.75,2.45],FRAME=[.5,3]
const models=new Map()

export class Hint{
  constructor(arena){
    this.arena=arena
    this.count=0
    this.marks=Array.from({length:MOST},()=>({p:vec(),q:ID,parts:null}))
    this.house=this.aimed=null
    this.sight=0
  }
  look({eye,dir}){
    const {arena}=this,hit=arena.physics.ray(eye,dir,SIGHT,null,false)
    const house=hit?.obj?.kind==='tower'?hit.obj:arena.inside?.tower
    this.count=0
    this.house=this.aimed=null
    this.sight=hit?.dist??SIGHT
    if(!house?.rows.length)return
    const f=hit?.obj===house&&hit.row?hit.row.f:clamp(Math.floor((eye.y-house.base)/H),0,house.rows.length-1)
    const row=house.rows[f],at=hit?.p??eye
    if(!row)return
    this.house=house
    this.aimed=hit?.obj===house&&hit.tile?.alive?hit.tile:null
    for(const tile of row.tiles){
      if(this.count===MOST)break
      if(!tile.alive||tile.strength<.3||(tile.p.x-at.x)**2+(tile.p.z-at.z)**2>NEAR*NEAR)continue
      const column=columnOf(tile)
      if(!column)continue
      const mark=this.marks[this.count++]
      mark.p.set(column.p.x,house.base+f*H,column.p.z)
      mark.q=column.q
      mark.parts=rings(column.s.x,column.s.z,grade(tile),tile===this.aimed)
    }
  }
  draw(scene){
    const {eye}=scene
    for(let i=0;i<this.count;i++){
      const {p,q,parts}=this.marks[i]
      if(scene.visible(p.x-eye.x,p.y+2-eye.y,p.z-eye.z,2.4))scene.moving.place(scene.model(parts),p,q,0)
    }
  }
  dispose(){
    this.count=0
    this.arena=this.house=this.aimed=null
  }
}

// The upright that is seen to carry a bay. Plain glass fronts have none.
function columnOf(tile){
  let best=null
  for(const a of tile.parts)if(a.pillar&&!a.cutFrom&&(!best||a.s.x*a.s.z>best.s.x*best.s.z))best=a
  return best
}
// 0 what a charge next door has already weakened, 1 wall, 2 and 3 the columns.
const grade=({strength})=>strength>=1.9?3:strength>=.95?1:0

// The lamps of the tool, not GLOW: small glowing parts of whatever moves are
// drawn as the diodes of vehicle lamps.
const bar=(x,y,z,w,h,d,color)=>part(x,y,z,w,h,d,color,MAT.PANEL)
function rings(w,d,rank,aimed){
  const key=`${w.toFixed(2)} ${d.toFixed(2)} ${rank} ${aimed}`
  let parts=models.get(key)
  if(parts)return parts
  parts=[]
  const color=rank===3?STRONG:rank===1?WALL:WORN,line=.014,out=.03,x=w/2+out,z=d/2+out
  for(let i=0;i<Math.max(1,rank);i++){
    const y=rank===3?HEIGHTS[i]:HEIGHTS[1]
    for(const s of [-1,1])parts.push(bar(s*x,y,0,line,line,z*2+line,color),bar(0,y,s*z,x*2+line,line,line,color))
  }
  if(aimed){
    const [from,to]=FRAME
    for(const s of [-1,1])for(const t of [-1,1])parts.push(bar(s*x,(from+to)/2,t*z,line*1.4,to-from,line*1.4,AIMED))
  }
  models.set(key,parts)
  return parts
}
