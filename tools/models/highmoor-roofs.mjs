import {FINISH as F} from '../../src/game/finishes.js'
import {Bag,box,face,rod,ball,turnedOn,dice,range,sides} from './hills-tools.mjs'

// Roofs of Highmoor: broad shingles held down by poles and stones, a board with
// a sawn edge along the gable, snow that is left where the sun does not come.
// A slope lies in its own frame: x along the eave, y up the slope, z out of it.
const W=5.5,LONG=6.2,TOP=.1
export const POLES=[-2.35,-.55,1.25,2.75]

// A boulder that three knocks of a hammer would not improve.
function rock(x,y,z,r,roll,fine){
  const mesh=ball(0,0,0,r,fine?7:4,fine?4:2,.62),a=roll()*6.3
  return mesh.map(v=>{
    const k=1+.22*Math.sin(v[0]*31+v[1]*17+a)*Math.cos(v[2]*23)
    v[0]*=k*1.25;v[1]*=k;v[2]*=k
  }).turned(0,Math.PI/2).turned(2,a).moved(x,y,z+r*.42)
}
export function roof(fine){
  const bag=new Bag(),roll=dice(77)
  bag.put(F.WOOD,box(0,0,-.03,W-.02,LONG-.04,.06,'f'))
  for(const y of POLES){
    bag.put(F.WOOD,fine?rod([-W/2,y,TOP+.05],[W/2,y,TOP+.05],.05,6):box(0,y,TOP+.045,W,.1,.09,'nlr'))
    for(let i=0;i<4;i++)bag.put(F.STONE,rock(-W/2+(i+.5)*W/4+(roll()-.5)*.6,y+.16,TOP,.15+roll()*.07,roll,fine))
  }
  if(!fine){
    const sheet=face([-W/2,-LONG/2,TOP],[W/2,-LONG/2,TOP],[W/2,LONG/2,TOP],[-W/2,LONG/2,TOP])
    for(const v of sheet.v){v[3]=0;v[4]=-.045;v[5]=.999}
    // Every sixth course throws a line of shade that carries across the valley.
    return bag.put(F.OWN,sheet,box(0,0,.05,W,LONG,.1,'nf')).put(F.GAP,...range(9,i=>box(0,-LONG/2+(i+1)*LONG/10,TOP+.002,W,.035,.002,'nlrtb')))
  }
  const n=30,step=LONG/n
  for(let i=0;i<n;i++){
    const y=-LONG/2+i*step
    for(let x=-W/2;x<W/2-.03;){
      const wide=Math.min(W/2-x,.2+roll()*.24),z=TOP+.012+roll()*.016,low=y-(roll()<.25?.03:0),t=(roll()-.5)*.012
      bag.put(F.OWN,face([x+.005,low,z],[x+wide-.005,low,z+t],[x+wide-.005,y+step+.02,TOP-.004],[x+.005,y+step+.02,TOP-.004]),face([x+.005,low,TOP-.03],[x+wide-.005,low,TOP-.03],[x+wide-.005,low,z+t],[x+.005,low,z]))
      x+=wide
    }
  }
  // Rafters below, whose ends show at the eave, and a gutter hewn out of a trunk.
  for(let i=0;i<7;i++)bag.put(F.WOOD,box(-W/2+(i+.5)*W/7,-.0,-.13,.11,LONG-.02,.16,'f'))
  bag.put(F.WOOD,box(0,-LONG/2-.1,.0,W,.02,.17),box(0,-LONG/2-.05,-.09,W,.12,.02),box(0,-LONG/2+.0,.0,W,.02,.17)).put(F.GAP,box(0,-LONG/2-.05,-.07,W-.02,.07,.01,'nlrtb'))
  for(let i=0;i<5;i++)bag.put(F.BLACK,box(-W/2+.4+i*(W-.8)/4,-LONG/2-.05,-.0,.03,.14,.2,'f'))
  return bag.put(F.OWN,box(0,0,.05,W,LONG,.1,'nftb'))
}
export function ridge(fine){
  const bag=new Bag(),w=5,h=.14,d=.5
  for(const s of sides){
    const a=[[-w/2,h/2+.02,0],[-w/2,-h/2+.02,s*d/2],[w/2,-h/2+.02,s*d/2],[w/2,h/2+.02,0]]
    bag.put(F.WOOD,s>0?face(...a):face(...a.reverse()))
  }
  if(fine)for(let i=0;i<6;i++)bag.put(F.WOOD,box(-w/2+.4+i*(w-.8)/5,h/2+.03,0,.12,.05,.34)).put(F.STONE,rock(-w/2+.8+i*(w-.8)/5.4,.2,h/2,.1,dice(i+3),true).turned(0,-Math.PI/2).moved(0,h/2+.03,0))
  return bag
}
// The board under the edge of the roof at the gable, sawn into scallops.
export function barge(fine){
  const bag=new Bag().put(F.WOOD_TINT,box(0,0,.02,.07,LONG,.26))
  if(!fine)return bag.put(F.CREAM,...sides.map(s=>box(s*.037,0,-.08,.004,LONG,.03,'nftb')))
  const n=26
  for(let i=0;i<n;i++){
    const y=-LONG/2+(i+.5)*LONG/n,r=LONG/n*.46,low=-.11
    for(const s of sides){
      const ring=range(6,k=>[s*.035,y+Math.cos(k/5*Math.PI)*r,low-Math.sin(k/5*Math.PI)*r*1.05])
      bag.put(F.WOOD_TINT,s>0?face(...ring):face(...ring.reverse()))
    }
    for(let k=0;k<5;k++){
      const at=t=>[y+Math.cos(t/5*Math.PI)*r,low-Math.sin(t/5*Math.PI)*r*1.05],[a,b]=at(k),[c,e]=at(k+1)
      bag.put(F.WOOD_TINT,face([-.035,a,b],[-.035,c,e],[.035,c,e],[.035,a,b]))
    }
  }
  return bag.put(F.CREAM,...sides.map(s=>box(s*.037,0,-.07,.005,LONG,.025,'nf'))).put(F.WOOD,box(0,0,.165,.13,LONG+.02,.035))
}
// What is left on a northern roof: a field that hangs from the ridge. Its upper edge is
// nearly straight, the sun eats into it from below, and there it is thickest because it
// has slipped.
export function snow(fine){
  const bag=new Bag(),n=fine?34:15,wave=(a,...list)=>list.reduce((sum,[f,p,k])=>sum+k*Math.sin(a*f+p),0)
  const low=x=>-1.02+wave(x,[1.7,.6,.3],[3.9,2.1,.15],[8.3,.4,fine?.075:.04],[17,1,fine?.035:0]),high=x=>1.44+wave(x,[2.3,1,.05],[6.1,2,.03])
  const side=y=>wave(y,[2.1,.3,.13],[5.3,1.2,.07])
  const rows=[[0,0],[.028,.075],[.1,.105],[.34,.085],[.68,.07],[.95,.045],[1,0]],at=(i,j)=>{
    const u=i/n,[v,z]=rows[j],edge=Math.min(u,1-u)*n,x=-1.9+3.8*u,y=low(x)+(high(x)-low(x))*v
    return [x+(edge<1?side(y)*(u<.5?1:-1):0),y,edge?z*(edge<2&&fine?.8:1)*(1+.3*Math.sin(x*5+y*3)*Math.sin(y*4.4)):0]
  }
  for(let i=0;i<n;i++)for(let j=0;j<rows.length-1;j++)bag.put(F.SNOW,face(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)))
  return smoothed(bag)
}
// What is left on a meadow: a thin patch with bays and tongues, and crumbs around it.
export function drift(fine){
  const bag=new Bag(),n=fine?52:24,patch=(x,y,r,turn,count,ragged)=>{
    const rim=range(count,i=>{
      const a=i/count*Math.PI*2+turn,k=1+ragged*(.3*Math.sin(a*2+.4)+.22*Math.sin(a*3+1.3)+.2*Math.sin(a*5+2.2)+.12*Math.sin(a*8+.7)+(fine?.08*Math.sin(a*13):0))
      return [Math.cos(a)*r*k,Math.sin(a)*r*.72*k]
    })
    const rings=[[1,0],[.9,.035],[.66,.062],[.34,.075],[0,.08]]
    for(let j=0;j<rings.length-1;j++)for(let i=0;i<count;i++){
      const [a,za]=rings[j],[b,zb]=rings[j+1],[u,v]=rim[i],[s,t]=rim[(i+1)%count],q=r>1?1:.55
      bag.put(F.SNOW,b?face([x+u*a,y+v*a,za*q],[x+s*a,y+t*a,za*q],[x+s*b,y+t*b,zb*q],[x+u*b,y+v*b,zb*q]):face([x+u*a,y+v*a,za*q],[x+s*a,y+t*a,za*q],[x,y,zb*q]))
    }
  }
  patch(0,0,1.45,0,n,1)
  for(const [x,y,r,turn] of [[1.75,.75,.3,1],[-1.7,-.85,.36,2.4],[1.2,-1.2,.24,.3],[-1.35,1.1,.2,4],[1.95,-.2,.17,2]])patch(x,y,r,turn,fine?14:7,.55)
  return smoothed(bag)
}
// One soft surface: every corner takes the mean of the faces that meet there.
export function smoothed(bag){
  for(const mesh of bag.sets.values()){
    const sums=new Map(),key=v=>v[0].toFixed(3)+','+v[1].toFixed(3)+','+v[2].toFixed(3)
    for(const v of mesh.v){
      const s=sums.get(key(v))??sums.set(key(v),[0,0,0]).get(key(v))
      for(let k=0;k<3;k++)s[k]+=v[3+k]
    }
    mesh.v=mesh.v.map(v=>{
      const s=sums.get(key(v)),l=Math.hypot(...s)||1,w=v.slice()
      for(let k=0;k<3;k++)w[3+k]=s[k]/l
      return w
    })
  }
  return bag
}
// A stack with a roof of its own: a slab on four stones, one more to hold it.
export function chimney(fine){
  const bag=new Bag(),w=.95,h=1.4,roll=dice(9)
  bag.put(F.OWN,box(0,h/2-.15,0,w,h-.3,w,'tb')).put(F.STONE,box(0,h-.27,0,w+.14,.1,w+.14))
  for(const a of sides)for(const b of sides)bag.put(F.STONE,box(a*.34,h-.1,b*.34,.2,.26,.2,'tb'))
  bag.put(F.GAP,box(0,h-.215,0,w-.2,.01,w-.2,'b')).put(F.SLATE,box(0,h+.06,0,w+.4,.07,w+.4),box(.02,h+.13,-.02,w+.2,.06,w+.16)).put(F.STONE,rock(.05,.05,h+.13,.17,roll,fine).turned(0,-Math.PI/2))
  if(fine)for(const s of sides)bag.put(F.STONE,...range(5,i=>box(s*(w/2-.09),.12+i*.22,w/2+.008,i%2?.26:.18,.19,.02,'n')))
  return bag
}
export {rock,turnedOn}
