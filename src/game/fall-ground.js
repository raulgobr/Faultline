import {vec,ID,H} from './common.js'
import {pavement} from './crowd-routing.js'
import {keepAshore} from './crowd-streets.js'
import {JOINTS,CHEST,SHOULDER,KNEE,HEAD} from './ragdoll.js'
import {onSofa} from './tenants.js'
import {NATURE} from './world.js'
import {gradient,inCountry} from './terrain-contact.js'

// Everything that one falling body can touch: the ground below each joint, a
// few solids nearby and the vehicles around it. Looking for solids costs a
// query, so it happens a few times a second and sooner for a body in flight.
const BOXES=8,BOX=18,MESHES=3,VEHICLES=3,OTHERS=3
const REACH=1.15,EVERY=.13
// Higher than this, an edge is a wall and no longer a slope.
const LEDGE=.07
// Something covers a joint that is this deep inside. It stays where it is.
const BURIED=.34
const probe={p:vec(),onRubble:false}
const middle={x:0,y:0,z:0},half={x:0,y:0,z:0}
const spot={x:0,y:0,z:0}
const hill={x:0,z:0}
// The steepest ground that a joint rolls down. Anything above stops it like a wall.
const steepest=rise=>Math.max(-1.6,Math.min(1.6,rise))

// Side view of a vehicle from its nose to its tail: the share of its length
// and the height of the metal there. The physics world knows two boxes that
// are as high as the window sill all over, which would stop a body like a wall.
const saloon=[[0,.6],[.06,.76],[.27,.94],[.34,1],[.46,1.44],[.7,1.45],[.84,1.06],[1,.95]]
const tall=[[0,.78],[.05,1.02],[.24,1.12],[.3,1.16],[.41,1.66],[.88,1.67],[1,1.12]]
const short=[[0,.6],[.06,.8],[.22,.97],[.28,1.02],[.43,1.47],[.8,1.47],[1,1]]
const van=[[0,.85],[.08,1.12],[.16,1.24],[.27,2.1],[.33,2.3],[1,2.3]]
const PROFILE={car:saloon,cab:saloon,patrol:saloon,suv:tall,hatch:short,van}
const CLEARANCE={van:.3,suv:.3,tanker:.55,engine:.45,truck:.55,apc:.5,tank:.45}

export class Ground{
  constructor(){
    this.boxes=new Float64Array(BOXES*BOX)
    this.meshes=[]
    this.vehicles=[]
    this.others=[]
    // The nearest wall of a mesh for each joint: a point and its normal.
    this.walls=new Float64Array(JOINTS*6)
    this.wall=new Uint8Array(JOINTS)
    this.reset()
  }
  reset(){
    this.count=this.next=this.turn=0
    this.meshes.length=this.vehicles.length=this.others.length=0
    this.wall.fill(0)
    this.crowd=this.person=null
    this.fresh=false
    this.dug=0
    // Something that moves by itself is shoving the body.
    this.pushed=false
    this.hit=null
  }
  attach(crowd,a){
    this.reset()
    this.crowd=crowd
    this.person=a
    this.fresh=true
    this.dug=crowd.arena.craters?.revision
    return this
  }
  height(x,y,z){return floorAt(this.crowd,this.person.indoor,x,y,z)}
  level(body){
    const {p,o,v,base,radius,slope}=body,field=this.crowd.arena.craters,open=!!field?.list?.length
    // On a hillside they roll and slide down until it is level enough to lie.
    const wild=p[2]<NATURE.bottom&&!this.person.indoor&&inCountry(p[0],p[2])
    body.sloped=wild
    for(let i=0,j=0;i<JOINTS;i++,j+=3){
      const x=p[j],y=p[j+1],z=p[j+2],foot=y-radius[i]
      let level=this.height(x,y,z)
      slope[i*2]=slope[i*2+1]=0
      if(wild){
        if(level>foot-.05){
          gradient(x,z,hill,.3,this.crowd.arena)
          slope[i*2]=steepest(hill.x)
          slope[i*2+1]=steepest(hill.z)
        }
      }else if(level>foot+LEDGE){
        // Beside a kerb or the edge of a floor. Stop there instead of jumping up.
        const before=this.height(o[j],y,o[j+2])
        if(before<level-LEDGE*.7){
          p[j]=o[j];p[j+2]=o[j+2]
          v[j]*=.3;v[j+2]*=.3
          level=before
        }
        if(level>foot+LEDGE)level=foot+Math.min(level-foot,.011)
      }else if(open&&level>foot-.05){
        const gx=field.heightAt(x+.07,z),gz=field.heightAt(x,z+.07),at=field.heightAt(x,z)
        if(at!=null&&gx!=null&&gz!=null){
          slope[i*2]=steepest((gx-at)/.07)
          slope[i*2+1]=steepest((gz-at)/.07)
          body.sloped=true
        }
      }
      base[i]=level
    }
  }
  // Whoever fell here before lies in the way.
  bystanders(body){
    const {others,person,crowd}=this,{p}=body
    others.length=0
    for(const a of crowd.falls.down){
      if(a===person||!a.ragdoll)continue
      const x=a.p.x-p[0],z=a.p.z-p[2]
      if(x*x+z*z>3.2||others.length>=OTHERS)continue
      others.push(a.ragdoll.body)
    }
  }
  // Rest on the trunk and the thighs of somebody else. Only the one who falls
  // gives way, which is enough for two bodies not to share a place.
  across(body,q){
    const s=SHOULDER*3,h=HEAD*3
    this.capsule(body,(q[0]+q[3])*.5,(q[1]+q[4])*.5,(q[2]+q[5])*.5,(q[s]+q[s+3])*.5,(q[s+1]+q[s+4])*.5,(q[s+2]+q[s+5])*.5,.14)
    for(let k=0;k<6;k+=3){
      const n=KNEE*3+k
      this.capsule(body,q[k],q[k+1],q[k+2],q[n],q[n+1],q[n+2],.075)
    }
    this.capsule(body,q[h],q[h+1],q[h+2],q[h],q[h+1],q[h+2],.1)
  }
  capsule(body,ax,ay,az,bx,by,bz,thick){
    const {p,radius}=body
    bx-=ax;by-=ay;bz-=az
    const n=1/(bx*bx+by*by+bz*bz||1)
    for(let i=0,j=0;i<JOINTS;i++,j+=3){
      const x=p[j]-ax,y=p[j+1]-ay,z=p[j+2]-az,r=thick+Math.min(.09,radius[i])
      const t=Math.max(0,Math.min(1,(x*bx+y*by+z*bz)*n)),dx=x-bx*t,dy=y-by*t,dz=z-bz*t,d2=dx*dx+dy*dy+dz*dz
      if(d2>=r*r||d2<1e-8)continue
      const d=Math.sqrt(d2),deep=Math.min(.02,r-d)
      body.touched|=1<<i
      body.rub(j,deep*.5,dx/d,dy/d,dz/d,deep,0,0,0)
    }
  }
  // Once per tick, before the steps.
  look(body,dt,speed){
    const {crowd,person}=this,{physics}=crowd.arena
    this.pushed=false
    this.traffic(body)
    this.next-=dt*(1+speed*.8)
    const dug=crowd.arena.craters?.revision
    if(dug!==this.dug){
      // The street has changed its shape. Forget where its walls were.
      this.dug=dug
      this.next=0
      this.wall.fill(0)
    }
    if(physics?.scene&&this.next<=0){
      this.next=EVERY
      this.gather(body,physics)
    }
    if((this.turn&7)<4)this.bystanders(body)
    this.follow(dt)
    if(this.meshes.length)this.feel(body,speed>4?JOINTS:4)
  }
  gather(body,physics){
    const {p}=body,c=CHEST*3
    this.count=0
    this.meshes.length=0
    const {tenant}=this.person
    if(tenant&&onSofa(tenant))this.sofa(tenant)
    middle.x=(p[0]+p[3]+p[c])/3;middle.y=(p[1]+p[4]+p[c+1])/3;middle.z=(p[2]+p[5]+p[c+2])/3
    half.x=half.z=REACH;half.y=REACH
    // The first look has to know what broke off in this very tick. Later ones
    // come often enough to wait for the next step of the world.
    if(this.fresh){this.fresh=false;physics.sync()}
    gathering=this
    source=physics
    physics.scene.collidersWithAabbIntersectingAabb(middle,half,collect)
    gathering=source=null
    if(!this.meshes.length)this.wall.fill(0)
  }
  keep(c,physics){
    const {crowd}=this,obj=physics.targets.get(c.handle)
    if(!obj||physics.walker.ignored(c)||obj.vehicle&&!obj.wrecked||obj.military||obj===crowd.arena.held)return
    // Nobody falls onto the chair that rolls away from below them.
    if(obj.rubble&&(obj.mass<.02||obj===this.person.tenant?.chair))return
    const e=c.halfExtents?.()
    if(!e){
      // The street inside a crater is a mesh too, but `height` knows it.
      if(obj.kind!=='ground'&&this.meshes.length<MESHES)this.meshes.push(c)
      return
    }
    if(this.count>=BOXES)return
    const {boxes}=this,at=this.count++*BOX,q=c.rotation(),t=c.translation(),b=c.parent()
    const {x,y,z,w}=q
    boxes[at]=t.x;boxes[at+1]=t.y;boxes[at+2]=t.z
    boxes[at+3]=1-2*(y*y+z*z);boxes[at+4]=2*(x*y+w*z);boxes[at+5]=2*(x*z-w*y)
    boxes[at+6]=2*(x*y-w*z);boxes[at+7]=1-2*(x*x+z*z);boxes[at+8]=2*(y*z+w*x)
    boxes[at+9]=2*(x*z+w*y);boxes[at+10]=2*(y*z-w*x);boxes[at+11]=1-2*(x*x+y*y)
    boxes[at+12]=e.x;boxes[at+13]=e.y;boxes[at+14]=e.z
    const v=b&&!b.isFixed()&&!b.isSleeping()?b.linvel():null
    boxes[at+15]=v?v.x:0;boxes[at+16]=v?v.y:0;boxes[at+17]=v?v.z:0
    if(v&&v.x*v.x+v.y*v.y+v.z*v.z>.04){
      this.next=.03
    }
  }
  // For everybody else a sofa is one solid up to its arms. Whoever sat on it has
  // the cushion below them and the back behind them.
  sofa({sofa:{solid:{p,s}},seat,pose:{face:{x,z}}}){
    const y=seat.p.y,on=seat.on-.01,rear=s.z*.5-.09
    this.upright(p.x,y+on*.5,p.z,x,z,s.x*.5,on*.5,s.z*.5)
    this.upright(p.x-x*rear,y+.42,p.z-z*rear,x,z,s.x*.5,.42,.09)
  }
  // An upright box that faces the way (x,z).
  upright(px,py,pz,x,z,hx,hy,hz){
    const {boxes}=this,at=this.count++*BOX
    boxes[at]=px;boxes[at+1]=py;boxes[at+2]=pz
    boxes[at+3]=z;boxes[at+4]=0;boxes[at+5]=-x
    boxes[at+6]=0;boxes[at+7]=1;boxes[at+8]=0
    boxes[at+9]=x;boxes[at+10]=0;boxes[at+11]=z
    boxes[at+12]=hx;boxes[at+13]=hy;boxes[at+14]=hz
    boxes[at+15]=boxes[at+16]=boxes[at+17]=0
  }
  // Loose things keep moving between two looks.
  follow(dt){
    const {boxes,count}=this
    for(let i=0;i<count;i++){
      const at=i*BOX
      for(let k=0;k<3;k++)boxes[at+k]+=boxes[at+15+k]*dt
    }
  }
  // The nearest wall for a few joints at a time. Between two looks each joint
  // treats it as a plane, but only close to the point that was found.
  feel(body,n){
    const {p}=body,{walls,wall,meshes}=this
    for(;n>0;n--){
      const i=this.turn=(this.turn+1)%JOINTS,j=i*3
      spot.x=p[j];spot.y=p[j+1];spot.z=p[j+2]
      let best=.8*.8,found=false
      for(const c of meshes){
        if(!c.isValid())continue
        const hit=c.projectPoint(spot,false)
        if(!hit)continue
        const {x,y,z}=hit.point,dx=spot.x-x,dy=spot.y-y,dz=spot.z-z,d2=dx*dx+dy*dy+dz*dz
        if(d2>=best||d2<1e-8)continue
        best=d2
        found=true
        const d=(hit.isInside?-1:1)/Math.sqrt(d2),k=i*6
        walls[k]=x;walls[k+1]=y;walls[k+2]=z
        walls[k+3]=dx*d;walls[k+4]=dy*d;walls[k+5]=dz*d
      }
      wall[i]=found?1:0
    }
  }
  // Traffic follows its lane outside the solver, so ask the view of the road.
  traffic(body){
    const {crowd,vehicles,person}=this,{road,arena}=crowd,{p}=body,x=p[0],z=p[2]
    vehicles.length=0
    const near=(car,by)=>{
      if(!car||vehicles.length>=VEHICLES||!car.s||car===arena.held)return
      const dx=car.p.x-x,dz=car.p.z-z,r=car.s.z*.5+car.s.x*.5+1.4
      if(dx*dx+dz*dz<r*r&&Math.abs(car.p.y-p[1])<4)vehicles.push(car)
    }
    const slots=road.around(person.p)
    if(slots)for(const i of slots)near(road.cars[i])
    const units=arena.response?.units
    if(units)for(const u of units)if(u.kind!=='helicopter')near(u)
    const parked=arena.response?.parked
    if(parked)for(const u of parked)near(u)
    // Cars of the player are on the road view, what he took from the city is on no list.
    const driven=arena.physics?.driven
    if(driven?.military)near(driven)
  }
  solids(body,last){
    const {count,wall,vehicles}=this
    if(count)for(let i=0;i<JOINTS;i++)for(let n=0;n<count;n++)this.box(body,i,n*BOX)
    if(this.meshes.length)for(let i=0;i<JOINTS;i++)if(wall[i])this.against(body,i)
    if(last)for(const q of this.others)this.across(body,q.p)
    if(vehicles.length&&last)for(const car of vehicles)this.metal(body,car)
  }
  against(body,i){
    const {walls}=this,{p,radius}=body,j=i*3,k=i*6
    const x=p[j]-walls[k],y=p[j+1]-walls[k+1],z=p[j+2]-walls[k+2]
    const nx=walls[k+3],ny=walls[k+4],nz=walls[k+5],d=x*nx+y*ny+z*nz
    const deep=radius[i]-d
    if(deep<=0||deep>BURIED||x*x+y*y+z*z-d*d>.09)return
    body.touched|=1<<i
    body.rub(j,deep*.5,nx,ny,nz,deep,0,0,0)
  }
  box(body,i,at){
    const {boxes:b}=this,{p,radius}=body,j=i*3,r=radius[i]
    const x=p[j]-b[at],y=p[j+1]-b[at+1],z=p[j+2]-b[at+2]
    const u=x*b[at+3]+y*b[at+4]+z*b[at+5],hx=b[at+12]
    if(u>hx+r||u<-hx-r)return
    const v=x*b[at+6]+y*b[at+7]+z*b[at+8],hy=b[at+13]
    if(v>hy+r||v<-hy-r)return
    const w=x*b[at+9]+y*b[at+10]+z*b[at+11],hz=b[at+14]
    if(w>hz+r||w<-hz-r)return
    // The nearest point of the box. From inside, the nearest face counts.
    let gu=u-Math.max(-hx,Math.min(hx,u)),gv=v-Math.max(-hy,Math.min(hy,v)),gw=w-Math.max(-hz,Math.min(hz,w))
    let d=Math.sqrt(gu*gu+gv*gv+gw*gw),deep
    if(d>1e-7){
      deep=r-d
      if(deep<=0)return
      gu/=d;gv/=d;gw/=d
    }else{
      const a=hx-Math.abs(u),c=hy-Math.abs(v),e=hz-Math.abs(w)
      gu=gv=gw=0
      if(c<=a&&c<=e){gv=v<0?-1:1;d=c}
      else if(a<=e){gu=u<0?-1:1;d=a}
      else{gw=w<0?-1:1;d=e}
      if(d>BURIED)return
      deep=d+r
    }
    body.touched|=1<<i
    if(b[at+15]||b[at+16]||b[at+17])this.pushed=true
    body.rub(j,deep*.6,gu*b[at+3]+gv*b[at+6]+gw*b[at+9],gu*b[at+4]+gv*b[at+7]+gw*b[at+10],
      gu*b[at+5]+gv*b[at+8]+gw*b[at+11],Math.min(deep,.06),b[at+15],b[at+16],b[at+17])
  }
  // A vehicle seen from the side is a line from its bonnet over the roof to
  // the boot. Whatever is inside leaves by the shortest way: up, off one end,
  // to the side or down below the chassis.
  metal(body,car){
    const {p,radius}=body,{s}=car,q=car.q??ID
    const line=PROFILE[car.kind],w=s.x*.5,l=s.z*.5
    const X=1-2*(q.y*q.y+q.z*q.z),Xz=2*(q.x*q.z-q.w*q.y),fx=2*(q.x*q.z+q.w*q.y),fz=1-2*(q.x*q.x+q.y*q.y)
    // Guided traffic keeps a number, everything else a vector. Undo the part
    // of this tick that the body has not lived through yet.
    const speed=car.v?0:-(car.velocity||0),vx=car.v?car.v.x:fx*speed,vz=car.v?car.v.z:fz*speed
    const late=body.pending,cx=car.p.x-vx*late,cz=car.p.z-vz*late,ground=car.p.y-s.y*.5
    const sill=ground+(CLEARANCE[car.kind]??.22)
    for(let i=0,j=0;i<JOINTS;i++,j+=3){
      const r=radius[i],x=p[j]-cx,z=p[j+2]-cz,along=x*fx+z*fz
      if(along>l+r||along<-l-r)continue
      const side=x*X+z*Xz
      if(side>w+r||side<-w-r)continue
      const y=p[j+1]
      let top=ground+s.y,rise=0
      if(line){
        const at=(along+l)/(2*l)
        let n=1
        while(n<line.length-1&&line[n][0]<at)n++
        const [a,b]=line[n-1],[c,d]=line[n],t=Math.max(0,Math.min(1,(at-a)/(c-a)))
        top=ground+b+(d-b)*t
        rise=(d-b)/((c-a)*2*l)
      }
      if(y>top+r||y<sill-r)continue
      const n=1/Math.sqrt(1+rise*rise),up=(top+r-y)*n,beside=w+r-Math.abs(side)
      const nose=along+l+r,tail=l+r-along,under=y-sill+r
      const end=Math.min(nose,tail),least=Math.min(up,beside,end,under)
      if(least>BURIED+r)continue
      body.touched|=1<<i
      this.hit=car
      if(vx||vz)this.pushed=true
      if(least===up)body.rub(j,up*.55,-rise*fx*n,n,-rise*fz*n,up,vx,0,vz)
      else if(least===under)body.rub(j,under*.5,0,-1,0,under,vx,0,vz)
      else if(least===end){
        const g=nose<tail?-1:1
        body.rub(j,end*.5,g*fx,0,g*fz,end,vx,0,vz)
      }else{
        const g=side<0?-1:1
        body.rub(j,beside*.35,g*X,0,g*Xz,beside,vx,0,vz)
      }
    }
  }
}
// Height of the street, the rubble or the storey of building `b` below a
// point. A floor only carries what is above it, so a body can fall past the
// edge of a slab.
export function floorAt(crowd,b,x,y,z){
  if(b?.rows.length){
    const i=Math.floor((x-b.x+b.w*.5)/b.dx),j=Math.floor((z-b.z+b.d*.5)/b.dz)
    if(i>=0&&j>=0&&i<b.nx&&j<b.nz){
      for(let f=Math.min(b.rows.length,Math.floor((y+.3-b.base)/H));f>0;f--)
        if(b.rows[f-1].tiles[i*b.nz+j].alive)return b.base+f*H
      return b.base
    }
  }
  if(!crowd.pileBounds?.length)return pavement(x,z,crowd.arena.craters)
  probe.p.x=x;probe.p.z=z
  return crowd.streetLevel(probe)
}
// One callback for the query, instead of a new one for each.
let gathering=null,source=null
const collect=c=>{gathering.keep(c,source);return true}

// The shore stops bodies as it stops everyone else.
const hips={x:0,z:0}
export function ashore(body){
  const {p}=body,x=hips.x=(p[0]+p[3])*.5,z=hips.z=(p[2]+p[5])*.5
  keepAshore(hips,1)
  if(hips.x!==x||hips.z!==z)body.shift(hips.x-x,0,hips.z-z)
}
