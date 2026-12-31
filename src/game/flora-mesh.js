import {vec,TAU,UP,seeded} from './common.js'
import {CORNER} from './model-file.js'
import {FINISH} from './finishes.js'
import {SPRAY} from './flora-grow.js'

// The meshes of one tree: wood with its bark relief, and the crown at four
// distances. All of them come from the same growth, see flora-grow.js.

// public/art/canopy.webp has one row for each species. Columns 0 and 1 are single
// twigs, 2 is a whole branchlet and 3 a bough. Leaves have one size in metres in
// all of them, so a coarser level shows more leaves on a card and never larger ones.
const COLS=4,ROWS=6,INSET=.006
export function twigUV(row,col,u,v){
  return [(col+INSET+(1-2*INSET)*u)/COLS,1-(row+1-INSET-(1-2*INSET)*v)/ROWS]
}

const bits=new DataView(new ArrayBuffer(4))
function half(x){
  bits.setFloat32(0,x)
  const f=bits.getUint32(0),sign=f>>>16&0x8000,e=(f>>>23&255)-112,m=f&0x7fffff
  return e<=0?sign:sign|(e<<10|m>>>13)+(m>>>12&1)
}
const ten=x=>Math.round(Math.max(-1,Math.min(1,x))*511)&1023
// Corners with an index list. Eight numbers a corner: position, normal,
// texture. Beside them the finish and the share of open sky, 0 to 255.
export class Sheet{
  constructor(corners=2048){
    this.v=new Float32Array(corners*8)
    this.more=new Uint8Array(corners*2)
    this.i=new Uint32Array(corners*3)
    this.n=this.m=0
    this.finish=FINISH.OWN
    this.sky=255
  }
  corner(x,y,z,nx,ny,nz,u,v){
    if(this.n*8+8>this.v.length){
      const {v:old,more}=this
      this.v=new Float32Array(old.length*2);this.v.set(old)
      this.more=new Uint8Array(more.length*2);this.more.set(more)
    }
    const o=this.n*8,a=this.v
    a[o]=x;a[o+1]=y;a[o+2]=z;a[o+3]=nx;a[o+4]=ny;a[o+5]=nz;a[o+6]=u;a[o+7]=v
    this.more[this.n*2]=this.finish
    this.more[this.n*2+1]=this.sky
    return this.n++
  }
  tri(a,b,c){
    if(this.m+3>this.i.length){const old=this.i;this.i=new Uint32Array(old.length*2);this.i.set(old)}
    this.i[this.m++]=a;this.i[this.m++]=b;this.i[this.m++]=c
  }
  quad(a,b,c,d){this.tri(a,b,c);this.tri(a,c,d)}
  bounds(){
    const lo=vec(Infinity,Infinity,Infinity),hi=vec(-Infinity,-Infinity,-Infinity),p=vec()
    for(let i=0;i<this.n*8;i+=8){p.set(this.v[i],this.v[i+1],this.v[i+2]);lo.min(p);hi.max(p)}
    return {p:lo.clone().lerp(hi,.5),s:hi.sub(lo)}
  }
  // Moves the mesh into the unit box of the part that draws it.
  fit({p,s}){
    const {v}=this
    for(let i=0;i<this.n*8;i+=8){v[i]=(v[i]-p.x)/s.x;v[i+1]=(v[i+1]-p.y)/s.y;v[i+2]=(v[i+2]-p.z)/s.z}
    return this
  }
  // The same corners as in the files of baked models, see model-file.js.
  packed(){
    const {v,more,n}=this,bytes=new Uint8Array(n*CORNER),out=new DataView(bytes.buffer)
    let range=.5
    for(let i=0;i<n*8;i+=8)range=Math.max(range,Math.abs(v[i]),Math.abs(v[i+1]),Math.abs(v[i+2]))
    range=Math.ceil(range*64)/64
    for(let k=0,i=0,o=0;k<n;k++,i+=8,o+=CORNER){
      out.setInt16(o,v[i]/range*32767,true)
      out.setInt16(o+2,v[i+1]/range*32767,true)
      out.setInt16(o+4,v[i+2]/range*32767,true)
      bytes[o+6]=more[k*2]
      bytes[o+7]=more[k*2+1]
      out.setInt32(o+8,ten(v[i+3])|ten(v[i+4])<<10|ten(v[i+5])<<20,true)
      out.setUint16(o+12,half(v[i+6]),true)
      out.setUint16(o+14,half(v[i+7]),true)
    }
    return {corners:bytes,index:this.i.slice(0,this.m),range}
  }
  // A plain triangle list, for whoever wants to read a mesh corner by corner.
  unrolled(){
    const {v,i,m}=this,out=new Float32Array(m*8)
    for(let k=0;k<m;k++)out.set(v.subarray(i[k]*8,i[k]*8+8),k*8)
    return out
  }
}
// ---- wood ----
const side=vec(),over=vec(),along=vec(),normal=vec()
function branch(out,pts,radii,sides,sky=null){
  const last=pts.length-1,turns=radii[0]>.1?1:.5
  side.set(0,0,0)
  let length=0,ring=-1
  for(let i=0;i<=last;i++){
    along.subVectors(pts[Math.min(i+1,last)],pts[Math.max(0,i-1)]).normalize()
    // The frame is carried along the branch, so the bark never twists.
    if(!i)side.crossVectors(along,Math.abs(along.y)>.9?vec(1,0,0):UP)
    side.addScaledVector(along,-side.dot(along)).normalize()
    over.crossVectors(side,along)
    if(i)length+=pts[i].distanceTo(pts[i-1])
    const first=out.n,p=pts[i],r=radii[i]
    out.sky=sky?255*sky(p.x,p.y,p.z):255
    for(let k=0;k<=sides;k++){
      const a=k/sides*TAU,c=Math.cos(a),s=Math.sin(a)
      normal.copy(side).multiplyScalar(c).addScaledVector(over,s)
      out.corner(p.x+normal.x*r,p.y+normal.y*r,p.z+normal.z*r,normal.x,normal.y,normal.z,k/sides*turns,length*.31)
    }
    if(ring>=0)for(let k=0;k<sides;k++)out.quad(ring+k,first+k,first+k+1,ring+k+1)
    ring=first
  }
}

// Relief of the stem in metres, on top of its round shape: roots that run into
// the ground, the furrows of the bark and the scars of lost branches.
function relief({kind,stem},rng,scars){
  const {girth,relief:{ridges,depth,wave}}=kind,roots=4+Math.floor(rng()*3),phase=[rng()*TAU,rng()*TAU,rng()*TAU]
  return (a,y)=>{
    const lobe=Math.pow(.5+.5*Math.cos(roots*a+phase[0]+.7*Math.sin(a+phase[1])),1.4)
    let h=girth*.5*(.86*lobe-.10)*Math.exp(-Math.max(0,y)*6.4)
    h+=wave*(Math.sin(2*a+phase[1]+y*1.7)+.7*Math.sin(3*a-y*2.3+phase[2]))
    h+=depth*(Math.abs(Math.sin(ridges*.5*a+.9*Math.sin(y*3.1+phase[2])+.6*Math.sin(y*7.7+a*2)))-.5)
    for(const s of scars){
      const d=Math.hypot(Math.atan2(Math.sin(a-s.a),Math.cos(a-s.a))*girth*.5,y-s.y)/s.r
      if(d<2.4)h+=s.high*(Math.exp(-d*d*1.4)-.55*Math.exp(-d*d*9))
    }
    return h
  }
}
const HEIGHTS=[-.12,-.02,.03,.08,.14,.21,.30,.42,.57,.76,.98,1.24,1.5,1.78,2.06,2.34,2.62,2.9]
function trunk(out,tree,rng,fine){
  const {stem,kind}=tree,{pts,width,crest}=stem,sides=fine?36:14
  const scars=Array.from({length:fine?5:0},()=>({a:rng()*TAU,y:.7+rng()*(kind.base-.6),r:.05+.05*rng(),high:.016+.02*rng()}))
  const shape=relief(tree,rng,scars),levels=fine?[...HEIGHTS]:[-.12,.02,.12,.30,.62,1.4,2.3]
  const step=fine?.32:.9
  for(let y=levels.at(-1)+step;y<crest;y+=step)levels.push(y)
  levels.push(crest)
  const middle=y=>{
    const k=Math.max(0,Math.min(11.99,(y+.12)/(crest+.12)*12)),j=Math.floor(k)
    return over.copy(pts[j]).lerp(pts[j+1],k-j)
  }
  const at=(a,y,to)=>{
    const c=middle(y),r=Math.max(.012,width(y)+(y<crest-.4?shape(a,y):0))
    return to.set(c.x+Math.cos(a)*r,y,c.z+Math.sin(a)*r)
  }
  const p=vec(),left=vec(),right=vec(),low=vec(),high=vec()
  let ring=-1
  for(const y of levels){
    const first=out.n
    for(let k=0;k<=sides;k++){
      const a=k/sides*TAU,e=.05
      at(a,y,p);at(a-e,y,left);at(a+e,y,right);at(a,y-.02,low);at(a,y+.02,high)
      normal.subVectors(high,low).cross(right.sub(left)).normalize()
      // Dark in the furrows, at the ground and up between the leaves.
      const furrow=Math.max(0,-shape(a,y))/(kind.relief.depth+kind.relief.wave)
      out.sky=255*(y>kind.base*.8?tree.sky(p.x,y,p.z):1)*(1-.42*Math.min(1,furrow))*(1-.45*Math.exp(-Math.max(0,y)*9))
      out.corner(p.x,p.y,p.z,normal.x,normal.y,normal.z,k/sides,y*.31)
    }
    if(ring>=0)for(let k=0;k<sides;k++)out.quad(ring+k,first+k,first+k+1,ring+k+1)
    ring=first
  }
  return {at,scars}
}
// What the saw left: a collar of bark round a pale face. u above 2 marks cut wood.
function stub(out,{at},a,y,r,long){
  const p=at(a,y,vec()),way=vec(Math.cos(a),.42,Math.sin(a)).normalize(),end=p.clone().addScaledVector(way,long)
  branch(out,[p.clone().addScaledVector(way,-r*1.4),p.clone().addScaledVector(way,.01),end],[r*1.9,r*1.25,r],10)
  const middle=out.corner(end.x,end.y,end.z,way.x,way.y,way.z,3,0),first=out.n
  side.crossVectors(way,UP).normalize()
  over.crossVectors(side,way)
  for(let k=0;k<=10;k++){
    const c=Math.cos(k/10*TAU)*r,s=Math.sin(k/10*TAU)*r
    out.corner(end.x+side.x*c+over.x*s,end.y+side.y*c+over.y*s,end.z+side.z*c+over.z*s,way.x,way.y,way.z,4,k/10)
  }
  for(let k=0;k<10;k++)out.tri(middle,first+k+1,first+k)
}
const every=(list,n)=>list.filter((_,i)=>i%n===0||i===list.length-1)
export function woodMesh(tree,fine,seed){
  const out=new Sheet(fine?9000:2200),rng=seeded(seed),{kind,limbs,boughs,branchlets,sky}=tree
  const stem=trunk(out,tree,rng,fine)
  if(fine){
    for(let i=0;i<2;i++)stub(out,stem,rng()*TAU,1.9+rng()*(kind.base-2),.032+.026*rng(),.03+.07*rng())
    for(const b of limbs)branch(out,b.pts,b.r,10,sky)
    for(const b of boughs)branch(out,b.pts,b.r,5,sky)
    for(const b of branchlets)branch(out,every(b.pts,b.pad.inside?3:2),every(b.r,b.pad.inside?3:2),3,sky)
  }else{
    for(const b of limbs)branch(out,every(b.pts,2),every(b.r,2),6,sky)
    for(const b of boughs)branch(out,every(b.pts,2),every(b.r,2),3,sky)
  }
  return out
}

// ---- crown ----
const across=vec(),middle=vec(),spot=vec(),outward=vec(),own=vec()
// Normals follow the crown first and the single pad second. Sunlight then wraps
// round the whole tree, still picks out each bough, and the leaf adds a sparkle.
function shading({kind}){
  const {base,top,radius}=kind,centre=base+(top-base)*.40,tall=(top-base)*.5
  return (p,pad,face,tilt,share)=>{
    outward.set(p.x/radius,(p.y-centre)/tall,p.z/radius).normalize().multiplyScalar(pad.inside?.5:.62)
    own.subVectors(p,pad.p).addScaledVector(pad.out,pad.wide*.7).normalize()
    outward.addScaledVector(own,.5).addScaledVector(face,share).addScaledVector(across,tilt)
    outward.y+=pad.inside?-.1:.12
    return outward.normalize()
  }
}
// One picture on a gently folded card, stem end first. Its two halves hang from
// the middle rib like the leaves on a shoot. `fold` 0 is a flat card.
function card(out,shade,{foot,dir,face,size,pad},row,col,flip,sky,fold){
  across.crossVectors(dir,face)
  const columns=fold?3:2,first=out.n
  out.sky=Math.round(255*Math.min(1,sky))
  for(let j=0;j<=1;j++)for(let i=0;i<columns;i++){
    const u=i/(columns-1),k=u-.5,drop=fold*(Math.abs(k)*1.1+j*.35)
    spot.copy(foot).addScaledVector(dir,j*size).addScaledVector(across,k*size).addScaledVector(face,-drop*size)
    const n=shade(spot,pad,face,k*fold*2.2,fold?.42:.2),[s,t]=twigUV(row,col,flip?1-u:u,j)
    out.corner(spot.x,spot.y,spot.z,n.x,n.y,n.z,s,t)
  }
  if(fold){
    out.quad(first,first+1,first+4,first+3)
    out.quad(first+1,first+2,first+5,first+4)
  }else out.quad(first,first+1,first+3,first+2)
}

function closeCrown(out,tree,rng){
  const {sprays,branchlets,kind,sky}=tree,shade=shading(tree),foot=vec(),dir=vec(),face=vec()
  let i=0
  for(const {pad} of branchlets){
    const count=(pad.inside?3:kind.fullness)+1
    for(let k=0;k<count;k++,i+=SPRAY){
      foot.set(sprays[i],sprays[i+1],sprays[i+2])
      dir.set(sprays[i+3],sprays[i+4],sprays[i+5])
      face.set(sprays[i+6],sprays[i+7],sprays[i+8])
      const size=sprays[i+9],open=sky(foot.x+dir.x*size*.6,foot.y+dir.y*size*.6,foot.z+dir.z*size*.6)
      card(out,shade,{foot,dir,face,size,pad},kind.row,rng()<.5?0:1,rng()<.5,open,.30)
    }
  }
}
// A card that lies where a branchlet has its sprays, one along it and one across.
function nearCrown(out,tree,rng){
  const {branchlets,kind,sky}=tree,shade=shading(tree),size=kind.spray*2.1,foot=vec(),dir=vec(),face=vec(),mid=vec()
  for(const [n,{pts,pad}] of branchlets.entries()){
    const end=pts[3]
    dir.subVectors(end,pts[1]).normalize()
    mid.copy(end).lerp(pts[1],.30).addScaledVector(dir,kind.spray*.22)
    for(let k=0;k<(pad.inside?1:2);k++){
      face.copy(pad.out).multiplyScalar(k?.2:.9)
      face.x+=(rng()-.5)*(k?2.2:1)
      face.y+=k?.25:.5
      face.z+=(rng()-.5)*(k?2.2:1)
      face.addScaledVector(dir,-face.dot(dir)).normalize()
      foot.copy(mid).addScaledVector(dir,-size*.5)
      card(out,shade,{foot,dir,face,size:size*(.92+.2*rng()),pad},kind.row,2,(n+k)%2===0,sky(mid.x,mid.y,mid.z),.22)
    }
  }
}
// From afar a pad is a bough or two: one faces the light and the others stand
// across it, so the outline is full from every side.
function farCrown(out,tree,rng,level){
  const {kind,sky}=tree,shade=shading(tree),foot=vec(),dir=vec(),face=vec()
  const pads=level===1?tree.pads:spread(tree.pads.filter(p=>!p.inside),30),grow=level===1?1:1.5
  for(const [n,pad] of pads.entries()){
    const turns=pad.inside?1:level===1?3:2,spin=rng()*TAU,wide=pad.wide*2.35*grow
    for(let k=0;k<turns;k++){
      dir.copy(UP).addScaledVector(pad.out,k?.9:-.2)
      dir.x+=(rng()-.5)*.5
      dir.z+=(rng()-.5)*.5
      dir.normalize()
      if(k){
        const a=spin+k*TAU/turns
        face.crossVectors(pad.out,dir).addScaledVector(pad.out,.35*Math.cos(a)).addScaledVector(UP,.3*Math.sin(a))
      }else face.copy(pad.out)
      face.addScaledVector(dir,-face.dot(dir)).normalize()
      // The tips of the picture end where the leaves of the near crown end.
      foot.copy(pad.p).addScaledVector(pad.out,pad.wide*(k?.10:.42)-(grow-1)*pad.wide*.7).addScaledVector(dir,-wide*.5)
      card(out,shade,{foot,dir,face,size:wide,pad},kind.row,3,(n+k)%2===0,sky(pad.p.x+pad.out.x*.3,pad.p.y+pad.out.y*.3,pad.p.z+pad.out.z*.3),0)
    }
  }
}
function spread(list,count){
  const chosen=[list[0]]
  while(chosen.length<Math.min(count,list.length)){
    let best,score=-1
    for(const s of list){
      let gap=9e9
      for(const c of chosen)gap=Math.min(gap,s.p.distanceToSquared(c.p))
      if(gap>score){score=gap;best=s}
    }
    chosen.push(best)
  }
  return chosen
}
// Level -1 is the close-up, 0 to 2 get coarser with distance.
export function crownMesh(tree,level,seed){
  const out=new Sheet(level<0?25000:level?800:6500),rng=seeded(seed)
  if(level<0)closeCrown(out,tree,rng)
  else if(!level)nearCrown(out,tree,rng)
  else farCrown(out,tree,rng,level)
  return out
}
