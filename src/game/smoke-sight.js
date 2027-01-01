import {vec,clamp,PITCH} from './common.js'
import {cell,cellKey} from './crowd-grid.js'
import {MOOD} from './crowd-mood.js'

// Smoke that people see from afar: the column over a fire, the dust of a
// collapse and the cloud an explosion leaves behind. A short list of plumes
// follows them. Everyone on the pavement looks up a few times a second, and
// whoever has a free line to a plume is afraid of it.
const LIMIT=10
const REFRESH=.25         // seconds between two updates of the plumes
const TURNS=22            // each person looks up once in this many ticks
const FAR=180             // the cloud of a collapse frightens people from here
const EYES=1.6
const JOIN=20             // smoke of one kind this close to another is one plume
// A buried street is back in view 15 to 40 s after the last floor came down.
const HANGS=22,THINS=18
const FRONT=13            // first speed of the dust in m/s, as in crowd-danger
const SEAM=15             // it leaves the building this far from its middle
const LEAST=1.3           // a flame below this size makes no smoke to speak of
const LOUD=7              // blasts from this size on leave a cloud
const KEEP=3              // seconds of panic left after the last glimpse
const TURN=4              // seconds before a runner changes direction again
const STALE=.9            // seconds that a street corner keeps its answer
const POINTS=7
const sq=(x,z)=>x*x+z*z

export class Plume{
  constructor(){
    // Places on the plume that somebody may have a free line to.
    this.spots=new Float64Array(POINTS*3)
    this.clear()
  }
  clear(){
    this.kind=''
    this.mark=0
    this.x=this.z=this.foot=this.top=this.r=0
    this.born=this.last=0
    // How far it frightens people at its thickest, and right now.
    this.far=this.reach=0
    this.wide=this.most=this.sum=0
    this.count=0
    return this
  }
  add(x,y,z){
    const {spots,count}=this
    if(count>=POINTS)return
    spots[count*3]=x
    spots[count*3+1]=y
    spots[count*3+2]=z
    this.count++
  }
}

// Does this building stand in the way? Its walls are upright and smoke is
// above the eye, so only the height at which the line comes in counts.
function covers(b,ex,ey,ez,dx,dy,dz){
  let from=0,to=1
  const hx=b.w*.5,hz=b.d*.5,x=b.x-ex,z=b.z-ez
  if(dx<1e-6&&dx>-1e-6){if(x>=hx||x<=-hx)return false}
  else{
    const s=dx>0?hx:-hx
    from=Math.max(from,(x-s)/dx)
    to=Math.min(to,(x+s)/dx)
  }
  if(dz<1e-6&&dz>-1e-6){if(z>=hz||z<=-hz)return false}
  else{
    const s=dz>0?hz:-hz
    from=Math.max(from,(z-s)/dz)
    to=Math.min(to,(z+s)/dz)
  }
  return from<to&&ey+dy*(dy>0?from:to)<b.top
}
// Walk the city blocks along the line. There are one or two buildings on each,
// so this costs less than a tenth of a ray in the solver and allocates
// nothing. Storeys that have come down no longer hide anything.
export function clearLine(blocks,ex,ey,ez,tx,ty,tz){
  const dx=tx-ex,dy=ty-ey,dz=tz-ez,si=dx>0?1:-1,sj=dz>0?1:-1
  let i=Math.floor(ex/PITCH),j=Math.floor(ez/PITCH)
  const di=dx?PITCH/Math.abs(dx):Infinity,dj=dz?PITCH/Math.abs(dz):Infinity
  let ti=dx?((i+(dx>0?1:0))*PITCH-ex)/dx:Infinity,tj=dz?((j+(dz>0?1:0))*PITCH-ez)/dz:Infinity
  for(;;){
    const towers=blocks.get(cellKey(i,j))?.towers
    if(towers)for(let n=0;n<towers.length;n++){
      const b=towers[n]
      if(b.rows.length&&covers(b,ex,ey,ez,dx,dy,dz))return false
    }
    if(ti<tj){
      if(ti>=1)return true
      i+=si
      ti+=di
    }else{
      if(tj>=1)return true
      j+=sj
      tj+=dj
    }
  }
}

// A burning car (2.1) is noticed from 80 m, a burning tanker from the whole street.
const frightens=size=>clamp(80+(size-2.1)*52,34,FAR)

export class SmokeSight{
  constructor(crowd){
    this.crowd=crowd
    this.plumes=[]
    this.pool=[]
    this.next=0
    this.cursor=0
    this.opened=0
    // The air is clear unless the display says otherwise. Mist after rain
    // hides what is far away.
    this.clarity=1
    // Where the plume was seen by the last successful look.
    this.at=vec()
    for(const n of crowd.nodes){
      n.smoke=0
      n.smokeAt=-1
    }
  }
  find(kind,x,y,z,far){
    for(const p of this.plumes)if(p.kind===kind&&sq(p.x-x,p.z-z)<JOIN*JOIN)return p
    return this.open(kind,x,y,z,far)
  }
  open(kind,x,y,z,far){
    const {plumes,pool,crowd}=this
    if(plumes.length>=LIMIT){
      // Make room for the new one: drop whatever frightens the fewest. Fires
      // burn on, so a small one waits instead of taking turns with others.
      let least=0
      for(let i=1;i<plumes.length;i++)if(plumes[i].reach<plumes[least].reach)least=i
      if(kind==='fire'&&plumes[least].reach>=far)return null
      pool.push(plumes[least].clear())
      plumes.splice(least,1)
    }
    const p=pool.pop()??new Plume()
    p.kind=kind
    p.mark=1<<this.opened++%31
    p.x=x
    p.z=z
    p.foot=y
    p.born=p.last=crowd.time
    p.far=p.reach=far
    plumes.push(p)
    this.next=0
    return p
  }
  // A building comes down here. Each storey that is crushed feeds the cloud.
  dust(p,top,spread){
    const high=clamp(top,12,95),far=clamp(100+2*high,120,FAR),plume=this.find('dust',p.x,0,p.z,far)
    plume.last=this.crowd.time
    plume.top=Math.max(plume.top,high)
    plume.wide=Math.max(plume.wide,spread)
    plume.far=Math.max(plume.far,far)
  }
  blast(p,size){
    if(size<LOUD)return
    const far=Math.min(size*10,FAR),plume=this.find('blast',p.x,p.y,p.z,far)
    plume.last=this.crowd.time
    plume.foot=p.y
    plume.wide=Math.max(plume.wide,size)
    plume.far=Math.max(plume.far,far)
  }

  step(){
    const {crowd,plumes}=this,{time}=crowd
    if(time>=this.next){
      this.next=time+REFRESH
      this.follow(time)
    }
    if(!plumes.length)return
    const {people}=crowd,n=Math.ceil(people.length/TURNS)
    for(let i=0;i<n;i++){
      if(this.cursor>=people.length)this.cursor=0
      this.look(people[this.cursor++],time)
    }
  }
  follow(time){
    const {plumes,pool}=this
    this.gatherFires(time)
    for(let i=plumes.length-1;i>=0;i--){
      const p=plumes[i]
      p.count=0
      if(p.kind==='dust')this.rollDust(p,time)
      else if(p.kind==='fire')this.raiseSmoke(p,time)
      else this.liftCloud(p,time)
      if(p.reach>0)continue
      plumes.splice(i,1)
      pool.push(p.clear())
    }
  }
  rollDust(p,time){
    p.reach=p.far*(1-clamp((time-p.last-HANGS)/THINS,0,1))
    p.r=SEAM+(p.wide-SEAM)*(1-Math.exp(-(time-p.born)*FRONT/p.wide))
    const {x,z,r,top}=p,left=Math.floor(x/PITCH)*PITCH,back=Math.floor(z/PITCH)*PITCH
    // Above the roofs, and on all four sides of the building. It pours out at
    // the broken storey first and then fills the streets around the block.
    p.add(x,top*.95,z)
    p.add(x,top*.5,z)
    this.flank(p,left-x,0)
    this.flank(p,left+PITCH-x,0)
    this.flank(p,0,back-z)
    this.flank(p,0,back+PITCH-z)
  }
  flank(p,dx,dz){
    const street=Math.abs(dx+dz),share=Math.min(1,p.r/street)
    p.add(p.x+dx*share,share<1?p.top*.55:clamp(p.r*.2,3,8),p.z+dz*share)
  }
  // Several fires in one ruin make one column. The strongest marks the place.
  gatherFires(time){
    const {plumes,crowd}=this,fires=crowd.arena.fx?.fires
    for(const p of plumes)if(p.kind==='fire')p.sum=p.most=0
    if(fires)for(const f of fires){
      const size=f.r*Math.min(1,f.life*.84)
      if(!(size>=LEAST))continue
      const p=this.find('fire',f.p.x,f.p.y,f.p.z,frightens(size))
      if(!p)continue
      p.sum+=size*size
      p.last=time
      if(size<=p.most)continue
      p.most=p.wide=size
      p.x=f.p.x
      p.z=f.p.z
      p.foot=f.p.y
    }
  }
  raiseSmoke(p,time){
    // The last smoke drifts off within a few seconds.
    if(p.sum)p.far=frightens(Math.sqrt(p.sum))
    p.reach=p.far*(1-clamp((time-p.last)/5,0,1))
    p.r=2+p.wide
    p.top=p.foot+Math.min(3+4.5*(time-p.born),10*p.wide)
    this.column(p,p.foot+2.4)
  }
  liftCloud(p,time){
    const age=time-p.last,life=6+p.wide*.6
    p.reach=p.far*Math.min(1,2.5*(1-age/life))
    p.r=p.wide*(1+.04*age)
    p.top=p.foot+p.wide*1.3+2.2*age
    this.column(p,p.foot+1)
  }
  // Smoke from a facade rises in front of it, not through the rooms above.
  column(p,low){
    let {x,z}=p
    const towers=this.crowd.blocks.get(cell(x,z))?.towers
    if(towers)for(const b of towers){
      const dx=x-b.x,dz=z-b.z,ox=b.w*.5+1-Math.abs(dx),oz=b.d*.5+1-Math.abs(dz)
      if(!b.rows.length||ox<=0||oz<=0||low>b.top+1)continue
      if(ox<oz)x+=(Math.sign(dx)||1)*(ox+1.5)
      else z+=(Math.sign(dz)||1)*(oz+1.5)
    }
    p.add(x,low,z)
    p.add(x,(low+p.top)*.5,z)
    p.add(x,p.top,z)
  }

  sees(p,x,y,z){
    const {spots}=p,{blocks}=this.crowd
    for(let i=0;i<p.count*3;i+=3){
      if(!clearLine(blocks,x,y,z,spots[i],spots[i+1],spots[i+2]))continue
      this.at.set(p.x,spots[i+1],p.z)
      return true
    }
    return false
  }
  // The nearest plume in sight of this place, or null.
  visible(x,y,z,share=1){
    let best=null,nearest=Infinity
    for(const p of this.plumes){
      const d2=sq(p.x-x,p.z-z),reach=p.reach*this.clarity*share
      if(d2>=nearest||d2>=reach*reach||!this.sees(p,x,y,z))continue
      nearest=d2
      best=p
    }
    return best
  }
  // The same through a windscreen, looking along (fx,fz).
  ahead(x,y,z,fx,fz,range){
    let best=null,nearest=range*range
    for(const p of this.plumes){
      const dx=p.x-x,dz=p.z-z,d2=sq(dx,dz),along=dx*fx+dz*fz,reach=p.reach*this.clarity
      if(d2>=nearest||d2>=reach*reach||along<=0||along*along<.3*d2||!this.sees(p,x,y,z))continue
      nearest=d2
      best=p
    }
    return best
  }
  // From 0 at a corner without any smoke in sight to 1 right beside it.
  exposure(node){
    const {time}=this.crowd
    if(!this.plumes.length)return 0
    if(node.smokeAt>time)return node.smoke
    node.smokeAt=time+STALE
    const {x,y,z}=node.p,p=this.visible(x,y+EYES,z,1.2)
    return node.smoke=p?1-.6*Math.sqrt(sq(p.x-x,p.z-z))/FAR:0
  }
  // How well a corner serves somebody who runs from this plume.
  refuge(node,p,x,z){
    return Math.sqrt(sq(node.p.x-x,node.p.z-z))-.35*Math.sqrt(sq(node.p.x-p.x,node.p.z-p.z))-34*this.exposure(node)
  }
  // Extra cost of strolling from one corner to the next.
  toll(from,to){
    const there=this.exposure(to)
    return there&&(there>this.exposure(from)?4+there:1+there)
  }

  look(a,time){
    if(a.role!=='civilian'||a.dead||a.indoor||a.airborne||a.heardAt>0||a.down>0||a.partner)return
    const {x,y,z}=a.p,plume=this.visible(x,y+EYES,z)
    if(!plume)return
    if(a.panic>0)this.remind(a,plume,time)
    else this.notice(a,plume)
  }
  // First they turn their head, then they start, then they run. Whoever has
  // the smoke behind them finds out later.
  notice(a,{x,z}){
    const dx=x-a.p.x,dz=z-a.p.z,d=Math.sqrt(sq(dx,dz)),t=a.trait
    let wait=.15+.9*d/FAR+.5*t
    if(dx*a.face.x+dz*a.face.z<-.17*d)wait+=.5+1.3*(t*7%1)
    a.sight=true
    a.fled=0
    this.crowd.warn(a,this.at,wait,false)
  }
  // As long as it is in sight nobody calms down, films it or runs towards it.
  remind(a,{x,z,mark},time){
    if(a.act){
      if(a.act===MOOD.FILMING)a.wait=Math.min(a.wait,.6+a.trait)
      return
    }
    a.panic=Math.max(a.panic,KEEP)
    if(sq(a.threat.x-a.p.x,a.threat.z-a.p.z)>30**2)a.threat.copy(this.at)
    // Between two plumes the nearer one changes on the way. So they turn back
    // from each of them once, and after that the next corner decides.
    if(!a.from||a.crossing||a.exit||a.spot||a.strip||time<a.turned||a.fled&mark)return
    if(this.refuge(a.from,a.p,x,z)<this.refuge(a.dest,a.p,x,z)+8)return
    a.turned=time+TURN
    a.fled|=mark
    ;[a.from,a.dest]=[a.dest,a.from]
  }
}
