import {F,Mesh,SIDES,TAU,crate,facing,k,model,pipe,rod,sheet,slab,steps} from './terminal-kit.mjs'
import {BAND,BOWL,domePoint,domeAt,rowOf} from '../../src/game/areas/meridian-halls-dome.js'

// The Meridian Arena, bay by bay as its members stand in meridian-halls-arena.js.
const {step:STEP,ring:RING,spring:SPRING,cuts:CUTS,wall:WALL}=BOWL,HALF=Math.tan(STEP/2)
const wide=z=>z*HALF

// ---- a tier: concrete steps, folding seats, an aisle in the middle ----
function chair(up){
  const m=model()
  // There are nearly five thousand of them: a leaning back and a pan, no hidden faces.
  m.put(F.OWN,crate(-.22,.22,.4,.84,-.025,.025,'y-').turned(0,.16).moved(0,0,.24))
  m.put(F.OWN,up?crate(-.21,.21,.42,.74,.12,.17,'z+y-'):crate(-.21,.21,.38,.44,-.2,.2,'y-z+'))
  return m.parts
}
function tier(t,last){
  const m=model(),down=chair(false),up=chair(true)
  for(let i=0;i<t.rows;i++){
    const [r,y]=rowOf(t,i),r0=r-t.run/2,r1=r+t.run/2+(i===t.rows-1?last:0)
    m.put(F.CONCRETE,facing(sheet([r0,r1],[-1,1],(z,x)=>[x*wide(z),y,z]),[0,1,0]),facing(sheet([0,1],[-1,1],(v,x)=>[x*wide(r0),y-t.rise*v-(i?0:t.foot-t.rise)*v,r0]),[0,0,-1]))
    m.put(F.YELLOW,facing(sheet([r0,r0+.05],[-.6,.6],(z,x)=>[x,y+.004,z]),[0,1,0]))
    m.crate(F.CONCRETE,-.55,.55,y-t.rise,y-t.rise/2,r0-.36,r0,'y-z+')
    const free=wide(r)-.75,n=Math.floor(free/.5)
    for(const s of SIDES)for(let j=0;j<n;j++)m.add(k.place((i*7+j*3+s)%6?down:up,{at:[s*(.95+j*.5),y,r]}))
  }
  // Below: a slope of concrete, and walls at both ends of the bay.
  const [a,b]=[rowOf(t,0),rowOf(t,t.rows-1)],under=(z,d)=>a[1]+(b[1]-a[1])*(z-a[0])/(b[0]-a[0])-d
  for(let i=0;i<t.rows;i++)for(const s of SIDES){
    const [r,y]=rowOf(t,i),r0=r-t.run/2,r1=r+t.run/2+(i===t.rows-1?last:0)
    m.put(F.CONCRETE,facing(sheet([r0,r1],[0,1],(z,v)=>[s*wide(z),v?y:Math.max(.02,under(z,.75)),z]),[s,0,0]))
  }
  m.put(F.CONCRETE,facing(sheet([a[0]-.4,b[0]+last+.4],[-1,1],(z,x)=>[x*wide(z),Math.max(.05,under(z,.75)),z]),[0,-1,0]))
  m.put(F.CONCRETE,facing(sheet([0,1],[-1,1],(v,x)=>{const z=b[0]+last+.42;return [x*wide(z),under(z,.75*v)-.1*(1-v),z]}),[0,0,1]))
  return m
}
// The wall before the first row, with a ribbon of light for advertisements.
function parapet(m,r,y){
  m.crate(F.OWN,-wide(r)+.01,wide(r)-.01,y-.9,y+.75,r-.16,r)
  m.crate(F.SCREEN,-wide(r)+.05,wide(r)-.05,y-.62,y+.28,r-.18,r-.16)
  m.put(F.STEEL,pipe([[-wide(r),y+1,r-.06],[wide(r),y+1,r-.06]],.028,6))
  for(const x of [-.8,0,.8])m.put(F.STEEL,rod([x*wide(r),y+.7,r-.06],[x*wide(r),y+1,r-.06],.018,4))
  return m
}
const lower=()=>parapet(tier(BOWL.low,.5),BOWL.low.first-.6,BOWL.low.foot)
const upper=()=>parapet(tier(BOWL.high,.9),BOWL.high.first-.6,BOWL.high.foot)

// ---- a frame of concrete between two bays: columns, a raking beam, galleries ----
function frame(){
  const m=model(),w=.32,{high}=BOWL,[r0,y0]=rowOf(high,0),[r1,y1]=rowOf(high,high.rows-1)
  const plate=(pts,f=F.CONCRETE)=>m.put(f,k.plate(pts.map(([z,y])=>[-z,y]),{z0:-w,z1:w,bevel:.04,back:true}).turned(1,Math.PI/2))
  plate([[r0-.9,y0-.95],[r1+1.2,y1-.75],[r1+1.2,y1-1.9],[r0-.9,y0-2.2]])
  plate([[29,0],[30,0],[30,y0-1],[29,y0-1.6]]);plate([[37,0],[38.2,0],[38.2,y1-2],[37,y1-2.6]])
  // The outer leg leans out and carries the ring of the dome.
  plate([[41.6,0],[42.8,0],[41.9,SPRING-.7],[40.5,SPRING-.7],[40.5,SPRING-1.6]])
  plate([[29.4,4.3],[42.2,4.3],[42.2,3.7],[29.4,3.7]]);plate([[37.4,9.9],[41.9,9.9],[41.9,9.3],[37.4,9.3]])
  return m
}

// ---- the ring of the dome: a box of steel with its joint ----
function ring(){
  const m=model(),n=4,xs=steps(-1,1,n),r=RING,at=(x,dy,dr)=>{const a=x*STEP/2;return [Math.sin(a)*(r+dr),SPRING+dy,Math.cos(a)*(r+dr)]}
  const face=(p,q,out)=>m.put(F.OWN,facing(sheet(xs,[0,1],(x,v)=>at(x,p[1]+(q[1]-p[1])*v,p[0]+(q[0]-p[0])*v)),out))
  face([.55,-.6],[.55,.35],v=>[v[0],0,v[2]]);face([-.45,-.6],[-.45,.35],v=>[-v[0],0,-v[2]]);face([-.45,.35],[.55,.35],[0,1,0]);face([-.45,-.6],[.55,-.6],[0,-1,0])
  m.put(F.LAMP,facing(sheet(xs,[0,1],(x,v)=>at(x,-.52+.08*v,.56)),v=>[v[0],0,v[2]]))
  for(const s of SIDES){
    const e=at(s*.985,-.12,.05)
    m.add(k.place([[F.STEEL,crate(-.09,.09,-.62,.62,-.64,.64)],...k.ring(k.bolt({at:[.1,.44,0],out:[1,0,0],r:.05}),8,{axis:[1,0,0]})],{at:e,yaw:s*STEP/2}))
  }
  return m
}

// ---- the shell: triangles of white tube with panes between them ----
function shell(rs,half,cols){
  const m=model(),n=rs.length-1,pt=(i,j)=>{
    // Every second line of the net is shifted by half a field.
    const c=cols,u=Math.max(-1,Math.min(1,(j*2+(i%2))/c-1)),p=domePoint(rs[i],u*half)
    return [p.x,p.y,p.z]
  }
  const out=v=>[v[0],40,v[2]],tube=(a,b,r=.075)=>m.put(F.OWN,k.tubeMesh([a,b],r,{n:6,caps:false}))
  const pane=(a,b,c,i,j)=>{
    const f=(i*5+j*3)%7===0?F.OWN:F.CLEAR
    const mesh=new Mesh(),e1=k.minus(b,a),e2=k.minus(c,a),nx=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],l=Math.hypot(...nx),nn=nx.map(x=>x/l)
    if(l<1e-4)return
    mesh.tri(...[a,b,c].map(p=>[...p.map((x,q)=>x+nn[q]*.03*(nn[1]>0?1:-1)),...nn,p[0]*.3,p[2]*.3,0,0]))
    m.put(f,facing(mesh,out),facing(new Mesh(mesh.v.map(v=>v.slice())),v=>[-v[0],-40,-v[2]]))
  }
  for(let i=0;i<=n;i++)for(let j=0;j<=cols;j++){
    const p=pt(i,j)
    if(j<cols+(i%2?0:0)&&pt(i,j+1)[0]!==p[0])tube(p,pt(i,j+1),i===0||i===n?.13:.075)
    if(i===n)continue
    const odd=i%2
    const l=pt(i+1,odd?j:j-1),r=pt(i+1,odd?j+1:j)
    if(!odd&&j>0||odd)if(l.some((x,q)=>Math.abs(x-p[q])>.01))tube(p,l)
    if(r.some((x,q)=>Math.abs(x-p[q])>.01)&&(j<cols||!odd))tube(p,r)
    // The field that points up and the one that points down.
    const a=pt(i,j),b=pt(i,j+1)
    if(j<cols){pane(a,b,pt(i+1,odd?j+1:j),i,j)}
    if(!odd&&j>0&&j<=cols)pane(pt(i+1,j-1),pt(i+1,j),a,i,j+3)
    if(odd&&j<=cols-0)pane(pt(i+1,j),pt(i+1,j+1),a,i,j+5)
  }
  for(let i=0;i<=n;i++)for(let j=0;j<=cols;j++){const p=pt(i,j);if(Math.abs(p[0])<=wide(p[2])+.05)m.put(F.OWN,k.ball(.15,7,4).moved(...p))}
  return m
}
const domeA=()=>shell(steps(CUTS[0],CUTS[1],3),STEP/2,3)
const domeB=()=>shell(steps(CUTS[1],CUTS[2],3),STEP,4)
// The middle: a wheel of steel with a lantern of glass, and the walkway around the board.
function hub(){
  const m=model(),R=CUTS[2],n=20,p=(r,a,d=0)=>{const q=domePoint(r,a);return [q.x,q.y+d,q.z]}
  const loop=(r,d,w)=>m.put(F.OWN,k.tubeMesh(steps(0,TAU,n*2).slice(0,-1).map(a=>p(r,a,d)),w,{n:6,closed:true}))
  loop(R,0,.16);loop(R*.62,0,.1);loop(R*.25,0,.12);loop(R*.62,-1.3,.09);loop(R*.25,-1.5,.1)
  for(let i=0;i<n;i++){
    const a=i/n*TAU,b=(i+1)/n*TAU
    m.put(F.OWN,rod(p(R,a),p(R*.62,a+TAU/n/2),.07,5,false),rod(p(R,b),p(R*.62,a+TAU/n/2),.07,5,false),rod(p(R*.62,a+TAU/n/2),p(R*.25,a+TAU/n/2),.06,5,false),rod(p(R*.62,a,-1.3),p(R*.62,a+TAU/n/2),.045,4,false))
    if(i%2===0)m.put(F.OWN,rod(p(R*.62,a,-1.3),p(R*.25,a,-1.5),.06,5,false),rod(p(R,a),p(R*.62,a,-1.3),.06,5,false))
    for(const e of [.02,-.02]){
      const f=(i%5)===0?F.OWN:F.CLEAR
      m.put(f,facing(sheet([0,1],[0,1],(u,v)=>p(R*(1-.38*v),a+(b-a)*(u*(1-v)+.5*v),e)),[0,e,0]),facing(sheet([0,1],[0,1],(u,v)=>p(R*(.62-.37*v),a+(b-a)*u,e)),[0,e,0]))
    }
  }
  m.put(F.OWN,k.spin([[R*.25,domeAt(3)+.05],[R*.25,domeAt(3)+1.2],[R*.27,domeAt(3)+1.3],[0,domeAt(3)+2.4]],n))
  for(let i=0;i<10;i++){const a=i/10*TAU,q=p(R*.62,a,-1.55);m.add(k.place(k.workLamp({w:.6,h:.4,d:.2,cells:[3,2],lit:true}),{at:q,out:[-Math.sin(a)*.35,-.94,-Math.cos(a)*.35]}))}
  return m
}

// ---- outside: glass at the ground, blades of bronze above that turn along the bay ----
function outside(door){
  const m=model(),z=WALL,w=wide(z),y0=4.4,y1=SPRING-.4,n=10
  m.slab(F.CONCRETE,-w,w,3.75,4.35,z-1.4,z+.55,.03)
  m.crate(F.LAMP,-w+.1,w-.1,3.7,3.75,z+.3,z+.42)
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*2*w/n,mesh=new Mesh()
    // A blade is twisted: closed below, open above, and back again.
    const at=(t,v)=>{const a=.55+.95*Math.sin(t*Math.PI*.95+i*.1),r=(v-.5)*.74;return [x+Math.cos(a)*r,y0+(y1-y0)*t,z+.12+Math.sin(a)*r+.75*Math.sin(t*Math.PI)]}
    const ts=steps(0,1,9),f=sheet(ts,[0,1],at)
    mesh.add(f)
    m.put(F.OWN,mesh,new Mesh(f.v.map(v=>v.slice())).reversed().raised(.03))
  }
  for(const y of [y0+3.2,y0+6.6,y1-.6]){const t=(y-y0)/(y1-y0);m.put(F.DARK_STEEL,pipe([[-w,y,z-.35+.75*Math.sin(t*Math.PI)],[w,y,z-.35+.75*Math.sin(t*Math.PI)]],.05,6))}
  // Behind the blades a dark wall with a band of milky panes, which glows after dark. The
  // band is a lamp of its own, see facade() in meridian-halls-arena.js.
  for(const [a,b] of [[y0,BAND[0]],[BAND[1],y1-.3]])m.put(F.GLOSS_BLACK,facing(sheet([-w,w],[a,b],(x,y)=>[x,y,z-1]),[0,0,1]),facing(sheet([-w,w],[a,b],(x,y)=>[x,y,z-1.04]),[0,0,-1]))
  for(let i=0;i<=6;i++){
    const x=-w+i*w/3
    if(door&&i>=2&&i<=4)continue
    m.crate(F.DARK_STEEL,x-.04,x+.04,0,3.75,z-.1,z+.06)
  }
  const pane=(x0,x1,a=.1)=>{for(const s of SIDES)m.put(F.CLEAR,facing(sheet([x0,x1],[a,3.72],(x,y)=>[x,y,z-.02+s*.01]),[0,0,s]))}
  if(!door)pane(-w,w)
  else{
    pane(-w,-w/3);pane(w/3,w);pane(-w/3,w/3,2.9)
    m.crate(F.OWN,-w/3-.1,w/3+.1,2.8,2.95,z-.3,z+1.6);m.crate(F.LAMP,-w/3+.1,w/3-.1,2.77,2.8,z+.1,z+1.4)
    for(const s of SIDES){m.crate(F.DARK_STEEL,s*w/3-.07,s*w/3+.07,0,2.85,z-.16,z+.12);m.crate(F.CLEAR,s*(w/3-.1)-.015,s*(w/3-.1)+.015,.05,2.75,z+.05,z+1.2)}
  }
  return m
}

// ---- the board over the middle: four screens and a ring below, hook at the origin ----
function board(){
  const m=model()
  for(let i=0;i<4;i++){
    const f=model()
    f.put(F.DARK_STEEL,k.plate(k.rect(6.6,3.9,.1),{z0:-.3,z1:0,bevel:.04}).turned(0,.16).moved(0,-4.6,3.3))
    f.put(F.SCREEN,k.plate(k.rect(6.2,3.5),{z0:0,z1:.02}).turned(0,.16).moved(0,-4.6,3.3))
    m.add(f.at({yaw:i*Math.PI/2}))
    for(const s of SIDES)m.put(F.STEEL,rod([Math.sin(i*TAU/4)*2.6+s*Math.cos(i*TAU/4)*2.6,-2.8,Math.cos(i*TAU/4)*2.6-s*Math.sin(i*TAU/4)*2.6],[0,0,0],.022,4))
  }
  m.put(F.DARK_STEEL,k.spin([[2.9,-7.9],[3.3,-7.9],[3.3,-6.9],[2.9,-6.9],[2.9,-7.9]],32),k.spin([[0,-6.55],[3,-6.55],[3,-6.45],[0,-6.4]],16))
  m.put(F.LAMP,k.spin([[3.31,-7.7],[3.32,-7.7],[3.32,-7.1],[3.31,-7.1]],32))
  for(let i=0;i<8;i++){const a=i/8*TAU;m.put(F.STEEL,rod([Math.sin(a)*3.1,-6.9,Math.cos(a)*3.1],[Math.sin(a)*2.6,-6.5,Math.cos(a)*2.6],.03,4))}
  return m
}
// ---- a basket on its arm, seen from the court along +z ----
function basket(){
  const m=model()
  m.slab(F.OWN,-.55,.55,.02,.62,-2.5,-1.4,.05);m.put(F.OWN,k.tubeMesh([[0,.5,-1.9],[0,1.6,-1.7],[0,3.3,-.35]],.09,{n:8}),k.tubeMesh([[0,.6,-2.3],[0,2.2,-1.75],[0,3.6,-.35]],.05,{n:6}))
  for(const s of SIDES)m.put(F.CLEAR,facing(sheet([-.9,.9],[2.9,3.95],(x,y)=>[x,y,s*.01]),[0,0,s]))
  m.put(F.WHITE,k.border(k.rect(1.84,1.1),k.rect(1.76,1.02),{z0:-.02,z1:.03}).moved(0,3.43,0),k.border(k.rect(.61,.47),k.rect(.55,.41),{z0:.012,z1:.016}).moved(0,3.3,0))
  m.put(F.ORANGE,k.tubeMesh(k.arc(.23,0,TAU,18).slice(0,-1).map(([x,y])=>[x,3.05,.38+y]),.012,{n:5,closed:true}))
  for(let i=0;i<10;i++){const a=i/10*TAU,b=(i+1)/10*TAU;m.put(F.WHITE,rod([Math.cos(a)*.23,3.05,.38+Math.sin(a)*.23],[Math.cos(b)*.14,2.62,.38+Math.sin(b)*.14],.005,3,false),rod([Math.cos(b)*.23,3.05,.38+Math.sin(b)*.23],[Math.cos(a)*.14,2.62,.38+Math.sin(a)*.14],.005,3,false))}
  return m
}
export const arena=[['mhLower',lower],['mhUpper',upper],['mhFrame',frame],['mhRing',ring],['mhDomeA',domeA,{shade:false}],['mhDomeB',domeB,{shade:false}],['mhDomeHub',hub,{shade:false}],
  ['mhBlades',()=>outside(false)],['mhBladesDoor',()=>outside(true)],['mhBoard',board],['mhBasket',basket]]
