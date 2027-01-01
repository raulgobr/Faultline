import {vec,quat,rot,ID,TAU,MAT as M} from './common.js'
import {BLADES,CELL,FAR_IRON,FAR_PLANT,LAYOUT,PLANT,PLANT_REACH,turned} from './greens.js'
import {closeUps} from './close-ups.js'
import {FIELD_GROUND,openGrass} from './areas/airfield-ground.js'

// Blades of grass on every lawn near the eye. The lawns are flat parts of the
// city, `city.fixed`. Around the eye they are cut into cells of four metres,
// less what lies on top of them: paths, floors, pools. A cell is an owner in the
// resident lists (resident-batch.js) and is packed again when it comes into
// another band of distance, so a frame only looks up the cells within reach.
//
// Hedges, shrubs and flowers are GRASS parts with a param of FAR_PLANT. They
// belong to a prop or to the ground and are always drawn. A cell near the eye
// brings the rich model of each, and the shader shows one of the two.
const HIGH=.12
// Metres at low, medium and high detail: sixteen tiles, four tiles, one tile.
// The shader thins the blades out just before each step, see swayGreen().
const BANDS=[[2.1,5,10.4],[3.2,7.7,16.1],[3.6,11,23]]
const MARGIN=.8
const BLOCK=32,PAGE=4096
const pageOf=v=>Math.floor(v/BLOCK)
const key=(i,j)=>(i+PAGE)*8192+j+PAGE
const turns=[0,1,2,3].map(k=>rot(0,k*TAU/4))
const at=vec(),size=vec(),turn=quat()

// The rectangles a flat part covers, seen from above. What stands askew is
// covered by a row of smaller ones.
function outlines({p,s,q}){
  const c=1-2*(q.y*q.y+q.z*q.z),n=2*(q.x*q.z+q.w*q.y),box=(x,z,w,d)=>({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,y0:p.y-s.y/2,y1:p.y+s.y/2})
  if(Math.abs(n)<.02)return [box(p.x,p.z,s.x,s.z)]
  if(Math.abs(c)<.02)return [box(p.x,p.z,s.z,s.x)]
  const long=s.x>s.z,far=long?s.x:s.z,wide=long?s.z:s.x,count=Math.min(24,Math.max(1,Math.round(far/Math.max(1,wide*.5)))),step=far/count
  const [ux,uz]=long?[c,-n]:[n,c]
  return Array.from({length:count},(_,i)=>{
    const t=(i+.5)*step-far/2
    return box(p.x+ux*t,p.z+uz*t,Math.abs(ux)*step+Math.abs(uz)*wide,Math.abs(uz)*step+Math.abs(ux)*wide)
  })
}
const upright=q=>q.x*q.x+q.z*q.z<1e-4
const square=q=>Math.min(Math.abs(q.y),Math.abs(q.w),Math.abs(Math.abs(q.y)-Math.SQRT1_2))<.01
const isLawn=a=>a.mat===M.GRASS&&!a.param&&a.shape==='box'&&a.s.y<.4&&a.s.x>.8&&a.s.z>.8&&upright(a.q)&&square(a.q)
// The ground of the airport is lawn between its paving, see airfield-ground.js.
const isField=a=>a.param===FIELD_GROUND&&a.mat===M.ROAD

// What is left of the rectangles without the part under c.
export function without(rects,c){
  const out=[]
  for(const r of rects){
    if(c.x0>=r.x1||c.x1<=r.x0||c.z0>=r.z1||c.z1<=r.z0){out.push(r);continue}
    if(c.x0>r.x0)out.push({...r,x1:c.x0})
    if(c.x1<r.x1)out.push({...r,x0:c.x1})
    const x0=Math.max(r.x0,c.x0),x1=Math.min(r.x1,c.x1)
    if(c.z0>r.z0)out.push({...r,x0,x1,z1:c.z0})
    if(c.z1<r.z1)out.push({...r,x0,x1,z0:c.z1})
  }
  return out.filter(r=>r.x1-r.x0>.05&&r.z1-r.z0>.05)
}

const growth=(shape,p,s,q=ID,color=0xffffff)=>({shape,p,s,q,color})
const flowers=['bedTulip+','bedMarigold+','bedSalvia+'],crops=['cropHead+','cropCarrot+']
// What a part that is painted or simple from afar really looks like.
function richer(a){
  const {p,s,q,param}=a,dice=Math.abs(Math.round(p.x*1.7+p.z*2.3))
  if(param===FAR_PLANT)return [{...a,shape:closeUps.get(a.shape)??a.shape}]
  if(param===FAR_IRON)return [growth('pit+',vec(p.x,p.y+s.y/2,p.z),vec(1.5,.1,1.5),turns[dice&3])]
  if(param>2||!upright(q)||!square(q))return []
  // Sections of a metre along the bed, as many rows as fit across it.
  const [box]=outlines(a),w=box.x1-box.x0,d=box.z1-box.z0,along=w>d,long=along?w:d,wide=along?d:w,n=Math.max(1,Math.round(long)),m=Math.max(1,Math.round(wide/1.3))
  const shape=param===1?flowers[dice%3]:crops[dice%2],list=[]
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const u=((i+.5)/n-.5)*long,v=((j+.5)/m-.5)*wide
    list.push(growth(shape,vec(p.x+(along?u:v),box.y1+.2,p.z+(along?v:u)),vec(long/n,.4,wide/m*.96),turns[(along?0:1)+2*(i+j&1)],a.color))
  }
  return list
}

function sprouts(batch,bed){
  for(const {a,o} of bed.plants){
    if(!o){batch.add(a.shape,a.p,a.s,a.q,a.color,M.GRASS,PLANT);continue}
    at.copy(a.p).applyQuaternion(o.q).add(o.p)
    batch.add(a.shape,at,a.s,turn.multiplyQuaternions(o.q,a.q),a.color,M.GRASS,PLANT)
  }
  return batch
}

export class Meadow{
  constructor(city){
    this.blocks=new Map()
    this.cells=new Map()
    this.shown=new Set()
    this.near=new Set()
    this.eye=null
    this.stamp=0
    const flat=city.fixed.filter(a=>a.sector===undefined)
    for(const a of flat)if(isLawn(a)||isField(a))this.enter({...outlines(a)[0],field:isField(a)},'lawns',true)
    for(const a of flat){
      const top=a.p.y+a.s.y/2
      if(top<.2||a.p.y-a.s.y/2>.6||isLawn(a)||isField(a))continue
      for(const o of outlines(a))this.enter(o,'covers',false)
    }
    this.grow(flat,city.props??[])
  }
  // Sort the plants into cells of their own.
  grow(flat,props){
    this.beds=new Map()
    const sow=(a,o)=>{
      at.copy(a.p)
      if(o)at.applyQuaternion(o.q).add(o.p)
      const i=Math.floor(at.x/CELL),j=Math.floor(at.z/CELL),id=key(i,j)
      let bed=this.beds.get(id)
      if(!bed)this.beds.set(id,bed={x:(i+.5)*CELL,z:(j+.5)*CELL,y:at.y,plants:[],loose:false,distance:0,seen:0})
      bed.plants.push({a,o})
      if(o)bed.loose=true
    }
    const pits=new Set()
    for(const a of flat)if(a.mat===M.GRASS&&a.param)for(const b of richer(a)){
      sow(b,null)
      if(b.shape==='pit+')pits.add(Math.round(b.p.x)+','+Math.round(b.p.z))
    }
    for(const o of props){
      if(o.active)continue
      for(const a of o.parts)if(a.mat===M.GRASS&&a.param===FAR_PLANT)sow({...a,shape:closeUps.get(a.shape)??a.shape},o)
      // Trees on grass have no pit. Their leaves lie on the lawn.
      if(o.kind==='tree'&&o.p.y-o.s.y/2<.6&&!pits.has(Math.round(o.p.x)+','+Math.round(o.p.z)))
        sow(growth('litter+',vec(o.p.x,o.p.y-o.s.y/2+.035,o.p.z),vec(4.6,.06,4.6),turns[Math.abs(Math.round(o.p.x*3+o.p.z))&3]),null)
    }
  }
  enter(o,list,make){
    for(let i=pageOf(o.x0);i<=pageOf(o.x1);i++)for(let j=pageOf(o.z0);j<=pageOf(o.z1);j++){
      let block=this.blocks.get(key(i,j))
      if(!block){
        if(!make)continue
        this.blocks.set(key(i,j),block={lawns:[],covers:[]})
      }
      block[list].push(o)
    }
  }
  // The open lawn of one cell, worked out when the eye first comes near.
  cell(i,j){
    const id=key(i,j)
    let cell=this.cells.get(id)
    if(cell!==undefined)return cell
    const x=(i+.5)*CELL,z=(j+.5)*CELL,block=this.blocks.get(key(pageOf(x),pageOf(z))),area={x0:x-CELL/2,x1:x+CELL/2,z0:z-CELL/2,z1:z+CELL/2}
    const rects=[]
    for(const lawn of block?.lawns??[]){
      let open=[{x0:Math.max(lawn.x0,area.x0),x1:Math.min(lawn.x1,area.x1),z0:Math.max(lawn.z0,area.z0),z1:Math.min(lawn.z1,area.z1),y:lawn.y1}]
      if(open[0].x1<=open[0].x0||open[0].z1<=open[0].z0)continue
      if(lawn.field)open=openGrass(open[0])
      for(const c of block.covers)if(c.y1>lawn.y1-.004&&c.y0<lawn.y1+.25&&open.length)open=without(open,c)
      for(const c of block.lawns)if(c!==lawn&&c.y1>lawn.y1)open=without(open,c)
      rects.push(...open)
    }
    cell=rects.length?{x,z,y:rects[0].y,rects,turn:Math.abs(i*7+j*13)&3,lod:-1,distance:0,seen:0}:null
    this.cells.set(id,cell)
    return cell
  }
  place(world,eye,detail,draft,still){
    const {eye:last}=this,moved=!last||last.distanceToSquared(eye)>=.09||this.detail!==detail
    this.plant(world,eye,detail,draft,still,moved)
    if(!moved)return
    this.eye=last?last.copy(eye):eye.clone()
    this.detail=detail
    const bands=BANDS[detail],reach=bands[2],stamp=++this.stamp,{shown}=this
    if(eye.y<reach)for(let i=Math.floor((eye.x-reach)/CELL);i<=Math.floor((eye.x+reach)/CELL);i++)
      for(let j=Math.floor((eye.z-reach)/CELL);j<=Math.floor((eye.z+reach)/CELL);j++){
        const cell=this.cell(i,j)
        if(!cell)continue
        const dx=Math.max(0,Math.abs(eye.x-cell.x)-CELL/2),dz=Math.max(0,Math.abs(eye.z-cell.z)-CELL/2),d=Math.hypot(dx,dz,eye.y-cell.y)
        let lod=0
        while(lod<3&&d>=bands[lod]+(cell.lod>=0&&cell.lod<=lod?MARGIN:0))lod++
        if(lod>2)continue
        cell.seen=stamp
        cell.distance=d*d
        if(lod===cell.lod)continue
        cell.lod=lod
        shown.add(cell)
        world.put(cell,this.model(draft.reset(),cell,lod))
      }
    for(const cell of shown)if(cell.seen!==stamp){
      cell.lod=-1
      shown.delete(cell)
      world.put(cell)
    }
  }
  // The rich models of the plants near the eye, less those whose prop has come
  // loose since. `still` holds the props that stand where they were built.
  plant(world,eye,detail,draft,still,moved){
    const {near}=this
    for(const bed of near)if(bed.loose&&still&&bed.plants.some(({o})=>o&&!still.has(o))){
      bed.plants=bed.plants.filter(({o})=>!o||still.has(o))
      world.put(bed,sprouts(draft.reset(),bed))
    }
    if(!moved)return
    const reach=PLANT_REACH[detail]+.6,stamp=++this.stamp,first=Math.floor((eye.z-reach)/CELL),last=Math.floor((eye.z+reach)/CELL)
    for(let i=Math.floor((eye.x-reach)/CELL);i<=Math.floor((eye.x+reach)/CELL);i++)for(let j=first;j<=last;j++){
      const bed=this.beds.get(key(i,j))
      if(!bed)continue
      const dx=Math.max(0,Math.abs(eye.x-bed.x)-CELL/2),dz=Math.max(0,Math.abs(eye.z-bed.z)-CELL/2),dy=Math.max(0,Math.abs(eye.y-bed.y)-1.5)
      bed.distance=dx*dx+dz*dz+dy*dy
      if(bed.distance>reach*reach)continue
      bed.seen=stamp
      if(near.has(bed))continue
      near.add(bed)
      world.put(bed,sprouts(draft.reset(),bed))
    }
    for(const bed of near)if(bed.seen!==stamp){
      near.delete(bed)
      world.put(bed)
    }
  }
  // The colour of a tile says which part of it lies on the lawn, see greens.js.
  model(batch,{x,z,rects,turn},lod){
    for(const tile of LAYOUT[lod]){
      const [a,b]=turned(tile.x,tile.z,turn),half=tile.size/2,share=v=>Math.max(0,Math.min(1,v/tile.size)),byte=v=>Math.round(share(v)*255)
      const left=x+a-half,near=z+b-half
      size.set(tile.size,HIGH,tile.size)
      for(const r of rects){
        if(r.x1<=left||r.x0>=left+tile.size||r.z1<=near||r.z0>=near+tile.size)continue
        batch.add(tile.shape,at.set(x+a,r.y+HIGH/2,z+b),size,turns[tile.k+turn&3],
          byte(r.x0-left)<<16|byte(r.x1-left)<<8|byte(r.z0-near),M.GRASS,BLADES,share(r.z1-near))
      }
    }
    return batch
  }
}
