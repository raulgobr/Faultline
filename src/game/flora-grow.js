import {vec,clamp,TAU,UP} from './common.js'

// How a tree grows, in metres for a tree of scale 1. The stem sheds limbs, a
// limb carries boughs, a bough fans out into branchlets, and those hold the
// sprays: twigs with leaves of true size. Foliage therefore sits in pads with
// sky between them, as it does on a real tree, and never in one solid ball.

const crown=vec(),across=vec(),over=vec(),along=vec(),point=vec(),face=vec()
const GOLDEN=2.39996,CLEAR=2.45,HEAD=1.98

function envelope(kind,rng){
  const {radius,profile}=kind,phase=[rng()*TAU,rng()*TAU,rng()*TAU]
  return (t,a)=>radius*profile(clamp(t,.004,.996))*
    (1+.13*Math.sin(2*a+phase[0]+3*t)+.10*Math.sin(3*a+phase[1]-4*t)+.06*Math.sin(5*a+phase[2]+7*t))
}

// Best of several candidates: an even cover of the outline with no visible rows.
function padSites(kind,reach,rng){
  const {top,base,pads,profile,droop}=kind,height=top-base,sites=[]
  // The outline shared out among the outer pads gives the width of one.
  let skin=0
  for(let i=0;i<40;i++)skin+=TAU*reach((i+.5)/40,i)*height/40*1.12
  const wide=Math.sqrt(skin/(pads*.8*Math.PI))*1.16
  for(let i=0;i<pads;i++){
    // A fifth of the pads stay inside, thin and shaded: they close the view
    // through the middle and leave the outer ones standing in front of dusk.
    const inside=i%5===4
    let best,score=-1
    for(let n=0;n<11;n++){
      let t=rng()
      while(profile(t)<rng()*.96)t=rng()
      const a=rng()*TAU,r=Math.max(.05,(inside?.2+.4*rng():1)*reach(t,a)-(inside?0:wide*(.42+.16*rng())))
      const p=vec(Math.sin(a)*r,base+t*height,Math.cos(a)*r)
      let gap=9
      for(const s of sites)gap=Math.min(gap,p.distanceToSquared(s.p))
      if(gap>score){score=gap;best={p,t,a,inside}}
    }
    best.wide=wide*(.78+.42*rng())*(inside?.8:1)
    // Pads lean to the light: outwards at the side, upwards at the top. The
    // lowest ones hang.
    best.out=vec(Math.sin(best.a),.35+1.5*Math.max(0,best.t-.45)-droop*4*(1-best.t),Math.cos(best.a)).normalize()
    if(best.t<.16&&!inside)best.p.y-=.10+droop*1.6
    // They still clear the head of whoever walks below.
    best.p.y=Math.max(best.p.y,CLEAR+best.wide*.75)
    sites.push(best)
  }
  return sites
}

// Quadratic curve that leaves the parent along the grain and then turns out,
// with a slight wander: no branch is a clean arc.
function bend(a,b,lift,out,n,wander=0,phase=0){
  const c=a.clone().lerp(b,.45),pts=[]
  c.y+=lift
  c.x+=out.x
  c.z+=out.z
  for(let i=0;i<=n;i++){
    const u=i/n,k=wander*Math.sin(u*Math.PI)
    const p=a.clone().multiplyScalar((1-u)*(1-u)).addScaledVector(c,2*u*(1-u)).addScaledVector(b,u*u)
    p.x+=k*Math.sin(u*8+phase)
    p.y+=k*.7*Math.sin(u*6.1+phase*2)
    p.z+=k*Math.cos(u*7.3+phase)
    pts.push(p)
  }
  return pts
}

function stemOf(kind,rng){
  const {top,base,girth,leader}=kind,crest=base+leader*(top-base)
  const lean=vec((rng()-.5)*.44,0,(rng()-.5)*.44),phase=rng()*6,pts=[]
  for(let i=0;i<=12;i++){
    const u=i/12,k=u*u,y=-.12+(crest+.12)*u
    pts.push(vec(lean.x*k+.06*Math.sin(u*6.4+phase),y,lean.z*k+.06*Math.cos(u*5.3+phase*1.7)))
  }
  // The foot stands on the spot that was planted.
  const foot=pts[0].clone().setY(0)
  for(const [i,p] of pts.entries())p.addScaledVector(foot,-Math.max(0,1-i/5))
  const width=y=>girth*.5*(1+.42*Math.exp(-Math.max(0,y)*5.2))*(y<base?1-.17*y/base:
    .83*Math.pow(Math.max(.02,1-(y-base)/(crest-base+.8)),.8))
  return {pts,r:pts.map(p=>Math.max(.016,width(p.y))),width,crest}
}

function limbsOf(kind,reach,{pts:stem,width,crest},rng){
  const {top,base,limbs,leader,droop}=kind,height=top-base,turn=rng()*TAU,out=[]
  for(let i=0;i<limbs;i++){
    const u=(i+.5)/limbs,a=turn+i*GOLDEN+(rng()-.5)*.5
    // A forked crown sends its limbs up together. A leader sheds them in turn.
    const from=leader>.6?base*.88+u*(crest-base)*.94:base*.90+u*(crest-base)*.8
    const t=leader>.6?clamp((from-base)/height+.10-droop*.7*(1-u),.03,.95):.30+.62*rng()
    const k=clamp((from+.12)/(crest+.12)*12,0,11.99),j=Math.floor(k),at=stem[j].clone().lerp(stem[j+1],k-j)
    const r=reach(t,a)*.70,end=vec(Math.sin(a)*r,base+t*height,Math.cos(a)*r)
    const span=end.distanceTo(at),rise=(leader>.6?.05+.12*u:-.10)*span
    const pts=bend(at,end,rise,vec(Math.sin(a)*span*.05,0,Math.cos(a)*span*.05),8,span*.035,rng()*6)
    const start=Math.min(width(at.y)*.74,.026+span*.024)
    // The collar where a limb leaves the stem, then an even taper.
    out.push({pts,r:pts.map((_,n)=>start*(1-.80*n/8)*(1+.30*Math.exp(-n*1.6))),order:1})
  }
  return out
}

// Every pad hangs from the nearest wood below it.
function boughsOf(kind,sites,parents,rng){
  const nodes=parents.flatMap(b=>b.pts.filter(p=>p.y>kind.base*.86)),out=[]
  for(const s of sites){
    let best,cost=Infinity
    for(const n of nodes){
      const d=n.distanceTo(s.p),c=d+2*Math.max(0,n.y-s.p.y+.25*d)
      if(c<cost){cost=c;best=n}
    }
    const d=best.distanceTo(s.p)
    s.pts=bend(best,s.p,d*.12,vec(),5,d*.05,rng()*6)
    s.r=s.pts.map((_,n)=>(.013+.0125*d)*(1-.62*n/5))
    out.push({pts:s.pts,r:s.r,order:2})
  }
  return out
}

// Branchlets run from the last half of a bough to points spread over its pad.
function branchletsOf(s,rng,list){
  const count=s.inside?5:8
  across.crossVectors(s.out,Math.abs(s.out.y)>.92?vec(1,0,0):UP).normalize()
  over.crossVectors(across,s.out)
  const spin=rng()*TAU
  for(let j=0;j<count;j++){
    const k=(j+.5)/count,a=spin+j*GOLDEN,rim=Math.sqrt(k)*(.86+.28*rng()),u=(.42+.58*(1-k*.7))*5
    const n=Math.min(4,Math.floor(u)),from=s.pts[n].clone().lerp(s.pts[n+1],u-n)
    const end=s.p.clone().addScaledVector(across,Math.cos(a)*rim*s.wide).addScaledVector(over,Math.sin(a)*rim*s.wide*.86)
      .addScaledVector(s.out,s.wide*(.62*(1-rim*rim)-.12+.2*rng()))
    const d=from.distanceTo(end)
    list.push({pts:bend(from,end,d*.06,vec(s.out.x*d*.16,0,s.out.z*d*.16),3,d*.05,rng()*6),
      r:[.0095,.0075,.0055,.003],order:3,pad:s})
  }
}

// Ten numbers a spray: foot, direction, the way its leaves face, size.
export const SPRAY=10
function spraysOf(kind,branchlets,rng){
  const {spray,droop,fullness}=kind,out=[]
  for(const {pts,pad} of branchlets){
    const count=pad.inside?3:fullness
    for(let k=0;k<=count;k++){
      const end=k===count,v=end?1:.24+.72*(k+.35*rng())/count,n=Math.min(2,Math.floor(v*3)),f=v*3-n
      point.copy(pts[n]).lerp(pts[n+1],f)
      along.subVectors(pts[n+1],pts[n]).normalize()
      // Leaves turn to the light: up, and out of the crown. None of them does so exactly.
      crown.set(point.x,0,point.z).normalize()
      face.copy(pad.out).multiplyScalar(.75).addScaledVector(crown,.45)
      face.x+=(rng()-.5)*1.05
      face.y+=.55+(rng()-.5)*.9
      face.z+=(rng()-.5)*1.05
      face.normalize()
      if(!end){
        // Shoots leave to both sides in turn.
        across.crossVectors(face,along).normalize()
        const way=(k&1?1:-1)*(.62+.5*rng())
        along.multiplyScalar(.72).addScaledVector(across,way).addScaledVector(pad.out,.22)
      }
      along.y-=droop*(1.2+rng())
      along.normalize()
      face.addScaledVector(along,-face.dot(along)).normalize()
      const size=spray*(.80+.42*rng()),low=point.y+Math.min(0,along.y)*size-size*.5*Math.hypot(face.x,face.z)-size*.12
      out.push(point.x,point.y+Math.max(0,HEAD-low),point.z,along.x,along.y,along.z,face.x,face.y,face.z,size)
    }
  }
  return out
}

// Share of open sky at a place inside the leaves: rays through a coarse grid
// that knows how much leaf hangs in every cell.
const RAYS=[0,1,0, .7,.7,0, -.7,.7,0, 0,.7,.7, 0,.7,-.7, 1,.1,0, -1,.1,0, 0,.1,1, 0,.1,-1]
const CELL=.42,STRIDE=.46/CELL,STEPS=6
export function skyOf(kind,sprays){
  const half=kind.radius+1,w=Math.ceil(half*2/CELL),h=Math.ceil((kind.top+1)/CELL),grid=new Float32Array(w*w*h)
  for(let i=0;i<sprays.length;i+=SPRAY){
    const size=sprays[i+9],k=size*.5
    const x=(sprays[i]+sprays[i+3]*k+half)/CELL|0,y=(sprays[i+1]+sprays[i+4]*k)/CELL|0,z=(sprays[i+2]+sprays[i+5]*k+half)/CELL|0
    if(x>=0&&y>=0&&z>=0&&x<w&&y<h&&z<w)grid[(y*w+z)*w+x]+=size*size*.30/(CELL*CELL)
  }
  return (x,y,z)=>{
    const l=Math.hypot(x,z)||1,u=(x+half)/CELL,v=y/CELL,t=(z+half)/CELL
    let open=0,weight=0
    for(let n=0;n<RAYS.length;n+=3){
      // The rays that leave the crown count most: light comes from there.
      const a=RAYS[n],b=RAYS[n+1],c=RAYS[n+2],share=(n?1:1.6)*(1+.6*(a*x+c*z)/l)
      let leaf=0
      for(let k=1;k<=STEPS;k++){
        const i=u+a*k*STRIDE|0,j=v+b*k*STRIDE|0,m=t+c*k*STRIDE|0
        if(i>=0&&j>=0&&m>=0&&i<w&&j<h&&m<w)leaf+=grid[(j*w+m)*w+i]
      }
      open+=share*Math.exp(-leaf*.60)
      weight+=share
    }
    // Leaves pass light on to each other, so even the middle is never black.
    return .25+.75*Math.pow(open/weight,.9)
  }
}

export function growTree(kind,rng){
  const reach=envelope(kind,rng),sites=padSites(kind,reach,rng),stem=stemOf(kind,rng)
  const limbs=limbsOf(kind,reach,stem,rng),boughs=boughsOf(kind,sites,[{pts:stem.pts},...limbs],rng),branchlets=[]
  for(const s of sites)branchletsOf(s,rng,branchlets)
  const sprays=spraysOf(kind,branchlets,rng)
  return {kind,stem,limbs,boughs,branchlets,pads:sites,sprays,sky:skyOf(kind,sprays)}
}
