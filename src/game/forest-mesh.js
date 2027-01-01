import {vec,clamp,lerp,seeded,TAU,UP} from './common.js'
import {CORNER} from './model-file.js'
import {FINISH as F} from './finishes.js'
import {CELL,cellBox} from './forest-atlas.js'
import {CARD,KITE,WOODS,growing,stemAt} from './forest-grow.js'

// The meshes of the forest trees. A tree is ONE mesh, wood and twigs together, so
// that ten thousand of them cost one row of numbers each. Twigs wear the finish
// OWN and are cut out of the needle picture, the wood names its bark.
//
// The byte of light of each corner holds two numbers, see materials/forest.js:
// the upper half is the share of open sky, the lower half says where the bough
// leaves the stem, in sixteenths of the height. STEM is the stem itself. A tree
// that breaks at a sixteenth therefore parts between two boughs.
export const STEPS=16,STEM=15
const shadeOf=(light,root)=>Math.round(clamp(light,0,1)*15)<<4|root
const stepOf=root=>clamp(Math.floor(root*STEPS),0,STEM-1)
const BARKS={spruce:F.BARK,larch:F.BARK,pine:F.BARK,dead:F.BARK,birch:F.BARK_BIRCH,beech:F.BARK_SMOOTH}
export const crownWidth=kind=>2*(kind.tree?.radius??kind.radius)
// The unit box of every mesh of a kind: its foot stands in the middle below.
export const boxOf=kind=>({p:vec(0,kind.high*.5,0),s:vec(crownWidth(kind),kind.high,crownWidth(kind))})

const real=new Float32Array(1),bits=new Uint32Array(real.buffer)
function half(x){
  real[0]=x
  const f=bits[0],sign=f>>>16&0x8000,e=(f>>>23&255)-112,m=f&0x7fffff
  return e<=0?sign:sign|(e<<10|m>>>13)+(m>>>12&1)
}
const ten=x=>Math.round(clamp(x,-1,1)*511)&1023
// Corners and indices in the very form in which the graphics card gets them, see
// model-file.js. RANGE is how far a mesh may reach beyond its box: a leaning tree
// or a root below the ground does.
const RANGE=1
export class Mould{
  constructor({p,s},corners=1500){
    this.p=p
    this.s=s
    this.n=this.m=0
    this.finish=F.OWN
    this.sky=255
    this.make(corners)
    this.i=new Uint16Array(corners*3)
  }
  make(corners){
    const bytes=new Uint8Array(corners*CORNER)
    if(this.bytes)bytes.set(this.bytes)
    this.room=corners
    this.bytes=bytes
    this.short=new Int16Array(bytes.buffer)
    this.word=new Uint16Array(bytes.buffer)
    this.long=new Int32Array(bytes.buffer)
  }
  corner(x,y,z,nx,ny,nz,u,v){
    if(this.n>=this.room)this.make(this.room*2)
    const k=this.n*8,{p,s}=this,q=32767/RANGE
    this.short[k]=clamp((x-p.x)/s.x*q,-32767,32767)
    this.short[k+1]=clamp((y-p.y)/s.y*q,-32767,32767)
    this.short[k+2]=clamp((z-p.z)/s.z*q,-32767,32767)
    this.bytes[k*2+6]=this.finish
    this.bytes[k*2+7]=this.sky
    this.long[k/2+2]=ten(nx)|ten(ny)<<10|ten(nz)<<20
    this.word[k+6]=half(u)
    this.word[k+7]=half(v)
    return this.n++
  }
  tri(a,b,c){
    if(this.m+3>this.i.length){const old=this.i;this.i=new Uint16Array(old.length*2);this.i.set(old)}
    this.i[this.m++]=a;this.i[this.m++]=b;this.i[this.m++]=c
  }
  quad(a,b,c,d){this.tri(a,b,c);this.tri(a,c,d)}
  packed(){return {corners:this.bytes.slice(0,this.n*CORNER),index:this.i.slice(0,this.m),range:RANGE}}
}

const foot=vec(),dir=vec(),face=vec(),across=vec(),spot=vec(),normal=vec(),centre=vec()
// Light falls on the crown as a whole first and on the single twig second. All
// distances use this. `rise` turns them more or less to the sky, see EVEN.
function bend(kind,p,f,share,rise){
  const wide=crownWidth(kind)*.5
  if(kind.tree){
    const {base,top}=kind.tree,middle=base+(top-base)*.42
    normal.set(p.x/wide,(p.y-middle)/((top-base)*.5),p.z/wide)
    normal.multiplyScalar(1/Math.max(.35,normal.length())).multiplyScalar(.72)
  }else{
    // Close to the stem the light comes from above and not from one side, or the tree
    // would have an edge down its middle.
    const r=Math.max(.15+.05*(kind.high-p.y),Math.hypot(p.x,p.z))
    normal.set(p.x/r,.42,p.z/r).multiplyScalar(.72)
  }
  normal.addScaledVector(f.y<-.2?spot.copy(f).negate():f,share)
  normal.y+=rise
  return normal.normalize()
}
// Near crowns shade themselves twig by twig, those farther away are a few pictures
// with the sun on all of them. What the baked light has to take away from far and
// middle, and to add to near, so that no tree gets brighter when it changes. RISE
// does the same for the sun, which the baked light does not touch.
const EVEN={spruce:[1,.74,.60],larch:[1,.74,.55],pine:[1.08,.86,.35],birch:[1.08,.88,.20],beech:[1.08,.93,.18],dead:[1,1,0]}
const RISE=[.40,.04,.20]
// Twigs. `fold` above 0 lets both halves hang from the middle rib, 0 is flat, and
// below 0 the picture is cut to a kite, whose outline is right without a picture.
function* twigs(out,kind,cards,level,name){
  const p=vec(),even=EVEN[name]?.[level]??(level===2?0:1)
  for(let i=0;i<cards.length;i+=CARD){
    if(i%(CARD*160)===0){yield;out.finish=F.OWN}
    foot.set(cards[i],cards[i+1],cards[i+2])
    dir.set(cards[i+3],cards[i+4],cards[i+5])
    face.set(cards[i+6],cards[i+7],cards[i+8])
    const long=cards[i+9],wide=cards[i+10],[u0,v0,u1,v1]=cellBox[cards[i+11]],step=stepOf(cards[i+12]),fold=cards[i+14]
    const light=level===2?lerp(cards[i+13],1,even):cards[i+13]*even
    const first=out.n,share=level===2?.46:.40
    across.crossVectors(dir,face)
    const corner=(u,v,drop,shade)=>{
      p.copy(foot).addScaledVector(dir,v*long).addScaledVector(across,(u-.5)*wide).addScaledVector(face,-drop*long)
      out.sky=shadeOf(light*shade,step)
      const n=bend(kind,p,face,share,RISE[level])
      out.corner(p.x,p.y,p.z,n.x,n.y,n.z,lerp(u0,u1,u),lerp(v1,v0,v))
    }
    if(fold<0){
      // Hidden below the next tier at its upper end, open at the tip.
      corner(.5,0,0,.60);corner(0,KITE,.04,.92);corner(.5,1,.02,1.08);corner(1,KITE,.04,.92)
      out.quad(first,first+1,first+2,first+3)
      continue
    }
    const n=fold?3:2
    for(let j=0;j<2;j++)for(let k=0;k<n;k++){
      const u=k/(n-1)
      corner(u,j,fold*(Math.abs(u-.5)*.9+j*.22),j?1.04:.86)
    }
    if(fold){
      out.quad(first,first+1,first+4,first+3)
      out.quad(first+1,first+2,first+5,first+4)
    }else out.quad(first,first+1,first+3,first+2)
  }
}
// ---- wood ----
const along=vec(),side=vec(),over=vec()
// A branch from thick to thin. Texture: once around, metres along.
function tube(out,pts,radii,sides,light,step){
  const last=pts.length-1
  side.set(0,0,0)
  let length=0,ring=-1
  out.sky=shadeOf(light,step)
  for(let i=0;i<=last;i++){
    along.subVectors(pts[Math.min(i+1,last)],pts[Math.max(0,i-1)]).normalize()
    if(!i)side.crossVectors(along,Math.abs(along.y)>.9?vec(1,0,0):UP)
    side.addScaledVector(along,-side.dot(along)).normalize()
    over.crossVectors(side,along)
    if(i)length+=pts[i].distanceTo(pts[i-1])
    const first=out.n,p=pts[i],r=radii[i]
    for(let k=0;k<=sides;k++){
      const a=k/sides*TAU
      normal.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(over,Math.sin(a))
      out.corner(p.x+normal.x*r,p.y+normal.y*r,p.z+normal.z*r,normal.x,normal.y,normal.z,k/sides,length)
    }
    if(ring>=0)for(let k=0;k<sides;k++)out.quad(ring+k,first+k,first+k+1,ring+k+1)
    ring=first
  }
}
// What the round stem has on top, in metres: roots that run into the ground, the
// furrows of old bark, a wave now and then.
function relief(kind,girth,rng){
  const {roots,ridges,depth,wave}=kind.relief,count=5+Math.floor(rng()*3),a0=rng()*TAU,b=rng()*TAU,c=rng()*TAU,r=girth*.5
  return (a,y)=>{
    const lobe=Math.pow(.5+.5*Math.cos(count*a+a0+.8*Math.sin(a+b)),1.5)
    let h=r*roots*(lobe*1.05-.12)*Math.exp(-Math.max(-.35,y)*2.1/(r*4+.5))
    h+=wave*(Math.sin(2*a+b+y*1.3)+.7*Math.sin(3*a-y*1.9+c))
    if(ridges)h+=depth*(Math.abs(Math.sin(ridges*.5*a+.9*Math.sin(y*2.1+c)+.6*Math.sin(y*5.7+a*2)))-.5)*(y<6?1:Math.max(0,1.6-y*.1))
    return h
  }
}
function heights(level,crest,low){
  if(level===0)return [low*.6,crest*.45,crest]
  if(level===1)return [low,.02,.5,1.6,crest*.2,crest*.4,crest*.6,crest*.8,crest]
  const list=[low,-.3,-.06,.06,.17,.31,.5,.75,1.05,1.45,1.95]
  while(list.at(-1)<crest-.9)list.push(list.at(-1)+.62)
  return [...list,crest]
}
function* trunk(out,plant,level,rng){
  const {stem,kind}=plant,{width,crest}=stem,low=stem.low??-.12,sides=[4,8,26][level],girth=girthOf(kind)
  const shape=relief(kind,girth,rng),p=vec(),left=vec(),right=vec(),lower=vec(),upper=vec()
  const at=(a,y,to)=>{
    stemAt(stem,Math.max(low,y),centre)
    const r=Math.max(.008,width(Math.max(0,y))+(level?shape(a,y)*(level===1&&y>.6?0:1):0))
    return to.set(centre.x+Math.cos(a)*r,y,centre.z+Math.sin(a)*r)
  }
  let ring=-1,rows=0
  for(const y of heights(level,crest,-.75)){
    if(++rows%8===0)yield
    const first=out.n
    for(let k=0;k<=sides;k++){
      const a=k/sides*TAU,e=.05
      at(a,y,p);at(a-e,y,left);at(a+e,y,right);at(a,y-.03,lower);at(a,y+.03,upper)
      normal.subVectors(upper,lower).cross(right.sub(left)).normalize()
      const furrow=level===2?Math.max(0,-shape(a,y))/(kind.relief.depth+kind.relief.wave+.01):0
      out.sky=shadeOf((1-.4*Math.min(1,furrow))*(1-.5*Math.exp(-Math.max(0,y)*5))*(kind.tree||y<kind.high*kind.base?1:.62),STEM)
      // The finishes let bark grow along the longer axis of the texture, so the way
      // up has to be longer than the way round.
      out.corner(p.x,p.y,p.z,normal.x,normal.y,normal.z,k/sides,y*.12)
    }
    if(ring>=0)for(let k=0;k<sides;k++)out.quad(ring+k,first+k,first+k+1,ring+k+1)
    ring=first
  }
}
const girthOf=kind=>kind.girth??kind.tree.girth,seedOf=(kind,twin)=>kind.seed*31+twin*577+5
const ends=list=>[list[0],list[Math.floor(list.length/2)],list.at(-1)]
function* wood(out,plant,level,rng){
  out.finish=BARKS[plant.name]
  yield* trunk(out,plant,level,rng)
  if(!level)return
  let n=0
  const thick=level===1?plant.name==='spruce'||plant.name==='larch'?.03:.024:0
  for(const {pts,r,root,sides,sky} of plant.tubes){
    if(r[0]<thick)continue
    if(++n%50===0)yield
    if(level===1)tube(out,ends(pts),ends(r),3,sky,stepOf(root))
    else tube(out,pts,r,sides,sky,stepOf(root))
  }
}
// After the fire: the stem, what is left of the boughs, and a few black twigs.
function* burntWood(out,plant,level,rng){
  const p=vec(),kept=[]
  out.finish=BARKS[plant.name]
  yield* trunk(out,plant,level,rng)
  const boughs=plant.tubes.filter(t=>t.r[0]>(level?.011:.02)&&t.sides>3)
  for(const {pts,r,root,sides} of boughs){
    // Thick wood stands, thin wood is gone.
    const stays=rng(),long=clamp((r[0]>.05?.55:.16)+.55*stays*stays,.1,.95),n=pts.length-1,cut=Math.max(1,Math.round(long*n))
    if(!level){if(stays>.8)kept.push([pts,root]);continue}
    if(level===1&&stays<.45)continue
    const line=pts.slice(0,cut+1),radii=r.slice(0,cut+1).map((x,i)=>i===cut?.004:x*(1-.25*i/n))
    tube(out,level===1?ends(line):line,level===1?ends(radii):radii,level===1?3:Math.min(5,sides),.8,stepOf(root))
    if(stays>.62)kept.push([line,root])
  }
  const cards=[]
  for(const [line,root] of kept.slice(0,[7,34,90][level])){
    const end=line.at(-1),from=line[Math.floor((line.length-1)*.4)]
    dir.subVectors(end,from)
    const long=Math.max(.5,dir.length()*(level?1.3:1.9))
    dir.normalize()
    across.crossVectors(dir,UP).normalize()
    face.crossVectors(across,dir)
    if(rng()<.5)face.copy(across)
    p.copy(from)
    cards.push(p.x,p.y,p.z,dir.x,dir.y,dir.z,face.x,face.y,face.z,long,long*.8,level===2?CELL.bare:CELL.bareBough,root,.85,level?0:-1)
  }
  yield* twigs(out,plant.kind,cards,level)
}
// The names of the meshes of one individual, from far to near.
export const LEVELS=['Far','','Near']
export const treeName=(name,twin,level,burnt=false)=>name+'Tree'+twin+(burnt?'Burnt':'')+LEVELS[level]
export function* treeMesh(plant,twin,level,burnt=false){
  const {kind,name,cards}=plant,out=new Mould(boxOf(kind),level===2?20000:1500),rng=seeded(seedOf(kind,twin))
  if(burnt)yield* burntWood(out,plant,level,rng)
  else{
    yield* wood(out,plant,level,rng)
    yield* twigs(out,kind,cards[level],level,name)
  }
  return {name:treeName(name,twin,level,burnt),open:true,size:out.s.toArray(),...out.packed()}
}
export const TREES=Object.keys(WOODS),TWINS=2
// The meshes of some levels one after the other, and null wherever a picture may
// come between two pieces of work.
export function* treeMeshes(levels){
  for(const name of TREES)for(let twin=0;twin<TWINS;twin++){
    const plant=yield* quiet(growing(name,twin))
    for(const level of levels)for(const burnt of [false,true])
      if(!burnt||name!=='dead')yield yield* quiet(treeMesh(plant,twin,level,burnt))
  }
}
function* quiet(steps){
  for(;;){
    const {done,value}=steps.next()
    if(done)return value
    yield null
  }
}

// What flies about when a tree breaks: a bough and a twig of each kind, one metre
// long, with their foot at the origin and their tip up. The wood is one more tube.
const UNIT={p:vec(0,.5,0),s:vec(1,1,1)}
const BITS={spruce:[CELL.spruce,.5],pine:[CELL.pine2,1],larch:[CELL.larch,.5],birch:[CELL.birch,.5],beech:[CELL.beech,1],dead:[CELL.bare,1]}
export function* bitMeshes(){
  for(const name of TREES)for(const twig of [false,true]){
    const out=new Mould(UNIT,400),rng=seeded(WOODS[name].seed+(twig?7:0)),[cell,slim]=BITS[name],kind={high:1,radius:.6}
    const line=[vec(0,0,0),vec(.02,.3,.02),vec(-.02,.62,.03),vec(.01,.9,0)],cards=[]
    out.finish=BARKS[name]
    if(!twig)tube(out,line,[.020,.015,.010,.004],5,.8,0)
    const count=twig?1:9
    for(let i=0;i<count;i++){
      const u=twig?0:.16+.66*i/count,a=i*2.39996,long=twig?1:.62*(1-.35*u)*(.85+.3*rng()),lean=twig?0:.75-.3*u
      foot.set(line[1].x*u,u,line[1].z*u)
      dir.set(Math.sin(a)*lean,1,Math.cos(a)*lean).normalize()
      face.set(Math.sin(a),.2,Math.cos(a)).addScaledVector(dir,-(Math.sin(a)*dir.x+.2*dir.y+Math.cos(a)*dir.z)).normalize()
      cards.push(foot.x,foot.y,foot.z,dir.x,dir.y,dir.z,face.x,face.y,face.z,long,long*slim,cell,0,.95,.2)
    }
    for(const _ of twigs(out,kind,cards,2));
    yield {name:name+(twig?'TwigBit':'BoughBit'),open:true,size:[1,1,1],...out.packed()}
  }
}
// The stem of every shape at the edges of its STEPS, for forest-stems.js: x, z and
// radius as shares of the height, and the lowest step that has a bough. The radius
// is the mean one with the roots that widen it below.
export function stemTable(plant,twin){
  const {stem,tubes,kind,kind:{high}}=plant,rows=[],p=vec(),digits=x=>+(x/high).toFixed(4)
  const shape=relief(kind,girthOf(kind),seeded(seedOf(kind,twin))),AROUND=36
  for(let i=0;i<=STEPS;i++){
    const y=high*i/STEPS
    let r=stem.width(y)
    for(let k=0;k<AROUND;k++)r+=shape(k/AROUND*TAU,y)/AROUND
    stemAt(stem,Math.max(y,stem.low??-.12),p)
    rows.push(digits(p.x),digits(p.z),digits(r))
  }
  return {low:Math.min(...tubes.map(t=>stepOf(t.root))),rows}
}
