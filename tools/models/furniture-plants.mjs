import {Goods,G,F,TAU,numbers} from './furniture-goods.mjs'
import {Mesh,vertex,unit,cross} from '../../src/game/automotive-mesh.js'

// Plants in pots with leaves of their own instead of cards with a photograph.
// A leaf along a path: `wide` gives its half width at 0 to 1, `fold` lifts both
// halves above the rib.
export function blade(m,path,wide,{fold=.25,number=0,over=[0,1,0]}={}){
  const mesh=new Mesh(),n=path.length-1,rows=path.map((p,i)=>{
    const a=path[Math.max(0,i-1)],b=path[Math.min(n,i+1)],dir=unit(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    let side=cross(dir,over)
    if(Math.hypot(...side)<.05)side=cross(dir,[1,0,0])
    side=unit(...side)
    const up=cross(side,dir),w=wide(i/n)
    const edge=s=>[0,1,2].map(k=>p[k]+side[k]*w*s+up[k]*w*fold)
    const tilt=s=>unit(...[0,1,2].map(k=>up[k]-side[k]*s*fold))
    return [vertex(edge(-1),tilt(-1),0),vertex(p,up,.5),vertex(edge(1),tilt(1),1)]
  })
  for(let i=0;i<n;i++)for(let k=0;k<2;k++)mesh.quad(rows[i][k],rows[i][k+1],rows[i+1][k+1],rows[i+1][k])
  m.leaf(G.LEAF,number%32,mesh)
  m.leaf(G.LEAF,number%32,mesh.reversed())
}
// Out from a point in the direction a (around y) and rise, bending down.
function arch(x,y,z,a,rise,length,droop,n=5){
  const out=[]
  let px=x,py=y,pz=z,e=rise
  for(let i=0;i<=n;i++){
    out.push([px,py,pz])
    const step=length/n
    px+=Math.sin(a)*Math.cos(e)*step;pz+=Math.cos(a)*Math.cos(e)*step;py+=Math.sin(e)*step
    e-=droop/n
  }
  return out
}
const oval=w=>t=>w*Math.pow(Math.sin(Math.PI*Math.min(1,.04+t*.96)),.75)*(1-.25*t)
// A tuft for a small pot: stands on y=0.
export function foliage(m,seed,size){
  const rnd=numbers(seed+5)
  for(let i=0;i<16;i++)blade(m,arch(0,0,0,i*2.4+rnd(),.5+rnd()*.9,size*(.75+rnd()*.5),1.3+rnd(),4),oval(size*.15),{number:i,fold:.3})
}
function pot(m,{r=.17,h=.33,foot=.13,finish=F.TINT}={}){
  m.lathe(finish,0,0,0,[[0,0],[foot,0],[foot+.006,.006],[r-.004,h-.03],[r+.004,h-.026],[r+.007,h-.004],[r+.004,h],[r-.008,h],[r-.012,h-.006],[r-.016,h-.05]],36)
  m.lathe(F.SOIL,0,h-.042,0,[[r-.012,0],[r*.6,.012],[r*.3,.006],[0,.014]],22)
  // Bark and stones on the soil, a saucer below.
  const rnd=numbers(8)
  for(let i=0;i<26;i++){const a=rnd()*TAU,q=Math.sqrt(rnd())*(r-.035);m.put(Math.sin(a)*q,h-.03,Math.cos(a)*q,[rnd(),rnd()*6,rnd()],()=>m.pad(i%3?F.WOOD:F.GRAVEL,0,0,0,.03+.02*rnd(),.012,.02,.005,1))}
  m.lathe(finish,0,0,0,[[foot+.03,0],[foot+.045,.004],[foot+.052,.022],[foot+.046,.022],[foot+.036,.007],[foot-.01,.007]],30)
}
// A fig: three stems, large oval leaves on stalks around them.
function fig(m){
  const rnd=numbers(31)
  pot(m)
  for(let i=0;i<3;i++){
    const a=i*2.2+.4,lean=.16+.06*i,top=1.12+.2*i,stem=Array.from({length:7},(_,k)=>{const t=k/6;return [Math.sin(a)*(.03+lean*t*t)+.012*Math.sin(t*7+i),.29+top*t,Math.cos(a)*(.03+lean*t*t)+.012*Math.cos(t*6)]})
    m.bar(F.WOOD,stem.map((_,k)=>.0125-.0014*k),stem,8)
    for(let k=0;k<17;k++){
      const t=.24+.76*(k/16),j=Math.min(5,Math.floor(t*6)),u=t*6-j,p=[0,1,2].map(c=>stem[j][c]+(stem[Math.min(6,j+1)][c]-stem[j][c])*u),way=k*2.4+i+rnd()*.5,size=.17+.09*rnd()
      const stalk=arch(...p,way,.7+.5*t,.055+.03*rnd(),.5,3),tip=stalk.at(-1)
      m.bar(F.GREEN,.0021,stalk,4,{ends:false})
      blade(m,arch(...tip,way,.35+.65*t*rnd(),size,1.05+rnd()*.7,6),oval(size*.3),{number:i*17+k,fold:.2+.12*rnd()})
    }
  }
}
// A palm: fronds with two rows of narrow leaflets.
function palm(m){
  const rnd=numbers(57)
  pot(m)
  for(let i=0;i<13;i++){
    const a=i*2.399,inner=i/13,rib=arch(Math.sin(a)*.03,.29,Math.cos(a)*.03,a,1.42-.42*inner,.8+.5*(1-inner)+.1*rnd(),1.05+.75*inner,12)
    m.bar(F.GREEN,rib.map((_,k)=>.0062-.0004*k),rib,5)
    for(let k=3;k<=12;k++)for(const s of [-1,1]){
      const p=rib[k],dir=unit(p[0]-rib[k-1][0],p[1]-rib[k-1][1],p[2]-rib[k-1][2]),way=Math.atan2(dir[0],dir[2])+s*(1.05-.045*k),long=(.2+.1*Math.sin((k-2)/10*Math.PI))*(.9+.2*rnd())
      blade(m,arch(...p,way,.35+dir[1]*.5,long,1.0+.4*rnd(),3),t=>.0135*Math.pow(Math.sin(Math.PI*Math.min(1,.08+t*.92)),.6),{number:i*3+k,fold:.45})
    }
  }
}
// Mother-in-law's tongue: stiff upright blades with a twist.
function tongue(m){
  const rnd=numbers(77)
  pot(m,{r:.175,h:.34,foot:.15})
  for(let i=0;i<24;i++){
    const a=i*2.4,q=.12*Math.sqrt(i/24),long=.5+.55*rnd(),lean=.05+.2*(i/24),path=Array.from({length:8},(_,k)=>{const t=k/7;return [Math.sin(a)*(q+lean*long*t),.29+long*t,Math.cos(a)*(q+lean*long*t)]})
    blade(m,path,t=>.031*Math.pow(Math.max(0,1-Math.pow(t,3.2)),.7)*(.78+.3*Math.sin(t*3)),{number:i,fold:.32,over:[Math.sin(a+rnd()),.1,Math.cos(a+rnd())]})
  }
}
function fern(m){
  const rnd=numbers(13)
  pot(m)
  for(let i=0;i<24;i++){
    const a=i*2.399,rise=1.35-.9*(i/24),path=arch(Math.sin(a)*.04,.3,Math.cos(a)*.04,a,rise,.34+.16*rnd(),1.7+rnd()*.7,9)
    for(let k=1;k<9;k++)for(const s of [-1,1]){
      const p=path[k],dir=unit(p[0]-path[k-1][0],p[1]-path[k-1][1],p[2]-path[k-1][2]),way=Math.atan2(dir[0],dir[2])+s*1.35
      blade(m,arch(...p,way,.12+dir[1]*.3,.068*Math.sin(Math.PI*(k+.8)/10.5)+.012,.5,1),t=>.0098*(1-t*.8),{number:i+k,fold:.1})
    }
    m.bar(F.GREEN,.0017,path,3,{ends:false})
  }
}
function succulent(m){
  const rnd=numbers(19)
  pot(m)
  for(let i=0;i<46;i++){
    const a=i*2.399,t=i/46,rise=1.45-1.15*t
    const path=arch(Math.sin(a)*.012,.305+.03*(1-t),Math.cos(a)*.012,a,rise,.09+.16*t,-.35,4)
    m.thing(i%32,1,()=>blade(m,path,w=>.024*(.5+t)*Math.pow(Math.sin(Math.PI*Math.min(1,.12+w*.88)),.5),{number:i,fold:.5}))
  }
  for(let i=0;i<3;i++)m.bar(F.GREEN,.004,arch(0,.32,0,i*2.2,1.3,.3+.05*rnd(),.4,5),5).pillow(F.ORANGE,Math.sin(i*2.2)*.1,.62,Math.cos(i*2.2)*.1,.035,.05,.035,.8,10,6)
}
const kinds={plantFig:fig,plantPalm:palm,plantTongue:tongue,potFern:fern,potSucculent:succulent}
export function plant(name){
  const m=new Goods()
  kinds[name](m)
  return m.parts
}
