import {sheet,steps} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {TAU,bend,border,box,circle,cup,curve,disc,done,dome,oval,pane,place,plate,rect,ring,row,spin,tubeMesh,turn} from './kit-core.mjs'
import {bolt,screw} from './kit-fasteners.mjs'

// Fittings of road vehicles. Cars drive towards -Z, so what looks back (+Z)
// needs no turning. Paint that follows the car is finish OWN.

// Outside mirror of the right side: mount at the origin on the door (x=0), glass facing +Z. Use mirror() for the left.
// kind 'car' (w=.2, h=.13) or 'truck' (two tall glasses on a tube frame, w=.21, h=.4).
export function wingMirror({kind='car',w=kind==='car'?.2:.21,h=kind==='car'?.13:.4,finish=F.OWN,blinker=true,n=20,...o}={}){
  const glass=(gw,gh,e)=>[[F.PLASTIC,border(oval(gw,gh,e,n),oval(gw*.93,gh*.9,e,n),{z0:-.012,z1:.003,bevel:.0025})],
    [F.CHROME,pane(oval(gw*.93,gh*.9,e,n),{z:-.001,inset:.016})]]
  if(kind==='car'){
    const x=.055+w/2,y=.045,parts=[[finish,cup(w,h,.095,{e:.62,n:n+4,rings:6}).moved(x,y,0)],...place(glass(w*.985,h*.98,.62),{at:[x,y,.001]})]
    // Foot on the door, with its rubber seal.
    parts.push([F.RUBBER,box(.006,.07,.095,[.002,-.005,-.03],.002)],[F.PLASTIC,sheet(steps(0,TAU,12),[0,.35,.7,1],(u,v)=>{
      const k=1-v*.35
      return [.005+v*.085,-.005+v*.03+.029*k*Math.sin(u),-.046+.034*k*Math.cos(u)]
    },{flip:true})])
    if(blinker)parts.push([F.AMBER_LENS,tubeMesh(steps(-.32,.47,8).map(t=>[x+w*t*1.004,y,-.0955*(1-Math.abs(t*2)**2.6)**(1/2.6)]),.0042,{n:6,caps:'round'})])
    return done(parts,o)
  }
  const x=.14+w/2,low=h*.42,parts=[]
  for(const [y,tall] of [[h*.22,h],[-h*.54,low]])parts.push([F.PLASTIC,cup(w,tall,.07,{e:.35,n,rings:5}).moved(x,y,0)],...place(glass(w*.985,tall*.985,.35),{at:[x,y,.001]}))
  const frame=bend([[0,h*.6,-.03],[x+.02,h*.6,-.045],[x+.02,-h*.66,-.045],[0,-h*.66,-.03]],.06,4)
  parts.push([F.DARK_STEEL,tubeMesh(frame,.012,{n:8})])
  for(const y of [h*.6,-h*.66])parts.push([F.DARK_STEEL,box(.008,.07,.05,[.003,y,-.03],.002)],...row(bolt({r:.008,at:[.007,y,-.03],out:[1,0,0]}),2,[0,.044,0],{centre:true}))
  for(const y of [h*.4,-h*.02,-h*.5])parts.push([F.DARK_STEEL,box(.04,.022,.03,[x+.02,y,-.06],.004)],...bolt({r:.006,at:[x+.041,y,-.06],out:[1,0,0]}))
  return done(parts,o)
}

// Windscreen wiper lying on glass z=0. Pivot at the origin, arm along +X (length arm), blade of length l centred on its end.
export function wiper({l=.55,arm=.46,n=8,finish=F.BLACK,...o}={}){
  const x=arm,rise=t=>.012+.016*Math.sin(Math.PI*Math.min(1,t*1.05))
  const parts=[[finish,turn([[.017,0],[.017,.012],[.012,.018],[.012,.026],[0,.028]],n+4)],[F.STEEL,turn([[.006,.026],[.0055,.031],[0,.031]],6)],
    [finish,box(arm*.3,.016,.012,[arm*.16,0,.026],.003)],
    [finish,tubeMesh(steps(0,1,5).map(t=>[arm*(.3+t*.7),0,.028-.006*t]),t=>.0045-.001*t,{n:4,flat:1.7})],
    [F.STEEL,tubeMesh(steps(0,1,18).map((t,i)=>[arm*(.06+t*.2),i%2?.0035:-.0035,.0335]),.0012,{n:4,caps:false})],
    [finish,box(.034,.013,.015,[x,0,.023],.003)]]
  // The beam bows away from the glass, the rubber lip lies flat on it.
  const line=steps(0,1,14).map(t=>[x-l/2+l*t,0,rise(t)*.62+.004])
  parts.push([finish,tubeMesh(line,t=>.0065-.0025*Math.abs(t-.5)*2,{n:6,flat:.55})])
  parts.push([F.RUBBER,sheet(steps(x-l/2,x+l/2,14),[0,1],(u,v)=>[u,-.0014,v*(rise((u-x+l/2)/l)*.62+.002)],{flip:false})])
  parts.push([F.RUBBER,sheet(steps(x-l/2,x+l/2,14),[0,1],(u,v)=>[u,.0014,v*(rise((u-x+l/2)/l)*.62+.002)],{flip:true})])
  for(const s of [-1,1])parts.push([finish,box(.014,.012,.011,[x+s*l/2,0,.008],.003)])
  return done(parts,o)
}

// Whip aerial standing on y=0. kind 'car' (h=.45), 'radio' (thick, on a spring and porcelain foot, h=2.4).
export function antenna({kind='car',h=kind==='car'?.45:2.4,lean=0,n=8,...o}={}){
  const tip=t=>[0,0,lean*t*t]
  if(kind==='car')return done([
    [F.RUBBER,spin([[.016,0],[.0155,.006],[.009,.017],[.0065,.03]],n+4)],
    [F.BLACK,tubeMesh(steps(0,1,5).map(t=>[tip(t)[0],.028+t*(h-.028),tip(t)[2]]),t=>.0026-.0011*t,{n:6,caps:'round'})],
    [F.BLACK,tubeMesh(steps(0,1,Math.round(h*90)).map((t,i)=>{const a=i*1.57;return [Math.cos(a)*.0026,.06+t*(h-.1),Math.sin(a)*.0026+tip(t)[2]]}),.0009,{n:3,caps:false})]],o)
  const coil=steps(0,7*TAU,70).map((a,i)=>[.017*Math.cos(a),.1+i*.0013,.017*Math.sin(a)])
  return done([
    [F.OLIVE,spin([[.05,0],[.05,.012],[.036,.018],[.036,.03]],n+4)],...ring(bolt({r:.007,at:[0,.012,.042],out:[0,1,0]}),4,{axis:[0,1,0]}),
    [F.CREAM,spin([[.032,.03],[.034,.04],[.026,.046],[.03,.056],[.023,.062],[.026,.072],[.019,.082],[.02,.1]],n+4)],
    [F.DARK_STEEL,tubeMesh(coil,.0035,{n:5})],[F.BRASS,spin([[.018,.188],[.018,.2],[.01,.215],[.008,.24]],n)],
    [F.OLIVE,tubeMesh(steps(0,1,10).map(t=>[0,.23+t*(h-.23),lean*t*t]),t=>.0065-.0045*t,{n:6,caps:'round'})],
    ...[.36,.68].map(t=>[F.BRASS,spin([[.0068,0],[.0075,.01],[.0075,.03],[.0045,.045]],n).moved(0,.23+t*(h-.23),lean*t*t)])],o)
}
// Shark fin aerial on a roof (y=0), low end towards -Z. l length, h height, w width.
export function fin({l=.16,h=.058,w=.05,finish=F.OWN,...o}={}){
  const body=sheet(steps(0,Math.PI,12),steps(0,1,8),(u,v)=>{
    const top=h*Math.min(1,.12+1.05*Math.max(0,v)**1.35)*(v>.86?1-((v-.86)/.14)**2*.45:1),half=w*.5*Math.sin(Math.PI*Math.min(1,.12+v*.8))**.6
    const s=Math.sin(u),a=Math.abs(s)
    return [half*Math.cos(u)*(1-.72*a**1.6),top*Math.sign(s)*a**.8,l*(v-.5)]
  },{h:.01,k:.005,up:true})
  const rear=plate(Array.from({length:13},(_,i)=>{
    const u=Math.PI*i/12,half=w*.5*Math.sin(Math.PI*.92)**.6
    return [half*Math.cos(u)*(1-.72*Math.sin(u)**1.6),h*.55*Math.sin(u)**.8]
  }),{z0:l*.499,z1:l*.5})
  return done([[finish,body],[finish,rear],[F.RUBBER,plate(oval(w*1.02,l*1.02,.8,16),{z1:.003,bevel:.001}).turned(0,-Math.PI/2)]],o)
}

// Camera. kind 'bullet' (wall bracket, looks along +Z and a little down), 'dome' (d=.13, on a wall or ceiling), 'car' (reversing camera, w=.03).
export function camera({kind='bullet',tilt=.25,n=16,finish=F.WHITE,...o}={}){
  if(kind==='car')return done([[F.PLASTIC,plate(rect(.032,.026,.005),{z1:.016,bevel:.003})],[F.GLOSS_BLACK,disc(.008,.016,.0175,12)],[F.CLEAR,dome(.007,.004,12,3,.017)]],o)
  if(kind==='dome')return done([
    [finish,turn([[.066,0],[.066,.03],[.06,.04],[.05,.042]],n+4)],[F.GLOSS_BLACK,dome(.05,.044,n+4,5,.04)],
    [F.CHROME,turn([[.012,.078],[.012,.0845],[.009,.086],[0,.086]],10)],...ring(screw({r:.004,at:[.0555,0,.041]}),3)],o)
  const body=[[finish,turn([[.024,-.08],[.031,-.072],[.032,.07],[.03,.075],[.027,.075],[.027,.062]],n)],[finish,turn([[0,-.084],[.024,-.08]],n,{inward:true})],
    [F.GLOSS_BLACK,disc(.027,.055,.063,n)],[F.CLEAR,disc(.027,.069,.071,n)],[F.CHROME,turn([[.012,.063],[.012,.067],[.009,.066],[.007,.0635]],12)],
    [finish,sheet(steps(-1.2,1.2,8),[-.088,.1],(a,z)=>[.036*Math.sin(a),.036*Math.cos(a),z])],[finish,sheet(steps(-1.2,1.2,8),[-.088,.1],(a,z)=>[.0345*Math.sin(a),.0345*Math.cos(a),z],{flip:true})],
    ...ring([[F.RED_LENS,disc(.0022,.063,.064,6)]],10).map(([f,m])=>[f,m]),...ring([[F.GAP,disc(.0028,.063,.0642,6).moved(.0195,0,0)]],10)]
  return done([[finish,disc(.036,0,.01,n)],...ring(screw({r:.004,at:[.026,0,.01]}),3),[finish,tubeMesh(bend([[0,0,.008],[0,0,.05],[0,-.055,.075]],.025,3),.009,{n:8})],
    [finish,disc(.014,-.012,.012,10).turned(1,Math.PI/2).moved(0,-.055,.078)],...place(body,{at:[0,-.092,.1],pitch:tilt}),
    [F.RUBBER,tubeMesh(curve([[0,.02,.004],[.02,.01,.03],[.015,-.05,.02],[0,-.08,.024]],4),.003,{n:5})]],o)
}
// Parking sensor flush in a bumper. r = radius.
export const sensor=({r=.0115,n=14,finish=F.OWN,...o}={})=>done([[F.GAP,turn([[r*1.18,.0002],[r,.0002]],n)],[finish,disc(r,0,.0016,n)],[F.PLASTIC,turn([[r*.72,.0016],[r*.7,.0022],[0,.0022]],n)]],o)
// Holder for a number plate, blank plate included (put the lettering in front with MAT.SIGN). lamp = plate lamp above.
export function plateFrame({w=.34,h=.165,blank=F.WHITE,lamp=false,...o}={}){
  const parts=[[F.PLASTIC,border(rect(w,h,.012),rect(w-.022,h-.026,.006),{z1:.012,bevel:.003})],[blank,plate(rect(w-.02,h-.024,.005),{z1:.007})]]
  for(const s of [-1,1])parts.push(...screw({r:.005,at:[s*w*.32,h*.32,.007]}))
  if(lamp)parts.push([F.PLASTIC,box(w*.32,.02,.03,[0,h/2+.016,.012],.005)],[F.CLEAR,box(w*.26,.005,.018,[0,h/2+.004,.016],.001)])
  return done(parts,o)
}
// Plain round badge: polished ring, dark enamel, three raised bars. No letters, no emblem of anyone.
export function badge({r=.032,n=24,finish=F.CHROME,enamel=F.GLOSS_BLACK,...o}={}){
  const parts=[[finish,turn([[r,0],[r*.99,r*.13],[r*.93,r*.19],[r*.84,r*.17],[r*.82,r*.1]],n)],[enamel,dome(r*.83,r*.06,n,2,r*.1)]]
  for(const [x,h] of [[-.3,.62],[0,1.05],[.3,.62]])parts.push([finish,box(r*.13,r*h,r*.07,[x*r,0,r*.17],r*.03)])
  return done(parts,o)
}
// Filler: kind 'flap' (round or square painted flap with its gap, r=.075), 'cap' (black screw cap, r=.035), 'tank' (polished truck cap, r=.05).
export function fuelCap({kind='flap',r={flap:.075,cap:.035,tank:.05}[kind],square=false,n=24,finish,...o}={}){
  if(kind==='flap'){
    const edge=k=>square?rect(r*2*k,r*2*k,r*.4,4):circle(r*k,n)
    return done([[F.GAP,border(edge(1.045),edge(.985),{z1:.0006})],[finish??F.OWN,plate(edge(1),{z1:.0022,bevel:.002})]],o)
  }
  const main=finish??(kind==='cap'?F.PLASTIC:F.ALUMINIUM),h=r*.62,grips=kind==='cap'?16:3
  const parts=[[main,turn([[r*.93,0],[r*.93,h*.7],[r*.84,h*.92],[r*.6,h],[0,h]],n)]]
  if(kind==='cap')parts.push(...ring([[main,box(r*.1,r*.16,h*.72,[r*.95,0,h*.38],r*.035)]],grips),[main,box(r*1.3,r*.26,r*.3,[0,0,h+r*.1],r*.08)])
  else parts.push(...ring([[main,box(r*.34,r*.34,h*.62,[r*.96,0,h*.36],r*.1)]],grips),[F.STEEL,turn([[r*.22,h],[r*.2,h*1.08],[0,h*1.08]],12)],[F.GAP,box(r*.05,r*.24,.001,[0,0,h*1.08],.0002)],
    [main,turn([[r*1.12,-h*.2],[r*1.12,0],[r*.93,0]],n)])
  return done(parts,o)
}

// Rubber mud flap hanging from y=0 behind a wheel, facing +Z. w, h; steel strip with bolts on top.
export function mudFlap({w=.45,h=.42,bend:curved=.05,t=.008,bolts=4,finish=F.RUBBER,...o}={}){
  const f=z=>(u,v)=>[u,-v*h,z-curved*v*v]
  const us=steps(-w/2,w/2,2),vs=steps(0,1,6),parts=[[finish,sheet(us,vs,f(t/2),{flip:true})],[finish,sheet(us,vs,f(-t/2))]]
  for(const s of [-1,1])parts.push([finish,sheet(vs,[-1,1],(v,k)=>[s*w/2,-v*h,k*t/2-curved*v*v],{flip:s>0})])
  parts.push([finish,box(w,.012,t*1.8,[0,-h,-curved],.004)])
  for(const x of steps(-w*.4,w*.4,6))parts.push([finish,tubeMesh(steps(.22,.92,4).map(v=>[x,-v*h,t/2-curved*v*v]),.0035,{n:4})])
  parts.push([F.STEEL,box(w*.96,.035,.005,[0,-.026,t/2+.002],.0015)],...row(bolt({r:.009,at:[0,-.026,t/2+.004]}),bolts,w*.86/(bolts-1),{centre:true}))
  return done(parts,o)
}

// Exhaust under a car, opening towards +Z at the origin. l whole length, r pipe, can = [w,h,l] of the silencer, tip polished, twin = two ends.
export function exhaust({l=1.3,r=.026,can=[.24,.14,.44],tip=true,twin=false,n=14,finish=F.DARK_STEEL,...o}={}){
  const [w,h,cl]=can,z=-.2-cl/2,seam=oval(w*1.03,h*1.05,.75,24),body=oval(w,h,.75,24)
  const parts=[[finish,plate(body,{z0:-cl/2,z1:cl/2,bevel:.012,back:true}).moved(0,0,z)]]
  for(const s of [-1,1])parts.push([finish,plate(seam,{z0:-.006,z1:.006,bevel:.003,back:true}).moved(0,0,z+s*(cl/2-.008))])
  for(const s of [-.18,.18])parts.push([finish,plate(oval(w*1.012,h*1.02,.75,24),{z0:-.01,z1:.01,bevel:.004,back:true}).moved(0,0,z+s*cl)])
  parts.push([finish,tubeMesh(bend([[0,0,z-cl/2+.02],[0,0,z-cl/2-.12],[0,.05,z-cl/2-.26],[0,.05,-l]],.1,4),r,{n})])
  for(const x of twin?[-w*.27,w*.27]:[w*.2]){
    parts.push([finish,tubeMesh([[x,0,z+cl/2-.02],[x,0,-.05]],r,{n,caps:false})])
    parts.push([tip?F.CHROME:finish,turn([[r*1.05,-.13],[r*1.22,-.11],[r*1.26,-.004],[r*1.2,0],[r*1.12,-.004],[r*1.1,-.05]],n+4).moved(x,0,0)],[F.GAP,disc(r*1.11,-.051,-.05,n)  .moved(x,0,0)])
  }
  for(const s of [-1,1])parts.push([F.STEEL,tubeMesh(bend([[s*w*.4,h*.3,z+s*cl*.3],[s*w*.62,h*.45,z+s*cl*.3],[s*w*.62,h*.8,z+s*cl*.3]],.02,3),.005,{n:6})],[F.RUBBER,box(.022,.05,.018,[s*w*.62,h*.86,z+s*cl*.3],.006)])
  return done(parts,o)
}
// Upright truck exhaust standing on y=0 with a slotted heat shield. h height, r pipe.
export function exhaustStack({h=1.7,r=.055,shield=true,n=16,finish=F.CHROME,...o}={}){
  const parts=[[finish,tubeMesh(bend([[0,0,0],[0,h-.16,0],[0,h,.12]],.12,5),r,{n,caps:false})],[F.GAP,tubeMesh(bend([[0,h-.3,0],[0,h-.16,0],[0,h-.004,.117]],.12,5),r*.94,{n})]]
  if(shield){
    const R=r*1.45,y0=h*.14,y1=h*.66
    parts.push([F.ALUMINIUM,spin([[r*1.02,y0],[R,y0+.01],[R,y1-.01],[r*1.02,y1]],n+4)])
    for(const a of steps(-.95,.95,4))for(let i=0;i<9;i++){
      const y=y0+.06+(y1-y0-.12)*i/8,d=[Math.sin(a),0,Math.cos(a)]
      parts.push(...place([[F.GAP,plate(oval(.013,.05,.7,8),{z0:0,z1:.0008})]],{at:[d[0]*R*.995,y,d[2]*R*.995],out:d}))
    }
    for(const y of [y0+.03,y1-.03])parts.push([F.STEEL,spin([[R*1.0,y-.009],[R*1.03,y-.008],[R*1.03,y+.008],[R*1.0,y+.009]],n+4)],...bolt({r:.007,at:[R*1.03,y,0],out:[1,0,0]}))
  }
  return done(parts,o)
}
