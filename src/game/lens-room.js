import {vec,quat,clamp,damp,MAT as M} from './common.js'

// Room for the camera behind a vehicle, see chase() in pilot-tools.js. Walls stop it
// wherever they are. Crowns of trees, awnings, signs and lamp heads have no body that
// it could meet, but from inside they fill the whole picture. Here they are simple
// shapes, and the camera goes lower or comes closer until none of them is between it
// and the vehicle.

const WALL={tower:true,ground:true,ruin:true,bridge:true,falling:true,section:true}
const STATION={canopy:true,wall:true,glazing:true,roof:true}
export const isWall=o=>!!o&&(WALL[o.kind]===true||o.kind==='forecourt'&&STATION[o.role]===true)

const STEP=.35            // metres between two looks along the line to the camera
const LEAVES=.5,EDGES=.34 // metres that the lens keeps from a crown, and from the rest
const WIDE=.28            // thinner than this in two directions it is a post or a wire
const HEIGHTS=7           // that are tried, from the usual one down to FLOOR
const FLOOR=1.15          // metres above the wheels
const STEEP=.42           // lower than this share of the distance, it looks over the vehicle
const CLOSER=.45          // what a metre closer costs, if one lower costs 1
const LOYAL=.35           // by this much another height has to be better
const HASTE=5             // m/s above which only crowns count: the rest is gone too soon
const AHEAD=[0,.3,.6]     // seconds, so that the camera has moved before it gets there
const DOWN=6,UP=1.1       // how fast it moves there and back, per second
const REST=.9             // seconds without anything in the way before it goes back
const AGAIN=.4,MOVED=6    // seconds and metres until it looks around again
const PACE=8              // m/s, the most by which it glides behind a car. More behind a ship

export function glide(from,to,rate,dt,far=0){
  const most=Math.max(PACE,far)*dt
  return from+clamp(damp(from,to,rate,dt)-from,-most,most)
}

const at=vec(),turn=quat(),from=vec(),to=vec(),way=vec(),local=vec(),inverse=quat()

// A box, or a crown: round, with a flat underside. Nine numbers turn a direction into
// its own frame.
const shape=()=>({o:null,a:null,crown:false,x:0,y:0,z:0,m:new Float64Array(9),hx:0,hy:0,hz:0,reach:0})
function place(v){
  const {o,a,m}=v
  if(o){
    turn.multiplyQuaternions(o.q,a.q)
    at.copy(a.p).applyQuaternion(o.q).add(o.p)
  }else{
    turn.copy(a.q)
    at.copy(a.p)
  }
  const {x,y,z,w}=turn
  m[0]=1-2*(y*y+z*z);m[1]=2*(x*y+w*z);m[2]=2*(x*z-w*y)
  m[3]=2*(x*y-w*z);m[4]=1-2*(x*x+z*z);m[5]=2*(y*z+w*x)
  m[6]=2*(x*z+w*y);m[7]=2*(y*z-w*x);m[8]=1-2*(x*x+y*y)
  v.x=at.x;v.y=at.y;v.z=at.z
}
function within({x,y,z,m,hx,hy,hz,reach,crown},px,py,pz){
  const dx=px-x,dy=py-y,dz=pz-z
  if(dx*dx+dy*dy+dz*dz>reach*reach)return false
  const a=(dx*m[0]+dy*m[1]+dz*m[2])/hx,b=(dx*m[3]+dy*m[4]+dz*m[5])/hy,c=(dx*m[6]+dy*m[7]+dz*m[8])/hz
  return crown?a*a+c*c+b*b*b*b<1:a<1&&a>-1&&b<1&&b>-1&&c<1&&c>-1
}
// Big enough to cover the picture, and nothing that one can see through or that is as
// slim as a trunk.
const covers=({s,mat})=>mat===M.TREE||mat!==M.GLASS&&mat!==M.BARK&&(s.x>WIDE)+(s.y>WIDE)+(s.z>WIDE)>1

// Metres from inside a hull to where the line comes out of it.
function wayOut({p,q,s},start,dir){
  inverse.copy(q).invert()
  local.subVectors(start,p).applyQuaternion(inverse)
  const {x,y,z}=local,hx=s.x*.5,hy=s.y*.5,hz=s.z*.5
  if(Math.abs(x)>hx||Math.abs(y)>hy||Math.abs(z)>hz)return 0
  local.copy(dir).applyQuaternion(inverse)
  const out=(o,d,h)=>Math.abs(d)<1e-6?Infinity:(Math.sign(d)*h-o)/d
  return Math.min(out(x,local.x,hx),out(y,local.y,hy),out(z,local.z,hz))
}

// The lens needs this much around a hull. Above the roof a little less will do.
const BESIDE=.5,OVER=.3
export function offHull({p,q,s},eye){
  const {x,y,z}=local.subVectors(eye,p).applyQuaternion(inverse.copy(q).invert())
  return Math.abs(x)>s.x*.5+BESIDE||Math.abs(z)>s.z*.5+BESIDE||y>s.y*.5+OVER
}

// `free(arena,from,way,far)` tells how far the lens gets before it meets a wall. After
// settle(), `far` is the distance at which the rest ends.
export class LensRoom{
  constructor(free){
    this.free=free
    this.shapes=[]
    this.near=[]
    this.count=0
    this.arena=null
    this.at=vec()
    this.next=this.quiet=0
    this.pick=this.lower=0
    this.far=Infinity
  }
  add(o,a){
    const v=this.shapes[this.count]??=shape(),crown=a.mat===M.TREE,gap=crown?LEAVES:EDGES
    this.count++
    v.o=o
    v.a=a
    v.crown=crown
    v.hx=a.s.x*.5+gap
    v.hy=a.s.y*.5+gap
    // The depth of a crown is a share of its width, see tree() in flora.js.
    v.hz=(crown?a.s.x*a.s.z:a.s.z)*.5+gap
    v.reach=Math.hypot(v.hx,v.hy,v.hz)
    place(v)
  }
  // Whatever stands around the vehicle or sticks out of a facade between two heights.
  look(arena,own,range,low,high){
    const {x,z}=own.p,close=(p,more)=>Math.abs(p.x-x)<range+more&&Math.abs(p.z-z)<range+more
    this.count=0
    for(const o of arena.objects){
      if(!close(o.p,0)||!o.parts||o.vehicle||o.military||o===own||isWall(o))continue
      for(const a of o.parts){
        const y=o.p.y+a.p.y,h=a.s.y*.5
        if(covers(a)&&(o.active||y+h>low&&y-h<high))this.add(o,a)
      }
    }
    for(const b of arena.city?.towers??[]){
      const w=b.w*.5+.3,d=b.d*.5+.3
      if(Math.abs(b.x-x)>w+range||Math.abs(b.z-z)>d+range)continue
      for(let f=0;f<2;f++)for(const tile of b.rows[f]?.tiles??[]){
        if(!tile.alive||!tile.wall||!close(tile.p,0))continue
        for(const a of tile.parts)
          if((Math.abs(a.p.x-b.x)>w||Math.abs(a.p.z-b.z)>d)&&a.p.y>low&&a.p.y<high&&covers(a))this.add(null,a)
      }
    }
  }
  // Metres along the line until something is in the way, if everything stood so much
  // closer.
  along(start,far,x,z){
    const {near}=this
    for(let d=start;;d=Math.min(far,d+STEP)){
      const px=from.x+way.x*d+x,py=from.y+way.y*d,pz=from.z+way.z*d+z
      for(let i=0;i<near.length;i++)if(within(near[i],px,py,pz))return Math.max(0,d-STEP)
      if(d>=far)return far
    }
  }
  // Tries one height. Returns what it costs, and leaves the distance in `room`.
  cost(pivot,goal,craft,lower,rise,reach){
    const {obj}=craft,speed=craft.speed||0
    from.copy(pivot).y-=Math.min(lower,rise)
    way.subVectors(to.copy(goal).setY(goal.y-lower),from)
    const full=way.length(),start=Math.min(full,wayOut(obj,from,way.divideScalar(full)))
    let far=full
    for(const t of AHEAD){
      if(t&&Math.abs(speed)<2)break
      local.set(0,0,-speed*t).applyQuaternion(obj.q)
      far=Math.min(far,this.along(start,far,local.x,local.z))
    }
    if(lower)far=Math.min(far,this.free(this.arena,from,way,far))
    this.room=far<full?far:Infinity
    // Below its own roof the camera has to stay behind the hull.
    const enough=lower>.3?Math.max(reach,start+.5,lower/STEEP):Math.min(reach,full*.5)
    return far<Math.min(enough,full)?1e3-far:lower+(full-far)*CLOSER
  }
  choose(pivot,goal,craft,rise,reach,most){
    const kept=this.pick
    let best=Infinity
    this.pick=0
    this.far=Infinity
    if(!this.near.length)return
    for(let i=0;i<HEIGHTS;i++){
      const lower=most*i/(HEIGHTS-1),same=Math.abs(lower-kept)<most/HEIGHTS*.5+.01
      const cost=this.cost(pivot,goal,craft,lower,rise,reach)-(same?LOYAL:0)
      if(cost>=best)continue
      best=cost
      this.pick=lower
      this.far=this.room
      if(!i&&same&&this.room===Infinity)return
    }
  }
  // Finds `lower`, the metres by which both ends of the line have to come down, eased.
  // `pivot` is `rise` metres above the middle of the hull. For `reach` see chase().
  settle(arena,craft,pivot,goal,rise,reach,dt){
    const {obj}=craft,speed=Math.abs(craft.speed||0),{time}=arena
    const full=goal.distanceTo(pivot),wheels=obj.p.y-obj.s.y*.5,first=this.arena!==arena
    if(first||time>this.next||this.at.distanceToSquared(obj.p)>MOVED*MOVED){
      this.arena=arena
      this.at.copy(obj.p)
      this.next=time+AGAIN
      this.look(arena,obj,full+5+speed,wheels+.8,goal.y+3)
    }
    const {near}=this,range=full+speed*AHEAD.at(-1)+1
    near.length=0
    for(let i=0;i<this.count;i++){
      const v=this.shapes[i]
      if(!v.crown&&speed>HASTE)continue
      if(v.o?.active)place(v)
      if(Math.hypot(v.x-pivot.x,v.z-pivot.z)<range+v.reach)near.push(v)
    }
    this.choose(pivot,goal,craft,rise,reach,clamp(goal.y-wheels-FLOOR,0,full*STEEP))
    this.quiet=this.pick||this.far<full?0:this.quiet+dt
    const back=this.pick<this.lower
    if(first)this.lower=this.pick
    else if(!back||this.pick||this.quiet>REST)this.lower=glide(this.lower,this.pick,back?UP:DOWN,dt)
    if(this.lower<.004)this.lower=0
  }
}
