import {sheet,steps,sweep,unit} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {TAU,arc,ball,bar,bend,box,curve,disc,done,oval,place,plate,plus,rect,ring,spin,tubeMesh,turn} from './kit-core.mjs'
import {bolt,screw} from './kit-fasteners.mjs'

// Cargo, covers and what lies on quays and decks.

// A board along X with its front at z=0. The extra corners near the ends keep
// the baked shade of a crossing batten there.
const board=(l,h,t,cover=.08)=>{
  const s=h/2,b=.0035,e=Math.min(l*.3,cover)
  return sweep([-l/2,-l/2+e,-l/2+e*1.6,l/2-e*1.6,l/2-e,l/2].map(x=>[x,0,0,0,0,1]),
    [[-s,-t,-1,0],[-s,-b,-1,0],[-s+b,0,0,1],[s-b,0,0,1],[s,-b,1,0],[s,-t,1,0]],{caps:true})
}
// Wooden crate standing on y=0, centred. slats = boards per side, brace = diagonal board, lid = closed.
export function crate({w=.7,h=.5,d=.5,slats=4,brace=true,lid=true,finish=F.WOOD,...o}={}){
  const parts=[],t=.018,gap=.008,nail=screw({r:.004,drive:'none',n:6,finish:F.DARK_STEEL})
  const wall=(sw,sh)=>{
    const list=[[F.GAP,plate(rect(sw-.02,sh-.02),{z0:-t*1.2,z1:-t})]],b=sh/slats
    for(let i=0;i<slats;i++)list.push([finish,board(sw,b-gap,t).moved(0,-sh/2+b*(i+.5),0)])
    for(const s of [-1,1]){
      list.push([finish,box(.075,sh,t,[s*(sw/2-.0375),0,t/2],.003)])
      for(let i=0;i<slats;i++)list.push(...place(nail,{at:[s*(sw/2-.0375),-sh/2+b*(i+.5),t]}))
    }
    if(brace){
      const a=[-sw/2+.075,-sh/2+.02],c=[sw/2-.075,sh/2-.02],l=Math.hypot(c[0]-a[0],c[1]-a[1]),k=.034
      const x=[(c[1]-a[1])/l*k,(a[0]-c[0])/l*k]
      list.push([finish,plate([[a[0],a[1]],[a[0]+Math.abs(k*l/(c[1]-a[1])),a[1]],[c[0],c[1]-Math.abs(k*l/(c[0]-a[0]))],[c[0],c[1]],[c[0]-Math.abs(k*l/(c[1]-a[1])),c[1]],[a[0],a[1]+Math.abs(k*l/(c[0]-a[0]))]],{z1:t*.95,bevel:.003})])
    }
    return list
  }
  for(const [a,sw,z] of [[0,w,d/2],[Math.PI,w,d/2],[Math.PI/2,d-t*2,w/2],[-Math.PI/2,d-t*2,w/2]])parts.push(...place(wall(sw,h-.02),{at:[Math.sin(a)*z,h/2+.01,Math.cos(a)*z],out:[Math.sin(a),0,Math.cos(a)]}))
  if(lid){
    const m=Math.max(3,Math.round(d/.12)),b=(d+.03)/m
    for(let i=0;i<m;i++)parts.push([finish,box(w+.03,t,b-gap,[0,h+t/2,-(d+.03)/2+b*(i+.5)],.003)])
    for(const s of [-1,1])parts.push([finish,box(.07,t,d+.02,[s*w*.33,h+t*1.5,0],.003)])
  }
  for(const s of [-1,1])parts.push([finish,box(w,.02,.07,[0,.01,s*(d/2-.06)],.003)])
  return done(parts,o)
}
// Drum standing on y=0. kind 'steel' (200 l, hoops, bungs), 'plastic' (with grips and screw lid), 'keg' (h=.4). dents 0 to 1.
export function drum({kind='steel',h={steel:.88,plastic:.92,keg:.4}[kind],r={steel:.29,plastic:.28,keg:.19}[kind],dents=0,n=26,finish=F.BLUE,...o}={}){
  const e=h*.012,hoop=y=>[[r,y-h*.02],[r*1.035,y-h*.008],[r*1.035,y+h*.008],[r,y+h*.02]],parts=[]
  if(kind==='plastic'){
    parts.push([finish,spin([[r*.9,0],[r,h*.03],[r,h*.3],[r*1.02,h*.32],[r,h*.34],[r,h*.62],[r*1.02,h*.64],[r,h*.66],[r,h*.82],[r*.9,h*.88],[r*.88,h*.9]],n)],[F.BLACK,spin([[r*.96,h*.88],[r*.97,h*.89],[r*.97,h*.96],[r*.93,h*.985],[r*.86,h*.985],[r*.84,h*.96],[0,h*.965]],n)],
      ...ring([[F.BLACK,box(.02,h*.07,.014,[0,h*.925,r*.97],.004)]],14,{axis:[0,1,0]}),...ring([[finish,tubeMesh(bend([[-r*.2,h*.74,r*.98],[-r*.2,h*.79,r*1.14],[r*.2,h*.79,r*1.14],[r*.2,h*.74,r*.98]],.03,3),.012,{n:6})]],2,{axis:[0,1,0]}))
    return done(parts,o)
  }
  const side=[[r*.97,0],[r*1.012,e*.4],[r*1.012,e*1.6],[r,e*2.4],...hoop(h*.34),...hoop(h*.66),[r,h-e*2.4],[r*1.012,h-e*1.6],[r*1.012,h-e*.4],[r*.985,h],[r*.965,h-e*.6],[r*.96,h-e*2.4],[0,h-e*2.4]]
  let body=spin(side,n)
  // Knocks: a few soft hollows in the wall.
  if(dents)body=body.map(v=>{
    for(const [a,y,s,k] of [[.7,.52,.16,.05],[2.9,.2,.2,.04],[4.6,.78,.14,.06]]){
      const x=v[0]-Math.sin(a)*r,z=v[2]-Math.cos(a)*r,q=Math.exp(-(x*x+z*z+(v[1]-y*h)**2)/(s*s*.18))*k*dents*.5
      v[0]-=Math.sin(a)*q;v[2]-=Math.cos(a)*q
    }
  })
  parts.push([finish,body])
  const top=(R,at)=>place([[finish,turn([[R*1.35,0],[R*1.3,.004],[R*1.02,.005]],12)],[F.STEEL,turn([[R,0],[R,.011],[R*.88,.014],[R*.6,.014],[R*.55,.007],[0,.007]],12)],...[-1,1].map(s=>[F.STEEL,box(R*.3,R*.9,.006,[s*R*.33,0,.01],.0015)])],{at,out:[0,1,0]})
  if(kind==='keg')parts.push([F.STEEL,tubeMesh(arc(r*.8,0,TAU,20).slice(0,-1).map(([x,z])=>[x,h+.035,z]),.011,{n:6,closed:true})],...ring([[F.STEEL,bar([r*.8,h-.02,0],[r*.8,h+.035,0],.012,6,false)]],4,{axis:[0,1,0]}),...top(.03,[0,h-e*2.4,0]))
  else parts.push(...top(.034,[r*.6,h-e*2.4,0]),...top(.018,[-r*.62,h-e*2.4,0]))
  return done(parts,o)
}

// Tarpaulin over a load, standing on y=0, centred: sagging top, folds at the hem, eyelets and ropes. w, h, d of the load; drop = part of the side covered.
export function tarpaulin({w=2,h=1,d=3,drop=.85,folds=1,ropes=4,finish=F.CANVAS,n=72,...o}={}){
  const lump=(x,z)=>.035*Math.sin(x*5.1+z*2.3)+.03*Math.sin(z*4.3-x*1.7)-.05*Math.cos(x/w*TAU)*Math.cos(z/d*TAU)
  const edge=u=>{const c=Math.cos(u),s=Math.sin(u),k=1/Math.max(Math.abs(c),Math.abs(s));const e=((Math.abs(c*k))**9+(Math.abs(s*k))**9)**(-1/9);return [c*k*e*w/2,s*k*e*d/2]}
  const wrinkle=(u,t)=>folds*t*(.03*Math.sin(u*23+Math.sin(u*5)*2)+.018*Math.sin(u*41+1.3))
  const f=(u,v)=>{
    const [x,z]=edge(u)
    if(v<1)return [x*v,h+lump(x*v,z*v)*h*(1-v**6)-.012*v**8,z*v]
    const t=v-1,k=1+(.035*t+wrinkle(u,t))/Math.hypot(w,d)*2.6
    return [x*k,h-.012-h*drop*t+.03*t*folds*Math.sin(u*9),z*k]
  }
  const us=steps(0,TAU,n),vs=[.001,.2,.4,.55,.7,.82,.91,.97,1,1.03,1.12,1.3,1.55,1.8,1.97,2],parts=[[finish,sheet(us,vs,f,{h:.02,k:.02})],[finish,sheet(us,[1.6,2],f,{h:.02,k:.02,flip:true})]]
  parts.push([finish,tubeMesh(us.slice(0,-1).map(u=>f(u,1.985)),.009,{n:5,closed:true})])
  const eyes=Math.round((w+d)*2/.45)
  for(let i=0;i<eyes;i++){
    const u=TAU*(i+.5)/eyes,p=f(u,1.93),out=unit(...[f(u,1.93)[0],0,f(u,1.93)[2]])
    parts.push(...place([[F.BRASS,turn([[.016,0],[.015,.004],[.009,.004],[.008,.001]],8)],[F.GAP,disc(.008,0,.0015,8,0)]],{at:plus(p,out,.004),out}))
  }
  // Ropes lie on the cover and pull down over both long sides.
  for(let i=0;i<ropes;i++){
    const z=d*((i+.5)/ropes-.5)*.94,line=[]
    for(const x of steps(-1,1,18)){
      const at=z+Math.sin(i*2.4+x*2)*.03,q=Math.min(.999,Math.max(Math.abs(x),Math.abs(at)/d*2))
      line.push([x*w/2*1.006,h+lump(x*w/2,at)*h*(1-q**6)+.013-.012*q**8,at])
    }
    const side=s=>[[s*(w/2+.045),h*(1-drop*.35),z],[s*(w/2+.06),h*(1-drop*.98),z+.02],[s*(w/2+.02),.02,z+.02]]
    parts.push([F.ROPE,tubeMesh([...side(-1).reverse(),...line,...side(1)],.008,{n:5})])
  }
  return done(parts,o)
}
// Filled sandbag lying on y=0. w long, d wide, h thick; tie = bound neck. seed varies the lumps.
export function sandbag({w=.52,d=.29,h=.15,tie=false,seed=0,n=22,finish=F.CANVAS,...o}={}){
  const pow=(t,e)=>Math.sign(t)*Math.abs(t)**e
  const f=(u,v)=>{
    const c=pow(Math.cos(v),.55),x=pow(Math.cos(u),.62)*c,z=pow(Math.sin(u),.62)*c,y=pow(Math.sin(v),.8)
    const lump=1+.05*Math.sin(x*4+seed*2.1)*Math.cos(z*3+seed)+.03*Math.sin(x*9+z*7+seed)
    return [x*w/2*(1-.05*z*z),h*(.5+.5*Math.max(-.86,y)*(1-.3*x**6))*lump,z*d/2*(1-.12*x**4)*lump]
  }
  const parts=[[finish,sheet(steps(0,TAU,n),[-1.5705,-1.45,-1.2,-.8,-.35,.05,.45,.85,1.2,1.45,1.5705],f,{h:.02,k:.02,flip:true})],[finish,tubeMesh(steps(0,TAU,n).slice(0,-1).map(u=>{const p=f(u,0);return [p[0]*1.015,p[1],p[2]*1.02]}),.005,{n:4,closed:true})]]
  if(tie)parts.push(...place([[finish,turn([[.05,-.05],[.022,0],[.02,.012],[.055,.07],[.05,.075],[0,.02]],10)],[F.ROPE,turn([[.024,-.006],[.03,0],[.024,.012]],10)]],{at:[w*.48,h*.5,0],out:[1,.1,0]}))
  return done(parts,o)
}
// Coil of rope lying on y=0. r outer radius, turns side by side, layers on top of each other, t = half the rope.
export function ropeCoil({r=.24,turns=4,layers=3,t=.013,end=true,n=26,finish=F.ROPE,...o}={}){
  const parts=[]
  for(let k=0;k<layers;k++){
    const line=steps(0,turns-(k%2),(turns-(k%2))*n).map(q=>{const a=q*TAU+k*1.9,R=r-t-(q+(k%2)*.5)*t*2;return [R*Math.cos(a),t+k*t*1.72+Math.sin(a*3+k)*t*.12,R*Math.sin(a)]})
    parts.push([finish,tubeMesh(line,t,{n:6,caps:'round'})])
  }
  if(end)parts.push([finish,tubeMesh(curve([[r*.7,t*1.75*layers+t,0],[r*1.05,t*2.2,r*.2],[r*1.35,t,r*.5],[r*1.2,t,r*.95],[r*1.55,t,r*1.2]],6),t,{n:6,caps:'round'})])
  return done(parts,o)
}
// Life ring facing +Z, centred. r outer radius, bands of white, grab rope in four loops.
export function lifeRing({r=.36,t=r*.15,n=32,finish=F.ORANGE,...o}={}){
  const R=r-t,ringOf=(from,to,k,m)=>tubeMesh(arc(R,from,to,m),t*k,{n:12,caps:false,flat:1.25}),parts=[[finish,tubeMesh(arc(R,0,TAU,n).slice(0,-1),t,{n:12,closed:true,flat:1.25})]]
  for(let i=0;i<4;i++){
    const a=TAU*(i+.5)/4
    parts.push([F.WHITE,ringOf(a-.17,a+.17,1.018,4)],[F.ROPE,tubeMesh(steps(-.62,.62,8).map(k=>{const q=TAU*i/4+k,R2=r+.012+.035*Math.cos(k*2.5);return [R2*Math.cos(q),R2*Math.sin(q),t*.3]}),.006,{n:5})])
    parts.push([F.ROPE,tubeMesh(arc(t*1.06,0,TAU,12).slice(0,-1).map(([x,y])=>{const q=a;return [(R+x)*Math.cos(q),(R+x)*Math.sin(q),y*1.25]}),.006,{n:4,closed:true})])
  }
  return done(parts,o)
}
// Boat fender hanging from its eye at the origin. r radius, h length; kind 'long' or 'ball'. Also 'tyre' = old tyre on chains (r=.35).
export function fender({kind='long',r={long:.11,ball:.2,tyre:.35}[kind],h=r*5.4,rope=.3,n=16,finish=kind==='tyre'?F.TYRE:F.WHITE,...o}={}){
  if(kind==='tyre'){
    const parts=[[finish,turn([[r*.56,-.02],[r*.58,-.06],[r*.8,-.085],[r*.95,-.075],[r,-.05],[r,.05],[r*.95,.075],[r*.8,.085],[r*.58,.06],[r*.56,.02]],n+12)],[F.GAP,turn([[r*.56,-.02],[r*.7,-.03],[r*.7,.03],[r*.56,.02]],n+12,{inward:true})]]
    for(let i=0;i<24;i++){const a=TAU*i/24;parts.push([F.GAP,box(.004,.02,.1,[r*1.0*Math.cos(a),r*1.0*Math.sin(a),0],.0005)])}
    return done([...place(parts,{at:[0,-r-rope,0]}),...[-1,1].map(s=>[F.GALVANISED,tubeMesh(bend([[s*.02,0,0],[s*r*.42,-rope-.05,.1],[s*r*.42,-rope-r*.42,.1]],.05,3),.008,{n:5})])],o)
  }
  const ball=kind==='ball',H=ball?r*2.1:h,neck=[[0,-.1],[.028,-.1],[.03,-.07],[.03,-.02],[r*.6,.02],[r*.92,r*.4],[r,r*.85]]
  const profile=ball?[...steps(-Math.PI/2+.12,Math.PI/2-.12,10).map(a=>[r*Math.cos(a),r+r*Math.sin(a)]),[.03,r*2+.05],[0,r*2+.05]]:[...neck.slice(4),[r,H-r*.85],[r*.92,H-r*.4],[r*.6,H-.02],[.03,H+.02],[.03,H+.07],[0,H+.07]]
  const parts=[[finish,spin(profile,n)],[F.BLUE,spin(ball?[[.032,r*2-.01],[r*.3,r*1.95],[.032,r*2+.052],[0,r*2+.052]].slice(1):[[r*.62,H-.018],[.032,H+.022],[.032,H+.072],[0,H+.072]],n)]]
  if(!ball)parts.push([F.BLUE,spin([[0,-.05],[.03,-.05],[.03,0],[r*.62,.018]],n)],...ring([[finish,tubeMesh([[r*1.0,r*.95,0],[r*1.0,H-r*.95,0]],.005,{n:4,caps:false})]],8,{axis:[0,1,0]}))
  const top=(ball?r*2+.05:H+.07)
  return done([...place(parts,{at:[0,-top-rope,0]}),[F.ROPE,tubeMesh([[0,0,0],[.004,-rope*.5,.002],[0,-rope,0]],.007,{n:6})],[F.ROPE,turn([[.012,-.012],[.017,0],[.012,.012]],8).moved(0,-rope-.004,0)]],o)
}

// Bollard standing on y=0. kind 'street' (cast iron, h=.95), 'dock' (mooring horn on a bolted plate, h=.55), 'steel' (yellow tube with bands, h=1).
export function bollard({kind='street',h={street:.95,dock:.55,steel:1}[kind],n=18,finish={street:F.BLACK,dock:F.DARK_STEEL,steel:F.YELLOW}[kind],...o}={}){
  if(kind==='steel')return done([[finish,spin([[.057,0],[.057,h*.95],[.045,h*.985],[.02,h],[0,h]],n)],[F.STEEL,spin([[.1,0],[.1,.01],[.06,.012]],n)],...ring(bolt({r:.011,at:[.082,.01,0],out:[0,1,0]}),4,{axis:[0,1,0]}),
    ...[.62,.8].map(k=>[F.BLACK,spin([[.0575,h*k],[.0583,h*k+.002],[.0583,h*k+.075],[.0575,h*k+.077]],n)])],o)
  if(kind==='dock'){
    const k=h/.55
    return done([[finish,plate(rect(.56*k,.56*k,.08*k),{z1:.03*k,bevel:.008}).turned(0,-Math.PI/2)],...ring(bolt({r:.024*k,at:[.21*k,.03*k,.21*k],out:[0,1,0]}),4,{axis:[0,1,0]}),
      [finish,spin([[.21,.03],[.165,.06],[.14,.13],[.135,.3],[.15,.38],[.215,.43],[.23,.47],[.215,.51],[.14,.54],[0,.55]].map(([a,b])=>[a*k,b*k]),n+4)]],o)
  }
  const k=h/.95,body=[[.095,0],[.095,.1],[.085,.115],[.085,.14],[.066,.16],[.058,.7],[.07,.72],[.07,.745],[.056,.76],[.056,.8],[.075,.815],[.078,.85],[.066,.9],[.04,.935],[.018,.945],[0,.95]]
  return done([[finish,spin(body.map(([a,b])=>[a*k,b*k]),n)],...ring([[finish,tubeMesh([[.0655*k,.18*k,0],[.0585*k,.68*k,0]],.0055*k,{n:4})]],10,{axis:[0,1,0]})],o)
}
// Horn cleat on a deck (y=0), horns along X. l length.
export function cleat({l=.3,n=9,finish=F.STEEL,...o}={}){
  const h=l*.24,parts=[[finish,tubeMesh(steps(-1,1,12).map(x=>[x*l/2,h+x*x*l*.045,0]),t=>l*(.055-.03*Math.abs(t*2-1)**1.5),{n,caps:'round'})],[finish,plate(oval(l*.62,l*.2,.7,18),{z1:l*.04,bevel:l*.012}).turned(0,-Math.PI/2)]]
  for(const s of [-1,1])parts.push([finish,spin([[l*.075,l*.03],[l*.05,l*.08],[l*.045,h]],n).moved(s*l*.13,0,0)],...bolt({r:l*.032,washer:false,finish,at:[s*l*.245,l*.04,0],out:[0,1,0]}))
  return done(parts,o)
}
// Anchor hanging from its ring at the origin, flukes down, seen from +Z. kind 'admiralty' (with stock) or 'stockless' (ships). h height.
export function anchor({kind='admiralty',h=1,n=10,finish=F.DARK_STEEL,...o}={}){
  const y=-h*.12,low=-h,parts=[[finish,tubeMesh(arc(h*.055,0,TAU,14).slice(0,-1).map(([x,q])=>[0,-h*.055+q,x]),h*.014,{n:6,closed:true})]]
  if(kind==='stockless'){
    parts.push([finish,plate([[-h*.05,y+h*.05],[-h*.065,low+h*.1],[h*.065,low+h*.1],[h*.05,y+h*.05]],{z0:-h*.045,z1:h*.045,bevel:h*.012,back:true})],[finish,box(h*.62,h*.15,h*.2,[0,low+h*.075,0],h*.035)])
    const fluke=plate([[h*.17,low+h*.12],[h*.31,low+h*.12],[h*.29,low+h*.42],[h*.235,low+h*.58],[h*.19,low+h*.44]],{z0:-h*.04,z1:h*.04,bevel:h*.018,back:true})
    parts.push([finish,fluke],[finish,fluke.mirrored()],[finish,bar([-h*.09,low+h*.13,0],[h*.09,low+h*.13,0],h*.055,n)])
    return done(parts,o)
  }
  parts.push([finish,tubeMesh([[0,y+h*.055,0],[0,low+h*.03,0]],t=>h*(.024+.012*t),{n})],[finish,tubeMesh(steps(-1,1,14).map(t=>[t*h*.36,low+h*.03+h*.24*t*t,0]),t=>h*(.036-.016*Math.abs(t*2-1)),{n,caps:'round'})],
    [finish,bar([0,y-h*.02,-h*.34],[0,y-h*.02,h*.34],h*.019,n)],...[-1,1].map(s=>[finish,ball(h*.034,10).moved(0,y-h*.02,s*h*.335)]))
  const fluke=plate([[0,h*.13],[h*.075,-h*.02],[h*.03,-h*.075],[-h*.03,-h*.075],[-h*.075,-h*.02]],{z0:-h*.01,z1:h*.01,bevel:h*.006,back:true})
  for(const s of [-1,1])parts.push(...place([[finish,fluke]],{at:[s*h*.335,low+h*.25,0],out:[-s*.86,.5,0],up:[s*.5,.86,0]}))
  return done(parts,o)
}
