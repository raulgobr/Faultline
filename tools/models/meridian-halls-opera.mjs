import {F,Mesh,SIDES,TAU,crate,facing,k,model,pipe,rod,sheet,slab,steps} from './terminal-kit.mjs'
import {FAN,ceilingAt,foldAt,halfAt,petalAt,ridgeAt,tipAt} from '../../src/game/areas/meridian-halls-fan.js'

// The opera at the channel, piece by piece as its members stand in
// meridian-halls-opera.js. OWN is the paint of the member.
const {thick:T}=FAN
const ACROSS=[-1,-.72,-.4,-.14,0,0,.14,.4,.72,1]
const at=(r,u,down=0)=>{const p=petalAt(r,u);return [p.x,p.y-down,p.z]}

// ---- one length of a petal: white ceramic above, timber below, copper at the crest ----
function petal(r0,r1,rows,crest){
  const m=model(),ts=steps(0,1,rows),end=u=>crest?tipAt(u):r1,far=(t,u)=>r0+(end(u)-r0)*t
  const skin=down=>(t,u)=>at(far(t,u),u,down)
  m.put(F.OWN,facing(sheet(ts,ACROSS,skin(0)),[0,1,0]))
  m.put(crest?F.OWN:F.WOOD,facing(sheet(ts,ACROSS,skin(T)),[0,-1,0]))
  // Standing seams along the skin, and a cap of copper on the ridge.
  const seam=(u,w,h,finish)=>{
    for(const s of SIDES)m.put(finish,facing(sheet(ts,[0,1],(t,v)=>{const p=at(far(t,u),u);return [p[0]+s*w/2,p[1]-.03+(h+.03)*v,p[2]]}),[s,0,0]))
    m.put(finish,facing(sheet(ts,[-.5,.5],(t,v)=>{const p=at(far(t,u),u);return [p[0]+v*w,p[1]+h,p[2]]}),[0,1,0]))
  }
  for(const u of [-.8,-.6,-.4,-.2,.2,.4,.6,.8])seam(u,.05,.07,F.OWN)
  seam(0,.34,.12,F.COPPER)
  // Joints between the tiles run across the petal, along the rows of the skin.
  for(const t of ts.slice(1,-1))
    m.put(F.GREY,facing(sheet([0,1],ACROSS,(v,u)=>{const p=at(far(t,u)+(v-.5)*.05,u);return [p[0],p[1]+.02,p[2]]}),[0,1,0]))
  // Ribs of glued timber below, and battens between them.
  const ribs=Math.round((r1-r0)/3.3)
  for(let i=0;i<=ribs;i++){
    const t=(i+.02)/(ribs+.04)
    for(const e of [0,.2])m.put(F.WOOD,facing(sheet([0,1],ACROSS,(v,u)=>{const p=at(far(t,u)+e,u,T+v*.3);return p}),[0,0,e?1:-1]))
    m.put(F.WOOD,facing(sheet([0,1],ACROSS,(v,u)=>at(far(t,u)+v*.2,u,T+.3)),[0,-1,0]))
  }
  for(const u of [-.86,-.57,-.29,.29,.57,.86])for(const s of SIDES)
    m.put(F.DARK_STEEL,facing(sheet(ts,[0,1],(t,v)=>{const p=at(far(t,u),u,T);return [p[0]+s*.03,p[1]-.12*v,p[2]]}),[s,0,0]))
  // Its edges: skirts at the valleys, a lip of copper at the crest.
  for(const s of SIDES)m.put(crest?F.OWN:F.WOOD,facing(sheet(ts,[0,1],(t,v)=>at(far(t,s),s,(T+.1)*v)),[s,0,0]))
  m.put(F.GAP,facing(sheet([0,1],ACROSS,(v,u)=>at(r0,u,T*v)),[0,0,-1]))
  const front=(d0,d1,out,f)=>m.put(f,facing(sheet([0,1],ACROSS,(v,u)=>{const p=at(end(u),u,d0+(d1-d0)*v);p[2]+=out;return p}),[0,0,1]))
  if(crest){
    front(-.1,T+.16,.09,F.COPPER)
    m.put(F.COPPER,facing(sheet([0,1],ACROSS,(v,u)=>{const p=at(end(u),u,-.1);p[2]+=.09-.7*v;return p}),[0,1,0]))
    m.put(F.COPPER,facing(sheet([0,1],ACROSS,(v,u)=>{const p=at(end(u),u,T+.16);p[2]+=.09-.5*v;return p}),[0,-1,0]))
  }else front(0,T,0,F.GAP)
  return m
}

// ---- a column of white steel that forks into four arms below a valley ----
function strut(){
  const m=model(),z=FAN.strut,under=r=>ceilingAt(r,halfAt(r)*.86)
  m.put(F.STONE,k.spin([[.95,0],[.95,.16],[.8,.2],[.8,.46],[.62,.56],[0,.56]],20).moved(0,0,z))
  m.put(F.COPPER,k.spin([[.46,.56],[.46,.8],[.37,.9]],20).moved(0,0,z))
  const knee=[0,8.6,z-.5]
  m.put(F.OWN,k.tubeMesh(steps(0,1,8).map(t=>[0,.56+(knee[1]-.4)*t,z-.5*t]),t=>.36+.07*Math.sin(t*Math.PI),{n:16}))
  m.put(F.OWN,k.ball(.5,14,8).moved(...knee))
  for(const s of SIDES)for(const [r,w] of [[41.7,1.3],[46,1.55]]){
    const to=[s*w,under(r)+.1,r],mid=k.between(knee,to,.5)
    mid[1]+=.5
    m.put(F.OWN,k.tubeMesh(k.curve([knee,mid,to],4),t=>.27-.13*t,{n:10}))
    m.put(F.COPPER,k.ball(.24,8,5).moved(to[0],to[1]-.12,to[2]))
  }
  return m
}

// ---- the wall of glass between hall and square, with fins of copper ----
function glazing(door){
  const m=model(),z=FAN.glass,half=3.9,top=x=>ceilingAt(z,x)-.02,xs=steps(-half,half,6),head=3.3
  const pane=(x0,x1,y0)=>{
    const n=3,outline=[[x0,y0],[x1,y0],...steps(x1,x0,n).map(x=>[x,top(x)])]
    const p=k.plate(outline,{z0:-.012,z1:.012,back:true}).moved(0,0,z)
    m.put(F.CLEAR,p)
  }
  xs.slice(1).forEach((x,i)=>pane(xs[i]+.03,x-.03,door&&(i===2||i===3)?head:0))
  for(const [i,x] of xs.entries()){
    const foot=door&&i===3?head:0
    m.crate(F.WOOD,x-.045,x+.045,foot,top(x)+.1,z+.05,z+.42)
    m.crate(F.DARK_STEEL,x-.06,x+.06,foot,top(x)+.1,z-.16,z+.05)
  }
  for(const y of [.12,head,6.4,9.5,12.6]){
    const [a,b]=[-half,half]
    if(door&&y<1){m.crate(F.DARK_STEEL,a,-1.3,0,.2,z-.09,z+.09);m.crate(F.DARK_STEEL,1.3,b,0,.2,z-.09,z+.09)}
    else m.crate(F.DARK_STEEL,a,b,y-.05,y+.05,z-.1,z+.08)
  }
  if(door){
    // The leaves stand open. A canopy of copper lies over them.
    m.slab(F.COPPER,-1.9,1.9,head,head+.16,z-.2,z+2.4,.03)
    m.crate(F.LAMP,-1.6,1.6,head-.02,head,z+.3,z+2.1)
    for(const s of SIDES){
      m.crate(F.CLEAR,s*1.27-.012,s*1.27+.012,.04,head-.08,z+.1,z+1.3)
      m.put(F.BRASS,rod([s*1.2,.8,z+1.15],[s*1.2,1.9,z+1.15],.02,6))
      m.crate(F.BRASS,s*1.27-.02,s*1.27+.02,.02,.2,z+.1,z+1.3)
    }
  }
  return m
}

// ---- the drum around the auditorium: battens to the foyer, folds to the hall ----
function drum(door){
  const m=model(),z=FAN.drum,half=2.72,top=x=>ceilingAt(z,x)+.1,y0=5.22,y1=7.95,w=1.15
  const hole=(x0,x1)=>door&&x0<w&&x1>-w
  // Behind the battens, on both sides, a dark ground.
  const ground=(dz,s)=>{
    const outline=[[-half,0],[half,0],...steps(half,-half,6).map(x=>[x,top(x)])]
    const holes=door?[[[-w,y0],[w,y0],[w,y1],[-w,y1]]]:[]
    const p=k.plate(outline,{z0:0,z1:.02,holes})
    m.put(F.WOOD,s>0?p.moved(0,0,z+dz):p.turned(1,Math.PI).moved(0,0,z-dz))
  }
  ground(.2,1);ground(.2,-1)
  const n=22
  for(let i=0;i<n;i++){
    const x0=-half+i*2*half/n+.03,x1=x0+2*half/n-.06,deep=[.08,.15,.11][i%3],f=i%11===5?F.BRASS:F.WOOD,high=top((x0+x1)/2)
    for(const [a,b] of hole(x0,x1)?[[0,y0-.3],[y1+.12,high]]:[[0,high]])m.crate(f,x0,x1,a,b,z+.2,z+.22+deep,'z-')
  }
  // Folds that scatter the sound, no two rows alike.
  for(let j=0;j<8;j++)for(let i=0;i<5;i++){
    const x0=-half+i*2*half/5+.04,x1=x0+2*half/5-.08,a=.2+j*1.6,b=Math.min(a+1.5,top((x0+x1)/2)-.1)
    if(b-a<.3||hole(x0,x1)&&b>y0-.1&&a<y1+.1)continue
    const p=.12+.13*((i*5+j*3)%4),mid=x0+(x1-x0)*(.25+.17*((i+j*2)%4)),mesh=new Mesh()
    for(const [xa,za,xb,zb] of [[x0,0,mid,p],[mid,p,x1,0]])
      mesh.add(facing(sheet([0,1],[a,b],(u,y)=>[xa+(xb-xa)*u,y,z-.22-za-(zb-za)*u]),[0,0,-1]))
    m.put(F.WOOD,mesh)
  }
  if(door)for(const s of SIDES){
    m.crate(F.BRASS,s*(w+.06)-.06,s*(w+.06)+.06,y0-.05,y1+.12,z-.42,z+.42)
    if(s>0)m.crate(F.BRASS,-w-.12,w+.12,y1,y1+.12,z-.42,z+.42)
  }
  m.crate(F.BRASS,-half,half,.02,.24,z+.36,z+.39)
  return m
}

// ---- a wedge of the stalls: steps with a carpet, and rows of folded seats ----
export const ROW={count:12,first:11,run:1.22,foot:.4,rise:.4}
function seat(up){
  const m=model(),w=.25
  m.put(F.OWN,k.plate(k.rect(.47,.62,.09,2),{z0:-.05,z1:.05,back:true}).turned(0,.14).moved(0,.72,.24))
  if(up)m.put(F.OWN,crate(-.22,.22,.34,.78,.1,.19,''))
  else m.put(F.OWN,crate(-.22,.22,.36,.47,-.28,.18,'y-'))
  return m
}
function stalls(){
  const m=model(),wide=r=>r*Math.tan(FAN.step/2),down=seat(false).parts,up=seat(true).parts,{count,first,run,foot,rise}=ROW
  for(let i=0;i<=count;i++){
    const r0=first-.62+i*run,r1=i===count?FAN.drum-.2:r0+run,y=foot+i*rise
    const f=(a,b,z)=>[a*wide(z),b,z]
    // The tread, and the riser before it.
    m.put(F.CARPET,facing(sheet([r0,r1],[-1,1],(z,x)=>f(x,y,z)),[0,1,0]))
    m.put(F.WOOD,facing(sheet([0,1],[-1,1],(v,x)=>f(x,y-rise*v-(i?0:.02),r0)),[0,0,-1]))
    m.put(F.LAMP,facing(sheet([0,1],[-1,-.9],(v,x)=>f(x,y-.1-.05*v,r0-.004)),[0,0,-1]))
    if(i===count)continue
    const r=r0+.66,free=2*wide(r)-1.15,n=Math.floor(free/.53)
    for(let j=0;j<n;j++){
      const x=(j-(n-1)/2)*.53
      m.add(k.place((i*5+j*3)%7?down:up,{at:[x,y,r]}))
    }
    for(let j=0;j<=n;j++)m.crate(F.WOOD,(j-n/2)*.53-.022,(j-n/2)*.53+.022,y+.02,y+.6,r-.24,r+.2,'y-')
  }
  // The sides, which the wedges at the ends show.
  for(const s of SIDES)for(let i=0;i<=count;i++){
    const r0=first-.62+i*run,r1=i===count?FAN.drum-.2:r0+run,y=foot+i*rise
    m.put(F.WOOD,facing(sheet([r0,r1],[0,1],(z,v)=>[s*wide(z)*.999,y*v,z]),[s,0,0]))
  }
  return m
}

// ---- floor of the foyer: a sector of stone with lines of brass ----
function floor(){
  const m=model(),wide=r=>r*Math.tan(FAN.step/2),rs=[28,31.2,34.4,37.6,40.4,43.2,46]
  m.put(F.CARPET,facing(sheet([4,16,28],[-1,1],(z,x)=>[x*wide(z),.018,z]),[0,1,0]))
  for(let i=1;i<rs.length;i++){
    const [a,b]=[rs[i-1],rs[i]]
    m.put(i<5?F.CERAMIC:F.STONE,facing(sheet([a,b],[-1,-.33,.33,1],(z,x)=>[x*wide(z),i%2?.02:.021,z]),[0,1,0]))
    m.put(F.BRASS,facing(sheet([a-.025,a+.025],[-1,1],(z,x)=>[x*wide(z),.026,z]),[0,1,0]))
  }
  for(const s of [-1,1])m.put(F.BRASS,facing(sheet([28,46],[0,1],(z,v)=>[s*(wide(z)-.03*v),.025,z]),[0,1,0]))
  return m
}

// ---- the gallery along the drum: a deck with a parapet of glass ----
function gallery(){
  const m=model(),r0=FAN.drum+.2,r1=32,wide=r=>r*Math.tan(FAN.step/2),y=5.2
  const deck=(yy,up,f)=>m.put(f,facing(sheet([r0,r1],[-1,1],(z,x)=>[x*wide(z),yy,z]),[0,up,0]))
  deck(y,1,F.CARPET);deck(y-.36,-1,F.WOOD)
  m.put(F.OWN,facing(sheet([0,1],[-1,1],(v,x)=>[x*wide(r1),y+.05-.45*v,r1]),[0,0,1]))
  m.put(F.OWN,facing(sheet([0,1],[-1,1],(v,x)=>[x*wide(r1-.12),y+.05,r1-.12*v]),[0,1,0]))
  m.put(F.LAMP,facing(sheet([0,1],[-.96,.96],(v,x)=>[x*wide(r1),y-.33-.03*v,r1+.006]),[0,0,1]))
  const w=wide(r1)
  m.crate(F.CLEAR,-w+.05,w-.05,y+.12,y+.98,r1-.1,r1-.08)
  m.put(F.BRASS,pipe([[-w,y+1.04,r1-.09],[w,y+1.04,r1-.09]],.035,8))
  for(let i=0;i<=4;i++)m.crate(F.BRASS,-w+i*w/2-.025,-w+i*w/2+.025,y+.04,y+1.02,r1-.12,r1-.06)
  for(let i=0;i<3;i++)m.put(F.LAMP,k.turn([[.11,0],[.11,.02],[0,.02]],10).turned(0,Math.PI).turned(0,-Math.PI/2).moved((i-1)*1.9,y-.37,30.2))
  // It leans on brackets from the drum.
  for(const s of [-.5,.5])m.put(F.BRASS,k.plate([[0,0],[2.6,0],[2.6,-.12],[0,-1.3]],{z0:-.04,z1:.04,back:true}).turned(1,-Math.PI/2).moved(s*2*w*.5,y-.36,r0))
  return m
}

// ---- six by eight metres of the copper tower: upright ribs of uneven depth ----
function copper(){
  const m=model(),n=15
  m.crate(F.OWN,-3,3,0,8,-.2,.02,'z-')
  for(let i=0;i<n;i++){
    const w=6/n,x=-3+i*w,deep=[.16,.3,.2,.38,.12][i*3%5],f=F.OWN
    m.crate(f,x+.03,x+w-.03,.02,7.98,.02,deep,'z-y-')
  }
  for(const y of [2.66,5.33])m.crate(F.GAP,-3,3,y-.02,y+.02,.02,.09,'z-')
  return m
}

// ---- the frame around the stage, in brass, with three steps of folds ----
function proscenium(){
  const m=model(),W=7.4,H=8.8
  for(let i=0;i<4;i++){
    const a=W+i*.52,b=a+.44,h=H+i*.44,g=h+.38,z=.1+i*.24
    for(const s of SIDES)m.slab(i%2?F.WOOD:F.BRASS,Math.min(s*a,s*b),Math.max(s*a,s*b),0,g,z-.5,z,.03)
    m.slab(i%2?F.WOOD:F.BRASS,-b,b,h,g,z-.5,z,.03)
  }
  // A crest over the middle: a small fan like the house itself.
  for(let i=-3;i<=3;i++)m.put(F.BRASS,k.plate([[-.1,0],[.1,0],[.24,1.35-.08*Math.abs(i)],[0,1.6-.1*Math.abs(i)],[-.24,1.35-.08*Math.abs(i)]],{z0:0,z1:.09,bevel:.02}).turned(2,-i*.36).moved(0,H+1.3,.9))
  return m
}
// Pleats of velvet that hang from y=8.8 and are gathered to one side.
function curtain(){
  const m=model(),n=60
  const f=(x,v)=>{
    const u=(x+2.3)/4.6,tie=.55*Math.exp(-1*((v-.36)/.2)**2)
    return [-2.3+u*4.6*(1-tie),8.8*v,.2*Math.sin(u*TAU*9)*(.6+.4*v)+.06*Math.sin(u*TAU*23+v*3)]
  }
  m.put(F.OWN,facing(sheet(steps(-2.3,2.3,n),[0,.12,.24,.36,.48,.6,.8,1],f),[0,0,1]),facing(sheet(steps(-2.3,2.3,n),[0,.12,.24,.36,.48,.6,.8,1],f),[0,0,-1]))
  m.put(F.BRASS,facing(sheet(steps(-2.3,2.3,n),[0,.03],(x,v)=>{const p=f(x,v);p[2]+=.012;return p}),[0,0,1]))
  return m
}
function valance(){
  const m=model(),n=80,f=(x,v)=>[x,1.2-v*(1.7+.55*Math.abs(Math.sin(x*Math.PI/2.44))),.18*Math.sin(x*TAU*1.6)]
  for(const s of SIDES)m.put(F.OWN,facing(sheet(steps(-7.3,7.3,n),[0,.5,1],f),[0,0,s]))
  m.put(F.BRASS,facing(sheet(steps(-7.3,7.3,n),[.95,1],(x,v)=>{const p=f(x,v);p[2]+=.015;return p}),[0,0,1]))
  return m
}

// ---- the chandelier: three rings of brass with lamps and cut glass, hook at the origin ----
function chandelier(){
  const m=model()
  m.put(F.BRASS,rod([0,0,0],[0,-1.9,0],.035,8),k.spin([[.02,-3.3],[.14,-3.15],[.2,-2.9],[.08,-2.6],[.12,-2.2],[.05,-1.9]],12))
  for(const [r,y,n] of [[2.4,-1.9,20],[1.65,-2.4,14],[.9,-2.8,8]]){
    m.put(F.BRASS,k.tubeMesh(k.arc(r,0,TAU,36).slice(0,-1).map(([a,b])=>[a,y,b]),.045,{n:6,closed:true}))
    for(let i=0;i<n;i++){
      const a=i/n*TAU,c=Math.cos(a)*r,s=Math.sin(a)*r
      m.put(F.LAMP,k.spin([[0,y+.05],[.055,y+.1],[.05,y+.26],[0,y+.36]],6).moved(c,0,s))
      m.put(F.REFLECTOR,k.spin([[0,y-.42],[.045,y-.26],[0,y-.06]],4).moved(c,0,s))
    }
    for(let i=0;i<4;i++){const a=(i+.5)/4*TAU;m.put(F.BRASS,rod([Math.cos(a)*r,y,Math.sin(a)*r],[0,-.7,0],.012,4))}
  }
  return m
}
function piano(){
  const m=model(),shape=[[-.75,-1.25],[.75,-1.25],[.75,-.4],[.72,.3],[.45,.8],[.1,1.15],[-.35,1.25],[-.75,1.1]]
  const lid=k.plate(shape,{z0:0,z1:.33,bevel:.02,back:true}).turned(0,-Math.PI/2).moved(0,.62,0)
  m.put(F.GLOSS_BLACK,lid,k.plate(shape,{z0:0,z1:.03,back:true}).turned(0,-Math.PI/2).moved(.75,0,0).turned(2,.75).moved(-.75,.97,0))
  m.crate(F.BRASS,-.66,.6,.955,.965,-.2,.9);m.crate(F.WHITE,-.62,.62,.78,.8,1.27,1.42);m.crate(F.GLOSS_BLACK,-.72,.72,.6,.77,1.2,1.45)
  for(const [x,z] of [[-.55,1],[.55,1],[-.2,-.9]])m.put(F.GLOSS_BLACK,rod([x,.05,z],[x,.65,z],.07,8))
  m.slab(F.LEATHER,-.4,.4,.42,.52,1.8,2.15,.02)
  for(const [x,z] of [[-.34,1.85],[.34,1.85],[-.34,2.1],[.34,2.1]])m.put(F.GLOSS_BLACK,rod([x,0,z],[x,.42,z],.025,5))
  return m
}


// ---- one arm of the great stair: 5.2 m down along +z ----
export const FLIGHT={high:5.2,long:10.77,wide:3}
function stair(){
  const m=model(),{high,long,wide}=FLIGHT,n=31,h=high/n,d=long/n,w=wide/2
  for(let i=0;i<n;i++){
    const y=high-(i+1)*h,z=i*d
    m.crate(F.CERAMIC,-w,w,y-.02,y+.0,z,z+d+.02,'y-z-');m.put(F.CERAMIC,facing(sheet([-w,w],[0,1],(x,v)=>[x,y+h*v,z]),[0,0,1]))
    m.put(F.OWN,facing(sheet([-w*.62,w*.62],[0,1],(x,v)=>[x,y+.006,z+d*v]),[0,1,0]),facing(sheet([-w*.62,w*.62],[0,1],(x,v)=>[x,y+h*v,z+.006]),[0,0,1]))
    m.put(F.BRASS,rod([-w*.62,y+.02,z+.02],[w*.62,y+.02,z+.02],.012,4,false))
  }
  const line=(t,up)=>[high-high*t+up,long*t]
  for(const s of SIDES){
    // Strings of stone, a parapet of glass and a rail of brass that curls at the foot.
    const x0=s*w,x1=s*(w+.14)
    m.put(F.STONE,...[[x0,-1],[x1,1]].map(([x,e])=>facing(sheet([0,1],[-.75,.32],(t,v)=>{const [y,z]=line(t,v);return [x,Math.max(0,y),z]}),[s*e,0,0])),
      facing(sheet([0,1],[0,1],(t,v)=>{const [y,z]=line(t,.32);return [x0+(x1-x0)*v,y,z]}),[0,1,0]))
    for(const e of SIDES)m.put(F.CLEAR,facing(sheet([0,1],[.34,1.02],(t,v)=>{const [y,z]=line(t,v);return [s*(w+.07)+e*.012,y,z]}),[e,0,0]))
    m.put(F.BRASS,pipe([...steps(0,1,2).map(t=>{const [y,z]=line(t,1.08);return [s*(w+.07),y,z]}),[s*(w+.07),1,long+.3],[s*(w+.07),.7,long+.42]],.036,8,.1))
    m.put(F.BRASS,k.spin([[.13,0],[.13,.1],[.07,.16],[.07,1.12],[.15,1.2],[.15,1.32],[0,1.42]],14).moved(s*(w+.07),0,long+.3))
  }
  m.put(F.WOOD,facing(sheet([0,1],[-w,w],(t,x)=>{const [y,z]=line(t,-.7);return [x,Math.max(0,y),z]}),[0,-1,0]))
  return m
}

// ---- the cloakroom under the balcony: a counter, coats on their rail, hats above them ----
const glassOf=(m,x,y,z)=>{m.put(F.CLEAR,k.spin([[.028,y+.1],[.034,y+.16],[.03,y+.24]],8).moved(x,0,z));m.put(F.CERAMIC,k.spin([[.032,y],[.006,y+.012],[.005,y+.1],[.02,y+.105]],8).moved(x,0,z));m.put(F.AMBER_LENS,k.spin([[.026,y+.105],[.031,y+.17],[0,y+.172]],8).moved(x,0,z))}
const leaflet=(m,x,y,z,a,f=F.RED)=>m.add(k.place([[f,slab(-.075,.075,0,.008,-.105,.105,0)],[F.CREAM,slab(-.05,.05,.008,.0095,-.07,-.02,0)],[F.BRASS,slab(-.03,.03,.008,.0095,.02,.06,0)]],{at:[x,y,z],yaw:a}))
function cloak(){
  const m=model(),w=4.7,wool=[F.BLACK,F.SLATE,F.SAND,F.BLUE,F.BLACK,F.RED,F.GREY,F.CREAM,F.GREEN,F.SLATE]
  m.slab(F.WOOD,-w,w,0,4.78,-1.3,-1.18,.01);for(let i=0;i<=8;i++)m.crate(F.BRASS,-w+i*w/4-.02,-w+i*w/4+.02,.1,4.7,-1.19,-1.165)
  for(const s of SIDES){m.slab(F.WOOD,s*w-.07,s*w+.07,0,4.78,-1.3,.42,.01);m.crate(F.BRASS,s*w-.09,s*w+.09,0,.2,.3,.44)}
  // Two rails of coats one behind the other, hats and boxes on the shelf.
  for(const [y,z] of [[1.95,-.78],[1.95,-.1]])m.rod(F.BRASS,[-w,y,z],[w,y,z],.022,8)
  for(let i=0;i<44;i++){
    const back=i%2,x=-w+.35+i*.205,z=back?-.78:-.1,h=.98+.24*((i*7)%4)/3,f=wool[(i*3+(i>>2))%wool.length]
    if((i*5)%11===0)continue
    m.put(f,k.pod([x,1.84-h/2,z],[.17,h,.46],.62,9,6));for(const s of SIDES)m.put(f,k.pod([x+.02,1.5,z+s*.25],[.1,.66,.11],.8,7,4))
    m.put(F.BRASS,rod([x,1.82,z],[x,1.97,z],.007,4,false))
    if(i%3===0)m.put(F.CREAM,k.pod([x+.02,1.72,z+.12],[.13,.22,.1],.9,7,4))
  }
  m.slab(F.WOOD,-w,w,2.24,2.29,-1.2,.1,.01)
  for(let i=0;i<13;i++){const x=-w+.5+i*.68,f=i%3?F.BLACK:F.SAND;m.put(f,k.spin([[.19,2.29],[.2,2.3],[.19,2.315],[.1,2.32],[.105,i%3===1?2.52:2.43],[0,i%3===1?2.525:2.44]],14).moved(x,0,-.5+.2*(i%2)))}
  // The counter with lamps, a bell, programmes in stacks and the glasses of the break.
  m.slab(F.WOOD,-w,w,.08,1.02,.5,1.02,.02);m.slab(F.STONE,-w-.08,w+.08,1.02,1.07,.4,1.14,.015);m.crate(F.BLACK,-w,w,0,.08,.54,.98)
  for(let i=0;i<32;i++){const x=-w+.15+i*(2*w-.3)/31;m.put(F.WOOD,rod([x,.14,1.03],[x,.98,1.03],.035,6,false))}
  m.rod(F.BRASS,[-w,.2,1.16],[w,.2,1.16],.025,8);for(const x of [-4,-2,0,2,4])m.rod(F.BRASS,[x,.2,1.02],[x,.2,1.16],.014,5)
  for(const x of [-3.7,0,3.7]){m.put(F.BRASS,k.spin([[.1,1.07],[.1,1.09],[.018,1.12],[.014,1.42],[.02,1.45]],14).moved(x,0,.78));m.put(F.LAMP,k.spin([[.17,1.4],[.1,1.62],[.095,1.62]],18).moved(x,0,.78),k.spin([[.17,1.4],[0,1.43]],18).moved(x,0,.78))}
  for(const [x,n,f] of [[-2.9,9,F.RED],[-2.62,14,F.RED],[2.3,7,F.BLUE]])for(let i=0;i<n;i++)leaflet(m,x+.008*Math.sin(i*3),1.07+i*.009,.76,.1*Math.sin(i*2.3),f)
  leaflet(m,-1.9,1.07,.9,.6);leaflet(m,1.5,1.07,.86,-.8,F.BLUE)
  m.slab(F.BRASS,.62,1.16,1.07,1.085,.62,.96,.004);for(let i=0;i<8;i++)glassOf(m,.7+(i%4)*.125,1.085,.71+(i>>2)*.15)
  for(const [x,z] of [[-1.1,.95],[2.75,.62],[3,.95],[-4.3,.8]])glassOf(m,x,1.07,z)
  m.put(F.BRASS,k.spin([[.06,1.07],[.06,1.085],[.052,1.1],[.04,1.13],[0,1.145]],14).moved(-.55,0,.9));m.put(F.CERAMIC,k.spin([[.07,1.07],[.1,1.16],[.05,1.32],[.07,1.36]],14).moved(4.2,0,.72))
  for(let i=0;i<9;i++){const a=i*2.4,r=.05+.1*(i%3)/2;m.put(F.LEAF,rod([4.2,1.34,.72],[4.2+Math.cos(a)*r,1.56+.05*(i%4),.72+Math.sin(a)*r],.006,4,false));m.put(i%2?F.CREAM:F.RED,k.pod([4.2+Math.cos(a)*r,1.6+.05*(i%4),.72+Math.sin(a)*r],[.1,.09,.1],1,8,5))}
  m.crate(F.LAMP,-w+.3,w-.3,4.7,4.74,-1.1,-.98)
  return m
}
// A high round table of the break, with what people left on it.
function table(){
  const m=model()
  m.put(F.BRASS,k.spin([[.26,0],[.26,.02],[.04,.05],[.03,1.04],[.2,1.07]],18));m.put(F.STONE,k.spin([[.2,1.07],[.36,1.08],[.37,1.1],[.36,1.12],[0,1.12]],24))
  for(const [x,z] of [[.12,.1],[.2,-.06],[-.16,.14]])glassOf(m,x,1.12,z);leaflet(m,-.1,1.12,-.12,.5);m.put(F.LAMP,k.spin([[.03,1.12],[.035,1.2],[0,1.2]],8).moved(.02,0,.02))
  return m
}

// ---- the set: a moon over a town by a lake, on boards of painted wood ----
const ridge=(n,x0,x1,y0,high,seed)=>[[x1,0],[x0,0],...steps(x0,x1,n).map((x,i)=>[x,y0+high*Math.abs(Math.sin(i*seed+x*.31))])]
function scene(){
  const m=model(),board=(f,outline,z)=>m.put(f,k.plate(outline,{z0:z,z1:z+.05,back:true}))
  board(F.BLUE,k.rect(17,8,.1,2,0,4),-.9)
  m.put(F.CREAM,k.disc(1.15,-.84,-.76,30).moved(3.6,5.6,0))
  for(let i=0;i<22;i++)m.put(F.CREAM,k.disc(.03+.03*(i%3),-.84,-.82,5).moved(-7.6+(i*4.37)%15,3.9+(i*1.91)%3.8,0))
  board(F.GREY,ridge(14,-8.4,8.4,1.9,2.1,2.4),-.6)
  board(F.GREEN,ridge(12,-8.4,8.4,.7,1.5,1.7),-.25)
  for(let i=0;i<9;i++){
    const x=-6.4+i*1.35,h=.9+.7*((i*5)%4),w=.8
    board(i%2?F.TERRACOTTA:F.CREAM,[[x,0],[x+w,0],[x+w,h],[x+w/2,h+.5],[x,h]],.02)
    for(let j=0;j<2;j++)m.put(F.LAMP,k.plate(k.rect(.14,.2,0,1,x+.24+j*.3,h-.35),{z0:.07,z1:.075}))
  }
  return m
}
function hills(){
  const m=model()
  for(const [s,f,g] of [[-1,F.OLIVE,F.WOOD],[1,F.OLIVE,F.WOOD]]){
    const xs=steps(2.2,7.4,10)
    m.put(f,k.plate([[s*7.4,0],[s*2.2,0],...xs.map((x,i)=>[s*x,.3+(x-2.2)*.5+.22*Math.sin(i*2.1)])],{z0:-.04,z1:.04,back:true}))
    // A tree with flat clouds of leaves.
    const x=s*5.6
    m.put(g,k.plate([[x-.14,0],[x+.14,0],[x+.08,3.6],[x-.08,3.6]],{z0:.1,z1:.15,back:true}))
    for(const [dx,y,w,h] of [[0,4,2.6,1.1],[-.7,3.3,1.7,.8],[.8,3.2,1.5,.7]])m.put(F.GREEN,k.plate(k.oval(w,h,.8,18,x+dx,y),{z0:.18,z1:.23,back:true}))
  }
  return m
}

const [r0,r1,r2,r3]=FAN.cuts
export const opera=[
  ['mhPetalA',()=>petal(r0,r1,9,false)],['mhPetalB',()=>petal(r1,r2,6,false)],['mhPetalC',()=>petal(r2,r3,7,true)],
  ['mhStrut',strut],['mhGlass',()=>glazing(false),{shade:false}],['mhGlassDoor',()=>glazing(true),{shade:false}],
  ['mhDrum',()=>drum(false)],['mhDrumDoor',()=>drum(true)],['mhStalls',stalls],['mhFoyer',floor,{shade:false}],['mhGallery',gallery],
  ['mhCopper',copper],['mhProscenium',proscenium],['mhCurtain',curtain],['mhValance',valance],['mhChandelier',chandelier],['mhPiano',piano],
  ['mhStair',stair],['mhScene',scene],['mhHills',hills],['mhCloak',cloak],['mhTable',table]
]
