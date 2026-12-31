import {pod,mix,smooth} from '../../src/game/automotive-mesh.js'
import {plan,along} from '../../src/game/fighter-mesh.js'
import {Bag,F,TAU,Mesh,unit,cross,merge,sheet,sweep,strip,round,lathe,block,steps,vertex,put,rod,on,bolt,hose,ring,lying,disc,beam} from './jet-kit.mjs'

// The place of the pilot: seat, panel, head-up display, consoles, the pilot in
// flying clothes, and the frame of the canopy. `fine` is false for the version
// that is drawn from ten metres on.
const {dome}=plan,S=along
const RECLINE=.25   // the seat leans back this far
// Coordinates of the seat: x across, h up along its back, d forwards from it.
const FOOT=[0,2.2,4.8]
const seatAt=(x,h,d)=>[x,FOOT[1]+h*Math.cos(RECLINE)+d*Math.sin(RECLINE)*.35,S(FOOT[2]+h*Math.sin(RECLINE)-d)]
const leaning=(mesh,x,h,d)=>mesh.turned(0,RECLINE).moved(...seatAt(x,h,d))
const soft=(x,y,z,w,h,d,e,nu,nv)=>pod([x,y,z],[w,h,d],e,nu,nv)

// --- Seat, panel, consoles ------------------------------------------------------
function seat(bag,fine){
  const n=fine?14:8,m=fine?8:4
  // Shell with its rails, cushions, head box with the parachute.
  bag.add(F.DARK_STEEL,leaning(block([0,0,0],[.44,.86,.05],.012),0,.36,-.06))
  bag.add(F.OLIVE,leaning(soft(0,0,0,.37,.46,.09,.45,n,m),0,.25,.0),leaning(soft(0,0,0,.38,.09,.4,.45,n,m),0,-.02,.2))
  bag.add(F.BLACK,leaning(block([0,0,0],[.34,.2,.15],.03),0,.72,-.01))
  bag.add(F.SAND,leaning(soft(0,0,0,.27,.13,.05,.5,n,m),0,.69,.08))
  if(!fine)return
  bag.both(F.STEEL,leaning(block([.235,0,-.03],[.03,1.02,.05],.006),0,.36,-.06),leaning(rod([.19,.0,0],[.19,.14,0],.011,8),0,.8,.03))
  // Spikes that break the canopy, the drogue gun, the black and yellow handles.
  bag.both(F.RED,leaning(lathe([[.012,0],[.012,.03],[.0001,.06]],8),.15,.83,.03))
  bag.add(F.STEEL,leaning(rod([.12,-.06,0],[.12,.12,0],.022,10),.12,.66,-.1))
  const pull=[[-.05,-.02,.36],[-.055,.06,.41],[-.03,.105,.425],[.03,.105,.425],[.055,.06,.41],[.05,-.02,.36]].map(p=>seatAt(...p))
  bag.add(F.YELLOW,hose(pull,.0105,6,3))
  for(let i=1;i<5;i++){
    const a=pull[i-1],b=pull[i]
    for(const t of [.25,.7])bag.add(F.BLACK,rod(a.map((x,k)=>mix(x,b[k],t)),a.map((x,k)=>mix(x,b[k],t+.2)),.0122,7))
  }
  // Harness lying over the back, buckles, hoses down to the left console.
  for(const x of [-.105,.105])bag.add(F.CANVAS,sweep(steps(0,1,8).map(t=>{
    const p=seatAt(x*(1-.35*t),.58-.5*t,.055+.03*Math.sin(t*Math.PI));return vertex(p,[0,.35,-.94])
  }),strip(.045,.004)))
  bag.add(F.STEEL,...[-.085,.085].map(x=>leaning(block([0,0,0],[.055,.035,.012],.004),x,.24,.095)),leaning(bolt(.03,.014,14).turned(0,-TAU/4),0,.1,.1))
  bag.add(F.RED,leaning(block([0,0,0],[.03,.03,.02],.006),0,.1,.115))
  bag.add(F.RUBBER,hose([[-.2,2.3,S(4.86)],[-.24,2.42,S(4.72)],[-.27,2.36,S(4.55)],[-.29,2.3,S(4.5)]],.017,6,4))
  bag.add(F.ORANGE,leaning(block([0,0,0],[.05,.02,.012],.003),-.12,.78,.07))
  // Side of the seat pan with its levers and labels.
  for(const side of [-1,1]){
    bag.add(F.DARK_STEEL,leaning(block([0,0,0],[.02,.17,.36],.006),side*.2,.02,.18))
    bag.add(F.YELLOW,leaning(block([0,0,0],[.006,.035,.09],.002),side*.213,.05,.26))
  }
}
const SCREENS=[[-.115,2.555,.115],[.115,2.555,.115]]
function board(bag,fine){
  // The hood over the panel, padded in black, and the panel itself, tilted to the eye.
  const top=s=>mix(2.735,2.70,smooth(3.98,4.12,s))
  bag.add(F.RUBBER,sheet(steps(3.92,4.19,fine?5:2),steps(-1,1,fine?10:6),(s,t)=>[t*.285*(1-.05*t*t),top(s)-.10*t*t*t*t-.03*t*t-(s-3.98)*.10,S(s)],{up:true}))
  const face=(x,y,d=0)=>[x,y,S(4.12)-(2.7-y)*.28+d*.96],tilt=[0,.27,.96]
  const flat=(mesh,x,y,d=0)=>put(mesh,face(x,y,d),tilt,[0,-1,0])
  bag.add(F.PLASTIC,flat(block([0,-.01,0],[.53,.02,.33],.006),0,2.53))
  for(const [x,y,w] of SCREENS){
    bag.add(F.GLOSS_BLACK,flat(block([0,.007,0],[w+.042,.016,w+.042],.005),x,y))
    bag.add(F.SCREEN,flat(block([0,.0162,0],[w,.002,w],.0005),x,y))
    if(!fine)continue
    // Twenty keys round each screen.
    for(let i=0;i<5;i++)for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const k=(i-2)*w*.2
      bag.add(F.GREY,flat(block([0,.0175,0],[.012,.006,.012],.002),x+(dx?dx*(w*.5+.0115):k),y+(dz?dz*(w*.5+.0115):k)))
    }
    bag.add(F.GREEN,...[[-.3,-.2,.3],[-.3,.05,.5],[.1,.25,.2],[-.1,-.35,.4]].map(([u,v,l])=>flat(block([0,.0178,0],[l*w,.0008,.004],.0002),x+u*w*.5+l*w*.3,y+v*w)))
  }
  // Keys and a small window below the head-up display.
  bag.add(F.GLOSS_BLACK,flat(block([0,.012,0],[.10,.03,.12],.006),0,2.62))
  bag.add(F.SCREEN,flat(block([0,.0275,0],[.075,.002,.022],.0005),0,2.66))
  if(fine){
    for(let i=0;i<4;i++)for(let k=0;k<3;k++)bag.add(F.GREY,flat(block([0,.03,0],[.017,.006,.013],.002),(k-1)*.026,2.636-i*.02))
    // Round instruments in the middle console and standby ones on the right.
    for(const [x,y,r] of [[0,2.52,.032],[0,2.445,.032],[-.205,2.43,.026],[.205,2.43,.026],[.14,2.43,.022],[-.14,2.43,.022]]){
      bag.add(F.DARK_STEEL,flat(lathe([[r*1.15,0],[r*1.15,.012],[r,.013],[r,.006]],16),x,y))
      bag.add(F.GLOSS_BLACK,flat(disc(r,16).reversed().turned(0,Math.PI).moved(0,.007,0),x,y))
      bag.add(F.WHITE,flat(block([0,.0082,-r*.35],[.0035,.001,r*.75],.0003),x,y),...[0,1,2,3,4,5].map(i=>flat(block([r*.8*Math.sin(i),.0082,r*.8*Math.cos(i)],[.0035,.001,.006],.0003),x,y)))
    }
    for(let i=0;i<9;i++)bag.add(i%4===1?F.AMBER_LENS:F.GREY,flat(block([0,.012,0],[.024,.004,.013],.001),(i-4)*.03,2.708))
    bag.add(F.RED,flat(block([0,.014,0],[.03,.01,.03],.004),-.235,2.64))
    bag.add(F.YELLOW,flat(block([0,.01,0],[.045,.004,.045],.002),-.235,2.64))
  }
  // Head-up display: a projector under the hood, two panes in a frame.
  const y0=2.70,z0=S(3.985)
  bag.add(F.BLACK,block([0,y0+.012,z0],[.15,.05,.2],.012))
  bag.add(F.GLOSS_BLACK,put(disc(.052,fine?18:8).reversed().turned(0,Math.PI),[0,y0+.0385,z0+.015],[0,1,0]))
  const pane=(dy,dz,lean)=>{
    const up=[0,Math.cos(lean),-Math.sin(lean)],q=(x,h)=>[x,y0+.035+dy+h*up[1],z0+dz+h*up[2]]
    const glass=sheet([-1,1],[0,.5,1],(x,h)=>q(x*.082*(1-.12*h*h),h*.165),{})
    return {glass:merge(glass,glass.reversed()),edge:[[-1,0],[-1,.5],[-1,1],[1,1],[1,.5],[1,0]].map(([x,h])=>q(x*.084*(1-.12*h*h),h*.167))}
  }
  const a=pane(0,.045,.62)
  bag.add(F.CLEAR,a.glass)
  bag.add(F.DARK_STEEL,hose(a.edge.slice(0,3),.0042,5,2),hose(a.edge.slice(3),.0042,5,2),hose(a.edge.slice(2,4),.003,5,2))
  if(fine){
    bag.add(F.DARK_STEEL,...[-1,1].map(x=>beam([x*.078,y0+.03,z0+.05],[x*.074,y0+.13,z0-.055],.006,.018,.002)))
    bag.add(F.GREEN,...[.35,.5,.65].map(h=>block([0,y0+.035+h*.134,z0+.0465-h*.096],[.05,.0014,.0014],.0004)))
  }
}
function consoles(bag,fine){
  for(const side of [-1,1]){
    const x=side*.268,y=2.335
    bag.add(F.PLASTIC,block([x,y-.05,S(4.62)],[.15,.12,.95],.012))
    if(!fine)continue
    // Panels of switches: rows of toggles, knobs and lit keys.
    for(let i=0;i<7;i++){
      const s=4.22+i*.125
      bag.add(F.GREY,block([x,y+.0115,S(s)],[.13,.004,.112],.002))
      const kind=(i+(side>0?2:0))%4
      if(kind===0)for(const [dx,ds] of [[-.035,-.025],[0,-.025],[.035,-.025],[-.035,.025],[0,.025],[.035,.025]]){
        bag.add(F.STEEL,rod([x+dx,y+.013,S(s+ds)],[x+dx,y+.032,S(s+ds)-.007*(dx>0?1:-1)],.0028,5),put(bolt(.0065,.004,6),[x+dx,y+.013,S(s+ds)]))
      }else if(kind===1)for(const dx of [-.032,.032]){
        bag.add(F.BLACK,put(lathe([[.017,0],[.0165,.016],[.013,.019],[.0001,.019]],12),[x+dx,y+.013,S(s)]))
        bag.add(F.WHITE,block([x+dx,y+.033,S(s)-.007],[.0025,.001,.011],.0003))
      }else if(kind===2)for(let k=0;k<8;k++)bag.add(k===5?F.AMBER_LENS:F.GLOSS_BLACK,block([x-.045+.03*(k%4),y+.016,S(s-.02+.04*(k>>2))],[.022,.008,.026],.002))
      else{
        bag.add(F.GLOSS_BLACK,block([x,y+.0155,S(s)-.02],[.1,.006,.035],.002))
        bag.add(F.RED,block([x+.03,y+.02,S(s)+.03],[.03,.014,.02],.003))
        bag.add(F.BLACK,put(lathe([[.012,0],[.011,.013],[.0001,.014]],10),[x-.03,y+.013,S(s)+.03]))
      }
    }
  }
  // Stick on the right, throttle on the left, both under the hand.
  const grip=(x,y,s,m)=>m.moved(x,y,S(s))
  bag.add(F.BLACK,grip(.262,2.35,4.4,merge(soft(0,.085,0,.045,.13,.055,.8,fine?10:6,fine?7:4),lathe([[.03,0],[.024,.025],[.013,.03],[.012,.06]],10))))
  bag.add(F.BLACK,grip(-.262,2.36,4.36,merge(soft(0,.07,0,.075,.06,.095,.6,fine?10:6,fine?6:4),block([.01,.03,0],[.022,.07,.05],.006))))
  if(!fine)return
  bag.add(F.RED,grip(.262,2.35,4.4,block([.0,.142,-.006],[.014,.012,.014],.004)))
  bag.add(F.GREY,grip(.262,2.35,4.4,merge(block([.012,.128,.018],[.012,.012,.014],.004),block([-.014,.125,.018],[.012,.012,.014],.004),block([0,.1,-.03],[.01,.03,.014],.004))),
    grip(-.262,2.36,4.36,merge(block([.018,.103,.01],[.014,.01,.02],.004),block([-.01,.103,-.02],[.016,.01,.016],.004))))
  bag.both(F.YELLOW,sweep([[.355,2.5,4.3],[.352,2.5,4.5]].map(([x,y,s])=>vertex([x,y,S(s)],[-1,0,0])),strip(.012,.004)))
}
export function furniture(fine){
  const bag=new Bag()
  seat(bag,fine)
  board(bag,fine)
  consoles(bag,fine)
  return bag
}

// --- The pilot ------------------------------------------------------------------
// A tube of cloth along a bent path, with its own thickness at every point.
function limb(points,radii,n,fine){
  const path=[],at=i=>points[Math.max(0,Math.min(points.length-1,i))],k=fine?3:2
  for(let i=0;i<points.length-1;i++)for(let j=0;j<k;j++){
    const t=j/k,[a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)]
    path.push([[0,1,2].map(q=>.5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t*t+(3*b[q]-a[q]-3*c[q]+d[q])*t**3)),mix(radii[i],radii[i+1],t)])
  }
  path.push([points.at(-1),radii.at(-1)])
  // One ring for each point, square to the way through its neighbours.
  const mesh=new Mesh(),last=path.length-1
  const rings=path.map(([p,r],i)=>{
    const a=path[Math.max(0,i-1)][0],b=path[Math.min(last,i+1)][0],z=unit(...b.map((v,q)=>v-a[q]))
    const x=unit(1-z[0]*z[0],-z[0]*z[1],-z[0]*z[2]),y=cross(z,x)
    return steps(0,TAU,n).map((t,k)=>{
      const out=x.map((v,q)=>v*Math.cos(t)+y[q]*Math.sin(t))
      // Folds of the suit.
      const fold=fine&&k%n?1+.045*Math.sin(i*2.1+t*2)+.03*Math.sin(i*4.3-t*3):1
      return vertex(p.map((v,q)=>v+out[q]*r*fold),out)
    })
  })
  for(let i=0;i<last;i++)for(let k=0;k<n;k++)mesh.quad(rings[i][k],rings[i+1][k],rings[i+1][k+1],rings[i][k+1])
  return mesh
}
const HEAD=[0,3.015,4.71]
function helmet(bag,fine){
  const [x,y,s]=HEAD,z=S(s),n=fine?20:10,m=fine?11:6
  // The shell: a ball that is longer than wide, cut off over the face and the neck.
  const ball=(u,v,r=1)=>{
    const c=Math.cos(v),px=Math.sin(u)*c,pz=Math.cos(u)*c,py=Math.sin(v)
    return [x+px*.128*r,y+.012+py*.148*r,z+(pz*.158-.0)*r+(py<0?.012*py:0)]
  }
  bag.add(F.OWN,sheet(steps(0,TAU,n),steps(-.62,TAU/4-.001,m),(u,v)=>ball(u,v)))
  // Visor: dark glass over the front, a cover above it and knobs at its ends.
  bag.add(F.WINDOW,sheet(steps(Math.PI-1.25,Math.PI+1.25,fine?16:6),steps(-.24,.42,fine?6:2),(u,v)=>ball(u,v,1.035)))
  const rim=(v,w,r)=>sweep(steps(Math.PI-1.3,Math.PI+1.3,fine?16:6).map(u=>vertex(ball(u,v,r),[Math.sin(u)*Math.cos(v),Math.sin(v),Math.cos(u)*Math.cos(v)])),strip(w,.004))
  bag.add(F.BLACK,rim(.44,.022,1.035),rim(-.255,.012,1.03))
  // Mask with its valve, straps and the hose down to the regulator on the chest.
  bag.add(F.RUBBER,soft(x,y-.075,z-.135,.09,.115,.095,.75,fine?12:7,fine?8:4))
  bag.add(F.BLACK,hose([[x+.01,y-.12,z-.165],[x+.03,y-.2,z-.16],[x+.06,y-.3,z-.11],[x+.09,y-.36,z-.06]],.0185,fine?8:5,fine?6:2))
  if(!fine)return
  bag.add(F.OWN,sheet(steps(Math.PI-1.32,Math.PI+1.32,16),steps(.44,1.02,4),(u,v)=>ball(u,v,1.045)))
  bag.add(F.BLACK,...[-1,1].map(side=>put(lathe([[.026,0],[.026,.012],[.021,.016],[.0001,.016]],12),ball(Math.PI+side*1.36,.12,1.02),[side,0,-.1])))
  // Night-sight mount, stripes in the colours of the wing, stitched edge.
  bag.add(F.DARK_STEEL,block([x,y+.12,z-.128],[.05,.03,.03],.006))
  bag.add(F.BLUE,sweep(steps(-.1,2.6,14).map(v=>{const p=[x,y+.012+Math.sin(v)*.148,z-Math.cos(v)*.158];return vertex(p,[0,Math.sin(v),-Math.cos(v)])}).filter((_,i)=>i>5),strip(.034,.002)))
  for(const side of [-1,1]){
    bag.add(F.CANVAS,sweep([[side*.045,y-.05,z-.17],[side*.095,y-.03,z-.11],[side*.128,y-.0,z-.03]].map(p=>vertex(p,[side*.8,0,-.5])),strip(.02,.004)))
    bag.add(F.STEEL,block([side*.118,y-.012,z-.055],[.012,.026,.022],.003))
  }
  bag.add(F.STEEL,lying(ring(.028,.012,.006,12)).moved(x,y-.082,z-.182))
  for(let i=0;i<6;i++){
    const t=i/6,p=[x+.01+.06*t+.02*t*t,y-.13-.2*t,z-.166+.02*t+.06*t*t]
    bag.add(F.RUBBER,put(ring(.0175,.006,.0035,9),p,[.3,-.9,.25]))
  }
}
function suit(bag,fine){
  const n=fine?10:7,g=(x,h,d)=>seatAt(x,h,d)
  // Trunk: hips, belly, chest, shoulders, as one lofted body.
  const rows=[[-.02,.155,.115,.14],[.1,.17,.12,.135],[.24,.182,.13,.13],[.38,.198,.138,.13],[.5,.205,.125,.13],[.57,.14,.095,.14],[.62,.075,.075,.15],[.76,.062,.066,.19]]
  bag.add(F.OLIVE,sheet(steps(0,rows.length-1,fine?14:7),steps(0,TAU,fine?16:9),(u,a)=>{
    const i=Math.min(rows.length-2,Math.max(0,Math.floor(u))),t=u-i,r=rows[i].map((x,k)=>mix(x,rows[i+1][k],t)),fold=fine?1+.02*Math.sin(u*7+a*3)+.012*Math.sin(a*7-u*3):1
    return g(Math.sin(a)*r[1]*fold,r[0],r[3]+Math.cos(a)*r[2]*fold)
  },{h:.02,k:.02}))
  for(const side of [-1,1]){
    // Arms to the stick and the throttle, legs under the panel.
    const hand=side>0?[.262,2.45,4.44]:[-.262,2.445,4.40]
    const at=([x,y,s])=>[x,y,S(s)]
    const shoulder=g(side*.2,.5,.12),elbow=at([side*.312,2.47,4.72])
    bag.add(F.OLIVE,limb([shoulder,g(side*.272,.4,.14),elbow,at([side*.295,2.46,4.58]),at([hand[0],hand[1]+.005,hand[2]+.06])],[.082,.07,.056,.046,.036],n,fine))
    bag.add(F.LEATHER,soft(hand[0],hand[1]+.012,S(hand[2]+.005),.078,.075,.11,.8,fine?9:7,fine?6:4))
    bag.add(F.OLIVE,limb([g(side*.1,.02,.2),at([side*.132,2.38,4.46]),at([side*.135,2.47,4.34]),at([side*.13,2.38,4.2]),at([side*.12,2.16,4.05])],[.097,.093,.082,.07,.055],n,fine))
    if(!fine)continue
    for(let i=0;i<4;i++)bag.add(F.LEATHER,rod([hand[0]-side*.03,hand[1]+.03-i*.016,S(hand[2]-.045)],[hand[0]-side*.052,hand[1]+.028-i*.016,S(hand[2]-.0)],.0098,7))
    // Sleeve bands, pockets on the thighs with a map, a patch on the arm.
    bag.add(F.BLACK,put(ring(.0365,.02,.005,12),at([hand[0],hand[1]+.006,hand[2]+.058]),[0,.05,1],[0,1,0]))
    bag.add(F.WHITE,put(block([0,.004,0],[.1,.006,.14],.002),at([side*.133,2.468,4.508]),[0,.737,.676]))
    bag.add(F.BLACK,...[0,1,2].map(i=>put(block([0,.0078,-.035+i*.03],[.07-.02*(i%2),.001,.004],.0003),at([side*.133,2.468,4.508]),[0,.737,.676])))
    bag.add(F.CANVAS,put(block([0,.003,0],[.012,.006,.17],.002),at([side*.078,2.45,4.505]),[-side*.3,.7,.65]))
  }
  if(!fine)return
  // Vest with pouches, straps of the parachute, chest buckle, collar.
  const chest=(x,h,out=0)=>g(x,h,.135+.137*Math.sqrt(Math.max(0,1-(x/.22)**2))+out)
  for(const side of [-1,1]){
    bag.add(F.SAND,sweep(steps(.02,.56,12).map(h=>vertex(chest(side*mix(.05,.125,smooth(.05,.5,h)),h,.004),[side*.3,.4,-.86])),strip(.044,.005)))
    bag.add(F.CANVAS,...[[.115,.17],[.13,.29]].map(([x,h])=>put(block([0,.016,0],[.085,.04,.095],.01),chest(side*x,h),[side*.45,.45,-.8])))
    bag.add(F.STEEL,put(block([0,.008,0],[.05,.012,.03],.004),chest(side*.115,.42),[side*.3,.4,-.86]))
    bag.add(F.RED,put(block([0,.007,0],[.028,.008,.036],.003),chest(side*.122,.35),[side*.3,.4,-.86]))
  }
  bag.add(F.SAND,sweep(steps(-1,1,8).map(t=>vertex(chest(t*.1,.33,.005),[t*.4,.4,-.86])),strip(.036,.005)),sweep(steps(-1,1,8).map(t=>vertex(chest(t*.09,.08,.004),[t*.4,.4,-.86])),strip(.036,.005)))
  bag.add(F.STEEL,put(lathe([[.028,0],[.028,.012],[.022,.016],[.0001,.016]],14),chest(0,.2,.004),[0,.4,-.9]))
  bag.add(F.BLACK,put(block([0,.012,0],[.055,.026,.075],.006),chest(.035,.38,.004),[0,.4,-.9]))
  bag.add(F.CLOTH,leaning(ring(.072,.045,.012,16),0,.62,.105))
  bag.add(F.ORANGE,put(block([0,.02,0],[.018,.01,.05],.003),chest(-.13,.3),[-.45,.45,-.8]))
}
export function pilot(fine){
  const bag=new Bag()
  suit(bag,fine)
  helmet(bag,fine)
  return bag
}

// --- The canopy -----------------------------------------------------------------
// The frame along its foot with seal and bolts, the hoop behind the pilot.
export function frame(){
  const bag=new Bag(),foot=s=>{const p=dome(s,TAU/4);return [p[0],p[1],p[2]]},rows=steps(3.3,6.6,24)
  const rail=(out,up,section)=>sweep(rows.map(s=>{const p=foot(s);return vertex([p[0]*.985+out,p[1]+up,p[2]],[.8,.6,0])}),section)
  bag.both(F.OWN,rail(.004,0,[[-.038,0,-.95,.3],[-.026,.018,-.3,.95],[.018,.02,.3,.95],[.038,0,.95,.3]]))
  bag.both(F.RUBBER,rail(-.004,.028,round(.0075,4)),rail(.014,-.036,round(.007,4)))
  bag.both(F.STEEL,...steps(3.5,5.7,18).map(s=>{const p=foot(s);return put(bolt(.0065,.003),[p[0]*.985+.018,p[1]+.009,p[2]],[.8,.6,0])}))
  const hoop=(s,lift)=>steps(-TAU/4,TAU/4,26).map(a=>{const p=dome(s,Math.abs(a));return vertex([p[0]*Math.sign(a||1)*(1+lift),p[1]+lift*.6,p[2]],[Math.sin(a),Math.cos(a),0])})
  bag.add(F.OWN,sweep(hoop(5.72,.004),[[-.05,0,-.95,.3],[-.04,.012,-.3,.95],[.04,.012,.3,.95],[.05,0,.95,.3]]))
  bag.add(F.RUBBER,sweep(hoop(5.664,.004),round(.0085,4)),sweep(hoop(5.778,.003),round(.0065,4)))
  bag.add(F.STEEL,...hoop(5.72,.004).filter((_,i)=>i%2===1).map(v=>put(bolt(.0065,.003),[v[0]+v[3]*.012,v[1]+v[4]*.012,v[2]],[v[3],v[4],0])))
  // Inside: the lining of the hoop, a handle, and the cord that blows the glass out.
  bag.add(F.BLACK,sweep(hoop(5.7,-.012).map(v=>{const w=v.slice();w[3]=-w[3];w[4]=-w[4];return w}),[[-.045,0,-.95,.3],[-.03,.02,-.3,.95],[.03,.02,.3,.95],[.045,0,.95,.3]]))
  for(const side of [-1,1]){
    const cord=steps(3.8,5.55,56).map((s,i)=>on(dome,s,.32+.10*(i%4<2?0:1)+(i%2?.0:.0),false,-.004))
    bag.add(F.CREAM,sweep(cord.map(v=>{const w=v.slice();if(side<0){w[0]=-w[0];w[3]=-w[3]}return w}),strip(.0055,.0)),sweep(cord.map(v=>{const w=v.slice();for(let k=3;k<6;k++)w[k]=-w[k];if(side<0){w[0]=-w[0];w[3]=-w[3]}return w}),strip(.0055,.0)))
  }
  bag.add(F.YELLOW,block([-.345,2.60,S(4.62)],[.02,.02,.11],.006))
  // Locks on the sill.
  bag.both(F.STEEL,...[3.95,4.45,4.95,5.45].map(s=>{const p=foot(s);return block([p[0]*.93,p[1]-.012,p[2]],[.03,.03,.06],.006)}))
  return bag
}
