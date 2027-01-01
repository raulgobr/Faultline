import {vec,part,rot,seeded,MAT as M} from './common.js'
import {bounds,boxed,panel} from './bake.js'
import {RADIUS,ROWS,SIDE,STEP,CREST,innerRadius,round,thick} from './reservoir-plan.js'

// Meshes of Stillwater Dam that follow its arch. All blocks of one lift are the
// same mesh, turned round the axis. Their joints run ragged and match on both
// sides, so that a wall that stands shows nothing of it, and a gap in it looks
// broken and not sawn.
export const DAM=600                 // number of the material, see render/materials/dam.js
const ACROSS=6,RISE=5,DEEP=4
const models=new Map()
function bake(name,draw,box=null){
  const out=[]
  draw(out)
  box??=bounds(out)
  models.set(name,{...box,mesh:boxed(out,box)})
}

// How far a joint strays: sideways between two columns, up between two lifts.
function strays(){
  const rng=seeded(90517),signed=n=>(rng()-.5)*2*n
  const seams=ROWS.slice(1).map(()=>Array.from({length:RISE+1},(_,j)=>Array.from({length:DEEP+1},(_,d)=>
    j%RISE?signed(d%DEEP?.011:.006):0)))
  const joints=ROWS.map((_,i)=>Array.from({length:ACROSS},()=>Array.from({length:DEEP+1},(_,d)=>
    i&&i<ROWS.length-1?signed(d%DEEP?1:.55):0)))
  return {seams,joints}
}
function block(out,row,{seams,joints}){
  const lo=ROWS[row],hi=ROWS[row+1]
  // i across, j up, d through the wall from the water to the valley.
  const at=(i,j,d)=>{
    const v=j/RISE,k=i%ACROSS
    const y=lo+(hi-lo)*v+(1-v)*joints[row][k][d]+v*joints[row+1][k][d]
    const angle=(i/ACROSS-.5)*STEP+seams[row][j][d]
    const inner=innerRadius(Math.min(CREST,Math.max(lo,y))),r=RADIUS+(inner-RADIUS)*d/DEEP
    return round(angle,r,y)
  }
  const smooth=(i,j,d)=>{
    const p=at(i,j,d),n=vec(p.x,0,p.z).normalize()
    if(!d)return n
    const slope=innerRadius(p.y+.1)-innerRadius(p.y-.1)
    return n.negate().setY(-slope/.2).normalize()
  }
  const face=(corners,normals)=>{
    for(const n of [0,1,2,0,2,3]){
      const p=corners[n],a=normals[n]
      out.push(p.x,p.y,p.z,a.x,a.y,a.z,0,0)
    }
  }
  for(let i=0;i<ACROSS;i++)for(let j=0;j<RISE;j++)for(const d of [0,DEEP]){
    const grid=d?[[i,j],[i+1,j],[i+1,j+1],[i,j+1]]:[[i+1,j],[i,j],[i,j+1],[i+1,j+1]]
    face(grid.map(([a,b])=>at(a,b,d)),grid.map(([a,b])=>smooth(a,b,d)))
  }
  for(let j=0;j<RISE;j++)for(let d=0;d<DEEP;d++){
    panel(out,[at(0,j,d),at(0,j,d+1),at(0,j+1,d+1),at(0,j+1,d)])
    panel(out,[at(ACROSS,j,d+1),at(ACROSS,j,d),at(ACROSS,j+1,d),at(ACROSS,j+1,d+1)])
  }
  for(let i=0;i<ACROSS;i++)for(let d=0;d<DEEP;d++){
    panel(out,[at(i,RISE,d+1),at(i+1,RISE,d+1),at(i+1,RISE,d),at(i,RISE,d)])
    panel(out,[at(i,0,d),at(i+1,0,d),at(i+1,0,d+1),at(i,0,d+1)])
  }
}

// The road on the crest: a slab that reaches out over the valley on corbels, a
// parapet against the water, a kerb on the other side.
export const DECK={water:RADIUS+.5,valley:innerRadius(CREST)-1.5,top:CREST+.55}
function ring(out,from,to,low,high,n=4){
  for(let i=0;i<n;i++){
    const a=(i/n-.5)*STEP,b=((i+1)/n-.5)*STEP,p=(angle,r,y)=>round(angle,r,y)
    panel(out,[p(a,from,high),p(b,from,high),p(b,to,high),p(a,to,high)])
    panel(out,[p(a,to,low),p(b,to,low),p(b,from,low),p(a,from,low)])
    panel(out,[p(a,from,low),p(b,from,low),p(b,from,high),p(a,from,high)])
    panel(out,[p(b,to,low),p(a,to,low),p(a,to,high),p(b,to,high)])
  }
  for(const s of [-1,1]){
    const a=s*STEP/2,c=[round(a,from,low),round(a,to,low),round(a,to,high),round(a,from,high)]
    panel(out,s>0?c.reverse():c)
  }
}
function deck(out){
  const {water,valley,top}=DECK
  ring(out,valley,water,top-.55,top)
  ring(out,water-.34,water,top,top+1.02)
  ring(out,water-.42,water+.08,top+1.02,top+1.16)
  ring(out,valley,valley+.3,top,top+.22)
  // Corbels under the walkway.
  const wide=.36/RADIUS
  for(const t of [-1/3,0,1/3])for(const [low,reach] of [[1.05,.55],[.55,1.35]]){
    const a=t*STEP,inner=innerRadius(CREST)-reach,outer=innerRadius(CREST)+.4,y=top-.55-low
    for(const s of [-1,1]){
      const c=[round(a+s*wide,outer,y),round(a+s*wide,inner,y),round(a+s*wide,inner,y+.52),round(a+s*wide,outer,y+.52)]
      panel(out,s>0?c.reverse():c)
    }
    panel(out,[round(a+wide,inner,y),round(a-wide,inner,y),round(a-wide,inner,y+.52),round(a+wide,inner,y+.52)])
    panel(out,[round(a-wide,inner,y),round(a+wide,inner,y),round(a+wide,outer,y),round(a-wide,outer,y)])
  }
}

// The box of a block in the middle column. The material finds its place in the wall
// from the same numbers.
export function boxOf(row){
  const lo=ROWS[row],hi=ROWS[row+1],t=thick(Math.max(0,lo))
  return {p:vec(0,(lo+hi)/2,t/2-RADIUS),s:vec(2*RADIUS*Math.tan(STEP/2),hi-lo,t)}
}

let ready=false
function build(){
  if(ready)return
  ready=true
  const joints=strays()
  for(let row=0;row<ROWS.length-1;row++)bake('rsWall'+row,out=>block(out,row,joints),boxOf(row))
  bake('rsDeck',deck)
}
export function reservoirShapes(){
  build()
  return Object.fromEntries([...models].map(([name,m])=>[name,m.mesh]))
}
// A part that shows one of these meshes, `k` columns round the arch.
export function arched(name,k,color,mat=M.CONCRETE,param=0){
  build()
  const {p,s}=models.get(name),q=rot(0,-k*STEP),a=part(p.x,p.y,p.z,s.x,s.y,s.z,color,mat,q,name,param)
  a.p.applyQuaternion(q)
  return a
}
// Lift, column and damage from 0 to 1 of a block as one number.
export const damCode=(row,k,cracked=0)=>DAM+row+6*(k+SIDE)+Math.min(.98,Math.max(0,cracked))
