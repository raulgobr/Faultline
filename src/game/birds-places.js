import {PITCH,vec} from './common.js'
import {KIND,KINDS} from './birds-kinds.js'
import {PECK} from './birds-pool.js'
import {walkTo} from './birds-ground.js'
import {groundAt,lakeAt,landAt,NATURE,WATER} from './world.js'
import {Floors} from './birds-floor.js'
import {BIOME,biomeAt} from './terrain.js'

// Who lives where. The world is cut into cells of one block. What a cell holds comes
// from its own dice, so the same square has the same pigeons whenever one returns.
const {abs,min,max,sqrt,sin,cos,PI}=Math
export const LAKE={x:-430,z:-1370,rx:135,rz:175}
export const SUMMIT={x:-60,z:-1955}
// What draws birds that live off people.
const food=new Set(['bench','vendor','cafe','kiosk','sculpture','cart','picnic','stall','shelter'])
const perches=new Set(['lamp','bollard'])
const open=new Set(['airfield','field','fieldWest','fieldEast'])
const country=new Set(['hills','pinewood','highmoor','goldfield','quarry'])

const key=(i,j)=>(i+512)*4096+j+2048
const index=v=>Math.floor(v/PITCH)
function seeded(i,j){
  let a=Math.imul(i+7919,374761393)^Math.imul(j+104729,668265263)
  return()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
}

// A piece of ground where a flock looks for food.
class Ground{
  constructor(floors,kind,x,z,r,count,wild=false){
    Object.assign(this,{floors,kind,x,z,r,count,wild,ground:true,asleep:false,quiet:0,flock:null,fits:'day'})
    this.y=floors.at(x,z)
    this.blocks=[]            // furniture and walls in which nobody can stand
  }
  stands(){return true}
  // Where the feet are. Whoever swims has them under water.
  height(x,z){return this.afloat?max(this.y-KINDS[this.kind].stand[0]*.72,this.floors.at(x,z)):this.floors.at(x,z)}
  clear(x,z){
    for(let n=0;n<this.blocks.length;n+=4)if(abs(x-this.blocks[n])<this.blocks[n+2]&&abs(z-this.blocks[n+1])<this.blocks[n+3])return false
    return true
  }
  spot(pool,f,i){
    let x=this.x,z=this.z
    for(let n=0;n<6;n++){
      // More of them near the middle, where the crumbs are.
      const a=pool.dice()*PI*2,d=this.r*(.12+.88*pool.dice())
      x=this.x+cos(a)*d;z=this.z+sin(a)*d
      if(this.afloat||this.clear(x,z)&&(this.wild||abs(this.floors.at(x,z)-this.y)<.02)&&landAt(x,z,.4))break
    }
    pool.tx[i]=x;pool.tz[i]=z;pool.ty[i]=this.height(x,z)
  }
  step(pool,f,i,x,z){
    const dx=x-this.x,dz=z-this.z,far=this.r*1.25
    if(dx*dx+dz*dz<far*far&&this.clear(x,z)&&(this.wild||abs(this.floors.at(x,z)-pool.y[i])<.05))walkTo(pool,i,x,z)
    else{
      // Back towards the others.
      const l=sqrt(dx*dx+dz*dz)||1,tx=pool.x[i]-dx/l*.6,tz=pool.z[i]-dz/l*.6
      if(this.clear(tx,tz)&&(this.wild||abs(this.floors.at(tx,tz)-pool.y[i])<.05))walkTo(pool,i,tx,tz)
      else{pool.act[i]=PECK;pool.wait[i]=.8}
    }
  }
}
// A row of places to sit on: the rim of a roof, lamps, bollards.
class Perch{
  constructor(kind,spots,owner,count){
    Object.assign(this,{kind,spots,owner,count:min(count,spots.length),ground:false,wild:false,asleep:false,quiet:0,flock:null,fits:'perch'})
    this.taken=new Int16Array(spots.length).fill(-1)
    this.x=this.y=this.z=this.r=0
    for(const s of spots){this.x+=s.x/spots.length;this.y+=s.y/spots.length;this.z+=s.z/spots.length}
    for(const s of spots)this.r=max(this.r,Math.hypot(s.x-this.x,s.z-this.z))
    this.top=owner?.top
  }
  // A roof that has come down or a lamp that was run over holds nobody.
  stands(){
    if(this.owner)return !this.owner.failure&&this.owner.top===this.top
    for(const s of this.spots)if(s.prop.active||s.prop.broken)return false
    return true
  }
  spot(pool,f,i){
    let at=-1
    for(let n=0;n<this.taken.length;n++)if(this.taken[n]===i)this.taken[n]=-1
    const from=pool.dice()*this.spots.length|0
    for(let n=0;n<this.spots.length&&at<0;n++){
      const m=(from+n)%this.spots.length,j=this.taken[m]
      if(j<0||pool.flock[j]!==f.id)at=m
    }
    const s=this.spots[max(0,at)]
    if(at>=0)this.taken[at]=i
    pool.tx[i]=s.x;pool.ty[i]=s.y;pool.tz[i]=s.z;pool.face[i]=s.yaw
  }
  step(){}
}
// Somewhere in the air: gulls over a quay, an eagle over its mountain.
class Sky{
  constructor(kind,x,z,count,{high=12,wide=16,deep=wide,spread=4}={}){
    Object.assign(this,{kind,x,z,count,high,wide,deep,spread,sky:true,ground:false,asleep:false,quiet:0,flock:null,fits:'day',r:wide})
    this.y=max(WATER,groundAt(x,z))
  }
  stands(){return true}
  spot(pool,f,i){pool.tx[i]=this.x;pool.ty[i]=this.y;pool.tz[i]=this.z}
  step(){}
}

const turned=vec()
// Where a bird can sit on a lamp or a bollard: the highest part, along its length. The
// feet of large birds need one that is `wide` enough, the head of a lamp and not its arm.
function seats(o,out,room,wide=0){
  let high=null,top=-1e9
  for(const a of o.parts??[]){
    const y=a.p.y+a.s.y*.5
    if(y>top+.02&&(o.kind==='bollard'||a.s.x>.45&&a.s.z>=wide)){top=y;high=a}
  }
  if(!high)return
  const n=o.kind==='bollard'?1:2
  for(let k=0;k<n;k++){
    turned.set(n>1?(k-.5)*high.s.x*.62:0,high.s.y*.5,0).applyQuaternion(high.q).add(high.p).applyQuaternion(o.q).add(o.p)
    out.push({x:turned.x,y:turned.y,z:turned.z,yaw:room()*PI*2,prop:o})
  }
}
// The rim of a roof. Its birds look out over the street.
function ledge(b,room){
  const rims=(b.crown??[]).filter(a=>(a.look??'').startsWith('rim')&&max(a.s.x,a.s.z)>5)
  const a=rims[room()*rims.length|0]
  if(!a)return null
  const long=a.s.x>a.s.z,half=(long?a.s.x:a.s.z)*.5-.5,spots=[]
  let at=-half+room()*half*.7
  while(at<half&&spots.length<12){
    turned.set(long?at:0,a.s.y*.5,long?0:at).applyQuaternion(a.q).add(a.p)
    const dx=turned.x-b.x,dz=turned.z-b.z,yaw=abs(dx)/b.w>abs(dz)/b.d?(dx>0?-PI/2:PI/2):dz>0?PI:0
    spots.push({x:turned.x,y:turned.y,z:turned.z,yaw:yaw+(room()-.5)*.9+(room()<.2?PI:0),prop:b})
    at+=.26+room()*room()*1.5
  }
  return spots
}

export class Places{
  constructor(arena){
    this.arena=arena
    this.floors=new Floors(arena)
    this.known=new Map()
    this.props=new Map()
    this.towers=new Map()
    for(const o of (arena.city.props??[]))if(food.has(o.kind)||perches.has(o.kind)||o.kind==='planter'||o.kind==='bale'){
      const k=key(index(o.p.x),index(o.p.z))
      this.props.has(k)?this.props.get(k).push(o):this.props.set(k,[o])
    }
    for(const b of arena.city.towers){
      const k=key(index(b.x),index(b.z))
      this.towers.has(k)?this.towers.get(k).push(b):this.towers.set(k,[b])
    }
  }
  at(i,j){
    const k=key(i,j)
    let list=this.known.get(k)
    if(!list)this.known.set(k,list=this.make(i,j))
    return list
  }
  ground(kind,x,z,r,count,wild){
    const place=new Ground(this.floors,kind,x,z,r,count,wild)
    if(!wild)for(let i=index(x)-1;i<=index(x)+1;i++)for(let j=index(z)-1;j<=index(z)+1;j++){
      for(const o of this.props.get(key(i,j))??[]){
        if(abs(o.p.x-x)>r+4||abs(o.p.z-z)>r+4)continue
        const flat=abs(o.q.y)>.35&&abs(o.q.y)<.93,w=(flat?o.s.z:o.s.x)*.5+.12,d=(flat?o.s.x:o.s.z)*.5+.12
        // Birds walk about under a lamp and between the chairs.
        if(o.kind!=='lamp'&&o.kind!=='cafe')place.blocks.push(o.p.x,o.p.z,w,d)
      }
      for(const b of this.towers.get(key(i,j))??[])if(abs(b.x-x)<b.w*.5+r+2&&abs(b.z-z)<b.d*.5+r+2)place.blocks.push(b.x,b.z,b.w*.5+.5,b.d*.5+.5)
    }
    return place
  }
  make(i,j){
    const dice=seeded(i,j),x=(i+.5)*PITCH,z=(j+.5)*PITCH,land=landAt(x,z),list=[]
    const props=this.props.get(key(i,j))??[],towers=this.towers.get(key(i,j))??[]
    const quay=(land||props.length)&&[[1,0],[-1,0],[0,1],[0,-1]].find(([a,b])=>!landAt(x+a*46,z+b*46)&&groundAt(x+a*46,z+b*46)<=0)
    const add=place=>{if(place)list.push(place)}
    if(!land)this.water(add,dice,x,z)
    else if(land===NATURE)this.wild(add,dice,x,z)
    else if(open.has(land.id)){if(dice()<.22)add(this.ground(dice()<.6?KIND.starling:KIND.gull,x+dice()*20-10,z+dice()*20-10,7,10+dice()*9|0,true))}
    else if(country.has(land.id))this.village(add,dice,x,z,props)
    else this.town(add,dice,props,towers,land.id==='west')
    for(const b of towers)if(b.use==='market')this.market(add,dice,b)
    if(quay){
      const [a,b]=quay,seat=[]
      for(const o of props)if(perches.has(o.kind)&&seat.length<14)seats(o,seat,dice,.2)
      if(seat.length&&dice()<.8)add(new Perch(KIND.gull,seat,null,2+dice()*3|0))
      if(dice()<(land?.id==='west'?.7:.45))add(new Sky(KIND.gull,x+a*44,z+b*44,3+dice()*5|0,{high:11,wide:15+dice()*8}))
      if(dice()<.35)add(this.shore(x,z,a,b,dice))
    }
    return list
  }
  town(add,dice,props,towers,docks){
    const eats=props.filter(o=>food.has(o.kind))
    for(let n=0;n<(eats.length>5?2:1);n++){
      const o=eats[dice()*eats.length|0]
      if(!o||dice()>.82)continue
      // Out on the pavement beside the bench or the cart.
      const turn=dice()*PI*2,x=o.p.x+cos(turn)*2.4,z=o.p.z+sin(turn)*2.4
      const small=o.kind==='cafe'&&dice()<.45
      if(abs(this.floors.at(x,z)-this.floors.at(o.p.x,o.p.z))<.02)
        add(this.ground(small?KIND.sparrow:docks&&dice()<.5?KIND.gull:KIND.pigeon,x,z,small?2.4:2.9+dice()*2,small?5+dice()*5|0:7+dice()*9|0))
    }
    const low=towers.filter(b=>b.top<95&&!b.failure)
    if(low.length&&dice()<.6){
      const b=low[dice()*low.length|0],spots=ledge(b,dice)
      if(spots?.length>2)add(new Perch(KIND.pigeon,spots,b,4+dice()*7|0))
    }
    if(dice()<.5){
      const seat=[]
      for(const o of props)if(o.kind==='lamp'&&seat.length<4)seats(o,seat,dice)
      if(seat.length)add(new Perch(KIND.pigeon,seat,null,1+dice()*3|0))
    }
  }
  // Gulls over the fish market, along its sign and between the boxes at its front.
  market(add,dice,b){
    const front=b.x+b.w*.5,spots=[]
    for(let n=0;n<9;n++)spots.push({x:front+.05,y:b.top+1.8,z:b.z-5.8+n*1.35+dice()*.5,yaw:-PI/2+(dice()-.5)*.9+(dice()<.3?PI:0),prop:b})
    add(new Perch(KIND.gull,spots,b,7))
    add(new Sky(KIND.gull,front+3,b.z,10,{high:b.top+6,wide:16,deep:21}))
    add(this.ground(KIND.gull,front+6.5,b.z-3,4.5,11))
  }
  village(add,dice,x,z,props){
    const r=dice(),px=x+dice()*24-12,pz=z+dice()*24-12
    if(r<.30)add(this.ground(KIND.crow,px,pz,6,3+dice()*5|0))
    else if(r<.55)add(this.ground(KIND.sparrow,px,pz,3,6+dice()*7|0))
    else if(r<.66)add(this.ground(KIND.starling,px,pz,5,9+dice()*8|0))
    // Swallows hunt low over the yards of the farms.
    if(props.some(o=>o.kind==='bale')||dice()<.18)add(new Sky(KIND.swallow,px,pz,5+dice()*5|0,{high:3.6,wide:15,spread:1.8}))
    const seat=[]
    for(const o of props)if(o.kind==='lamp'&&seat.length<4)seats(o,seat,dice,.2)
    if(seat.length&&dice()<.5)add(new Perch(KIND.crow,seat,null,1+dice()*2|0))
  }
  wild(add,dice,x,z){
    const biome=biomeAt(x,z),r=dice()
    if(abs(x-SUMMIT.x)<PITCH*.5&&abs(z-SUMMIT.z)<PITCH*.5){
      const sky=new Sky(KIND.eagle,SUMMIT.x,SUMMIT.z,2,{high:34,wide:52,spread:9})
      sky.far=true
      add(sky)
    }
    if(biome===BIOME.MEADOW||biome===BIOME.CROP){
      if(r<.16)add(this.ground(KIND.crow,x,z,9,5+dice()*6|0,true))
      else if(r<.26)add(this.ground(KIND.starling,x,z,8,12+dice()*12|0,true))
    }else if(biome===BIOME.WOOD&&r<.07)add(new Sky(KIND.crow,x,z,3+dice()*3|0,{high:26,wide:22,spread:5}))
    else if(biome===BIOME.BEACH&&r<.4)add(this.ground(KIND.gull,x,z,8,5+dice()*6|0,true))
  }
  water(add,dice,x,z){
    const ox=(x-LAKE.x)/LAKE.rx,oz=(z-LAKE.z)/LAKE.rz,lake=ox*ox+oz*oz
    if(lake<1.1&&dice()<.5){
      const place=this.ground(KIND.goose,x,z,9,6+dice()*7|0,true)
      place.afloat=true;place.y=max(WATER,lakeAt(x,z))
      add(place)
    }else if(z>NATURE.bottom&&dice()<.10)add(new Sky(KIND.gull,x,z,3+dice()*4|0,{high:9,wide:20}))
  }
  // Gulls on the last metres before the water.
  shore(x,z,a,b,dice){
    for(let d=44;d>6;d-=2){
      const px=x+a*d+b*(dice()*20-10),pz=z+b*d+a*(dice()*20-10)
      if(landAt(px,pz,3.4)){return this.ground(KIND.gull,px,pz,3,4+dice()*4|0)}
    }
    return null
  }
  // The highest roof within `reach` of a point, or of the way from there to (x+dx,z+dz).
  highest(x,z,reach,dx=0,dz=0){
    const long=dx*dx+dz*dz
    let top=0
    for(const b of this.arena.city.towers){
      if(b.failure||b.top<=top)continue
      const ox=b.x-x,oz=b.z-z,t=long?min(1,max(0,(ox*dx+oz*dz)/long)):0,px=ox-dx*t,pz=oz-dz*t,far=reach+max(b.w,b.d)*.5
      if(px*px+pz*pz<far*far)top=b.top
    }
    return top
  }
  // The towers next to a flock, as boxes it has to fly around.
  walls(f,x,z){
    f.boxCount=0
    for(let i=index(x)-1;i<=index(x)+1;i++)for(let j=index(z)-1;j<=index(z)+1;j++)
      for(const b of this.towers.get(key(i,j))??[]){
        if(b.failure||f.boxCount>=12)continue
        const o=f.boxCount++*5
        f.boxes[o]=b.x;f.boxes[o+1]=b.z;f.boxes[o+2]=b.w*.5;f.boxes[o+3]=b.d*.5;f.boxes[o+4]=b.top
      }
  }
}
