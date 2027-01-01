import {vec} from './common.js'
import {Obstacles} from './crowd-solids.js'

// The insides of the large terminal, for people on foot: the hall at street level, the
// floors above it, the piers with the gates and the stairs between them. All of it is
// read from the structures of the district. A member called deck… is a floor, one
// called flight1 a stair, and what has doors… is a bay of the hall. Lines run through
// the doors and along the hall, and a corner lies wherever two of them meet and nothing
// stands. So whatever is built in there, the walks lead around it.
//
// The corners up there have the height of their floor. Somebody on the way from one to
// another is at the height between the two, see deckLevel().
const HIGH=2                       // metres: higher corners are not on the street
const DOORS=[-6.5,0,6.5]           // from the middle of a bay
const ROWS=[-19,-14.5,-10,-5,0,5,10,14.5,19.5,24.5]
const PIERS=[-9.2,-3.05,3.05,9.2],STEP=6.33
const WIDE=.42,REACH=10.5          // half a person, and the longest way between two corners
const EDGE=.9                      // from the edge of a floor
const SIDE=1,RAIL=.3               // metres that somebody up there and on the stairs may leave the line
// The old terminal has one hall at the height of the street. Its columns run through its
// three doors and between the desks, and `step` is the line on which one is outside.
const OLD={airport:{xs:[31,41,50,56,62,71,81],zs:[583,593.4,601],doors:[31,56,81],step:578.9,street:570.74}}

const place=vec(),along=vec()
const flat=(a,b)=>Math.hypot(a.p.x-b.p.x,a.p.z-b.p.z)

export class Halls{
  constructor(walks,d,city){
    this.walks=walks
    this.d=d
    this.floors=[]
    this.stairs=[]
    this.bays=[]
    this.piers=[]
    for(const [of,s] of city.structures.entries())if(s.area===d.area.id&&s.members?.some(m=>m.id.startsWith('deck')))this.read(s,of)
    if(OLD[d.area.id])this.oldHall(OLD[d.area.id])
    if(!this.floors.length)return
    const xs=this.floors.flatMap(f=>[f.x0,f.x1]),zs=this.floors.flatMap(f=>[f.z0,f.z1])
    this.box={x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)}
    this.level=this.floors[0].y
    this.solids=new Obstacles(city,{base:this.level,box:this.box})
    this.build()
  }
  read(s,of){
    const {x,y=0,z,members}=s,bay=members.some(m=>m.id==='doors')
    ;(bay?this.bays:this.piers).push(s)
    for(const m of members){
      const [slab]=m.hulls??[]
      if(!slab)continue
      if(m.id.startsWith('deck'))this.floors.push({x0:x+slab.p.x-slab.s.x*.5,x1:x+slab.p.x+slab.s.x*.5,z0:z+slab.p.z-slab.s.z*.5,z1:z+slab.p.z+slab.s.z*.5,
        y:y+slab.p.y+slab.s.y*.5,of,id:m.id,member:null})
      else if(m.id==='flight1'||m.id==='stair'){
        along.set(0,0,slab.s.z*.5).applyQuaternion(slab.q)
        const up=Math.sign(along.y)||1
        this.stairs.push({x:x+slab.p.x,z:z+slab.p.z,run:Math.abs(along.z),up:up*Math.sign(along.z),of,id:m.id,member:null,foot:null,top:null})
      }
    }
  }
  floorAt(x,z,edge=EDGE){
    return this.floors.find(f=>x>f.x0+.01&&x<f.x1-.01&&z>f.z0+.01&&z<f.z1-.01&&
      [[-edge,0],[edge,0],[0,-edge],[0,edge]].every(([i,j])=>this.floors.some(g=>x+i>=g.x0-.02&&x+i<=g.x1+.02&&z+j>=g.z0-.02&&z+j<=g.z1+.02)))??null
  }
  node(x,z,floor){
    const {walks,d}=this
    if(!floor)return walks.free(x,z)?walks.add(d,x,z):null
    if(this.solids.blocked(x,z,x,z,WIDE))return null
    const n=walks.make(d,x,z)
    n.p.y=floor.y
    n.deck=floor
    d.nodes.push(n)
    return n
  }
  link(a,b){
    if(!a||!b||flat(a,b)>REACH)return
    const solids=a.deck?this.solids:this.walks.solids
    if(!solids.blocked(a.p.x,a.p.z,b.p.x,b.p.z,WIDE))this.walks.join(a,b)
  }
  // Corners on the lines xs and zs, each joined to the next one in both directions.
  grid(xs,zs,at){
    const rows=xs.map(x=>zs.map(z=>at(x,z)))
    for(let i=0;i<xs.length;i++)for(let j=0;j<zs.length;j++){
      this.link(rows[i][j],rows[i][j+1])
      this.link(rows[i][j],rows[i+1]?.[j])
    }
    return rows.flat().filter(Boolean)
  }
  oldHall({xs,zs,doors,step,street}){
    const {walks,d}=this,inner=this.grid(xs,zs,(x,z)=>this.node(x,z,null))
    for(const x of doors){
      const first=inner.find(n=>n.p.x===x&&n.p.z===zs[0]),out=first&&walks.add(d,x,step),curb=out&&walks.joint(x,street)
      if(!curb)continue
      this.link(first,out)
      if(!walks.solids.blocked(x,step,curb.p.x,curb.p.z,WIDE))walks.join(out,curb)
    }
  }
  build(){
    const {bays,piers}=this,line=bays[0]?.z??0,xs=bays.flatMap(s=>DOORS.map(v=>s.x+v)).sort((a,b)=>a-b),zs=ROWS.map(v=>line+v)
    const low=this.grid(xs,zs,(x,z)=>this.node(x,z,null))
    const high=this.grid(xs,zs,(x,z)=>{
      const f=this.floorAt(x,z)
      return f&&this.node(x,z,f)
    })
    for(const s of new Set(piers.map(s=>s.x))){
      const own=this.floors.filter(f=>f.x0<s&&f.x1>s&&piers.some(p=>p.x===s&&f.z1<=p.z+60&&f.z0>=p.z-60)&&f.z0>line+20)
      const z0=Math.min(...own.map(f=>f.z0)),z1=Math.max(...own.map(f=>f.z1)),rows=[]
      for(let z=z0+STEP*.5;z<z1-1;z+=STEP)rows.push(z)
      const pier=this.grid(PIERS.map(v=>s+v),rows,(x,z)=>{
        const f=this.floorAt(x,z)
        return f&&this.node(x,z,f)
      })
      this.bridge(pier,high)
    }
    this.climb(low,high)
    this.doors(low,line)
  }
  // From the piers through the portal into the hall.
  bridge(pier,hall){
    const front=Math.min(...pier.map(n=>n.p.z))
    for(const a of pier)if(a.p.z<front+.1){
      const b=closest(hall,a)
      if(b&&flat(a,b)<16&&!this.solids.blocked(a.p.x,a.p.z,b.p.x,b.p.z,WIDE))this.walks.join(a,b)
    }
  }
  climb(low,high){
    for(const s of this.stairs){
      const {x,z,run,up}=s,foot=this.walks.make(this.d,x,z-up*run),top=this.walks.make(this.d,x,z+up*run)
      const a=closest(low,foot),b=closest(high,top)
      if(!a||!b)continue
      top.p.y=b.p.y
      top.deck=b.deck
      this.d.nodes.push(foot,top)
      this.walks.join(foot,top)
      this.walks.join(a,foot)
      this.walks.join(top,b)
      s.foot=foot
      s.top=top
      foot.stair=top.stair=s
    }
  }
  // A flight that has come down leads nowhere any more.
  mend(structures){
    for(const s of this.stairs)if(s.foot&&!standing(s,structures)){
      for(const [n,m] of [[s.foot,s.top],[s.top,s.foot]]){
        n.links=n.links.filter(o=>o!==m)
        if(n.open)n.open=n.open.filter(o=>o!==m)
      }
      s.foot=s.top=null
    }
  }
  // Out through the doors to the pavement in front of the hall.
  doors(low,line){
    const {walks,d}=this,front=low.filter(n=>n.p.z<line+ROWS[0]+.1)
    let last=null
    for(const n of front){
      if(walks.solids.blocked(n.p.x,n.p.z,n.p.x,line-26.5,WIDE))continue
      const out=walks.add(d,n.p.x,line-26.5)
      if(!out)continue
      walks.join(n,out)
      if(last&&flat(last,out)<30)this.link(last,out)
      last=out
      const curb=walks.joint(n.p.x,line-33.26)
      if(curb&&!walks.solids.blocked(out.p.x,out.p.z,curb.p.x,curb.p.z,WIDE))walks.join(out,curb)
    }
    // The square that somebody else has marked in here belongs to the hall.
    for(const n of d.nodes)if(n.rest&&n.p.z>line-22&&n.p.z<line+28)this.link(n,closest(low,n))
  }
}
function closest(list,n){
  let best=null,least=Infinity
  for(const m of list){
    const d=flat(m,n)
    if(m!==n&&d<least){least=d;best=m}
  }
  return best
}

// Is the floor or the flight of stairs still there?
const standing=(slab,structures)=>{
  if(!slab||!structures)return true
  slab.member??=structures.list[slab.of]?.members.find(m=>m.id===slab.id)??null
  return slab.member?.standing!==false
}
// Somebody between the foot and the top of one flight of stairs.
export const onStairs=({from,dest})=>dest!==null&&from!==null&&!!dest.stair&&dest.stair===from.stair
// Does their way lead over a floor up there?
const onDeck=a=>a.dest!==null&&(!!a.dest.deck||a.from!==null&&!!a.from.deck)
export const upstairs=a=>a.p.y>.7&&onDeck(a)
// The height of the floor or the stair under somebody up there, or -1 for all the
// others. If the floor has gone they fall.
export function deckLevel(crowd,a){
  const stairs=onStairs(a)
  if(!stairs&&(!onDeck(a)||a.p.y<=.7))return -1
  const {p,dest,from}=a,{structures}=crowd.arena
  const holds=stairs?standing(dest.stair,structures):standing(dest.deck,structures)||from&&from.deck&&standing(from.deck,structures)&&flat(a,from)<flat(a,dest)
  if(!holds){
    if(p.y<1.2)return -1
    a.airborne=true
    return p.y
  }
  if(from===null||from.p.y===dest.p.y)return Math.abs(p.y-dest.p.y)<3?dest.p.y:-1
  const x=dest.p.x-from.p.x,z=dest.p.z-from.p.z,t=((p.x-from.p.x)*x+(p.z-from.p.z)*z)/(x*x+z*z||1)
  return from.p.y+(dest.p.y-from.p.y)*Math.min(1,Math.max(0,t))
}
// The highest floor of a hall under a place in the air, or 0.
export function deckBelow(crowd,{x,y,z}){
  let best=0
  if(y>HIGH)for(const f of crowd.decks)
    if(f.y>best&&f.y<y+.6&&x>f.x0&&x<f.x1&&z>f.z0&&z<f.z1&&standing(f,crowd.arena.structures))best=f.y
  return best
}
// Nobody up there walks through the glass or over the edge: they stay near the line
// between their two corners.
export function keepOnDeck(a){
  const {p,dest,from}=a
  if(from===null||a.spot!==null||a.act)return
  const x=dest.p.x-from.p.x,z=dest.p.z-from.p.z,l=Math.sqrt(x*x+z*z)
  if(l<.01)return
  place.set(p.x-from.p.x,0,p.z-from.p.z)
  const off=(place.x*z-place.z*x)/l,over=Math.abs(off)-(onStairs(a)?RAIL:SIDE)
  if(over<=0)return
  const k=Math.sign(off)*over/l
  p.x-=z*k
  p.z+=x*k
}
