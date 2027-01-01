import {ID,MAT,TAU,quat,rot,vec} from './common.js'
import {BIOME,heightAt,normalAt} from './terrain.js'
import {NATURE} from './world.js'
import {Batch} from './batches.js'
import {isKeptFree} from './forest-place.js'
import {onTrail} from './country-cover-trails.js'
import {biomeNear,chance,drift,lotAt} from './country-cover-field.js'
import {BOXES,THINGS} from './country-cover-kinds.js'

// Boulders, fallen trunks and bales of straw: what is large enough in the open
// country to stop somebody. Where they lie follows from the place, square by
// square, and a square is worked out when it is first needed. The solver hears of
// them only while somebody is near or a ray comes by (`physics.stones`), and they
// join the objects of the arena only when something sets them free.
const CELL=32
const HELD=5                   // seconds that one stays solid after the last visit
const SPARE=2.5                // metres around whatever moves
const FARTHEST=400              // metres, more than anything is long or flies until the next look
const SCAN=12                  // steps between two looks at the loose bodies
const REACH=[120,180,250],PLAIN=46,SHADE=64   // metres: seen, in plain shape, with a shadow
const BUDGET=30                // squares worked out in one picture
const LOW=26                   // metres over the middle of a square that a stone in it may reach
const EDGE=.12                 // share of a square that stays free, or they would lie in two
const MOVED=24                 // things that one blast sets free at most
const DENSE=2.6*.52            // tonnes per cubic metre of the box around a rock
const NONE=[]
const SIDE=vec(1,0,0),UP=vec(0,1,0)
const EIGHTH=rot(0,0).setFromAxisAngle(SIDE,TAU/8)
const row=(kind,most,share,low,high)=>({kind,most,share,low,high})
const PLAN={
  [BIOME.WOOD]:[row('log',3,.44,.75,1.35),row('boulder',2,.26,1.25,2.6)],
  [BIOME.MEADOW]:[row('boulder',2,.13,1.25,2.9)],
  [BIOME.ROCK]:[row('boulder',6,.60,1.25,4.4)],
  [BIOME.BEACH]:[row('boulder',2,.25,1.25,2.2)]
}
const GREY=[0x686660,0x5d5b55,0x716e66,0x62605b,0x55534e],WOOD=[0x4d4339,0x443b33,0x574c40],STRAW=[0xbfa66c,0xb79d62,0xc4ad76]
const pick=(list,v)=>list[Math.floor(v*list.length)%list.length]
const n=vec(),way=vec(),lean=quat()
const part=(shape,s,color,param=THINGS.STIFF)=>({shape,p:vec(),s,q:ID,color,mat:MAT.COVER,param})

// Each maker returns what physics and the picture need to know of one thing.
const makers={
  boulder(i,j,seed,x,z,size){
    const at=k=>chance(i,j,seed+k),shape=at(6)<.62?'crag':'slabstone',flat=BOXES[shape][1]
    const s=vec(size*(.8+.45*at(1)),size*flat*(.75+.5*at(2)),size*(.8+.45*at(3)))
    normalAt(x,z,n)
    lean.setFromUnitVectors(UP,n.lerp(UP,.35).normalize())
    const q=rot(0,at(4)*TAU).premultiply(lean),color=pick(GREY,at(5))
    return {p:vec(x,heightAt(x,z)+s.y*.28,z),q,s:s.clone().multiplyScalar(.84),parts:[part(shape,s,color)],far:[part('cobble',s,color)],
      // Broad in the middle and narrow above, so that it rolls.
      hulls:[{p:vec(),q:ID,s:vec(s.x*.86,s.y*.5,s.z*.86)},{p:vec(),q:ID,s:vec(s.x*.6,s.y*.88,s.z*.6)}],
      mass:Math.min(60,s.x*s.y*s.z*DENSE)}
  },
  log(i,j,seed,x,z,size){
    const at=k=>chance(i,j,seed+k),a=at(1)*TAU,[w,h,d]=BOXES.windfall,long=w*size,thick=.8+.5*at(2),dx=Math.sin(a)*long*.42,dz=Math.cos(a)*long*.42
    const low=heightAt(x-dx,z-dz),high=heightAt(x+dx,z+dz),s=vec(long,h*size*thick,d*size*thick),color=pick(WOOD,at(3)),r=s.y*.5
    way.set(2*dx,high-low,2*dz).normalize()
    const q=quat().setFromUnitVectors(SIDE,way),hull=vec(long*.94,r*1.3,r*1.3)
    return {p:vec(x,Math.max((low+high)/2,heightAt(x,z))+r*.62,z),q,s:vec(long*.94,r*1.5,r*1.5),parts:[part('windfall',s,color)],far:null,
      hulls:[{p:vec(),q:ID,s:hull},{p:vec(),q:EIGHTH,s:hull}],mass:long*r*r*2.1}
  },
  bale(i,j,seed,x,z,size){
    const at=k=>chance(i,j,seed+k),[w,h,d]=BOXES.bale,s=vec(w*size,h*size,d*size),hull=vec(s.x*.92,s.y*.66,s.z*.66),color=pick(STRAW,at(3))
    return {p:vec(x,heightAt(x,z)+s.y*.47,z),q:rot(0,at(1)*.5-.25),s:vec(s.x*.92,s.y*.92,s.z*.92),parts:[part('bale',s,color)],far:null,
      hulls:[{p:vec(),q:ID,s:hull},{p:vec(),q:EIGHTH,s:hull}],mass:.34}
  }
}
// Energy in kilojoules that it takes to get one out of its bed.
const holdOf=(kind,mass)=>kind==='bale'?.9:kind==='log'?4+mass*9:6+mass*8

export class Stones{
  constructor(arena,player){
    this.arena=arena
    this.player=player
    this.cells=new Map()
    this.held=[]               // solid at the moment, but fixed
    this.loose=[]              // bodies of the solver
    this.turn=this.cursor=0
    this.changed=true
    this.batch=this.cast=null
    this.at=vec(0,1e6,0)
    this.freed=o=>this.leave(o)
    arena.physics.stones=this
  }
  cell(i,j){
    const key=i*4096+j
    let list=this.cells.get(key)
    if(!list)this.cells.set(key,list=this.fill(i,j))
    return list
  }
  fill(i,j){
    const x=(i+.5)*CELL,z=(j+.5)*CELL
    if(z>NATURE.bottom+CELL)return NONE
    const out=[]
    if(lotAt(x,z)?.crop==='stubble')for(let k=0;k<4;k++)if(chance(i,j,900+k)<.72){
      const a=(i+(k&1)*.5+.1+.3*chance(i,j,910+k))*CELL,b=(j+(k>>1)*.5+.1+.3*chance(i,j,920+k))*CELL
      if(lotAt(a,b)?.crop==='stubble')this.add(out,'bale',i,j,930+k*9,a,b,.94+.12*chance(i,j,940+k))
    }
    const plan=PLAN[biomeNear(x,z)]
    // Rocks lie where others lie: a hillside is bare or strewn with them.
    if(plan)plan.forEach((a,m)=>{
      const many=a.share*(.35+1.3*drift(x/90,z/90,21+m))
      for(let k=0;k<a.most;k++){
        const seed=1000+m*200+k*16
        if(chance(i,j,seed)>=many)continue
        const v=chance(i,j,seed+9),u=(i+EDGE+(1-2*EDGE)*chance(i,j,seed+10))*CELL,w=(j+EDGE+(1-2*EDGE)*chance(i,j,seed+11))*CELL
        if(biomeNear(u,w)!==BIOME.FLAT&&biomeNear(u,w)!==BIOME.WATER&&!isKeptFree(u,w,2)&&!onTrail(u,w,2.9))this.add(out,a.kind,i,j,seed,u,w,a.low+(a.high-a.low)*v*v)
      }
    })
    return out.length?out:NONE
  }
  add(out,kind,i,j,seed,x,z,size){
    const o=makers[kind](i,j,seed,x,z,size)
    Object.assign(o,{kind,wild:true,cell:i*4096+j,hold:holdOf(kind,o.mass),wide:Math.max(o.s.x,o.s.y,o.s.z)*.62,collider:null,seen:0,black:false,uprooted:this.freed})
    out.push(o)
  }
  each(x,z,r,visit){
    for(let j=Math.floor((z-r)/CELL);j<=Math.floor((z+r)/CELL);j++)for(let i=Math.floor((x-r)/CELL);i<=Math.floor((x+r)/CELL);i++){
      const list=this.cell(i,j)
      for(let k=list.length-1;k>=0;k--)visit(list[k])
    }
  }

  // --- solid -----------------------------------------------------------------------
  solidify(o){
    o.seen=this.arena.time
    if(o.collider)return
    this.arena.physics.mount(o)
    this.held.push(o)
  }
  // Everything within `r` metres of a place. Called for the feet of the player too.
  near(p,r){
    if(!(r<FARTHEST)||p.z-r>NATURE.bottom)return
    const reach=r+3
    for(let j=Math.floor((p.z-reach)/CELL);j<=Math.floor((p.z+reach)/CELL);j++)for(let i=Math.floor((p.x-reach)/CELL);i<=Math.floor((p.x+reach)/CELL);i++){
      const list=this.cell(i,j)
      for(let k=0;k<list.length;k++){
        const o=list[k],d=r+o.wide,x=o.p.x-p.x,y=o.p.y-p.y,z=o.p.z-p.z
        if(x*x+y*y+z*z<d*d)this.solidify(o)
      }
    }
  }
  // Whatever a ray could meet is solid before it is cast.
  ray(o,d,max){
    if(o.z>NATURE.bottom&&d.z>=0)return         // nearly every ray of the city
    let t=o.z>NATURE.bottom?(NATURE.bottom-o.z)/d.z:0,x=o.x+d.x*t,z=o.z+d.z*t,i=Math.floor(x/CELL),j=Math.floor(z/CELL-1e-6)
    const east=d.x>0,south=d.z>0
    while(t<max){
      // As far as the edge of this square.
      const u=d.x?((east?i+1:i)*CELL-o.x)/d.x:Infinity,v=d.z?((south?j+1:j)*CELL-o.z)/d.z:Infinity,to=Math.min(u,v,max),mid=(t+to)/2
      x=o.x+d.x*mid;z=o.z+d.z*mid
      if(z<NATURE.top||z>NATURE.bottom||x<NATURE.left||x>NATURE.right)return
      if(o.y+d.y*(d.y<0?to:t)<heightAt(x,z)+LOW)this.meet(this.cell(i,j),o,d,max)
      if(u<v)i+=east?1:-1
      else j+=south?1:-1
      t=to
    }
  }
  meet(list,o,d,max){
    for(let k=0;k<list.length;k++){
      const a=list[k],u=a.p.x-o.x,v=a.p.y-o.y,w=a.p.z-o.z,along=Math.max(0,Math.min(max,u*d.x+v*d.y+w*d.z))
      if((u-d.x*along)**2+(v-d.y*along)**2+(w-d.z*along)**2<a.wide*a.wide)this.solidify(a)
    }
  }
  step(){
    const {arena,held}=this,own=this.player?.craft?.obj
    if(own&&own.p.z<NATURE.bottom+20)this.near(own.p,own.s.length()*.5+SPARE)
    if((this.turn=(this.turn+1)%SCAN)===0)for(const o of arena.active)if(o.p.z<NATURE.bottom+20&&o.body&&o!==own){
      const v=o.beforeV,pace=v?Math.hypot(v.x,v.y,v.z):0
      this.near(o.p,o.s.length()*.5+SPARE+pace*.3)
    }
    for(let k=0;k<3&&held.length;k++){
      const at=this.cursor=(this.cursor+1)%held.length,o=held[at]
      if(arena.time-o.seen<HELD)continue
      arena.physics.release(o.collider)
      o.collider=null
      held[at]=held[held.length-1]
      held.pop()
    }
  }
  // Something has set it free: from now on it belongs to the arena like any other.
  leave(o){
    this.take(o)
    for(const a of o.parts)a.param=THINGS.LOOSE
    this.loose.push(o)
    this.arena.objects.push(o)
  }
  take(o){
    const list=this.cells.get(o.cell),at=list.indexOf(o),h=this.held.indexOf(o)
    if(at>=0)list.splice(at,1)
    if(h>=0)this.held.splice(h,1)
    this.changed=true
  }

  // --- blasts ------------------------------------------------------------------------
  // Comes just before the pressure wave, which moves whatever is free by then. What
  // lies close to the blast breaks. The stones are debris like any other.
  blast(p,radius){
    if(p.z-radius*2>NATURE.bottom)return
    const hit=[],reach=radius*1.5
    this.each(p.x,p.z,reach+4,o=>{if(o.p.distanceTo(p)<reach+o.wide)hit.push(o)})
    for(let k=this.loose.length-1;k>=0;k--){
      const o=this.loose[k]
      if(!o.body)this.loose.splice(k,1)
      else if(o.p.distanceTo(p)<radius*.5+o.wide)hit.push(o)
    }
    hit.sort((a,b)=>a.p.distanceToSquared(p)-b.p.distanceToSquared(p))
    if(hit.length>MOVED)hit.length=MOVED
    let broken=0
    for(const o of hit){
      const d=Math.max(0,o.p.distanceTo(p)-o.wide*.8)
      if(o.kind!=='bale'&&d<radius*.5&&o.mass<radius*4&&broken++<4)this.shatter(o,p,radius)
      else if(!o.active&&d<radius*1.1){
        this.solidify(o)
        this.arena.activate(o)
      }
    }
  }
  // The ground below is gone: what lay there falls into the hole.
  dug(p,radius){
    if(p.z-radius>NATURE.bottom)return
    const hit=[]
    this.each(p.x,p.z,radius,o=>{if(Math.hypot(o.p.x-p.x,o.p.z-p.z)<radius*.8)hit.push(o)})
    for(const o of hit){
      this.solidify(o)
      this.arena.activate(o)
    }
  }
  shatter(o,from,radius){
    const {arena}=this,{p,q}=o,{s,color}=o.parts[0],log=o.kind==='log',many=log?4:5+Math.floor(arena.random()*4)
    if(o.active){
      this.loose.splice(this.loose.indexOf(o),1)
      arena.remove(o)
    }else{
      if(o.collider)arena.physics.release(o.collider)
      o.collider=null
      this.take(o)
    }
    for(let k=0;k<many;k++){
      const piece=log?this.billet(o,k/many+.5/many-.5,s,color):this.stone(s,color,arena)
      const at=piece.at.applyQuaternion(q).add(p),out=at.clone().sub(from).setY(0).normalize(),pace=(3+radius*.35)*(.5+arena.random())
      arena.addRubble({kind:'rubble',rubble:true,active:true,unpaid:!!arena.unpaid,p:at,q:log?q.clone():rot(arena.random()*TAU,arena.random()*TAU),...piece.body},
        out.multiplyScalar(pace).add(vec(0,2+pace*.45,0)))
    }
    arena.emit('dust',p.clone(),Math.min(7,1.6+s.length()*.8))
    arena.emit('impact',p.clone(),Math.min(6,1+s.length()*.6),UP)
    arena.award(p,75)
  }
  stone(s,color,arena){
    const r=()=>arena.random(),k=.34+.26*r(),size=vec(s.x*k*(.8+.4*r()),s.y*k*(1+.4*r()),s.z*k*(.8+.4*r()))
    return {at:vec((r()-.5)*s.x*.6,(r()-.2)*s.y*.5,(r()-.5)*s.z*.6),
      body:{s:size.clone().multiplyScalar(.82),mass:Math.max(.03,size.x*size.y*size.z*DENSE),parts:[part(r()<.5?'cobble':'slabstone',size,color,THINGS.BROKEN)]}}
  }
  billet(o,along,s,color){
    const [w,h,d]=BOXES.billet,long=s.x*.24,size=vec(long*w/2.6,s.y*h/.5,s.z*d/.5),r=s.y*.36
    return {at:vec(along*s.x,0,0),body:{s:vec(long,r*2,r*2),mass:o.mass/4,parts:[part('billet',size,color)],
      hulls:[{p:vec(),q:ID,s:vec(long,r*1.5,r*1.5)},{p:vec(),q:EIGHTH,s:vec(long,r*1.5,r*1.5)}]}}
  }

  // --- the picture ---------------------------------------------------------------------
  // Written again after some metres of way. Nobody asks where he looks: it is cheap.
  write(eye,detail,burnt){
    if(!this.batch){
      this.batch=new Batch()
      this.cast=new Batch()
    }
    if(!this.changed&&detail===this.detail&&this.at.distanceToSquared(eye)<36)return
    this.at.copy(eye)
    this.detail=detail
    this.changed=false
    const {batch,cast}=this,reach=REACH[detail]
    batch.reset()
    cast.reset()
    let left=BUDGET
    for(let j=Math.floor((eye.z-reach)/CELL);j<=Math.floor((eye.z+reach)/CELL);j++)for(let i=Math.floor((eye.x-reach)/CELL);i<=Math.floor((eye.x+reach)/CELL);i++){
      if(!this.cells.has(i*4096+j)&&left--<=0){this.changed=true;continue}
      const list=this.cell(i,j)
      for(let k=0;k<list.length;k++)this.show(list[k],eye,reach,burnt)
    }
  }
  show(o,eye,reach,burnt){
    const d=o.p.distanceTo(eye)
    if(d>Math.min(reach,o.wide*130))return
    if(burnt&&!o.black&&o.kind!=='boulder'&&burnt(o.p.x,o.p.z)>.6)this.char(o)
    this.batch.parts(d>PLAIN&&o.far||o.parts,o.p,o.q)
    if(d<SHADE)this.cast.parts(o.far??o.parts,o.p,o.q)
  }
  // A trunk turns to charcoal where it lies. Of a bale a heap of ash is left.
  char(o){
    o.black=true
    for(const a of o.parts)a.coverage=2
    if(o.kind!=='bale')return
    o.p.y-=o.parts[0].s.y*.36
    o.parts[0].s.y*=.28
    o.s.y*=.28
    for(const a of o.hulls)a.s.y*=.3
    o.mass*=.2
    if(o.collider){
      this.arena.physics.release(o.collider)
      o.collider=null
      this.held.splice(this.held.indexOf(o),1)
    }
  }
  dispose(){
    this.cells.clear()
    this.held.length=this.loose.length=0
  }
}
