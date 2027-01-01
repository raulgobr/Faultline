import {vec,clamp,lerp,seeded,TAU,UP} from './common.js'
import {growTree,SPRAY} from './flora-grow.js'
import {CELL as C} from './forest-atlas.js'

// How the trees of the mountain forest grow, in metres and with their foot at the
// origin. One growth gives all three distances, so a tree keeps its shape, its
// density and its shade when it comes closer:
//   stem    the line of the trunk and its radius
//   tubes   boughs and branches of wood, {pts,r,root,sides}
//   cards   [far, middle, near] lists of twigs, CARD numbers each
// `root` is the height at which the bough leaves the stem, as a share of the whole
// tree. Where a tree breaks, each bough goes with the part that carries it.

// foot xyz, direction xyz, face xyz, length, width, sprite, root, light, fold
export const CARD=15
// Where along its length a kite, a card with a fold below 0, is widest.
export const KITE=.56
const GOLDEN=2.39996
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
const dome=(t,peak,power)=>Math.pow(Math.max(0,Math.sin(Math.PI*Math.pow(clamp(t,0,1),peak))),power)

// `relief` shapes the foot and the bark of the near stem: roots, furrows, waves.
export const WOODS={
  spruce:{high:22,girth:.42,radius:2.9,bare:.09,base:.15,taper:.86,sweep:.05,kink:.02,seed:311,
    relief:{roots:.95,ridges:0,depth:.004,wave:.008},
    profile:t=>Math.pow(1-t,.80)*(.70+.30*ease(t/.16))},
  larch:{high:20,girth:.40,radius:2.7,bare:.12,base:.22,taper:.88,sweep:.22,kink:.05,seed:733,
    relief:{roots:.7,ridges:13,depth:.018,wave:.010},
    profile:t=>Math.pow(1-t,.74)*(.55+.45*ease(t/.24))},
  dead:{high:14,girth:.34,radius:1.5,bare:.13,base:.2,taper:.62,sweep:.05,kink:.05,seed:577,
    relief:{roots:1.05,ridges:5,depth:.010,wave:.014},profile:t=>.45+.55*Math.pow(1-t,.8)},
  pine:{high:18,seed:919,relief:{roots:.45,ridges:11,depth:.020,wave:.010},
    tree:{top:17.6,base:9.4,radius:3.0,girth:.40,limbs:11,leader:.86,pads:44,spray:.40,fullness:7,droop:-.05,
      profile:t=>Math.pow(dome(.10+.86*t,.74,.62),1)*(.72+.28*Math.sin(t*11+.6)**2)}},
  birch:{high:14,seed:127,relief:{roots:.35,ridges:0,depth:.003,wave:.007},
    tree:{top:13.8,base:3.7,radius:2.35,girth:.235,limbs:14,leader:.95,pads:56,spray:.66,fullness:3,droop:.10,
      profile:t=>dome(.06+.94*t,.58,.80)*(.62+.38*Math.sin(t*10.5+.4)**2)}},
  beech:{high:19,seed:401,relief:{roots:1.5,ridges:0,depth:.002,wave:.022},
    tree:{top:18.8,base:5.0,radius:4.3,girth:.58,limbs:13,leader:.66,pads:80,spray:.54,fullness:4,droop:.05,
      profile:t=>dome(t,.64,.60)}}
}

// ---- cards ----
const along=vec(),side=vec(),over=vec(),point=vec(),dir=vec(),face=vec(),foot=vec()
function put(list,p,d,f,long,wide,cell,root,sky,fold=0){
  list.push(p.x,p.y,p.z,d.x,d.y,d.z,f.x,f.y,f.z,long,wide,cell,root,sky,fold)
}
// Turns `f` until it stands across `d`. Both leave with unit length.
function square(d,f){
  d.normalize()
  f.addScaledVector(d,-f.dot(d))
  if(f.lengthSq()<1e-5)f.set(d.y,d.z,d.x).addScaledVector(d,-(d.y*d.x+d.z*d.y+d.x*d.z))
  f.normalize()
}

// ---- a straight stem with its boughs in rings: spruce, larch and the dead tree ----
function straightStem(kind,rng){
  const {high,girth,taper,sweep,kink}=kind,a=rng()*TAU,phase=rng()*6,pts=[],r=[],n=16,low=-.7
  const width=y=>girth*.5*Math.pow(Math.max(.0,1-Math.max(0,y)/(high*1.004)),taper)*(1+.10*Math.exp(-Math.max(0,y)*1.4))+.006
  for(let i=0;i<=n;i++){
    const y=low+(high-low)*i/n,t=clamp(y/high,0,1),bow=sweep*(Math.exp(-t*7)-1)+sweep*t*.8,k=kink*high*.05
    pts.push(vec(Math.cos(a)*bow+k*(Math.sin(t*9+phase)-Math.sin(phase)),y,Math.sin(a)*bow+k*(Math.cos(t*8+phase)-Math.cos(phase))))
    r.push(width(y))
  }
  return {pts,r,width,crest:high,low}
}
export function stemAt({pts,low=-.12,crest},y,to=vec()){
  const k=clamp((y-low)/(crest-low),0,.99999)*(pts.length-1),i=Math.floor(k)
  return to.copy(pts[i]).lerp(pts[i+1],k-i)
}
// The line of a bough: it leaves the stem at an angle, sinks under its own weight
// and lifts its tip to the light. `up`, `sag` and `lift` are shares of its length.
function boughLine(stem,y,a,long,{up,sag,lift,wander},n,rng){
  const from=stemAt(stem,y,vec()),pts=[],phase=rng()*6
  for(let i=0;i<=n;i++){
    const u=i/n,out=long*u*(1-.10*u),turn=a+wander*Math.sin(u*3+phase)*u
    pts.push(vec(from.x+Math.sin(turn)*out,from.y+long*(up*u-sag*u*u+lift*u*u*u),from.z+Math.cos(turn)*out))
  }
  return pts
}
const onLine=(pts,u,to)=>{const k=clamp(u,0,.9999)*(pts.length-1),i=Math.floor(k);return to.copy(pts[i]).lerp(pts[i+1],k-i)}
// Point, direction and both cross directions at a share of a line.
function frame(pts,u){
  const k=clamp(u,0,.9999)*(pts.length-1),i=Math.floor(k)
  point.copy(pts[i]).lerp(pts[i+1],k-i)
  along.subVectors(pts[i+1],pts[i]).normalize()
  side.crossVectors(along,UP).normalize()
  over.crossVectors(side,along)
}
// Light that reaches a place in the crown: little at the stem and under the tiers.
function lightOf(kind,stem,p,t){
  const c=stemAt(stem,p.y,foot),r=Math.hypot(p.x-c.x,p.z-c.z)/Math.max(.35,kind.radius*kind.profile(clamp(t,0,1)))
  return clamp(.20+.80*Math.pow(clamp(r,0,1.05),1.15)+.10*t,.16,1)
}

const BOUGHS={
  // The boughs of a spruce hang and lift their tips. Twigs hang from them in fringes.
  spruce:{twig:C.spruce,hang:C.fringe,whole:C.spruceBough,skirt:C.spruceSkirt,size:.92,step:.31,angle:.98,reach:.36,fringe:.92,
    shape:t=>({up:lerp(-.20,.86,Math.pow(t,1.25)),sag:.44*(1-t*.85),lift:.34*(1-t*.6),wander:.10}),
    rings:t=>lerp(.66,.40,t),ring:[5,6],between:2.4},
  // A larch is thin: single level boughs with little brushes, and light between them.
  larch:{twig:C.larch,hang:C.larch,whole:C.larchBough,skirt:C.larchBough,size:.86,step:.26,angle:1.02,reach:.30,fringe:.62,
    shape:t=>({up:lerp(.02,.80,Math.pow(t,1.4)),sag:.30*(1-t*.8),lift:.36*(1-t*.5),wander:.22}),
    rings:t=>lerp(.58,.38,t),ring:[4,5],between:2.2}
}
// Twigs to both sides of a living bough, one row on its back and a fringe below.
function clothe(near,kind,stem,pts,long,t,root,{twig,hang,size,step,angle,reach,fringe},rng){
  const count=Math.max(2,Math.round(long*.86/step)),wide=Math.min(1,reach+.30*long)
  const light=()=>lightOf(kind,stem,point,t)
  for(let i=0;i<count;i++){
    const u=.12+.86*(i+.3+.5*rng())/count,taper=Math.pow(1-u,.55)*(.55+.45*ease(u/.22))+.12
    for(const way of [-1,1]){
      frame(pts,u)
      const turn=angle*(1.05-.35*u)*(.85+.3*rng()),long1=size*clamp(wide*taper,.24,1)*(.82+.36*rng())
      dir.copy(along).multiplyScalar(Math.cos(turn)).addScaledVector(side,way*Math.sin(turn)).addScaledVector(UP,-.22*(1-t)+.16*(rng()-.5))
      face.copy(over).addScaledVector(side,way*.30).addScaledVector(along,.5*(rng()-.5))
      square(dir,face)
      put(near,point,dir,face,long1,long1*.5,twig,root,light(),.34)
    }
  }
  // The back of the bough.
  for(let i=0,n=Math.max(1,Math.round(long/.50));i<n;i++){
    frame(pts,.10+.80*(i+.4*rng())/n)
    const long1=size*clamp(.42+.22*long*(1-i/n),.34,.92)
    dir.copy(along).addScaledVector(side,.24*(rng()-.5)).addScaledVector(UP,.10)
    face.copy(over).addScaledVector(side,.5*(rng()-.5))
    square(dir,face)
    put(near,point,dir,face,long1,long1*.5,twig,root,light(),.26)
  }
  // What hangs. Short on the young boughs near the top.
  const low=fringe*(1-t*.9)*Math.min(1,long*.55)
  if(low>.24)for(let i=0,n=Math.round(long/.36);i<n;i++){
    frame(pts,.16+.76*(i+rng()*.8)/n)
    const long1=low*(.6+.55*rng())
    dir.set(0,-1,0).addScaledVector(along,.30*(rng()-.3)).addScaledVector(side,.35*(rng()-.5))
    face.copy(side).multiplyScalar(rng()<.5?-1:1).addScaledVector(along,.9*(rng()-.5))
    square(dir,face)
    put(near,point,dir,face,long1,long1*.55,hang,root,light()*.78,0)
  }
}
// Bare wood that is still on the tree: brittle, often snapped off.
function deadBough(near,tubes,stem,y,a,long,root,rng,beard){
  const pts=boughLine(stem,y,a,long,{up:-.02-.2*rng(),sag:.12,lift:.05,wander:.3},4,rng),r=.007+.007*long
  tubes.push({pts,r:pts.map((_,i)=>r*(1-.72*i/4)),root,sides:4,sky:.6})
  if(long<.55)return
  for(let i=0,n=1+Math.round(long*1.3);i<n;i++){
    frame(pts,.35+.6*(i+rng()*.7)/n)
    const way=i&1?1:-1,long1=long*(.34+.25*rng())
    dir.copy(along).addScaledVector(side,way*(.5+.5*rng())).addScaledVector(UP,-.25)
    face.copy(over).addScaledVector(side,rng()-.5)
    square(dir,face)
    put(near,point,dir,face,long1,long1,rng()<beard?C.beard:C.bare,root,.62,0)
  }
}
function* ringedTree(kind,name,rng){
  const stem=straightStem(kind,rng),tubes=[],cards=[[],[],[]],[far,middle,near]=cards,{high,radius,profile,bare,base}=kind,own=BOUGHS[name]
  const low=base*high,plant={kind,name,stem,tubes,cards,high}
  let y=bare*high*.55,turn=rng()*TAU
  const crown=[]
  while(y<high*.975){
    const t=(y-low)/(high-low),n=own.ring[0]+Math.floor(rng()*(own.ring[1]-own.ring[0]+1)),gap=own.rings(clamp(t,0,1))*(.84+.32*rng())
    turn+=GOLDEN
    const rows=n+Math.round(own.between*(t>0?1:.4))
    for(let i=0;i<rows;i++){
      const main=i<n,a=main?turn+i*TAU/n+(rng()-.5)*.36:rng()*TAU,at=main?y+(rng()-.5)*.12:y+gap*rng(),s=clamp((at-low)/(high-low),0,1)
      const root=at/high,long=Math.max(.24,radius*profile(s)*(main?.84+.30*rng():.48+.25*rng()))
      // The lowest boughs have died in the shade of their neighbours.
      if(t<0||t<.09&&rng()<.55){
        if(main||rng()<.4)deadBough(near,tubes,stem,at,a,long*(t<0?.16+.55*rng():.75),root,rng,.55)
        if(t<0)continue
        if(rng()<.6)continue
      }
      const pts=boughLine(stem,at,a,long,own.shape(s),5,rng),r=.006+.0085*long
      tubes.push({pts,r:pts.map((_,k)=>r*(1-.80*k/5)*(1+.35*Math.exp(-k*1.7))),root,sides:4,sky:.42})
      clothe(near,kind,stem,pts,long,s,root,own,rng)
      if(long>.36)crown.push({pts,long,t:s,root,a,main})
    }
    y+=gap
    yield
  }
  // The leader: this year's shoot, bolt upright, with its first small ring.
  stemAt(stem,high*.985,point)
  for(let i=0;i<7;i++){
    dir.set(Math.sin(i*GOLDEN),i?1.1:9,Math.cos(i*GOLDEN))
    face.set(Math.cos(i*GOLDEN),.3,-Math.sin(i*GOLDEN))
    square(dir,face)
    foot.copy(point).addScaledVector(UP,i?-.5-.06*i:-.55)
    put(near,foot,dir,face,i?.44:.85,i?.22:.30,own.twig,.985,1,.2)
    // From farther away it is two pictures that stand across each other.
    if(i<2)put(middle,foot.copy(point).addScaledVector(UP,-.95),dir.set(0,1,0),face.set(i,0,1-i),1.3,.55,own.whole,.985,1,.1)
  }
  wholeBoughs(middle,kind,stem,crown,own,rng)
  tiers(far,kind,name,stem,own,rng)
  return plant
}
// Middle distance: every bough is one picture that follows its line, and a second
// one hangs below the long ones.
function wholeBoughs(list,kind,stem,crown,{whole,skirt},rng){
  for(const {pts,long,t,root,main} of crown){
    frame(pts,.5)
    onLine(pts,.05,foot)
    dir.copy(onLine(pts,.9,point)).sub(foot)
    const reach=dir.length()*1.22
    square(dir,face.copy(over).addScaledVector(side,.3*(rng()-.5)))
    onLine(pts,.72,point)
    put(list,foot,dir,face,reach,Math.min(reach*1.05,.62+.60*long),whole,root,lightOf(kind,stem,point,t),.30)
    if(!main||long<.9)continue
    // Seen from the side a level bough is a line. This one fills it.
    onLine(pts,.30,foot)
    foot.y+=.10*long
    dir.set(along.x*.55,-.62,along.z*.55)
    face.copy(along).setY(.35)
    square(dir,face)
    put(list,foot,dir,face,.62+.34*long,.70+.46*long,skirt,root,lightOf(kind,stem,point,t)*.86,0)
  }
}
// From afar: a few steep skirts of pointed pictures. Their outline alone, with no
// picture on them, is already the outline of the tree.
function tiers(list,kind,name,stem,{whole},rng){
  const {high,radius,profile,base}=kind,low=base*high,count=6,sides=name==='spruce'?[7,7,6,6,5,4]:[6,6,5,5,4,4]
  for(let i=0;i<count;i++){
    // The tiers get shorter upwards, as the boughs do.
    const a=1-Math.pow(1-i/count,1.18),b=1-Math.pow(1-Math.min(1,(i+1.62)/count),1.18),n=sides[i],turn=i*.9+rng()
    const top=lerp(low,high,b),foot0=lerp(low,high,a)-.55*(1-a),out=radius*profile(Math.max(.02,a))*1.05
    // A kite is widest at KITE of its length. Its corners end there where the crown
    // ends, or the spire of the tree would be as blunt as a column.
    const crown=radius*profile(clamp((lerp(top,foot0,KITE)-low)/(high-low),0,1))*1.06
    const wide=Math.min(2*out*Math.tan(Math.PI/n)*1.6+.25,2*Math.sqrt(Math.max(.02,crown*crown-(out*KITE)**2)))
    for(let k=0;k<n;k++){
      const w=turn+(k+.24*(rng()-.5))*TAU/n,r=out*(.88+.26*rng()),drop=top-foot0+(rng()-.5)*.5
      stemAt(stem,top,foot)
      foot.y+=.15
      dir.set(Math.sin(w)*r,-drop,Math.cos(w)*r)
      const long=dir.length()
      face.set(Math.sin(w),.55,Math.cos(w))
      square(dir,face)
      put(list,foot,dir,face,long,wide*r/out,whole,(lerp(low,high,(a+b)/2))/high,.92,-1)
    }
  }
}
function* bareTree(kind,name,rng){
  const stem=straightStem(kind,rng),tubes=[],cards=[[],[],[]],[far,middle,near]=cards,{high,radius,profile,bare}=kind
  const count=96
  for(let i=0;i<count;i++){
    const u=(i+.7*rng())/count,y=high*(bare+(1-bare)*.95*Math.pow(u,.9)),a=i*GOLDEN+(rng()-.5)*.8,whole=rng()<.55
    const long=radius*profile(u)*(whole?.75+.65*rng():.10+.30*rng())
    deadBough(near,tubes,stem,y,a,long,y/high,rng,.12)
    if(!whole)continue
    const pts=tubes.at(-1).pts
    onLine(pts,.02,foot)
    dir.copy(onLine(pts,1,point)).sub(foot)
    const reach=dir.length()*1.25
    frame(pts,.5)
    for(const f of i%3?[1]:[0,1]){
      square(dir,face.copy(f?over:side).addScaledVector(side,.4*(rng()-.5)))
      put(middle,foot,dir,face,reach,reach*.9,C.bareBough,y/high,.8,0)
      if(i%3===0)put(far,foot,dir,face,reach*1.15,reach,C.bareBough,y/high,.9,0)
    }
    if(i%8===7)yield
  }
  return {kind,name,stem,tubes,cards,high}
}

// ---- trees with a crown of pads: pine, birch and beech ----
const PADS={
  pine:{near:[C.pine,C.pine2],size:1,wide:1,whole:C.pineBough,cap:C.pineCap,fold:.18,scale:2.5,flat:.62,lids:1,hang:0,far:14,core:2,farScale:1.85},
  birch:{near:[C.birch],size:1.22,wide:.5,whole:C.birchBough,cap:C.birchBough,fold:.10,scale:2.4,flat:1.05,lids:0,hang:.58,far:19,core:4,farScale:1.75},
  beech:{near:[C.beech,C.beech2],size:1.12,wide:1,whole:C.beechBough,cap:C.beechBough,fold:.24,scale:2.45,flat:.9,lids:0,hang:0,far:21,core:5,farScale:1.6}
}
const near3=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)+Math.abs(a.z-b.z)<1e-4
function* paddedTree(kind,name,rng){
  const own=PADS[name],grown=growTree(kind.tree,rng),{stem,limbs,boughs,branchlets,pads,sprays,sky}=grown,high=kind.high
  yield
  const tubes=[],cards=[[],[],[]],[far,middle,near]=cards
  for(const b of limbs)tubes.push({pts:b.pts,r:b.r,root:Math.max(.02,b.pts[0].y/high),sides:7,sky:.62})
  // A bough hangs from the stem or from a limb, and falls with it.
  for(const [n,b] of boughs.entries()){
    const limb=limbs.findIndex(l=>l.pts.some(p=>near3(p,b.pts[0])))
    pads[n].root=limb<0?Math.max(.02,b.pts[0].y/high):tubes[limb].root
    tubes.push({pts:b.pts,r:b.r,root:pads[n].root,sides:5,sky:.6})
  }
  for(const b of branchlets)if(!b.pad.inside)tubes.push({pts:[b.pts[0],b.pts[1],b.pts[3]],r:[b.r[0],b.r[1],b.r[3]],root:b.pad.root,sides:3,sky:.6})
  yield
  let i=0
  for(const [n,{pad}] of branchlets.entries()){
    for(let k=0,count=(pad.inside?3:kind.tree.fullness)+1;k<count;k++,i+=SPRAY){
      foot.set(sprays[i],sprays[i+1],sprays[i+2])
      dir.set(sprays[i+3],sprays[i+4],sprays[i+5])
      face.set(sprays[i+6],sprays[i+7],sprays[i+8])
      if(own.hang)dir.multiplyScalar(1-own.hang).addScaledVector(UP,-own.hang)
      else if(name==='pine')dir.addScaledVector(UP,.45)
      square(dir,face)
      const long=sprays[i+9]*own.size,cell=own.near[(n+k)%own.near.length]
      put(near,foot,dir,face,long,long*own.wide,cell,pad.root,sky(foot.x+dir.x*long*.6,foot.y+dir.y*long*.6,foot.z+dir.z*long*.6),own.fold)
    }
    if(n%60===59)yield
  }
  padCards(middle,pads,own,sky,rng,kind.tree,own.scale,3,own.lids)
  // From afar: a few pads all over the crown, and some in its middle that close it.
  const shell=spread(pads.filter(p=>!p.inside),own.far),core=pads.filter(p=>p.inside)
  padCards(far,[...shell,...core.length?spread(core,own.core):[]],own,sky,rng,kind.tree,own.scale*own.farScale*.78,2,own.lids)
  return {kind,name,stem,tubes,cards,high}
}
// A pad as a few pictures of a whole bough that stand across each other.
function padCards(list,pads,{whole,cap,flat,hang,size},sky,rng,{top,base,radius,spray},scale,turns,lids){
  const inset=vec()
  for(const pad of pads){
    // A picture that is larger than the pad stands further in, so that the crown
    // keeps its outline: how far it would reach out, times the way from the middle.
    const aside=Math.max(-.1,pad.wide*scale*.5-pad.wide*.7-spray*size*.6),high=Math.max(0,pad.wide*scale*flat*.5-pad.wide*.35-spray*size*.7)
    inset.set(-pad.p.x/radius*aside,(.5-(pad.p.y-base)/(top-base))*2*high,-pad.p.z/radius*aside)
    const wide=pad.wide*scale,spin=rng()*TAU,count=pad.inside&&turns>2?1:turns
    const light=sky(pad.p.x+pad.out.x*.3,pad.p.y+pad.out.y*.3,pad.p.z+pad.out.z*.3)
    for(let k=0;k<count+lids;k++){
      const lid=k===count,a=spin+k*Math.PI/count
      if(lid){
        // A cushion of a pine is flat: this one lies on it and is seen from above.
        dir.set(Math.sin(spin),.1,Math.cos(spin))
        face.set(0,1,0)
        square(dir,face)
        foot.copy(pad.p).add(inset).addScaledVector(dir,-wide*.48)
        foot.y+=wide*.08
        put(list,foot,dir,face,wide,wide,cap,pad.root,light,0)
        continue
      }
      face.set(Math.sin(a),.25,Math.cos(a))
      if(face.dot(pad.out)<0)face.multiplyScalar(-1)
      dir.copy(UP).addScaledVector(pad.out,hang?.1:.35)
      if(hang)dir.multiplyScalar(-1)
      square(dir,face)
      foot.copy(pad.p).add(inset).addScaledVector(dir,-wide*flat*.5)
      put(list,foot,dir,face,wide*flat,wide,whole,pad.root,light,0)
    }
  }
}
function spread(list,count){
  const chosen=[list[0]]
  while(chosen.length<Math.min(count,list.length)){
    let best=null,score=-1
    for(const s of list){
      let gap=1e9
      for(const c of chosen)gap=Math.min(gap,s.p.distanceToSquared(c.p))
      if(gap>score){score=gap;best=s}
    }
    chosen.push(best)
  }
  return chosen
}

// One individual, in small steps: `yield` marks where a picture may come between.
export function* growing(name,twin=0){
  const kind=WOODS[name],rng=seeded(kind.seed*97+twin*7717+13)
  return yield* (kind.tree?paddedTree:name==='dead'?bareTree:ringedTree)(kind,name,rng)
}
export function grown(name,twin=0){
  const steps=growing(name,twin)
  for(;;){
    const {done,value}=steps.next()
    if(done)return value
  }
}
