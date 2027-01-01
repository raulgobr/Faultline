import {F,Mesh,Model,TAU,vertex} from './docks-parts.mjs'

// The stone of Greyrock Quarry: slabs of the face, boulders, what a blast leaves,
// cones of gravel and the berms along the haul roads. All of it is broken rock,
// but its corners are shared, which keeps the file small. The finish ROCK takes the
// colour of the part, so a few shapes make a whole hillside.
const random=seed=>()=>{
  seed=Math.imul(seed,1664525)+1013904223>>>0
  return seed/4294967296
}
const cross=(a,b,c)=>{
  const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]]
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1
  return n.map(x=>x/l)
}
// One flat triangle that looks away from `inside`, or towards `out`.
function facet(m,a,b,c,out){
  let n=cross(a,b,c)
  if(n[0]*out[0]+n[1]*out[1]+n[2]*out[2]<0)n=n.map(x=>-x)
  m.tri(vertex(a,n,a[0],a[1]),vertex(b,n,b[0],b[1]),vertex(c,n,c[0],c[1]))
}
// Facets that meet at a blunt angle share their corners, the others keep an edge.
const BLUNT=.8,key=v=>v[0].toFixed(3)+' '+v[1].toFixed(3)+' '+v[2].toFixed(3)
function shared(mesh){
  const places=new Map(),mine=mesh.v.map(v=>{
    const at=key(v),list=places.get(at)??[],n=[v[3],v[4],v[5]]
    places.set(at,list)
    let c=list.find(c=>(c.n[0]*n[0]+c.n[1]*n[1]+c.n[2]*n[2])/Math.hypot(...c.n)>BLUNT)
    if(c)for(let i=0;i<3;i++)c.n[i]+=n[i]
    else list.push(c={n,v})
    return c
  })
  for(const list of places.values())for(const c of list){
    const l=Math.hypot(...c.n)||1
    c.corner=vertex(c.v,c.n.map(x=>x/l),c.v[0],c.v[1])
  }
  return new Mesh(mine.map(c=>c.corner))
}
const rocky=(fine,mesh,finish=F.ROCK)=>new Model(fine).put(finish,shared(mesh))
const four=(m,a,b,c,d,out)=>{facet(m,a,b,c,out);facet(m,a,c,d,out)}
const cuts=(rng,n,wild=.5)=>Array.from({length:n+1},(_,i)=>i===0||i===n?i/n:(i+(rng()-.5)*wild)/n)

// A slab of the face, `w` wide and `h` high, its foot at y=0 and its front at z=0.
// Joints cut it into blocks, some of them have come out. Its back is flat.
export const SLAB={w:8.4,h:10,d:5}
function slab(seed,fine){
  const {w,h,d}=SLAB,rng=random(seed),columns=cuts(rng,5,.7),rows=cuts(rng,6,.75),m=new Mesh()
  const block=columns.map(()=>rows.map(()=>({out:(rng()-.5)*.95-(rng()<.16?.55:0),u:(rng()-.5)*.6,v:(rng()-.5)*.5,k:rng()})))
  const lean=(rng()-.5)*.6,wave=rng()*TAU,dip=(rng()-.5)*.24
  const grain=(x,y)=>Math.sin(x*3.1+wave)*Math.sin(y*2.3+wave*2)*.5+Math.sin(x*7.3+y*5.1+wave)*.3
  const inner=fine?[.04,.36,.67,.96]:[.05,.95],us=[],vs=[]
  for(let i=0;i<5;i++)for(const t of inner)us.push([i,t])
  for(let j=0;j<6;j++)for(const t of inner)vs.push([j,t])
  const at=([i,s],[j,t])=>{
    const b=block[i][j],x=(columns[i]+(columns[i+1]-columns[i])*s-.5)*w,y=(rows[j]+(rows[j+1]-rows[j])*t)*h
    const edge=fine?Math.min(1,Math.min(s,1-s)*3)*Math.min(1,Math.min(t,1-t)*3):1
    // No joint is straight: beds dip to one side and clefts wander on their way up.
    const inside=Math.sin(Math.PI*y/h),rim=Math.sin(Math.PI*(x/w+.5))
    return [x+lean*(y/h-.5)*2.6+(.5*Math.sin(y*.62+wave)+.24*Math.sin(y*1.7+x*.8+wave*2))*(.35+.65*rim)+(fine?grain(y,x)*.07:0),
      Math.max(0,y+(dip*x+.42*Math.sin(x*.7+wave)+.2*Math.sin(x*1.9+y*.6+wave*3))*inside),
      -.62+b.out+b.u*(s-.5)*2+b.v*(t-.5)*2+(.5-y/h)*1.1+.35*Math.sin(x*.5+y*.4+wave)+(fine?grain(x,y)*.16-(1-edge)*.11:0)]
  }
  const front=us.map(u=>vs.map(v=>at(u,v)))
  for(let i=0;i<us.length-1;i++)for(let j=0;j<vs.length-1;j++)four(m,front[i][j],front[i+1][j],front[i+1][j+1],front[i][j+1],[0,0,1])
  // Its top steps back in ledges with loose stones on them, sides and back are joints.
  const n=us.length-1,k=vs.length-1,ledge=(x,t)=>h-.12+(fine?.22:.12)*Math.sin(x*2.1+wave+t*5)*t-.25*t*(rng()*.4+.2)
  const deep=fine?4:2,crest=us.map((_,i)=>[front[i][k],...Array.from({length:deep},(_,q)=>{
    const t=(q+1)/deep,[x,,z]=front[i][k]
    return [x+(i&&i<n?(rng()-.5)*.3:0),ledge(x,t),z+(-d-z)*t]
  })])
  for(let i=0;i<n;i++)for(let q=0;q<deep;q++)four(m,crest[i][q],crest[i+1][q],crest[i+1][q+1],crest[i][q+1],[0,1,0])
  for(const [i,s] of [[0,-1],[n,1]])for(let j=0;j<k;j++){
    const a=front[i][j],b=front[i][j+1],back=p=>[p[0]+s*(fine?.12*Math.sin(p[1]*2+wave):0),p[1],-d]
    four(m,a,b,j===k-1?crest[i][deep]:back(b),back(a),[s,0,0])
  }
  four(m,[-w/2,0,-d],[w/2,0,-d],[w/2,h-.3,-d],[-w/2,h-.3,-d],[0,0,-1])
  four(m,[-w/2,0,-d],[w/2,0,-d],[w/2,0,front[n][0][2]],[-w/2,0,front[0][0][2]],[0,-1,0])
  return m
}
const stone=(seed)=>fine=>rocky(fine,slab(seed,fine))
export const qrFaceA=stone(4711),qrFaceB=stone(90210),qrFaceC=stone(3303),qrFaceD=stone(7177)

// A lump of rock around the origin, one metre across: a ball cut by planes.
function lump(rng,[w,h,d],fine,[x,y,z]=[0,0,0],planes=11){
  const cut=Array.from({length:planes},()=>{
    const a=rng()*TAU,b=Math.acos(rng()*2-1),n=[Math.sin(b)*Math.cos(a),Math.cos(b),Math.sin(b)*Math.sin(a)]
    return [...n,.33+rng()*.16]
  })
  const reach=n=>{
    let r=.58
    for(const [a,b,c,at] of cut){const k=n[0]*a+n[1]*b+n[2]*c;if(k>.05)r=Math.min(r,at/k)}
    return r
  }
  const nu=fine?12:6,nv=fine?7:4,m=new Mesh(),at=(i,j)=>{
    const u=i/nu*TAU,v=j/nv*Math.PI,n=[Math.sin(v)*Math.cos(u),Math.cos(v),Math.sin(v)*Math.sin(u)],r=reach(n)
    return [x+n[0]*r*w,y+n[1]*r*h,z+n[2]*r*d]
  }
  const grid=Array.from({length:nu+1},(_,i)=>Array.from({length:nv+1},(_,j)=>at(i%nu,j)))
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
    const p=grid[i][j],out=[p[0]+grid[i+1][j+1][0]-2*x,p[1]+grid[i+1][j+1][1]-2*y,p[2]+grid[i+1][j+1][2]-2*z]
    if(j)facet(m,grid[i][j],grid[i+1][j],grid[i+1][j+1],out)
    if(j<nv-1)facet(m,grid[i][j],grid[i+1][j+1],grid[i][j+1],out)
  }
  return m
}
const boulder=seed=>fine=>rocky(fine,lump(random(seed),[1,.82,.9],fine))
export const qrBoulderA=boulder(12),qrBoulderB=boulder(77),qrBoulderC=boulder(501)

// A mound of `high` metres on an oval of w by d, with stones that stick out of it.
function mound({seed,w,d,high,nu,nv,rough,stones=0,size=[.8,2],top=.12,steep=1,finish=F.ROCK}){
  return fine=>{
    const rng=random(seed),m=new Mesh(),n=fine?nu:Math.max(8,nu>>1),k=fine?nv:Math.max(3,nv>>1)
    const bump=Array.from({length:nu+1},()=>Array.from({length:nv+1},()=>rng()-.5))
    const level=t=>t<top?1-.12*t/top:.88*(1-(t-top)/(1-top))**steep
    const at=(i,j)=>{
      const u=i/n*TAU,t=j/k,b=bump[Math.round(i/n*nu)%nu][Math.round(t*nv)],r=t*(1+b*.16*(j<k?1:.6))
      return [Math.cos(u)*r*w/2,Math.max(j<k?.02:-.1,level(t)*high+(j&&j<k?b*rough:0)),Math.sin(u)*r*d/2]
    }
    const grid=Array.from({length:n+1},(_,i)=>Array.from({length:k+1},(_,j)=>at(i%n,j)))
    for(let i=0;i<n;i++)for(let j=0;j<k;j++){
      if(j)facet(m,grid[i][j],grid[i+1][j],grid[i+1][j+1],[0,1,0])
      facet(m,grid[i][j],grid[i+1][j+1],grid[i][j+1],[0,1,0])
    }
    for(let i=0;i<(fine?stones:stones*.6);i++){
      const u=rng()*TAU,t=Math.sqrt(rng())*.98,s=size[0]+(size[1]-size[0])*rng()**2,y=level(t)*high
      m.add(lump(rng,[s,s*.8,s*.95],fine&&s>1.1,[Math.cos(u)*t*w/2,y+s*.06,Math.sin(u)*t*d/2],8))
    }
    return rocky(fine,m,finish)
  }
}
// What a blast leaves in front of the face, gravel cones, and a berm of 8 metres.
export const qrMuck=mound({seed:31,w:16,d:10,high:3.6,nu:26,nv:8,rough:1.1,stones:40,size:[.6,2]})
export const qrMuckB=mound({seed:67,w:16,d:10,high:3,nu:26,nv:8,rough:1.2,stones:36,size:[.6,2.4]})
export const qrCone=mound({seed:5,w:20,d:20,high:6.9,nu:40,nv:10,rough:.16,top:.04,steep:1.03,finish:F.GRAVEL})
export const qrBerm=fine=>{
  const rng=random(83),m=new Mesh(),nu=fine?14:5,nv=fine?6:4,long=8,wide=3,high=1.25
  const at=(i,j)=>{
    // Lower at both ends, so that a row of them is uneven and a single one is closed.
    const s=j/nv*2-1,end=i===0||i===nu,b=end?0:rng()-.5,tall=end?.34:i===1||i===nu-1?.8:1
    return [(i/nu-.5)*long,Math.max(-.08,(1-Math.abs(s)**1.5)*high*tall+b*.24*(j&&j<nv?1:0)),s*wide/2*(1+b*.14)*(end?.7:1)]
  }
  const grid=Array.from({length:nu+1},(_,i)=>Array.from({length:nv+1},(_,j)=>at(i,j)))
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++)four(m,grid[i][j],grid[i+1][j],grid[i+1][j+1],grid[i][j+1],[0,1,0])
  for(const i of [0,nu])for(let j=1;j<nv;j++)facet(m,grid[i][0],grid[i][j],grid[i][j+1],[i?1:-1,0,0])
  // Stones sit on the slope and not above it.
  for(let i=0;i<(fine?11:4);i++){
    const s=.35+rng()*.5,z=(rng()-.5)*2.2
    m.add(lump(rng,[s,s*.8,s],false,[(rng()-.5)*6.4,(1-Math.abs(z/wide*2)**1.5)*high*.9-.06,z],7))
  }
  return rocky(fine,m,F.GRAVEL)
}
// Stones on a belt: a run of three metres that is drawn again and again behind itself.
export const qrStones=fine=>{
  const rng=random(19),m=new Mesh(),n=fine?16:7
  for(let i=0;i<n;i++){const s=.16+rng()*.2;m.add(lump(rng,[s,s*.8,s*1.1],false,[(rng()-.5)*.5,.07+rng()*.05,((i+rng()*.8)/n-.5)*3],7))}
  return rocky(fine,m)
}
