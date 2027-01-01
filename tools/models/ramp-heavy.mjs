import {F,SIDES,TAU,crate,facing,k,model,pipe,rod,sheet,slab,steps,stripes} from './terminal-kit.mjs'
import {sort} from './terminal-front.mjs'
import {axle,guard} from './terminal-trucks.mjs'
import {blocks,lamps,lampAt,plate,seat,side} from './ramp-small.mjs'

// The heavy vehicles of the apron, nose to -Z: the tug that lifts the nose wheel of an
// airliner, the lift for containers, the long low bus and the tender of the airfield
// brigade. OWN is the paint of the vehicle.
const HALF=Math.PI/2
// A pane with its seal on a wall that leans: `at` its middle, `out` the way it looks.
const pane=(w,h,at,out,r=.07)=>k.place([[F.RUBBER,k.border(k.rect(w,h,r,3),k.rect(w-.07,h-.07,r*.8,3),{z0:0,z1:.014,bevel:.004})],[F.WINDOW,k.plate(k.rect(w-.05,h-.05,r*.8,3),{z0:0,z1:.006})]],{at,out})
const flank=(m,s,x,y,z,w,h)=>{
  m.crate(F.GAP,...sort(s*x,s*(x+.003)),y-h/2,y+h/2,z-w/2,z+w/2);m.slab(F.OWN,...sort(s*x,s*(x+.014)),y-h/2+.012,y+h/2-.012,z-w/2+.012,z+w/2-.012,.007)
}

// ---- the tug: two arms around the nose wheel, the cab as low as the belly allows ----
const LOW=[[-3.72,.36],[-3.8,.6],[-3.78,1.0],[-3.5,1.12],[1.0,1.18],[1.05,.36]],ARM=[[1.0,.4],[1.0,1.18],[3.3,1.12],[3.72,.92],[3.76,.4]]
export function pushback(fine){
  const m=model()
  if(!fine){
    m.put(F.OWN,side(LOW,2.5,0,0));for(const s of SIDES){m.put(F.OWN,side(LOW,.68,s*1.59,0),side(ARM,.68,s*1.59,0));m.crate(F.BLACK,...sort(s*1.93,s*1.94),.42,.62,-3.6,3.6)}
    m.add(blocks([[F.WHITE,-.95,.55,1.1,1.3,-3.35,-1.9],[F.WINDOW,-.92,.52,1.3,1.74,-3.32,-1.93],[F.WHITE,-.97,.57,1.74,1.82,-3.38,-1.86],[F.BLACK,.7,1.8,1.15,1.2,-3.0,.5],[F.YELLOW,-1.2,1.2,.5,.8,.98,1.1],[F.STEEL,-1.1,1.1,.34,.46,1.1,2.6]]))
    lamps(m,SIDES.map(s=>[s*1.5,.8,-3.8,.3,.16]),F.REFLECTOR);lamps(m,SIDES.map(s=>[s*1.6,.75,3.77,.3,.14]),F.RED_LENS)
    m.put(F.AMBER_LENS,k.disc(.07,0,.16,8).turned(0,-HALF).moved(.35,1.82,-2.4))
    return m
  }
  m.put(F.OWN,side(LOW,2.5,0,.05))
  for(const s of SIDES){
    // Flanks with cut-outs over the wheels, a black bumper strip, hatches and lamps.
    m.put(F.OWN,side([[-3.72,.4],[-3.78,.98],[-3.5,1.12],[-1.72,1.15],[-1.76,.86],[-2.0,1.0],[-2.8,1.0],[-3.04,.86],[-3.08,.4]],.68,s*1.59,.03),side([[-1.72,.36],[-1.72,1.15],[1.5,1.16],[1.5,.86],[1.46,.36]],.68,s*1.59,.03),
      side([[1.46,.6],[1.5,1.16],[3.3,1.12],[3.72,.92],[3.76,.5],[2.94,.5],[2.9,.86],[2.64,1.02],[1.8,1.02],[1.52,.86]],.68,s*1.59,.03))
    for(const [a,b] of [[-1.6,1.3]])m.slab(F.BLACK,...sort(s*1.92,s*1.95),.44,.6,a,b,.01)
    for(const z of [-1.1,-.2,.7]){flank(m,s,1.931,.86,z,.78,.42);m.add(k.latch({at:[s*1.945,.86,z+.28],out:[s,0,0]}))}
    m.add(k.place(k.louvre({w:.5,h:.24,blades:6,finish:F.BLACK}),{out:[s,0,0],at:[s*1.946,.88,-.24]}))
    m.add(k.headlamp({at:[s*1.55,.82,-3.8],out:[0,0,-1],r:.095}),k.headlamp({at:[s*1.28,.82,-3.8],out:[0,0,-1],r:.07}),k.tailLamp({at:[s*1.62,.74,3.77],w:.26,h:.12}),stripes(.62,.2,6).at({out:[0,0,-1],at:[s*1.55,.56,-3.796]}),stripes(.6,.16,6).at({at:[s*1.59,.56,3.765]}))
    m.add(stripes(1.8,.12,12).at({out:[0,1,0],at:[s*1.62,1.135,2.3],yaw:0}).at({yaw:0}))
    for(const z of [-2.4,2.2])m.rod(F.DARK_STEEL,[s*.8,.56,z],[s*1.3,.56,z],.09,10)
    m.put(F.BLACK,pipe([[s*1.7,1.14,-1.4],[s*1.7,1.42,-1.35],[s*1.7,1.42,.8],[s*1.7,1.15,.85]],.02,8,.07))
  }
  // Deck plates with a tread, cooling louvres, an extinguisher and chocks on their hooks.
  for(let i=0;i<13;i++)for(let j=0;j<5;j++)m.crate(F.STEEL,-1.1+j*.46,-1.1+j*.46+.2,1.178,1.184,-1.6+i*.2,-1.575+i*.2,'y-')
  m.add(k.place(k.louvre({w:.9,h:1.3,blades:14,finish:F.BLACK}),{out:[0,1,0],at:[1.25,1.145,-2.6]}),k.place(k.extinguisher({h:.42}),{out:[0,0,1],at:[.95,1.16,-1.72]}))
  cab(m)
  cradle(m)
  m.add(plate(0,.5,-3.802,[0,0,-1]))
  return m
}
function cab(m){
  const x0=-.95,x1=.55,z0=-3.35,z1=-1.88,y0=1.08,y1=1.8,mid=(x0+x1)/2
  m.slab(F.WHITE,x0,x1,y0,y0+.2,z0,z1,.02);m.slab(F.WHITE,x0-.03,x1+.03,y1-.05,y1+.05,z0-.04,z1+.04,.03);m.crate(F.WINDOW,x0+.03,x1-.03,y0+.18,y1-.04,z0+.03,z1-.03)
  for(const x of [x0+.03,x1-.03])for(const z of [z0+.04,z1-.04,(z0+z1)/2])m.slab(F.WHITE,x-.032,x+.032,y0+.16,y1,z-.035,z+.035,.01)
  for(const [z,o] of [[z0+.028,-1],[z1-.028,1]])m.add(k.place(k.wiper({l:.42,arm:.34}),{out:[0,0,o],at:[mid+.12,y0+.23,z],roll:1}))
  for(const x of [x0-.17,x1+.17])m.add(k.place([[F.BLACK,k.plate(k.rect(.14,.24,.03),{z0:0,z1:.05,bevel:.015})],[F.CHROME,k.plate(k.rect(.12,.22,.025),{z0:-.003,z1:0,back:true})]],{out:[0,0,-1],at:[x,1.5,z0+.12]}))
  for(const x of [x0+.2,x1-.2])m.add(lampAt(x,y1+.09,z0-.02,[0,-.2,-1],{lit:true}),lampAt(x,y1+.09,z1+.02,[0,-.35,1],{lit:true}))
  m.add(k.beacon({at:[x1-.2,y1+.05,-2.4],r:.07,h:.16}),k.beacon({at:[x0+.2,y1+.05,-2.8],r:.07,h:.16}),k.antenna({at:[x0+.12,y1+.05,-2.1],h:.7}),k.place(k.louvre({w:.5,h:.3}),{out:[0,1,0],at:[mid,y1+.052,-2.6]}))
}
function cradle(m){
  // The tray that takes the nose wheel, the clamp in front of it, rams and hoses.
  m.slab(F.STEEL,-1.12,1.12,.3,.4,1.15,2.7,.012);for(let i=0;i<9;i++)m.crate(F.DARK_STEEL,-1.05,1.05,.4,.412,1.3+i*.15,1.34+i*.15,'y-')
  m.slab(F.YELLOW,-1.15,1.15,.44,.84,.98,1.16,.04);m.add(stripes(2.1,.26,12).at({at:[0,.64,1.162]}))
  for(const s of SIDES){
    m.slab(F.YELLOW,...sort(s*.98,s*1.2),.4,.66,1.2,3.1,.03);m.slab(F.YELLOW,...sort(s*.42,s*1.16),.42,.62,2.7,2.92,.03);m.put(F.RUBBER,k.spin([[0,-.3],[.09,-.3],[.09,.3],[0,.3]],16).turned(2,HALF).moved(s*.72,.56,2.64))
    m.put(F.CHROME,rod([s*1.08,.86,1.2],[s*1.08,.74,2.2],.035,12));m.put(F.BLACK,rod([s*1.08,.9,.9],[s*1.08,.82,1.6],.055,12));m.add(k.hose({from:[s*.9,.9,1.02],to:[s*1.02,.72,1.9],drop:.1,r:.016,fitting:F.STEEL}))
  }
}

// ---- the lift for containers, its front to the hold at -Z ----
export function highloader(fine){
  const m=blocks([[F.OWN,-1.2,1.2,.46,.86,-4.3,4.3],[F.OWN,-1.5,-.95,.44,1.16,-2.1,1.9],[F.OWN,.95,1.5,.44,1.16,-2.1,1.9],[F.DARK_STEEL,-1.35,1.35,.4,.56,-4.36,-4.2],[F.DARK_STEEL,-1.35,1.35,.4,.56,4.2,4.36]])
  for(const s of SIDES)m.crate(F.YELLOW,...sort(s*1.5,s*1.51),.98,1.12,-2.05,1.85)
  if(!fine){lamps(m,SIDES.map(s=>[s*1.15,.7,-4.32,.24,.14]),F.REFLECTOR);return lamps(m,SIDES.map(s=>[s*1.15,.7,4.32,.28,.12]),F.RED_LENS)}
  for(const s of SIDES){
    for(const z of [-2.9,2.9]){m.rod(F.DARK_STEEL,[s*.6,.42,z],[s*1.12,.42,z],.08,10);const g=k.arc(.52,.15,Math.PI-.15,10);for(let i=1;i<g.length;i++)for(const f of [1,-1])m.put(F.BLACK,facing(sheet([0,1],[-1,1],(t,v)=>[s*1.28+v*.2,.42+g[i-1][1]+(g[i][1]-g[i-1][1])*t,z+g[i-1][0]+(g[i][0]-g[i-1][0])*t]),v=>[0,(v[1]-.42)*f,(v[2]-z)*f]))}
    for(const z of [-1.4,-.1,1.2]){flank(m,s,1.5,.74,z,1.1,.42);m.add(k.latch({at:[s*1.514,.74,z+.42],out:[s,0,0]}),k.hinge({at:[s*1.514,.74,z-.5],out:[s,0,0]}))}
    m.add(k.place(k.louvre({w:.8,h:.3,blades:7,finish:F.BLACK}),{out:[s,0,0],at:[s*1.516,.74,-.1]}),stripes(3.7,.12,24).at({out:[s,0,0],at:[s*1.512,1.05,-.1]}))
    m.add(k.headlamp({at:[s*1.1,.72,-4.31],out:[0,0,-1],r:.09}),k.tailLamp({at:[s*1.05,.72,4.31],w:.26,h:.12}),stripes(.8,.14,8).at({out:[0,0,-1],at:[s*.8,.48,-4.362]}),stripes(.8,.14,8).at({at:[s*.8,.48,4.362]}))
    // Feet that carry the lift while it works, and the steps up to the desk.
    for(const z of [-3.9,3.9]){m.slab(F.YELLOW,s*1.36-.09,s*1.36+.09,.5,1.05,z-.09,z+.09,.015);m.put(F.CHROME,rod([s*1.36,.12,z],[s*1.36,.55,z],.045,12));m.slab(F.DARK_STEEL,s*1.36-.18,s*1.36+.18,.05,.11,z-.18,z+.18,.01)}
  }
  for(let i=0;i<8;i++)m.slab(F.DARK_STEEL,-1.15,1.15,.86,.94,-3.9+i*1.1,-3.82+i*1.1,.006)
  for(const x of [-.7,.7])m.slab(F.STEEL,x-.05,x+.05,.86,.92,-3.9,4.0,.008)
  m.add(k.place(k.ladder({h:1.2,w:.4,stand:.06}),{out:[1,0,0],at:[1.5,.3,-3.3]}),k.beacon({at:[1.2,1.16,1.7],r:.06,h:.14}),k.place(k.exhaustStack({h:.5}),{at:[-1.2,1.16,1.6]}),plate(0,.6,4.362,[0,0,1]))
  return m
}

// ---- the bus: long, low, more doors than wall ----
const DOORS=[-4.9+1.9,.1,3.0-.2+2.3]
export function bus(fine){
  const m=model(),X=1.5,z0=-6.6,z1=6.6,sill=1.02,head=2.55
  const nose=[[z0+.05,.3],[z0,.9],[z0+.12,1.5],[z0+.42,3.0],[z0+.7,3.1],[z1-.3,3.1],[z1-.05,2.9],[z1,.9],[z1-.04,.3]]
  if(!fine){
    m.put(F.OWN,side(nose,X*2,0,0));for(const s of SIDES){m.crate(F.WINDOW,...sort(s*X,s*(X+.012)),sill,head,z0+.9,z1-.35);m.crate(F.BLUE,...sort(s*X,s*(X+.01)),.5,.72,z0+.4,z1-.1);for(const z of [-4.2,3.7])m.crate(F.BLACK,...sort(s*(X-.02),s*(X+.014)),.28,1.0,z-.56,z+.56);for(const z of DOORS)m.crate(F.BLACK,...sort(s*X,s*(X+.016)),.36,2.62,z-.02,z+.02)}
    m.put(F.WINDOW,...pane(2.7,1.42,[0,2.2,z0+.24],[0,.2,-1]).map(([,q])=>q));m.crate(F.WINDOW,-1.2,1.2,1.3,2.5,z1-.02,z1+.012);m.crate(F.GREY,-.9,.9,3.1,3.2,-2.6,2.6);m.crate(F.LAMP,-.8,.8,2.78,2.95,z0+.36,z0+.4)
    lamps(m,SIDES.map(s=>[s*1.1,.85,z0-.012,.4,.16]),F.REFLECTOR);return lamps(m,SIDES.map(s=>[s*1.25,1.05,z1+.012,.18,.4]),F.RED_LENS)
  }
  m.put(F.OWN,side(nose,X*2-.02,0,.07))
  for(const s of SIDES){
    // One band of dark glass with posts behind it, doors between, a blue belt below.
    m.crate(F.WINDOW,...sort(s*(X-.01),s*(X+.004)),sill,head,z0+.95,z1-.4)
    for(let i=0;i<=11;i++){const z=z0+.95+i*(z1-z0-1.35)/11;m.crate(F.RUBBER,...sort(s*X,s*(X+.008)),sill,head,z-.014,z+.014)}
    for(const y of [sill,head])m.crate(F.RUBBER,...sort(s*X,s*(X+.01)),y-.018,y+.018,z0+.93,z1-.38)
    m.slab(F.BLUE,...sort(s*(X-.01),s*(X+.004)),.52,.72,z0+.35,z1-.1,.002);m.slab(F.WHITE,...sort(s*(X-.01),s*(X+.004)),.75,.79,z0+.35,z1-.1,.002)
    for(const z of [-4.2,3.7]){const g=k.arc(.56,0,Math.PI,14);m.put(F.BLACK,k.plate([...g.map(([a,b])=>[a,b+.44]),[-.56,.28],[.56,.28]],{z0:0,z1:.012}).turned(1,s*HALF).moved(s*(X-.004),0,z))}
    for(const z of DOORS){
      m.slab(F.OWN,...sort(s*(X-.01),s*(X+.01)),.34,2.7,z-.72,z+.72,.008);for(const e of SIDES)m.add(pane(.62,2.0,[s*(X+.01),1.6,z+e*.35],[s,0,0]))
      m.crate(F.RUBBER,...sort(s*X,s*(X+.02)),.36,2.66,z-.015,z+.015);m.crate(F.LAMP,...sort(s*X,s*(X+.03)),2.72,2.76,z-.3,z+.3);m.slab(F.YELLOW,...sort(s*(X-.1),s*(X+.03)),.3,.34,z-.7,z+.7,.006)
    }
    m.add(k.tailLamp({at:[s*1.26,1.05,z1],w:.16,h:.44}),k.place(k.ledHeadlamp({w:.44,h:.18}),{out:[0,0,-1],at:[s*1.08,.88,z0+.0]}),k.markerLamp({at:[s*X,.62,-2],out:[s,0,0]}),k.markerLamp({at:[s*X,.62,2],out:[s,0,0]}))
    m.add(k.place(s<0?k.mirror(k.wingMirror({kind:'truck'})):k.wingMirror({kind:'truck'}),{at:[s*(X-.05),2.1,z0+.5]}))
    m.put(F.STEEL,k.spin([[0,-.1],[.05,-.1],[.05,.1],[0,.1]],8).moved(s*1.2,3.12,-5.4))
  }
  // Windscreen, the lit sign over it, wipers, the grille, the box on the roof.
  m.add(pane(2.74,1.46,[0,2.2,z0+.235],[0,.2,-1],.12),pane(2.3,1.2,[0,1.95,z1-.01],[0,.05,1],.12))
  m.slab(F.BLACK,-.95,.95,2.72,2.98,z0+.34,z0+.44,.01);for(let i=0;i<9;i++)m.crate(F.LAMP,-.8+i*.18,-.8+i*.18+.1,2.79,2.91,z0+.332,z0+.342)
  for(const x of [-.75,.45])m.add(k.place(k.wiper({l:.8,arm:.7}),{out:[0,.2,-1],at:[x,1.52,z0+.1],roll:.5}))
  m.add(k.place(k.slats({w:1.2,h:.2,bars:5,finish:F.BLACK,frame:.02}),{out:[0,0,-1],at:[0,.62,z0+.02]}),k.place(k.plateFrame(),{out:[0,0,-1],at:[0,.4,z0+.03]}),k.place(k.louvre({w:1.8,h:.4,blades:8,finish:F.BLACK}),{at:[0,.72,z1]}))
  for(const z of [-1.9,1.9]){m.slab(F.GREY,-.95,.95,3.08,3.2,z-1.2,z+1.2,.04);for(const x of [-.45,.45])m.add(k.place(k.fan({r:.26}),{out:[0,1,0],at:[x,3.2,z]}))}
  m.add(k.beacon({at:[0,3.1,-4.8],r:.07,h:.14}));m.crate(F.DARK_STEEL,-1.35,1.35,.24,.34,z0+.3,z1-.3)
  return m
}

// ---- the tender of the airfield brigade ----
const FACE=[[-5.6,.95],[-5.72,1.2],[-5.72,1.62],[-5.02,3.2],[-4.8,3.3],[-2.72,3.3],[-2.72,.95]],BODY=[[-2.6,1.05],[-2.6,3.22],[4.9,3.22],[5.6,2.7],[5.7,1.05]]
export function tender(fine){
  const m=model(),X=1.46,lean=[0,.41,-.91]
  const bands=()=>{for(const s of SIDES){m.crate(F.WHITE,...sort(s*X,s*(X+.012)),1.46,1.74,-5.4,5.6);if(fine)for(let i=0;i<36;i++)m.crate(i%2?F.BLUE:F.YELLOW,...sort(s*(X+.0122),s*(X+.014)),1.52,1.68,-5.35+i*.3,-5.05+i*.3)
    else m.crate(F.YELLOW,...sort(s*(X+.0122),s*(X+.014)),1.55,1.65,-5.3,5.5)}}
  if(!fine){
    m.put(F.OWN,side(FACE,X*2,0,0),side(BODY,X*2,0,0));bands()
    m.put(F.WINDOW,...pane(2.7,1.5,[0,2.42,-5.4],lean).map(([,q])=>q));m.add(blocks([[F.WHITE,-1.5,1.5,.62,1.22,-5.84,-5.5],[F.DARK_STEEL,-.6,.6,.7,1.1,-5.4,5.4],[F.STEEL,-1.2,1.2,3.22,3.27,-2.3,4.7],[F.BLACK,-1.1,1.1,1.8,2.6,5.66,5.72]]))
    for(const s of SIDES){m.crate(F.WINDOW,...sort(s*X,s*(X+.012)),1.86,2.98,-4.85,-3.0);for(const z of [-1.55,.15,1.85,3.55])m.crate(F.ALUMINIUM,...sort(s*X,s*(X+.014)),1.86,3.0,z-.74,z+.74);for(const z of [-3.75,2.3,3.95])m.crate(F.BLACK,...sort(s*(X-.4),s*(X+.02)),1.38,1.44,z-.72,z+.72)
      m.crate(F.BLUE,...sort(s*.5,s*1.3),3.3,3.44,-4.5,-4.25);m.crate(F.YELLOW,...sort(s*1.32,s*1.36),3.5,3.54,-2.2,4.6)}
    lamps(m,SIDES.map(s=>[s*1.12,1.36,-5.73,.44,.2]),F.REFLECTOR);return lamps(m,SIDES.map(s=>[s*1.2,1.4,5.72,.3,.3]),F.RED_LENS)
  }
  for(const z of [-3.75,2.3,3.95]){axle(m,z,1.24,.68);guard(m,z,1.24,.68,.5)}
  for(const s of SIDES)m.slab(F.DARK_STEEL,s*.45-.06,s*.45+.06,.86,1.16,-5.4,5.5,.01)
  m.put(F.OWN,side(FACE,X*2-.02,0,.06),side(BODY,X*2-.02,0,.05));bands()
  m.crate(F.GAP,-X+.04,X-.04,1.05,3.2,-2.73,-2.59)
  // The face: one tall pane, three wipers, a bumper with its own nozzle.
  m.add(pane(2.74,1.56,[0,2.42,-5.395],lean,.12));m.crate(F.RUBBER,-.02,.02,1.75,3.05,-5.42,-5.38);for(const x of [-.85,.05,.8])m.add(k.place(k.wiper({l:.85,arm:.7}),{out:lean,at:[x,1.78,-5.69],roll:.35}))
  m.slab(F.WHITE,-1.5,1.5,.62,1.2,-5.84,-5.5,.07);m.add(stripes(.9,.22,8).at({out:[0,0,-1],at:[-.95,.8,-5.842]}),stripes(.9,.22,8).at({out:[0,0,-1],at:[.95,.8,-5.842]}),k.place(k.plateFrame(),{out:[0,0,-1],at:[0,.76,-5.842]}))
  m.put(F.DARK_STEEL,k.pod([0,1.2,-5.86],[.34,.3,.3],.9,16,10));m.put(F.CHROME,k.tubeMesh([[0,1.22,-5.9],[0,1.27,-6.2]],t=>.07-.018*t,{n:14}))
  for(const s of SIDES){
    m.add(k.place(k.ledHeadlamp({w:.46,h:.2}),{out:[0,0,-1],at:[s*1.14,1.38,-5.73]}),k.place(k.workLamp({w:.26,h:.16,d:.08,cells:[3,2],lit:true}),{out:[0,0,-1],at:[s*.62,1.4,-5.74]}))
    // Door with its big window, a step, rails to hold, a mirror.
    m.put(F.GAP,k.border(k.rect(1.5,2.0,.08,3),k.rect(1.47,1.97,.07,3),{z0:0,z1:.003}).turned(1,s*HALF).moved(s*(X-.009),2.16,-3.75));m.add(pane(1.3,1.12,[s*(X-.01),2.44,-3.75],[s,0,0]),pane(.62,1.0,[s*(X-.01),2.42,-4.83],[s,0,0]))
    m.add(k.place(k.grabHandle({w:.2,stand:.035}),{out:[s,0,0],at:[s*X,1.82,-3.2]}),k.place(k.grabHandle({w:1.1,stand:.06,r:.016}),{out:[s,0,0],at:[s*X,2.1,-2.88],roll:HALF}),k.place(s<0?k.mirror(k.wingMirror({kind:'truck'})):k.wingMirror({kind:'truck'}),{at:[s*(X-.03),2.5,-5.0]}))
    m.slab(F.DARK_STEEL,...sort(s*1.16,s*1.46),.5,.56,-3.2,-2.5,.01);m.slab(F.DARK_STEEL,...sort(s*1.2,s*1.46),.84,.9,-3.0,-2.5,.01)
    // Shutters, lamps over them, a tank for foam between the axles.
    for(const v of [-1.55,.15,1.85,3.55]){
      m.put(F.ALUMINIUM,k.border(k.rect(1.52,1.3,.03),k.rect(1.4,1.18,.02),{z0:0,z1:.03,bevel:.008}).turned(1,s*HALF).moved(s*(X-.01),2.45,v))
      for(let i=0;i<16;i++)m.slab(F.ALUMINIUM,...sort(s*(X-.02),s*(X+.006)),1.88+i*.0735,1.88+i*.0735+.066,v-.7,v+.7,.008)
      m.put(F.STEEL,pipe([[s*X,1.94,v-.3],[s*(X+.045),1.94,v-.28],[s*(X+.045),1.94,v+.28],[s*X,1.94,v+.3]],.013,8,.02));m.slab(F.BLACK,...sort(s*(X-.01),s*(X+.05)),3.13,3.2,v-.5,v+.5,.012);m.crate(F.LAMP,...sort(s*(X+.01),s*(X+.045)),3.124,3.131,v-.46,v+.46)
    }
    m.slab(F.GREY,...sort(s*.8,s*1.4),.55,1.05,-2.4,1.2,.04);for(const z of [-1.8,-.6,.6])m.add(k.latch({at:[s*1.4,.8,z],out:[s,0,0]}))
    m.add(k.tailLamp({at:[s*1.22,1.42,5.69],w:.34,h:.3}),k.beacon({at:[s*1.25,3.22,4.7],r:.08,h:.18,finish:F.BLUE}),stripes(.9,.5,6,F.RED,F.YELLOW).at({at:[s*.95,2.0,5.695]}))
    // Blue lamps and horns on the cab, a rail and hoses along the roof.
    m.slab(F.BLACK,...sort(s*.45,s*1.35),3.29,3.34,-4.55,-4.2,.01);for(let i=0;i<4;i++)m.put(F.BLUE,k.pod([s*(.57+i*.22),3.4,-4.37],[.19,.13,.27],.5,12,6));m.put(F.STEEL,k.spin([[0,-.25],[.05,-.25],[.09,.12],[.12,.16],[.12,.18]],16).turned(0,-HALF).moved(s*.28,3.42,-4.3))
    m.put(F.YELLOW,k.tubeMesh(k.bend([[s*1.34,3.22,-2.35],[s*1.34,3.54,-2.25],[s*1.34,3.54,4.6],[s*1.34,3.22,4.7]],.08,4),.02,{n:8}));for(const z of [-.6,1.1,2.8])m.rod(F.YELLOW,[s*1.34,3.22,z],[s*1.34,3.54,z],.015,6)
    m.put(F.CANVAS,k.tubeMesh([[s*.85,3.36,-1.0],[s*.85,3.36,4.3]],.1,{n:12}))
  }
  m.slab(F.GALVANISED,-1.2,1.2,3.21,3.25,-2.4,4.7,.01);for(let i=0;i<30;i++)m.crate(F.STEEL,-.6,.6,3.25,3.258,-2.3+i*.23,-2.24+i*.23,'y-')
  m.add(k.place(k.ladder({h:3.4,w:.42,stand:.05}),{out:[0,1,0],up:[0,0,1],at:[0,3.26,.9]}))
  // The engine sits behind: a grille as wide as the truck, the pump outlets below it.
  m.add(k.place(k.louvre({w:1.0,h:.9,blades:14,finish:F.BLACK}),{at:[0,2.1,5.69]}),k.place(k.towHook({kind:'eye'}),{at:[0,.9,5.5]}));for(const x of [-.35,0,.35]){m.put(F.STEEL,k.turn([[.09,0],[.11,.03],[.11,.12],[.09,.13],[.09,.18],[.06,.18]],16).moved(x,1.25,5.69))}
  // The foot of the roof cannon.
  m.put(F.STEEL,k.spin([[.36,3.24],[.36,3.32],[.24,3.36],[.2,3.5],[0,3.5]],24).moved(0,0,-1.7))
  return m
}
