import {FINISH as F} from '../../src/game/finishes.js'
import {Bag,box,face,prism,moulding,rod,field,turnedOn,disc,hoop,ball,dice,range,sides,TAU} from './hills-tools.mjs'

// The chapel: white walls on a foot of field stones, a square tower with a clock,
// an open belfry and a needle of shingles that one sees from the pass.
const four=(bag,make)=>{
  for(let k=0;k<4;k++){
    const side=new Bag()
    make(side,k)
    bag.with(side,m=>m.turned(1,k*Math.PI/2))
  }
  return bag
}
// Points of a round arch of radius r on posts that begin at `low`.
const arch=(r,low,spring,n=8)=>[[r,low],...range(n+1,i=>[Math.cos(i/n*Math.PI)*r,spring+Math.sin(i/n*Math.PI)*r]),[-r,low]]
function band(bag,finish,inner,outer,z0,z1){
  for(let i=0;i<inner.length-1;i++){
    const [a,b]=inner[i],[c,d]=inner[i+1],[e,f]=outer[i+1],[g,h]=outer[i]
    bag.put(finish,face([a,b,z1],[g,h,z1],[e,f,z1],[c,d,z1]),face([g,h,z1],[g,h,z0],[e,f,z0],[e,f,z1]),face([a,b,z0],[a,b,z1],[c,d,z1],[c,d,z0]))
  }
}
function foot(bag,w,z,high,roll){
  const rows=Math.round(high/.27)
  for(let r=0;r<rows;r++)for(let x=-w/2;x<w/2-.04;){
    let wide=.3+roll()*.5
    if(w/2-x-wide<.2)wide=w/2-x
    bag.put(F.STONE,field(x+wide/2,(r+.5)*high/rows,z,wide-.024,high/rows-.022,.03+roll()*.035,.04))
    x+=wide
  }
}
export function shaft(fine){
  const bag=new Bag(),w=4,h=12,z=w/2,roll=dice(5)
  bag.put(F.OWN,box(0,h/2,0,w,h,w,'tb'))
  four(bag,(side,k)=>{
    if(fine)foot(side,w+.06,z,1.1,roll)
    else side.put(F.STONE,box(0,.55,z+.02,w+.08,1.1,.06,'nb'))
    // Corner stones, a string course under the clock, a cornice.
    for(const s of sides)for(let i=0;i<(fine?18:9);i++){
      const n=fine?18:9,high=(h-1.6)/n,wide=i%2?.62:.4
      side.put(F.STONE,fine?field(s*(z-wide/2+.02),1.15+(i+.5)*high,z,wide,high-.025,.03,.03):box(s*(z-wide/2+.02),1.15+(i+.5)*high,z+.012,wide,high-.05,.03,'n'))
    }
    side.put(F.STONE,moulding([[z,8.3],[z+.13,8.24],[z+.13,8.16],[z+.02,8.08],[z,8.08]],-z-.08,z+.08),moulding([[z+.32,h+.12],[z+.32,h],[z+.14,h-.14],[z,h-.2]],-z-.3,z+.3))
    // Two narrow windows, one over the other.
    if(k!==0)for(const y of [3.4,6.2])window(side,0,y,.24,1.05,z,fine)
    else window(side,0,6.3,.28,1.1,z,fine)
    if(k!==2)clock(side,0,10,z,.98,fine)
  })
  portal(bag,z,fine)
  return bag.put(F.STONE,box(0,h+.1,0,w+.6,.05,w+.6,'b'))
}
function window(bag,x,y,r,spring,z,fine){
  const low=0,line=arch(r,low,spring-r,fine?8:4),out=arch(r+.13,low,spring-r,fine?8:4),at=m=>m.moved(x,y,0),own=new Bag()
  band(own,F.STONE,line,out,z,z+.07)
  own.put(F.WINDOW,prism(line,z+.004,z+.012,'ns')).put(F.STONE,box(0,-.06,z+.06,r*2+.4,.1,.16,'n'))
  if(fine)own.put(F.DARK_STEEL,box(0,spring*.45,z+.02,.02,spring*.95,.012,'ntb'),...range(4,i=>box(0,.12+i*spring*.24,z+.02,r*2,.018,.012,'nlr')))
  // A wreath of paint around it, as on the old houses of the valley.
  if(fine)band(own,F.SAND,arch(r+.17,low,spring-r,8),arch(r+.23,low,spring-r,8),z,z+.006)
  bag.with(own,at)
}
function clock(bag,x,y,z,r,fine){
  const n=fine?28:12,own=new Bag()
  own.put(F.BLACK,disc(0,0,z,r,n,.05)).put(F.CREAM,disc(0,0,z+.05,r*.86,n,.012))
  const mark=(a,from,to,w)=>{
    const s=Math.sin(a),c=Math.cos(a)
    return face([s*from-c*w,c*from+s*w,z+.066],[s*from+c*w,c*from-s*w,z+.066],[s*to+c*w,c*to-s*w,z+.066],[s*to-c*w,c*to+s*w,z+.066])
  }
  own.put(F.BLACK,...range(12,i=>mark(i/12*TAU,r*.66,r*.8,i%3?.02:.04))).put(F.BRASS,mark(.95,-.1,r*.5,.035),mark(-1.2,-.14,r*.74,.026))
  bag.with(facing(own),m=>m.moved(x,y,0))
}
// Flat marks that look out of the wall, whichever way they were drawn.
function facing(bag){
  for(const mesh of bag.sets.values())for(let i=0;i<mesh.v.length;i+=3){
    const [a,b,c]=mesh.v.slice(i,i+3)
    if(a[5]>=-.5)continue
    for(const v of new Set([a,b,c]))if(!v.turned){v[3]*=-1;v[4]*=-1;v[5]*=-1;v.turned=true}
    mesh.v[i+1]=c;mesh.v[i+2]=b
  }
  return bag
}
function portal(bag,z,fine){
  const n=fine?10:5,line=o=>arch(.95+o,0,2.1,n)
  band(bag,F.STONE,line(0),line(.14),z,z+.16);band(bag,F.STONE,line(.14),line(.36),z,z+.3)
  bag.put(F.WOOD,prism(line(0),z+.02,z+.06,'ns')).put(F.STONE,box(0,.08,z+.7,3.2,.16,1.4,'nb'))
  if(!fine)return
  bag.put(F.GAP,box(0,1.5,z+.062,.016,3,.002,'nlrtb'),...[-.63,-.32,.32,.63].map(x=>box(x,1.35,z+.062,.008,2.6,.002,'nlrtb'))).put(F.STONE,box(0,.0,z+1.5,3.8,.12,.7,'nb'))
  for(const s of sides)bag.put(F.BLACK,...[.5,1.5,2.2].map(y=>box(s*.5,y,z+.068,.74,.05,.012,'n')),hoop(s*.14,1.2,z+.08,.07,.012,12,4))
}
// Four posts of stone under round arches. One looks through at the bell.
export function belfry(fine){
  const bag=new Bag(),w=3.9,h=3.6,z=w/2,r=.98,low=.5,spring=2.0,n=fine?10:5
  four(bag,side=>{
    side.put(F.OWN,...sides.map(s=>box(s*(z+r)/2,h/2,z-.2,z-r,h,.4,'tb')),box(0,low/2,z-.2,r*2,low,.4,'lrb'))
    for(let i=0;i<n;i++){
      const a=i/n*Math.PI,b=(i+1)/n*Math.PI,p=t=>[Math.cos(t)*r,spring+Math.sin(t)*r],[x,y]=p(a),[u,v]=p(b)
      side.put(F.OWN,face([x,y,z],[x,h,z],[u,h,z],[u,v,z]),face([u,v,z-.4],[u,h,z-.4],[x,h,z-.4],[x,y,z-.4]),face([x,y,z-.4],[x,y,z],[u,v,z],[u,v,z-.4]))
    }
    band(side,F.STONE,arch(r,low,spring,n),arch(r+.14,low,spring,n),z,z+.06)
    side.put(F.STONE,moulding([[z+.42,h+.14],[z+.42,h+.02],[z+.16,h-.14],[z,h-.2]],-z-.4,z+.4),box(0,low,z-.12,r*2+.3,.1,.5))
    if(fine)side.put(F.BLACK,...range(7,i=>rod([-r+.1+i*(r*2-.2)/6,low,z-.1],[-r+.1+i*(r*2-.2)/6,low+.72,z-.1],.012,4)),box(0,low+.74,z-.1,r*2,.03,.03))
  })
  return bag.put(F.WOOD,box(0,2.75,0,w-.5,.22,.26),box(0,.02,0,w-.4,.06,w-.4,'b'))
}
// Eight sides that flare out at the foot, in courses of shingles.
export function steeple(fine){
  const bag=new Bag(),h=14,shape=[[2.55,0],[2.1,.55],[1.72,1.6],[1.38,3.2]],top=[.055,12.7]
  const line=[...shape,...range(fine?26:3,i=>{const t=(i+1)/(fine?26:3);return [1.38+(top[0]-1.38)*t,3.2+(top[1]-3.2)*t]})]
  const at=(r,y,k)=>{const a=(k+.5)/8*TAU;return [Math.sin(a)*r,y,Math.cos(a)*r]}
  for(let i=0;i<line.length-1;i++){
    const [r,y]=line[i],[q,v]=line[i+1]
    for(let k=0;k<8;k++){
      bag.put(F.OWN,face(at(r,y,k),at(r,y,k+1),at(q,v,k+1),at(q,v,k)))
      // Every course hangs over the one below.
      if(fine&&i>2)bag.put(F.OWN,face(at(q+.02,v-.02,k),at(q+.02,v-.02,k+1),at(q-.0,v+.03,k+1),at(q-.0,v+.03,k)))
    }
  }
  for(let k=0;k<8;k++)bag.put(F.WOOD,face(at(2.55,0,k+1),at(2.55,0,k),at(.4,.02,k),at(.4,.02,k+1)))
  bag.put(F.BRASS,ball(0,12.9,0,.26,fine?12:7,fine?7:4),turnedOn([[.09,12.5],[.05,13.1],[.028,14.9]],6),box(0,14.35,0,.62,.075,.06),box(0,14.55,0,.075,.9,.07))
  // Four small dormers with slats, so that one hears the bell.
  for(let k=0;k<4;k++){
    const own=new Bag().put(F.WOOD_TINT,box(0,2.35,1.35,.56,.7,.6,'nb')).put(F.GAP,box(0,2.32,1.655,.36,.46,.004,'nlrtb'))
      .put(F.OWN,prism([[-.42,2.66],[.42,2.66],[0,3.12]],.9,1.78,'n'))
    if(fine)own.put(F.WOOD,...range(4,i=>box(0,2.16+i*.11,1.665,.36,.05,.03,'n')))
    bag.with(own,m=>m.turned(1,k*Math.PI/2))
  }
  return bag
}
// A bay of the nave with its tall window and two flat buttresses.
export function nave(fine){
  const bag=new Bag(),w=5.6,h=4.6,z=.25,roll=dice(29)
  bag.put(F.OWN,box(0,h/2,0,w,h,.5))
  if(fine)foot(bag,w,z,.82,roll)
  else bag.put(F.STONE,box(0,.41,z+.02,w,.82,.05,'nb'))
  for(const s of sides)bag.put(F.OWN,box(s*(w/2-.2),1.7,z+.16,.4,3.4,.34,'nb')).put(F.STONE,face([s*(w/2-.2)-.24,3.36,z+.37],[s*(w/2-.2)+.24,3.36,z+.37],[s*(w/2-.2)+.24,3.82,z],[s*(w/2-.2)-.24,3.82,z]),box(s*(w/2-.2),3.35,z+.18,.48,.06,.4,'n'))
  window(bag,0,1.5,.42,2.35,z,fine)
  return bag.put(F.STONE,moulding([[z+.2,h+.02],[z+.2,h-.08],[z+.06,h-.22],[z,h-.24]],-w/2,w/2))
}
