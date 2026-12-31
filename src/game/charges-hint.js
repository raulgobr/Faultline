import {H,ID,MAT,clamp,part,vec} from './common.js'

// Shows which columns carry a house, for as long as the tool is in hand: rings
// around the columns of the storey at hand, three for the strongest, one for a
// stretch of wall. A click cuts the bay whose rings are white. Seven times a
// second one ray and a look at the 36 bays of one storey find them; a picture
// costs a dozen placements.
const SIGHT=17,NEAR=11,MOST=14
const COLORS=[0x6fb7d6,0xffc04a,0xff5a34],AIMED=0xffffff,WORN=0x8f9aa0
const HEIGHTS=[1.05,1.75,2.45]
const models=new Map()

export class Hint{
  constructor(arena){
    this.arena=arena
    this.count=0
    this.marks=Array.from({length:MOST},()=>({p:vec(),q:ID,parts:null}))
    this.house=this.aimed=null
  }
  look({eye,dir}){
    const {arena}=this,hit=arena.physics.ray(eye,dir,SIGHT,null,false)
    const house=hit?.obj?.kind==='tower'?hit.obj:arena.inside?.tower
    this.count=0
    this.house=this.aimed=null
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
      mark.parts=rings(column.s.x,column.s.z,grade(tile),tile===this.aimed?AIMED:null)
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

function rings(w,d,rank,color){
  const key=`${w.toFixed(2)} ${d.toFixed(2)} ${rank} ${color}`
  let parts=models.get(key)
  if(parts)return parts
  parts=[]
  const paint=color??(rank===3?COLORS[2]:rank===1?COLORS[1]:WORN),line=.022,out=.035
  const x=w/2+out,z=d/2+out
  for(let i=0;i<Math.max(1,rank);i++){
    const y=rank===3?HEIGHTS[i]:HEIGHTS[1]
    for(const s of [-1,1]){
      parts.push(part(s*x,y,0,line,line*1.6,z*2+line,paint,MAT.GLOW),part(0,y,s*z,x*2+line,line*1.6,line,paint,MAT.GLOW))
    }
  }
  models.set(key,parts)
  return parts
}
