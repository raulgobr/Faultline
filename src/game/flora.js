import {vec,rot,part,seeded,clamp,TAU,UP,MAT as M} from './common.js'

// Trees. Every species is grown once: a trunk, limbs and one twig for each leaf
// cluster. The result is baked into a wood mesh and a crown mesh at three
// distances, so a whole tree costs two instances however many leaves it carries.
// All three crowns come from the same clusters and keep one outline and colour.

// public/art/canopy.webp has one row for each species. Columns 0 and 1 are single
// twigs, 2 is a dense spray and 3 is a shaded bough. A mirrored sprite therefore
// always lands on another sprite of the same species.
const COLS=4,ROWS=6,INSET=.006
export function twigUV(row,col,u,v){
  return [(col+INSET+(1-2*INSET)*u)/COLS,1-(row+1-INSET-(1-2*INSET)*v)/ROWS]
}

const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
const dome=(t,peak,power)=>Math.pow(Math.sin(Math.PI*Math.pow(t,peak)),power)
// Lengths are metres for a tree of scale 1. `profile` gives the crown radius over
// its height. `leader` is the share of the crown reached by a central stem.
// The sprites carry the leaf colour. A tint is a pale filter over them, one for each tree.
export const species={
  plane:{row:0,top:11.2,base:3.35,radius:3.3,girth:.43,limbs:6,leader:.34,clusters:118,leaf:1.30,droop:.05,
    profile:t=>dome(t,.70,.60),bark:0xa89d89,tints:[0x687669,0x768069,0x5f7066,0x94824f]},
  locust:{row:1,top:10.1,base:3.25,radius:3.25,girth:.31,limbs:7,leader:.22,clusters:104,leaf:1.26,droop:.10,
    profile:t=>(.40+.60*ease(t/.62))*Math.sqrt(1-Math.pow(t,5)),bark:0x74695c,tints:[0x758068,0x838564,0x968c5a]},
  oak:{row:2,top:11.4,base:3.1,radius:3.05,girth:.38,limbs:11,leader:.93,clusters:124,leaf:1.22,droop:.16,
    profile:t=>Math.pow(1-t,.68)*(.66+.34*ease(t/.14)),bark:0x6c645b,tints:[0x5e6d5f,0x667663,0x72775c,0xa0764c]},
  ginkgo:{row:3,top:10.8,base:3.2,radius:2.35,girth:.29,limbs:10,leader:.9,clusters:104,leaf:1.12,droop:.03,
    profile:t=>(.62+.38*Math.sin(t*8.4+.9)**2)*Math.pow(1-t*t,.55)*(.45+.55*ease(t/.2)),bark:0x81776a,
    tints:[0x7d8266,0x8c8862,0xa79558]},
  pear:{row:4,top:8.1,base:2.75,radius:2.2,girth:.25,limbs:9,leader:.84,clusters:96,leaf:1.04,droop:.02,
    profile:t=>dome(t,.58,.72),bark:0x665c54,tints:[0x5c6e61,0x657766,0x6a7c62]},
  linden:{row:5,top:9.8,base:3.05,radius:2.75,girth:.33,limbs:10,leader:.86,clusters:116,leaf:1.18,droop:.08,
    profile:t=>dome(t,.62,.62),bark:0x6e665d,tints:[0x647565,0x707d66,0x6a7a68]}
}
export const speciesNames=Object.keys(species)

// ---- growth ----
function envelope(kind,rng){
  const {radius,profile}=kind,phase=[rng()*TAU,rng()*TAU,rng()*TAU]
  return (t,a)=>radius*profile(clamp(t,.004,.996))*
    (1+.12*Math.sin(2*a+phase[0]+3*t)+.09*Math.sin(3*a+phase[1]-4*t)+.05*Math.sin(5*a+phase[2]+7*t))
}

// Best of several candidates: an even cover of the outline with no visible rows.
function clusterSites(kind,reach,rng){
  const {top,base,clusters,profile,leaf}=kind,sites=[],height=top-base
  for(let i=0;i<clusters;i++){
    // About a fifth of the clusters stay inside, where they close off the view
    // through the crown and leave the outer ones standing in front of shade.
    const inside=i%5===4
    let best,score=-1
    for(let n=0;n<9;n++){
      let t=rng()
      while(profile(t)<rng()*.96)t=rng()
      const a=rng()*TAU,depth=inside?.25+.42*rng():.86+.14*rng()
      const r=Math.max(.06,reach(t,a)*depth-(inside?0:leaf*.36))
      const p=vec(Math.sin(a)*r,base+t*height,Math.cos(a)*r)
      let gap=9
      for(const s of sites)gap=Math.min(gap,p.distanceToSquared(s.p))
      if(gap>score){score=gap;best={p,t,a,inside}}
    }
    best.size=leaf*(.82+.36*rng())
    sites.push(best)
  }
  return sites
}

function bend(a,b,lift,out,n){
  // Quadratic curve that leaves the parent along the grain, then turns outward.
  const c=a.clone().lerp(b,.45),pts=[]
  c.y+=lift
  c.x+=out.x
  c.z+=out.z
  for(let i=0;i<=n;i++){
    const u=i/n
    pts.push(a.clone().multiplyScalar((1-u)*(1-u)).addScaledVector(c,2*u*(1-u)).addScaledVector(b,u*u))
  }
  return pts
}

function skeleton(kind,reach,sites,rng){
  const {top,base,girth,limbs,leader,droop}=kind,height=top-base
  const crest=base+leader*height,lean=vec((rng()-.5)*.34,0,(rng()-.5)*.34)
  const stem=[]
  for(let i=0;i<=8;i++){
    const u=i/8,y=-.12+(crest+.12)*u,k=u*u
    stem.push(vec(lean.x*k+.055*Math.sin(u*7+rng()),y,lean.z*k+.055*Math.cos(u*6+rng())))
  }
  const width=y=>girth*.5*(1+.55*Math.exp(-Math.max(0,y)*4.2))*(y<base?1-.16*y/base:
    .84*Math.pow(Math.max(.02,1-(y-base)/(crest-base+.7)),.8))
  const branches=[{pts:stem,r:stem.map(p=>Math.max(.014,width(p.y))),order:0}]
  const turn=rng()*TAU
  for(let i=0;i<limbs;i++){
    const u=(i+.5)/limbs,a=turn+i*2.39996+(rng()-.5)*.5
    // A forked crown sends its limbs up together. A leader sheds them in turn.
    const from=leader>.6?base*.9+u*(crest-base)*.94:base*.93+u*(crest-base)*.8
    const t=leader>.6?clamp((from-base)/height+.10-droop*.7*(1-u),.03,.95):.34+.6*rng()
    const at=stem[Math.min(8,Math.round(8*(from+.12)/(crest+.12)))]
    const r=reach(t,a)*.74,end=vec(Math.sin(a)*r,base+t*height,Math.cos(a)*r)
    const span=end.distanceTo(at),rise=(leader>.6?.05+.12*u:-.10)*span
    const pts=bend(at,end,rise,vec(Math.sin(a)*span*.05,0,Math.cos(a)*span*.05),4)
    const start=Math.min(width(at.y)*.78,.028+span*.026)
    branches.push({pts,r:pts.map((p,k)=>start*(1-.80*k/4)),order:1})
  }
  // Each cluster hangs from the nearest wood below it.
  const nodes=branches.flatMap((b,j)=>b.pts.map(p=>({p,j})).filter(n=>n.p.y>base*.82))
  for(const s of sites){
    let best,cost=Infinity
    for(const n of nodes){
      const d=n.p.distanceTo(s.p),c=d+2.2*Math.max(0,n.p.y-s.p.y+.22*d)
      if(c<cost){cost=c;best=n.p}
    }
    const away=s.p.clone().sub(best)
    const d=away.length()
    s.dir=away.multiplyScalar(1/Math.max(.01,d)).addScaledVector(vec(Math.sin(s.a),.24-droop,Math.cos(s.a)),.8).normalize()
    s.foot=s.p.clone().addScaledVector(s.dir,-s.size*.44)
    if(d>.3)branches.push({pts:bend(best,s.foot,d*.10,vec(),2),r:[.011+.011*d,.009+.006*d,.006],order:2})
  }
  return branches
}

// ---- meshes ----
const side=vec(),over=vec(),along=vec(),point=vec(),normal=vec(),core=vec()
function tube(out,pts,radii,sides){
  const rings=[]
  let length=0
  for(let i=0;i<pts.length;i++){
    along.subVectors(pts[Math.min(i+1,pts.length-1)],pts[Math.max(0,i-1)]).normalize()
    side.crossVectors(along,Math.abs(along.y)>.9?vec(1,0,0):UP).normalize()
    over.crossVectors(side,along)
    if(i)length+=pts[i].distanceTo(pts[i-1])
    const ring=[]
    for(let k=0;k<=sides;k++){
      const a=k/sides*TAU
      normal.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(over,Math.sin(a))
      const p=pts[i].clone().addScaledVector(normal,radii[i])
      ring.push([p.x,p.y,p.z,normal.x,normal.y,normal.z,k/sides,length*.31])
    }
    rings.push(ring)
  }
  for(let i=0;i<rings.length-1;i++)for(let k=0;k<sides;k++){
    const a=rings[i][k],b=rings[i][k+1],c=rings[i+1][k+1],d=rings[i+1][k]
    out.push(...a,...c,...b,...a,...d,...c)
  }
}

// One sprite, stem end first. Its leaves droop toward the rim and the tip. Both
// windings are written: the cull state of the pass then never opens a crown.
function card(out,{foot,dir,size},twist,row,col,steps,shade){
  side.crossVectors(dir,Math.abs(dir.y)>.92?vec(1,0,0):UP).normalize()
  over.crossVectors(side,dir)
  const cs=Math.cos(twist),sn=Math.sin(twist)
  const across=side.clone().multiplyScalar(cs).addScaledVector(over,sn)
  const face=over.clone().multiplyScalar(cs).addScaledVector(side,-sn)
  const grid=[]
  for(let j=0;j<=steps;j++)for(let i=0;i<=1;i++){
    const u=i-.5,v=j/steps
    point.copy(foot).addScaledVector(dir,v*size).addScaledVector(across,u*size)
      .addScaledVector(face,size*(.10*Math.sin(v*Math.PI)-.05))
    point.y-=size*.13*v*v
    shade(point,normal)
    grid.push([point.x,point.y,point.z,normal.x,normal.y,normal.z,...twigUV(row,col,i,v)])
  }
  for(let j=0;j<steps;j++){
    const a=grid[j*2],b=grid[j*2+1],c=grid[j*2+3],d=grid[j*2+2]
    out.push(...a,...b,...c,...a,...c,...d,...a,...c,...b,...a,...d,...c)
  }
}

// Distant crowns reuse a spread-out subset of the same clusters. Larger sprites
// close the gaps and move inward until their tips meet the original outline.
function thinned(sites,count,grow){
  const chosen=[sites[0]]
  while(chosen.length<count){
    let best,score=-1
    for(const s of sites){
      let gap=9e9
      for(const c of chosen)gap=Math.min(gap,s.p.distanceToSquared(c.p))
      if(gap>score){score=gap;best=s}
    }
    chosen.push(best)
  }
  return chosen.map(s=>{
    const size=s.size*grow
    return {...s,size,foot:s.foot.clone().addScaledVector(s.dir,-(size-s.size)*.86)}
  })
}

function crownMesh(kind,sites,level,rng){
  const {row,top,base,radius}=kind,out=[]
  const middle=vec(0,base+(top-base)*.43,0),tall=(top-base)*.5
  const detail=[{cards:3,steps:2},{cards:2,steps:1},{cards:2,steps:1}][level]
  const list=level===0?sites:thinned(sites,level===1?42:19,level===1?1.62:2.2)
  // Normals follow the crown first and the single cluster second. Sunlight then
  // wraps round the whole tree and still picks out each bough.
  const shade=s=>(p,n)=>{
    core.copy(s.foot).addScaledVector(s.dir,-s.size*.2)
    n.subVectors(p,middle)
    n.x/=radius;n.y/=tall;n.z/=radius
    n.normalize().multiplyScalar(s.inside?.5:.62)
    n.addScaledVector(core.subVectors(p,core).normalize(),.5)
    n.y+=s.inside?-.12:.14
    n.normalize()
  }
  for(const [i,s] of list.entries()){
    const turn=rng()*TAU
    for(let k=0;k<detail.cards;k++){
      const col=level===0?(s.inside?2+k%2:k===2?2:(i+k)%2):s.inside?3:2
      card(out,s,turn+k*Math.PI/detail.cards+(rng()-.5)*.35,row,col,detail.steps,shade(s))
    }
  }
  // A few shaded boughs round the stem stop daylight from crossing the centre.
  const fill=[7,5,3][level]
  for(let i=0;i<fill;i++){
    const u=(i+.6)/fill,a=i*2.4,size=radius*(level===2?1.5:1.18)*(1-.35*u)
    const s={dir:vec(Math.sin(a)*.8,.62,Math.cos(a)*.8).normalize(),size,inside:true}
    s.foot=vec(0,base+(top-base)*(.12+.52*u),0).addScaledVector(s.dir,-size*.34)
    card(out,s,rng()*TAU,row,3,1,shade(s))
  }
  return out
}

function woodMesh(branches){
  const out=[]
  for(const {pts,r,order} of branches)tube(out,pts,r,order?order>1?3:5:9)
  return out
}

// Meshes live in a unit box. The three distances share the box of the nearest one.
function bounds(data){
  const lo=vec(Infinity,Infinity,Infinity),hi=vec(-Infinity,-Infinity,-Infinity)
  for(let i=0;i<data.length;i+=8){
    point.set(data[i],data[i+1],data[i+2])
    lo.min(point)
    hi.max(point)
  }
  return {p:lo.clone().lerp(hi,.5),s:hi.sub(lo)}
}
function boxed(data,{p,s}){
  const mesh=new Float32Array(data)
  for(let i=0;i<mesh.length;i+=8){
    mesh[i]=(mesh[i]-p.x)/s.x
    mesh[i+1]=(mesh[i+1]-p.y)/s.y
    mesh[i+2]=(mesh[i+2]-p.z)/s.z
  }
  return mesh
}

let grown
function forest(){
  if(grown)return grown
  grown={shapes:{},kinds:{},levels:new Map()}
  for(const [n,name] of speciesNames.entries()){
    const kind=species[name],rng=seeded(90217+n*6151),reach=envelope(kind,rng)
    const sites=clusterSites(kind,reach,rng),branches=skeleton(kind,reach,sites,rng)
    const wood=woodMesh(branches),crowns=[0,1,2].map(l=>crownMesh(kind,sites,l,rng))
    const Wood=bounds(wood),Crown=bounds(crowns[0])
    grown.kinds[name]={Wood,Crown}
    grown.shapes[name+'Wood']=boxed(wood,Wood)
    // Each crown fills the unit box, so all three meet the same outline.
    for(const [l,mesh] of crowns.entries())grown.shapes[name+'Crown'+l]=boxed(mesh,bounds(mesh))
    grown.levels.set(name+'Crown0',crowns.map((_,l)=>name+'Crown'+l))
  }
  return grown
}
export const floraShapes=()=>forest().shapes
export const crownShape=(shape,level)=>forest().levels.get(shape)?.[level]??shape

// ---- planting ----
// Every tree has always taken 26 numbers from the district stream. Keep that count:
// the position of each later tree, bin and bench depends on it.
const DRAWS=26
export function tree(rng,scale,name){
  const d=Array.from({length:DRAWS},rng)
  name??=speciesNames[Math.floor(d[1]*speciesNames.length)]
  const {bark,tints,girth}=species[name],{Wood,Crown}=forest().kinds[name]
  const q=rot(0,d[0]*TAU),height=scale*(.93+.14*d[3])
  const place=box=>vec(box.p.x*scale,box.p.y*height,box.p.z*scale).applyQuaternion(q)
  const a=place(Wood),b=place(Crown)
  return [
    part(a.x,a.y,a.z,Wood.s.x*scale,Wood.s.y*height,Wood.s.z*scale,bark,M.BARK,q,name+'Wood'),
    // Leaf depth is relative to the width: the leaf pass multiplies the two.
    part(b.x,b.y,b.z,Crown.s.x*scale,Crown.s.y*height,Crown.s.z/Crown.s.x,
      tints[Math.floor(d[10]*tints.length)],M.TREE,q,name+'Crown0',d[13]*1.9)
  ].map((a,i)=>i?a:{...a,girth:girth*scale})
}

// One canvas image of a whole crown, for the software renderer and the ground shade.
export function crownSprite(c,image,size){
  const rng=seeded(1914),w=image.width/COLS,h=image.height/ROWS
  for(let i=0;i<54;i++){
    const a=rng()*TAU,r=Math.sqrt(rng())*.31,s=size*(.27+.1*rng()),dark=i<20
    c.save()
    c.translate(size*(.5+Math.cos(a)*r),size*(.5+Math.sin(a)*r))
    c.rotate((rng()-.5)*2.2)
    c.drawImage(image,(dark?3:2)*w,(4+i%2)*h,w,h,-s*.5,-s*.5,s,s)
    c.restore()
  }
}
