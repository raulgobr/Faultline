import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,steps,vertex,block,sheet} from '../../src/game/automotive-mesh.js'
import {Model,cube,tube,can,bolt,spin,plate,soft,run,beam} from './trucks-bits.mjs'
import {write,decal,box,wall} from './trucks-letters.mjs'

const TAU=Math.PI*2
// What stands on the bed of a lorry: 2.44 m wide, 2.57 m high and 6.06 m long.
const LOW=1.25,HIGH=3.82,Z=1.52,W=2.438,L=6.058,X=W/2,A=Z-L/2,B=Z+L/2,TALL=HIGH-LOW,MIDDLE=(LOW+HIGH)/2

// A wall of folded sheet. `f(u,v,d)` puts a point u along, v up and d out.
function folded(from,to,pitch,deep,y0,y1,f,fine){
  const n=Math.round((to-from)/pitch),k=(to-from)/n,line=[]
  for(let i=0;i<n;i++){
    const at=from+i*k
    line.push([at,-deep],[at+k*.34,-deep],[at+k*.5,0],[at+k*.84,0])
  }
  line.push([to,-deep])
  const mesh=new Mesh(),rows=fine?steps(y0,y1,4):[y0,y1]
  for(let i=1;i<line.length;i++){
    const p=line[i-1],q=line[i],l=Math.hypot(q[0]-p[0],q[1]-p[1]),a=-(q[1]-p[1])/l,b=(q[0]-p[0])/l
    const at=(r,y)=>{const {p:x,n}=f(r[0],y,r[1],a,b);return vertex(x,n,r[0],y)}
    for(let j=1;j<rows.length;j++)mesh.quad(at(p,rows[j-1]),at(q,rows[j-1]),at(q,rows[j]),at(p,rows[j]))
  }
  return mesh
}
export function container(fine){
  const m=new Model()
  for(const s of [-1,1]){
    m.put(F.TINT,folded(A+.1,B-.1,.276,.036,LOW+.15,HIGH-.09,(u,y,d,a,b)=>({p:[s*(X-.012+d),y,u],n:[s*b,0,a]}),fine))
    // Rails above and below, posts at the corners.
    m.put(F.TINT,cube([s*(X-.03),HIGH-.05,Z],[.06,.1,L-.2]),cube([s*(X-.03),LOW+.085,Z],[.06,.15,L-.2]))
    for(const z of [A+.055,B-.055])m.put(F.TINT,fine?block([s*(X-.055),MIDDLE,z],[.11,TALL-.2,.11],.014):cube([s*(X-.055),MIDDLE,z],[.11,TALL-.2,.11]))
    if(fine)for(const z of [Z-.6,Z+.6]){m.put(F.GAP,cube([s*(X+.001),LOW+.085,z],[.004,.08,.32]));m.put(F.TINT,run([[s*X,LOW+.135,z-.18],[s*X,LOW+.135,z+.18]],beam(.012,.008),[s,0,0]))}
  }
  // Front wall, then the roof with shallow folds across it.
  m.put(F.TINT,folded(-X+.1,X-.1,.25,.04,LOW+.15,HIGH-.09,(u,y,d,a,b)=>({p:[u,y,A+.012-d],n:[a,0,-b]}),fine))
  m.put(F.TINT,cube([0,HIGH-.05,A+.03],[W-.2,.1,.06]),cube([0,LOW+.085,A+.03],[W-.2,.15,.06]))
  m.put(F.TINT,cube([0,HIGH-.035,Z],[W-.1,.03,L-.1]))
  if(fine)for(let i=0;i<21;i++)m.put(F.TINT,run([[-X+.12,HIGH-.021,A+.2+i*.284],[X-.12,HIGH-.021,A+.2+i*.284]],[[-.06,0,-.3,.95],[-.03,.016,-.1,1],[.03,.016,.1,1],[.06,0,.3,.95]]))
  // The eight castings that cranes and locks take hold of.
  for(const x of [-1,1])for(const y of [LOW+.06,HIGH-.056])for(const z of [A+.089,B-.089]){
    m.put(F.DARK_STEEL,fine?block([x*(X-.078),y,z],[.162,.118,.178],.012):cube([x*(X-.078),y,z],[.162,.118,.178]))
    if(!fine)continue
    m.put(F.GAP,plate(soft(.05,.075,.024),.002).turned(1,x*Math.PI/2).moved(x*(X+.0025),y,z))
    m.put(F.GAP,plate(soft(.05,.075,.024),.002).turned(1,z<Z?Math.PI:0).moved(x*(X-.078),y,z<Z?A-.0025:B+.0025))
  }
  doors(m,fine)
  if(fine)marks(m)
  return m
}
// Two leaves at the back, each with two bars that lock above and below.
function doors(m,fine){
  const z=B-.045
  m.put(F.TINT,cube([0,HIGH-.05,z],[W-.2,.1,.09]),cube([0,LOW+.07,z],[W-.2,.13,.09]))
  for(const s of [-1,1]){
    const x=s*.56,w=1.09,y0=LOW+.15,y1=HIGH-.115,h=y1-y0,mid=(y0+y1)/2
    m.put(F.TINT,folded(x-w/2+.05,x+w/2-.05,.33,.024,y0+.05,y1-.05,(u,y,d,a,b)=>({p:[u,y,z+.028+d],n:[a,0,b]}),fine))
    for(const q of [-1,1])m.put(F.TINT,cube([x+q*(w/2-.03),mid,z+.012],[.06,h,.045]),cube([x,mid+q*(h/2-.03),z+.012],[w-.1,.06,.045]))
    for(const q of [-.24,.24]){
      const at=x+q
      m.put(F.GALVANISED,tube([[at,y0-.08,z+.07],[at,y1+.075,z+.07]],.019,{n:fine?9:5}))
      if(!fine)continue
      for(const y of [y0-.05,y1+.045])m.put(F.GALVANISED,block([at,y,z+.07],[.075,.05,.055],.008),cube([at+.05,y,z+.05],[.03,.075,.05]))
      for(const y of [y0+.35,mid-.12,mid+.45,y1-.3]){
        m.put(F.GALVANISED,cube([at,y,z+.055],[.11,.055,.03]))
        for(const e of [-.04,.04])m.put(F.STEEL,bolt([at+e,y,z+.07],'z',.009,.007))
      }
      // The handle lies in its catch, with a seal through it.
      const y=mid-.32+(q>0?.16:0),reach=q>0?-.3:.3
      m.put(F.GALVANISED,run([[at,y,z+.095],[at+reach*.55,y-.004,z+.1],[at+reach,y-.03,z+.1]],beam(.034,.013),[0,0,1]))
      m.put(F.GALVANISED,cube([at+reach*.8,y-.012,z+.06],[.06,.075,.07]))
      m.put(F.YELLOW,can([at+reach*.8,y+.03,z+.085],'z',.012,.05,8))
    }
    if(!fine)continue
    // Rubber along every edge of the leaf, four hinges.
    for(const q of [-1,1])m.put(F.RUBBER,cube([x+q*(w/2+.004),mid,z+.03],[.014,h+.01,.03],'Z'),cube([x,mid+q*(h/2+.004),z+.03],[w,.014,.03],'Z'))
    for(let i=0;i<4;i++){
      const y=y0+.2+i*(h-.4)/3
      m.put(F.TINT,cube([s*(X-.09),y,z+.05],[.15,.075,.014]));m.put(F.STEEL,can([s*(X-.035),y-.05,z+.055],'y',.016,.1,8,{foot:true}))
    }
  }
}
function marks(m){
  const at=wall('z',[.56,HIGH-.42,B+.006]),tx=(text,h,y,x=0)=>write(text,h).map(q=>q.map(([a,b])=>[a+x,b+y]))
  m.put(F.WHITE,decal(tx('BWH 407 318-6',.062,.13),at),decal(tx('22G1',.062,.035,-.3),at),
    decal(tx('MAX GROSS  30480 KG',.028,-.05),at),decal(tx('TARE  2230 KG',.028,-.1),at),decal(tx('CU. CAP.  33.2 CU.M',.028,-.15),at))
  for(const s of [-1,1]){
    const side=wall(s>0?'x':'X',[s*(X-.011),MIDDLE+.55,Z])
    m.put(F.WHITE,decal(write('BREAKWATER',.42,{weight:1.3,space:1.7}),side,.5),decal(tx('LINE',.2,-.42,0),side,.5))
    m.put(F.WHITE,decal(tx('BWH 407 318-6',.07,.33,s>0?-2.2:2.2),side,.5))
  }
}
export {LOW,HIGH,Z,W,L,X,A,B,TALL,MIDDLE}

// A box body for parcels: smooth panels in alloy frames, a roller door and a
// lift that is folded up against it.
export function parcels(fine){
  const m=new Model(),r=.05
  m.put(F.WHITE,cube([0,MIDDLE,Z],[W-.03,TALL-.03,L-.03]))
  for(const s of [-1,1]){
    for(const [y,h] of [[LOW+.07,.14],[HIGH-.05,.1]])m.put(F.ALUMINIUM,fine?run([[s*(X-.012),y,A],[s*(X-.012),y,B]],[[-h/2,-.01,-1,0],[-h/2,.006,-.7,.7],[-h/2+.012,.012,0,1],[h/2-.012,.012,0,1],[h/2,.006,.7,.7],[h/2,-.01,1,0]],[s,0,0]):cube([s*(X-.01),y,Z],[.03,h,L]))
    for(const z of [A+r,B-r])m.put(F.ALUMINIUM,fine?spin([[r+.012,0],[r+.012,TALL-.02]],12,'y',[s*(X-r-.01),LOW+.01,z]):cube([s*(X-.045),MIDDLE,z],[.1,TALL-.02,.1]))
    // Broad stripes in the colour of the firm.
    m.put(F.OWN,decal([[[-2.6,-.62],[-1.3,-.62],[-.7,.32],[-2.0,.32]],[[-1.05,-.62],[-.75,-.62],[-.15,.32],[-.45,.32]]].map(q=>s>0?q:q.map(([x,y])=>[-x,y]).reverse()),wall(s>0?'x':'X',[s*(X-.013),MIDDLE-.1,Z]),2))
    if(!fine)continue
    for(let i=1;i<6;i++){
      const z=A+i*L/6
      m.put(F.WHITE,run([[s*(X-.0145),LOW+.14,z],[s*(X-.0145),HIGH-.1,z]],[[-.045,0,-.4,.9],[-.036,.005,-.1,1],[.036,.005,.1,1],[.045,0,.4,.9]],[s,0,0]))
      for(let j=0;j<16;j++)for(const d of [-.022,.022])m.put(F.STEEL,can([s*(X-.0095),LOW+.2+j*.148,z+d],s>0?'x':'X',.0065,.003,5))
    }
    const side=wall(s>0?'x':'X',[s*(X-.0085),MIDDLE+.62,Z])
    m.put(F.OWN,decal(write('HARBOR PARCEL',.3,{weight:1.3,space:1.7}),side,.5))
    m.put(F.BLACK,decal(write('EVERY STREET  EVERY DAY',.1),wall(s>0?'x':'X',[s*(X-.0085),MIDDLE-.92,Z-s*1.2]),.5))
  }
  if(fine)for(let i=1;i<6;i++)m.put(F.ALUMINIUM,run([[-X+.06,HIGH-.017,A+i*L/6],[X-.06,HIGH-.017,A+i*L/6]],beam(.05,.012)))
  roller(m,fine)
  return m
}
function roller(m,fine){
  const z=B-.012,y0=LOW+.42,y1=HIGH-.2,w=2.16
  for(const s of [-1,1])m.put(F.ALUMINIUM,cube([s*(w/2+.045),(y0+y1)/2,z+.012],[.09,y1-y0,.05]))
  m.put(F.ALUMINIUM,cube([0,HIGH-.13,z+.012],[w+.18,.16,.05]))
  const n=fine?15:1,h=(y1-y0)/n
  for(let i=0;i<n;i++)m.put(F.GREY,fine?run([[-w/2,y0+(i+.5)*h,z],[w/2,y0+(i+.5)*h,z]],[[-h/2+.003,-.004,-.8,.5],[-h/2+.02,.012,-.2,1],[h/2-.02,.012,.2,1],[h/2-.003,-.004,.8,.5]],[0,0,1]):cube([0,(y0+y1)/2,z],[w,y1-y0,.02]))
  // The lift: a folded platform with its arms and rams under the tail.
  m.put(F.GALVANISED,fine?block([0,LOW+.22,z+.07],[2.2,.42,.07],.012):cube([0,LOW+.22,z+.07],[2.2,.42,.07]))
  if(!fine)return
  for(let i=0;i<9;i++)m.put(F.GALVANISED,cube([-.96+i*.24,LOW+.22,z+.108],[.03,.38,.012],'Z'))
  for(let i=0;i<2;i++)m.put(F.YELLOW,cube([0,LOW+.03+i*.385,z+.107],[2.16,.03,.006],'Z'))
  for(const s of [-1,1]){
    m.put(F.DARK_STEEL,cube([s*.62,1.02,z-.1],[.07,.12,.62]));m.put(F.CHROME,tube([[s*.5,.92,z-.3],[s*.5,1.14,z+.03]],.022,{n:8}));m.put(F.BLACK,tube([[s*.5,.8,z-.52],[s*.5,.97,z-.22]],.036,{n:9}))
    m.put(F.RED_LENS,cube([s*1.08,HIGH-.13,z+.04],[.1,.04,.02],'Z'));m.put(F.RUBBER,cube([s*1.14,LOW+.1,z+.03],[.07,.26,.07]))
  }
  m.put(F.STEEL,cube([0,y0+.12,z+.02],[.16,.1,.02]));m.put(F.DARK_STEEL,tube([[-.05,y0+.12,z+.03],[-.05,y0+.12,z+.075],[.05,y0+.12,z+.075],[.05,y0+.12,z+.03]],.009,{n:6,bend:.02}))
  m.put(F.OWN,decal(write('HARBOR PARCEL',.13,{weight:1.3}),wall('z',[0,HIGH-.75,z+.0145])))
  m.put(F.PLASTIC,cube([.98,LOW+.6,z+.05],[.09,.16,.05]));m.put(F.RED,can([.98,LOW+.63,z+.075],'z',.014,.012,10));m.put(F.GREEN,can([.98,LOW+.57,z+.075],'z',.014,.012,10))
}

// An open bed: crates, pipes and sacks under straps, held in by a headboard.
export function timber(fine){
  const m=new Model(),y0=LOW+.02
  // Headboard of steel mesh.
  m.put(F.OWN,cube([0,y0+.75,A+.05],[W-.06,1.5,.05]))
  for(const x of [-1,-.33,.33,1])m.put(F.OWN,cube([x*(X-.06),y0+.8,A+.02],[.08,1.66,.08]))
  // Two bundles of sawn boards on bearers.
  const bundle=(x,z,long,rows,cols,w,h,y=y0)=>{
    for(const d of [-long*.34,long*.34])m.put(F.WOOD,cube([x,y+.045,z+d],[cols*w+.02,.09,.1]))
    if(!fine){m.put(F.WOOD,cube([x,y+.09+rows*h/2,z],[cols*w,rows*h,long]));return}
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      // Only boards on the outside of the bundle are there.
      if(i&&i<cols-1&&j<rows-1)continue
      const seed=Math.sin(i*12.9+j*78.2+x*3)*43758.5,r=seed-Math.floor(seed)
      m.put(F.WOOD,cube([x+(i-(cols-1)/2)*w,y+.09+(j+.5)*h,z+(r-.5)*.05],[w-.006,h-.005,long-r*.06],j<rows-1&&i&&i<cols-1?'xX':'Y'))
    }
    if(cols>2)m.put(F.WOOD,cube([x,y+.09+rows*h*.47,z],[(cols-2)*w,rows*h*.93,long-.06],'xXyY'))
  }
  bundle(-.6,A+1.75,3.1,9,6,.19,.09);bundle(.6,A+1.75,3.1,9,6,.19,.09)
  bundle(0,A+1.75,3.0,6,9,.2,.09,y0+.92)
  // Concrete pipes behind them, in a pyramid of three and two.
  const pipe=(x,y)=>{
    const z=B-1.35,half=1.2,n=fine?28:9
    // Every edge is repeated, because cast concrete is crisp where it ends.
    const edge=[[.27,-half],[.35,-half],[.365,.015-half],[.365,half-.26],[.41,half-.19],[.41,half-.015],[.395,half],[.3,half],[.3,half-.16],[.27,half-.16]]
    m.put(F.CONCRETE,spin(edge.flatMap(p=>[p,p]),n,'z',[x,y,z]),spin([[.27,half-.16],[.27,-half]],n,'z',[x,y,z],{inward:true}))
    if(!fine||!x)return
    // Size and date of casting, sprayed on the side that shows.
    const s=Math.sign(x),around=(u,v)=>{const t=.15+v/.3665,c=Math.cos(t),d=Math.sin(t);return {p:[x+s*.3665*c,y+.3665*d,z-.1-s*u],n:[s*c,d,0]}}
    m.put(F.BLACK,decal([...write('DN 540',.13,{weight:.8}),...write('28-11',.05).map(q=>q.map(([u,v])=>[u+.62,v]))],around,.06))
  }
  for(const x of [-.8,0,.8])pipe(x,y0+.5)
  for(const x of [-.4,.4])pipe(x,y0+1.19)
  for(const z of [B-2.2,B-.6])m.put(F.WOOD,cube([0,y0+.045,z],[2.3,.09,.12]))
  if(fine)for(const x of [-1.16,1.16])for(const z of [B-2.2,B-.6])m.put(F.WOOD,plate([[0,0],[.18,0],[0,.16]],.12,{back:true}).map(v=>{if(x>0){v[0]*=-1;v[3]*=-1}}).moved(x,y0+.09,z-.06))
  // Straps over everything, with a ratchet on the left.
  const over=(corners,z)=>{
    m.put(F.ORANGE,strap([[-X-.004,y0-.03],[X+.004,y0-.03],...corners],z))
    if(!fine)return
    const [x,y]=lean([[-X-.004,y0-.03],...corners.filter(([x])=>x<0)],y0+.38)
    m.put(F.STEEL,block([x-.018,y,z],[.045,.15,.07],.01),cube([x-.045,y+.06,z],[.02,.17,.05]))
  }
  const boards=[-1,1].flatMap(s=>[[s*1.175,y0+.905],[s*.905,y0+1.555]])
  for(const z of [A+.75,A+1.75,A+2.75])over(boards,z)
  const round=[[-.8,.5],[.8,.5],[-.4,1.19],[.4,1.19]].flatMap(([x,y])=>steps(0,TAU,fine?32:12).map(t=>[x+.369*Math.cos(t),y0+y+.369*Math.sin(t)]))
  for(const z of [B-1.9,B-.85])over(round,z)
  if(fine)for(const z of [A+.75,A+1.75,A+2.75])for(const s of [-1,1])m.put(F.PLASTIC,cube([s*.86,y0+1.535,z],[.12,.05,.12]))
  return m
}
// A strap pulled tight over a load touches it where a rubber band would: on
// the convex outline of all the points, from the left hook to the right one.
export function strap(points,z,wide=.05){
  const list=points.slice().sort((p,q)=>p[0]-q[0]||p[1]-q[1]),top=[]
  for(const p of list){
    while(top.length>1){
      const [a,b]=top.slice(-2)
      if((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])<0)break
      top.pop()
    }
    top.push(p)
  }
  const mesh=new Mesh()
  for(let i=1;i<top.length;i++){
    const [a,b]=[top[i-1],top[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[-(b[1]-a[1])/l,(b[0]-a[0])/l,0],at=([x,y],d)=>vertex([x,y,z+d],n)
    mesh.quad(at(a,wide/2),at(b,wide/2),at(b,-wide/2),at(a,-wide/2))
  }
  return mesh
}
// The point at height y on the tight line from the first of the points up.
function lean([from,...rest],y){
  const slope=Math.min(...rest.map(p=>(p[0]-from[0])/(p[1]-from[1])))
  return [from[0]+slope*(y-from[1]),y]
}
