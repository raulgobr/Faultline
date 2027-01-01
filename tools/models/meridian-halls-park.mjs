import {F,SIDES,TAU,facing,k,model,rod,sheet,steps} from './terminal-kit.mjs'
import {between} from './meridian-halls-lines.mjs'
import {WAYS,shoreAt} from '../../src/game/areas/meridian-halls-shore.js'

// What stands in the squares of Meridian: the lake with its paths, a playground, white
// umbrellas of concrete, which also carry the roof of the station, and the great ring.
// ---- the lake, in the frame of the park ----
const shore=(d,n=56)=>steps(0,TAU,n).slice(0,-1).map(a=>[Math.cos(a)*(shoreAt(a)+d),Math.sin(a)*(shoreAt(a)+d)])
const flat=(pts,y,h=.002,holes=[])=>facing(k.plate(pts,{z0:0,z1:h,holes}).turned(0,-Math.PI/2).moved(0,y,0),[0,1,0])
const lake=()=>model().put(F.OWN,flat(shore(0),0,.004))
function bank(){
  const m=model(),rnd=i=>Math.abs(Math.sin(i*12.9898)*43758.5453)%1
  const ring=(d0,y0,d1,y1,f)=>m.put(f,facing(sheet(steps(0,TAU,56),[0,1],(a,v)=>{const r=shoreAt(a)+d0+(d1-d0)*v;return [Math.cos(a)*r,y0+(y1-y0)*v,-Math.sin(a)*r]}),[0,1,0]))
  ring(-1.2,-.02,.15,.05,F.SAND);ring(.15,.05,.9,.09,F.GRAVEL);ring(.9,.09,1.7,.02,F.MOSS)
  // Boulders at the edge, reeds between them.
  for(let i=0;i<30;i++){
    const a=i/30*TAU+rnd(i)*.16,r=shoreAt(a)+.25+rnd(i+9)*.5,s=.3+rnd(i+5)*.75
    m.put(F.STONE,k.pod([Math.cos(a)*r,.05,-Math.sin(a)*r],[s*1.5,s*.9,s*1.2],.8,8,5).turned(1,0))
  }
  for(let i=0;i<11;i++){
    const a=i/11*TAU+.2+rnd(i+30)*.3,r=shoreAt(a)-.35
    for(let j=0;j<13;j++){
      const x=Math.cos(a)*r+(rnd(i*13+j)-.5)*1.7,z=-Math.sin(a)*r+(rnd(i*17+j+3)-.5)*1.3,h=.9+rnd(i+j*7)*.9,l=(rnd(j+i*5)-.5)*.5
      for(const f of SIDES)m.put(F.LEAF,facing(sheet([-.022,.022],[0,.55,1],(u,v)=>[x+u*(1-v)*1.4+l*v*v,h*v,z+l*.6*v*v]),[0,0,f]))
      if(j%4===0)m.put(F.SOIL,rod([x,h*.92,z],[x+.02,h*.92+.2,z],.022,5))
    }
  }
  return m
}
// Winding ways of fine gravel between borders of stone.
function ways(){
  const m=model()
  WAYS.forEach((way,n)=>{
    const line=k.curve(way.map(([x,z])=>[x,0,z]),3),ys=.02+n*.004
    const edge=(i,d)=>{const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[2]-a[2]);return [line[i][0]-(b[2]-a[2])/l*d,line[i][2]+(b[0]-a[0])/l*d]}
    const band=(d0,d1,y,f)=>m.put(f,facing(sheet(line.map((_,i)=>i),[d0,d1],(i,d)=>{const [x,z]=between(line.map((_,j)=>edge(j,d)),i);return [x,y,z]}),[0,1,0]))
    band(-1.32,1.32,ys,F.STONE);band(-1.15,1.15,ys+.006,F.GRAVEL)
  })
  return m
}
// ---- an arched bridge of red lacquer, 10 m along x ----
function arch(){
  const m=model(),l=5,w=1.05,y=x=>.08+1.35*Math.max(0,Math.cos(x/l*Math.PI/2))**1.3,xs=steps(-l,l,20)
  for(let i=0;i<20;i++){const a=xs[i],b=xs[i+1]-.03;m.put(F.WOOD,facing(sheet([a,b],[-w,w],(x,z)=>[x,y(x)+.02,z]),[0,1,0]))}
  for(const s of SIDES){
    m.put(F.OWN,facing(sheet(xs,[0,1],(x,v)=>[x,y(x)+.04-(.34-.1*Math.abs(x)/l)*v,s*(w+.07)]),[0,0,s]),facing(sheet(xs,[0,1],(x,v)=>[x,y(x)+.04,s*(w+.07*v)]),[0,1,0]))
    for(let i=0;i<=10;i++){const x=-l+i;m.rod(F.OWN,[x,y(x)-.1,s*(w+.02)],[x,y(x)+.95,s*(w+.02)],i%5?.035:.06,8);if(i%5===0)m.put(F.BRASS,k.spin([[.07,.95],[.08,1],[.04,1.08],[0,1.13]],10).moved(x,y(x),s*(w+.02)))}
    for(const h of [.5,.92])m.put(F.OWN,k.tubeMesh(xs.map(x=>[x,y(x)+h,s*(w+.02)]),.035,{n:6}))
  }
  m.put(F.OWN,facing(sheet(xs,[-w,w],(x,z)=>[x,y(x)-.28,z]),[0,-1,0]))
  return m
}

// ---- playground ----
// A pyramid of ropes on a steel mast.
function climber(){
  const m=model(),h=5.2,r=3.1
  m.put(F.OWN,k.tubeMesh([[0,0,0],[0,h+.2,0]],.09,{n:10}),k.ball(.16,12,8).moved(0,h+.3,0))
  const p=(i,t)=>{const a=i/8*TAU;return [Math.cos(a)*r*(1-t),h*t+.12*(1-t),Math.sin(a)*r*(1-t)]}
  for(let i=0;i<8;i++){
    m.put(F.RED,rod(p(i,0),p(i,1),.022,5,false))
    for(let j=1;j<8;j++)m.put(j%2?F.BLUE:F.RED,rod(p(i,j/8),p(i+1,j/8),.016,4,false))
    for(let j=1;j<7;j+=2)m.put(F.BLUE,rod(p(i,j/8),[0,h*(j+1)/8,0],.013,4,false))
  }
  return m
}
// A tower of wood with a tube that winds down and a flight of steps.
function slide(){
  const m=model()
  for(const x of [-.9,.9])for(const z of [-.9,.9])m.put(F.WOOD,k.tubeMesh([[x,0,z],[x,3.9,z]],.07,{n:8}))
  m.slab(F.WOOD,-1,1,2.3,2.4,-1,1,.02)
  for(const s of SIDES)m.put(F.OWN,facing(sheet([-1.35,0,1.35],[-1.3,1.3],(x,z)=>[x,4.7-Math.abs(x)*.75+(s>0?.02:0),z]),[0,s,0]))
  for(const z of [-.94,.94])for(let i=0;i<6;i++)m.slab(F.YELLOW,-.86+i*.3,-.62+i*.3,2.4,3.15,z-.02,z+.02,.005)
  for(let i=0;i<8;i++)m.slab(F.WOOD,-1.1-.26*(8-i),-.84-.26*(8-i),i*.29,i*.29+.07,-.4,.4,.01)
  const path=steps(0,1,22).map(t=>{const a=t*TAU*1.05;return [1.05+Math.sin(a)*1.15+t*.9,2.65-2.3*t,-1.15+Math.cos(a)*1.15+t*.2]})
  m.put(F.OWN,k.tubeMesh(path,.4,{n:12,caps:false}));m.put(F.BLACK,k.tubeMesh(path,.37,{n:10,caps:false}).reversed())
  return m
}
function swing(){
  const m=model()
  for(const s of SIDES)for(const e of SIDES)m.put(F.OWN,rod([s*2.3,2.6,0],[s*2.75,0,e*1],.06,8))
  m.put(F.OWN,rod([-2.4,2.62,0],[2.4,2.62,0],.06,8))
  for(const [x,a] of [[-1.2,.35],[.1,-.2],[1.3,0]]){
    for(const e of SIDES)m.put(F.STEEL,rod([x+e*.22,2.58,0],[x+e*.22,2.58-2*Math.cos(a),2*Math.sin(a)],.008,4,false))
    m.slab(F.RUBBER,x-.25,x+.25,2.56-2*Math.cos(a)-.03,2.56-2*Math.cos(a)+.01,2*Math.sin(a)-.11,2*Math.sin(a)+.11,.01)
  }
  return m
}

// ---- an umbrella of white concrete, 14 by 14 m: stem and canopy ----
export const UMBRELLA={high:10.4,half:7.1}
const {high:HIGH,half:HALF}=UMBRELLA
// Underside of the canopy, which rises from the stem in flat folds to a square edge.
const fold=(a,t)=>{const c=Math.cos(a),s=Math.sin(a),r=(HALF-.45)/Math.max(Math.abs(c),Math.abs(s));return [c*(.45+r*t),HIGH-3.1*Math.max(0,1-t)**2.2-.34,s*(.45+r*t)]}
function stem(){
  const m=model()
  m.put(F.OWN,facing(sheet(steps(0,TAU,24),steps(0,1,8),(a,v)=>{const r=.42+.5*(1-v)**3+.34*v**5,w=1+.06*Math.cos(a*8);return [Math.cos(a)*r*w,(HIGH-3.3)*v,Math.sin(a)*r*w]}),v=>[v[0],0,v[2]]))
  m.put(F.STONE,k.spin([[1.1,0],[1.1,.34],[1,.42],[0,.42]],24));m.put(F.BRASS,k.spin([[.7,HIGH-3.55],[.82,HIGH-3.5],[.82,HIGH-3.3],[.7,HIGH-3.25]],24))
  return m
}
function canopy(){
  const m=model(),as=steps(0,TAU,32),ts=steps(0,1,6)
  m.put(F.OWN,facing(sheet(as,ts,(a,t)=>{const p=fold(a,t),w=.13*Math.cos(a*16)*(1-t)*t*2;return [p[0],p[1]+w,p[2]]}),[0,-1,0]))
  for(let i=0;i<8;i++){const a=i/8*TAU;m.put(F.OWN,k.tubeMesh(ts.map(t=>{const p=fold(a,t);return [p[0],p[1]-.1+.08*t,p[2]]}),t=>.16-.07*t,{n:6}))}
  const h=HALF
  m.put(F.OWN,facing(sheet([-h,h],[-h,h],(x,z)=>[x,HIGH,z]),[0,1,0]))
  for(const s of SIDES)m.put(F.OWN,facing(sheet([-h,h],[HIGH-.36,HIGH],(x,y)=>[x,y,s*h]),[0,0,s]),facing(sheet([-h,h],[HIGH-.36,HIGH],(z,y)=>[s*h,y,z]),[s,0,0]))
  // Ponds of glass in the middle let light down along the stem.
  m.put(F.SLATE,k.border(k.rect(2*h-.6,2*h-.6),k.rect(3,3),{z0:0,z1:.02}).turned(0,-Math.PI/2).moved(0,HIGH,0))
  m.put(F.ALUMINIUM,k.border(k.rect(3.2,3.2),k.rect(2.7,2.7),{z0:0,z1:.3}).turned(0,-Math.PI/2).moved(0,HIGH,0));m.put(F.WINDOW,flat(k.rect(2.7,2.7),HIGH+.2))
  return m
}

// ---- the great ring at the water: a band of polished steel, half turned on its way ----
function ring(){
  const m=model(),R=6.4,us=steps(0,TAU,72)
  // Once round, the band makes one half turn: it has a single side.
  const at=(u,v,d)=>{const t=u/2+.5,w=1.5*(v-.5)*2*.72,c=Math.cos(t),s=Math.sin(t),r=R+w*c-d*s;return [Math.cos(u)*r,7.2+Math.sin(u)*r,w*s+d*c]}
  for(const e of SIDES)m.put(e>0?F.CHROME:F.OWN,facing(sheet(us,steps(0,1,4),(u,v)=>at(u,v,e*.14)),v=>{const u=Math.atan2(v[1]-7.2,v[0]),p=at(u<0?u+TAU:u,.5,0),q=at(u<0?u+TAU:u,.5,e*.14);return [q[0]-p[0],q[1]-p[1],q[2]-p[2]]}))
  for(const v of [0,1])m.put(F.OWN,facing(sheet(us,[-1,1],(u,e)=>at(u,v,e*.14)),w=>{const u=Math.atan2(w[1]-7.2,w[0]),p=at(u<0?u+TAU:u,.5,0);return [w[0]-p[0],w[1]-p[1],w[2]-p[2]]}))
  m.put(F.STONE,k.spin([[2.6,0],[2.6,.5],[2.4,.62],[1.3,.62],[1.1,1.3],[0,1.3]],32))
  return m
}
// A jet of water as it stands in the air: a thin cone that breaks into drops.
function jet(){
  const m=model()
  m.put(F.OWN,k.spin([[.05,0],[.07,.9],[.1,1.8],[.17,2.5],[.1,2.9],[0,3]],8))
  for(let i=0;i<14;i++){const a=i*2.4,r=.14+.2*((i*7)%5)/5,y=2.95-.2*((i*3)%8);m.put(F.OWN,k.pod([Math.cos(a)*r,y,Math.sin(a)*r],[.07,.12,.07],1,5,3))}
  return m
}
// ---- a flag on its mast, 10 m high: cloth in the colour of the part with a pale band ----
function flag(){
  const m=model(),top=10,w=3.2,h=1.9,wave=(u,v)=>[.07+w*u*(1-.05*Math.sin(u*5)),top-.3-h*v-.3*u*u-.06*Math.sin(u*7+v*2),.26*Math.max(0,u)**.6*Math.sin(u*8.5+v*1.1)]
  m.put(F.ALUMINIUM,k.tubeMesh([[0,0,0],[0,top,0]],t=>.075-.035*t,{n:10}));m.put(F.BRASS,k.pod([0,top+.08,0],[.2,.2,.2],1,12,8));m.slab(F.STONE,-.3,.3,0,.12,-.3,.3,.02)
  for(const [a,b,f] of [[0,.36,F.OWN],[.36,.64,F.CREAM],[.64,1,F.OWN]])for(const e of SIDES)m.put(f,facing(sheet(steps(0,1,12),steps(a,b,2),(u,v)=>{const p=wave(u,v);return [p[0],p[1],p[2]+e*.005]}),[0,0,e]))
  return m
}
export const park=[['mhFlag',flag],['mhLake',lake,{shade:false}],['mhBank',bank],['mhWays',ways,{shade:false}],['mhArch',arch],['mhClimber',climber,{shade:false}],['mhSlide',slide],['mhSwing',swing],
  ['mhStem',stem],['mhCanopy',canopy],['mhBand',ring,{shade:false}],['mhJet',jet,{shade:false}]]
