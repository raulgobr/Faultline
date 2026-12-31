import {F,H,HERE,GLASS,around,bx,dice,holed,kit,letters,moulding,quad} from './hospital-tools.mjs'
import {Mesh} from '../../src/game/automotive-mesh.js'

// The hospitals: windows with their blinds, the canopy, the doors, the corner.
// Openings of Northbank General, see windowRow in src/game/window-holes.js.
const PIER=.2917,SILL=.764,HEAD=3.3,WALL=GLASS
// A frame of four straight bars around an opening of x0..x1, y0..y1.
const bars=(x0,x1,y0,y1,w,z0,z1,bevel)=>holed([x0,x1,y0,y1],[x0+w,x1-w,y0+w,y1-w],z0,z1,bevel)
// One window in a surround of folded sheet, x0 to x1, its blind down to `drop`.
function window(x0,x1,drop,tilt,rng,open){
  const out=[],w=x1-x0,h=HEAD-SILL,mid=(x0+x1)/2,z=WALL
  out.push([F.TINT,bars(x0-.06,x1+.06,SILL-.06,HEAD+.06,.07,z-.005,z+.13)])
  // Frame of the glazing just inside: jambs, mullion, seals, a casement.
  const frame=new Mesh(),seal=new Mesh(),f=.055,zf=z-.0,y0=SILL+.03,y1=HEAD-.02
  frame.add(bars(x0+.01,x1-.01,SILL+.01,HEAD-.01,f,z-.02,z+.045))
  frame.add(bx(mid-.032,mid+.032,y0+.02,y1-.02,zf-.02,zf+.045,.006))
  const side=open?1:-1,cx=mid+side*w/4,cw=w/2-.085,ch=h-.13
  const cy=(SILL+HEAD)/2
  frame.add(bars(cx-cw/2,cx+cw/2,cy-ch/2,cy+ch/2,.05,z+.02,z+.062,.008))
  seal.add(bars(cx-cw/2+.046,cx+cw/2-.046,cy-ch/2+.046,cy+ch/2-.046,.014,z,z+.05,.002))
  out.push([F.WHITE,frame],[F.RUBBER,seal])
  for(const y of [SILL+.32,HEAD-.32])out.push([F.ALUMINIUM,kit.bar([cx+side*(cw/2+.008),y-.05,z+.06],[cx+side*(cw/2+.008),y+.05,z+.06],.009,6)])
  // Sill sheet with a drip, upstands at both ends, two joints below it.
  out.push([F.ALUMINIUM,moulding(x0-.05,x1+.05,[[z,SILL+.02],[z+.21,SILL-.022],[z+.21,SILL-.05],[z+.2,SILL-.05],[z+.2,SILL-.032],[z,SILL+.006]])])
  for(const x of [x0-.055,x1+.055])out.push([F.ALUMINIUM,bx(x-.004,x+.004,SILL-.05,SILL+.055,z,z+.212,.001)])
  // Blind: box, slats, ladder tapes, bottom rail, guide wires.
  const slats=new Mesh(),bottom=HEAD-.2-drop*(h-.24),pitch=.078,top=HEAD-.19,zb=z+.095
  out.push([F.WHITE,bx(x0+.012,x1-.012,HEAD-.19,HEAD-.012,z+.05,z+.128,.01)])
  const c=Math.cos(tilt),s=Math.sin(tilt)
  const slat=y=>{
    const rows=[-.036,-.018,.018,.036].map((u,i)=>[zb+u*c,y+u*s+(i===1||i===2?.0045:0)])
    for(let i=0;i<3;i++){const [a,b]=[rows[i],rows[i+1]],n=[0,b[0]-a[0],-(b[1]-a[1])]
      const top=quad([x0+.03,a[1],a[0]],[x1-.03,a[1],a[0]],[x1-.03,b[1],b[0]],[x0+.03,b[1],b[0]],n)
      slats.add(top,top.reversed())}
  }
  for(let y=top-.03;y>bottom+.03;y-=pitch)slat(y+rng(-.002,.002))
  const stack=Math.round((1-drop)*7)
  for(let i=0;i<stack;i++)slats.add(bx(x0+.03,x1-.03,bottom+.018+i*.007,bottom+.022+i*.007,zb-.034,zb+.034,.001))
  out.push([F.ALUMINIUM,slats],[F.ALUMINIUM,bx(x0+.026,x1-.026,bottom-.008,bottom+.014,zb-.034,zb+.034,.004)])
  const tapes=new Mesh()
  for(const x of [x0+.32,mid,x1-.32])for(const d of [-.038,.038])tapes.add(quad([x-.004,bottom,zb+d],[x+.004,bottom,zb+d],[x+.004,top,zb+d],[x-.004,top,zb+d],[0,0,1]))
  for(const x of [x0+.045,x1-.045])tapes.add(kit.bar([x,SILL,zb],[x,top,zb],.0022,4,false))
  out.push([F.GREY,tapes])
  return out
}
// One bay of the wards: two windows, joints of the cast wall, a vent, a conduit.
function ward(drops,rng){
  const out=[],a=2.6-PIER
  out.push(...window(-a,-PIER,drops[0],.45,rng,rng()<.5),...window(PIER,a,drops[1],drops[1]>.8?1.1:.3,rng,rng()<.5))
  // Spandrel: a folded sheet with four fixings under each window.
  for(const s of [-1,1]){
    out.push([F.TINT,kit.plate(kit.rect(1.96,.44,.01,2,s*1.3,.4),{z0:WALL+.0,z1:WALL+.028,bevel:.006})])
    const heads=new Mesh()
    for(const x of [-.9,-.3,.3,.9])for(const y of [.23,.57])heads.add(kit.dome(.009,.005,7,2,WALL+.028).moved(s*1.3+x,y,0))
    out.push([F.STEEL,heads],[F.GAP,bx(s*1.3-.003,s*1.3+.003,.185,.615,WALL+.02,WALL+.0285,.0005)])
  }
  out.push(...kit.place(kit.louvre({w:.2,h:.2,blades:5,frame:.014}),{at:[0,2.86,WALL]}))
  // A ledge between the storeys with a drip and lead flashing.
  out.push([F.CONCRETE,moulding(-2.6,2.6,[[WALL,3.74],[WALL+.3,3.76],[WALL+.33,3.785],[WALL+.33,4.0],[WALL,4.045]])],[F.GALVANISED,moulding(-2.6,2.6,[[WALL,4.043],[WALL+.345,3.998],[WALL+.345,3.955],[WALL+.351,3.955],[WALL+.351,4.004],[WALL,4.051]])])
  return kit.gather(out)
}
// Curtain wall of Union Hospital: caps on every mullion, blades against the sun.
function curtain(){
  const out=[],caps=new Mesh(),blades=new Mesh(),arms=new Mesh(),z=WALL
  for(let i=0;i<=4;i++){
    const x=-2.6+i*1.3
    caps.add(bx(x-.032,x+.032,0,4,z-.01,z+.1,.008))
  }
  for(const y of [.06,.98,3.14,3.92])caps.add(bx(-2.6,2.6,y-.028,y+.028,z-.01,z+.075,.007))
  out.push([F.ALUMINIUM,caps])
  for(let k=0;k<5;k++)blades.add(kit.tubeMesh([[-2.6,3.3,z+.2+k*.17],[2.6,3.3,z+.2+k*.17]],.062,{n:10,flat:.26,caps:true}).map(()=>{}))
  for(const x of [-1.95,-.65,.65,1.95]){
    arms.add(kit.plate([[z,3.36],[z,3.12],[z+.06,3.12],[z+.98,3.27],[z+.98,3.33]],{z0:-.007,z1:.007,bevel:.002,back:true}).turned(1,-Math.PI/2).map(v=>{v[0]=x+v[0]}))
    arms.add(bx(x-.05,x+.05,3.08,3.4,z+.09,z+.112,.003))
  }
  out.push([F.ALUMINIUM,blades],[F.GREY,arms])
  // Vent flap with its rod, one light in four, and a panel below the glass.
  out.push([F.ALUMINIUM,kit.border(kit.rect(1.2,.6,.004,1,-1.95+1.3,2.78),kit.rect(1.09,.49,.004,1,-1.95+1.3,2.78),{z0:z,z1:z+.05,bevel:.006})])
  return kit.gather(out)
}
// Canopy of the entrance side, 5.2 x 3 m a bay: soffit, lamps, gutter, rods.
const EDGE=2.96
function canopy(rng){
  const out=[],panels=new Mesh(),lights=new Mesh(),rims=new Mesh()
  for(let i=0;i<4;i++)for(let j=0;j<3;j++)panels.add(bx(-2.58+i*1.29+.006,-2.58+(i+1)*1.29-.006,3.135,3.165,.35+j*.83+.006,.35+(j+1)*.83-.006,.004))
  for(const x of [-1.935,-.645,.645,1.935])for(const z of [.76,1.6,2.42]){
    rims.add(kit.spin([[.068,.0],[.085,-.006],[.088,.004],[.088,.02]],18).moved(x,3.13,z))
    lights.add(kit.spin([[0,.006],[.07,.004]],16,{inward:true}).map(v=>{v[4]=-1;v[3]=0;v[5]=0}).moved(x,3.128,z))
  }
  out.push([F.WHITE,panels],[F.CHROME,rims],[F.LAMP,lights])
  // Fascia: cassettes with a shadow joint, capping, a lit edge below.
  out.push([F.OWN,kit.plate(kit.rect(5.16,.74,.006,1,0,3.5),{z0:EDGE+.08,z1:EDGE+.1,bevel:.006})],[F.GAP,bx(-2.6,2.6,3.115,3.9,EDGE+.03,EDGE+.082,.001)],
    [F.ALUMINIUM,moulding(-2.6,2.6,[[EDGE-.1,3.9],[EDGE+.12,3.9],[EDGE+.12,3.87],[EDGE+.126,3.87],[EDGE+.126,3.935],[EDGE-.1,3.95]])],
    [F.LAMP,bx(-2.58,2.58,3.075,3.092,EDGE+.05,EDGE+.09,.002)],[F.ALUMINIUM,bx(-2.6,2.6,3.09,3.118,EDGE-.02,EDGE+.105,.004)])
  // Glass roof edge, gutter with an outlet, rods up to the wall.
  out.push([F.GREY,bx(-2.6,2.6,3.39,3.42,.2,EDGE-.09,.003)])
  for(const x of [-2.3,2.3]){
    out.push([F.STEEL,kit.bar([x,3.42,EDGE-.35],[x,5.35,GLASS+.05],.014,8)],[F.STEEL,kit.spin([[0,-.07],[.024,-.07],[.026,.05],[.014,.07]],10).moved(x,3.5,EDGE-.38)],[F.STEEL,bx(x-.07,x+.07,5.25,5.45,GLASS,GLASS+.03,.006)])
    for(const [a,b] of [[-.045,5.28],[.045,5.28],[-.045,5.42],[.045,5.42]])out.push(...kit.bolt({at:[x+a,b,GLASS+.03],r:.009}))
  }
  return kit.gather(out)
}
// Sliding doors: header with drive and sensor, frames, mats, rails, signs.
function doors(){
  const z=.42,out=[],alu=new Mesh()
  alu.add(bx(-1.64,1.64,2.66,2.94,GLASS+.1,z+.1,.014),bx(-1.64,-1.56,0,2.94,GLASS+.1,z+.03,.008),bx(1.56,1.64,0,2.94,GLASS+.1,z+.03,.008),bx(-.975,-.915,0,2.66,GLASS+.12,z,.006),bx(.915,.975,0,2.66,GLASS+.12,z,.006))
  for(const s of [-1,1])alu.add(bx(s*1.27-.31,s*1.27+.31,.02,.12,GLASS+.12,z,.006),bx(s*1.27-.31,s*1.27+.31,1.02,1.07,GLASS+.12,z,.006))
  out.push([F.ALUMINIUM,alu],[F.GAP,bx(-1.6,1.6,2.645,2.662,GLASS+.12,z+.09,.001)],[F.GAP,bx(-1.6,1.6,.0,.012,GLASS+.12,z+.06,.001)])
  // Sensor, its red eye, exit sign that is lit, emergency button.
  out.push([F.GLOSS_BLACK,kit.box(.26,.055,.06,[0,2.74,z+.13],.02)],[F.RED_LENS,kit.disc(.008,z+.16,z+.163,8).moved(.07,2.74,0)])
  out.push([F.LAMP,kit.plate(kit.rect(.42,.13,.006,1,0,2.86),{z0:z+.1,z1:z+.112})],[F.GREEN,letters('WAY OUT',{y:2.835,z:z+.1125,h:.05,w:.17})])
  // Dots and bands on the side lights, so that nobody walks into the glass.
  const dots=new Mesh()
  for(const s of [-1,1])for(let i=0;i<9;i++)for(const y of [1.42,1.5])dots.add(quad(...[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[s*1.27-.24+i*.06+a*.016,y+b*.016,z-.012]),[0,0,1]))
  out.push([F.WHITE,dots])
  // Mat in a steel frame.
  const mat=new Mesh()
  for(let i=0;i<30;i++)mat.add(bx(-1.46,1.46,.002,.019,.72+i*.042,.752+i*.042,.003))
  out.push([F.RUBBER,mat],[F.STEEL,holed(around(3.06,1.36),around(2.96,1.27),0,.018,.003).turned(0,-Math.PI/2).moved(0,.002,1.34)])
  // Steel corners and rails beside the opening, hand gel, buzzer, waste bin.
  for(const s of [-1,1]){
    out.push([F.STEEL,kit.tubeMesh(kit.bend([[s*1.72,.0,.72],[s*1.72,.92,.72],[s*1.72,.92,1.9],[s*1.72,0,1.9]],.1,6),.021,{n:9})],[F.STEEL,kit.bar([s*1.72,.5,.72],[s*1.72,.5,1.9],.014,8)])
    for(const zz of [.72,1.9])out.push([F.STEEL,kit.spin([[.021,.012],[.055,.012],[.058,.0]],14).moved(s*1.72,0,zz)])
  }
  return kit.gather(out)
}
const plaque=(lines,w,h,{ground=F.TINT,ink=F.WHITE,x=0,y=1.6,z=0,arrows=false}={})=>{
  const out=[[ground,kit.plate(kit.rect(w,h,.012,2,x,y),{z0:z,z1:z+.012,bevel:.003})],[F.ALUMINIUM,kit.border(kit.rect(w+.03,h+.03,.014,2,x,y),kit.rect(w-.004,h-.004,.01,2,x,y),{z0:z-.004,z1:z+.017,bevel:.003})]]
  const step=h/(lines.length+.4)
  lines.forEach(([text,size],i)=>out.push([ink,letters(text,{x:arrows?x+.05:x,y:y+h/2-step*(i+.92),z:z+.0128,h:size,w:.16})]))
  if(arrows)lines.forEach((_,i)=>{const cy=y+h/2-step*(i+.92)+.03,cx=x-w/2+.075;out.push([ink,kit.plate([[cx-.02,cy-.02],[cx+.02,cy],[cx-.02,cy+.02]],{z0:z,z1:z+.0132})])})
  return out
}
// Crosses, department board, defibrillator, bench or wheelchairs before the glass.
function waiting(kind){
  const out=[]
  if(kind==='board'){
    out.push(...plaque([['EMERGENCY',.075],['X-RAY',.06],['WARDS A-F',.06],['MATERNITY',.06],['PHARMACY',.06],['CHAPEL',.06]],.92,1.06,{x:-.62,y:1.72,z:.34,arrows:true}))
    for(const x of [-1.0,-.24])out.push([F.STEEL,kit.bar([x,0,.33],[x,2.3,.33],.022,8)],[F.STEEL,kit.spin([[.022,.012],[.07,.01],[.072,0]],14).moved(x,0,.33)])
    out.push(...kit.place(chair(),{at:[1.0,0,.62],yaw:-.35}),...kit.place(chair(),{at:[1.75,0,.66],yaw:-.3}))
  }else{
    out.push(...bench(.5,.72))
    out.push(...kit.place([[F.WHITE,kit.box(.34,.4,.16,[0,1.45,0],.03)],[F.GREEN,kit.box(.35,.1,.165,[0,1.57,0],.02)],[F.CLEAR,kit.box(.2,.18,.01,[0,1.4,.083],.004)],[F.RED,kit.box(.16,.13,.02,[0,1.4,.076],.01)],[F.WHITE,letters('AED',{y:1.55,z:.0838,h:.05,w:.18})],
      [F.STEEL,kit.bar([0,0,-.03],[0,1.3,-.03],.024,8)],[F.STEEL,kit.spin([[.024,.014],[.1,.01],[.104,0]],16).moved(0,0,-.03)]],{at:[2.05,0,.5]}))
    out.push([F.STEEL,kit.spin([[.0,0],[.13,0],[.135,.012],[.125,.03],[.125,.62],[.135,.63],[.135,.66],[.1,.668],[.095,.62],[0,.61]],18).moved(-1.2,0,.55)])
  }
  return kit.gather(out)
}
function bench(x,z){
  const out=[],slats=new Mesh(),steel=new Mesh()
  for(let i=0;i<5;i++)slats.add(bx(x-.9,x+.9,.435,.462,z-.2+i*.088,z-.125+i*.088,.006))
  for(let i=0;i<4;i++)slats.add(bx(x-.9,x+.9,.56+i*.095,.635+i*.095,z-.255-i*.014,z-.232-i*.014,.006))
  for(const s of [-.68,.68])steel.add(kit.tubeMesh(kit.bend([[x+s,0,z+.2],[x+s,.42,z+.2],[x+s,.42,z-.22],[x+s,.95,z-.3]],.05),.018,{n:7}),kit.bar([x+s,.42,z-.1],[x+s,0,z-.24],.018,7))
  out.push([F.WOOD,slats],[F.DARK_STEEL,steel])
  return out
}
// A wheelchair that waits for the next patient. Foot at y=0, looks along +z.
export function chair(){
  const out=[],steel=new Mesh(),spokes=new Mesh(),w=.26
  for(const s of [-1,1]){
    const x=s*(w+.05)
    out.push([F.TYRE,kit.tubeMesh(kit.arc(.29,0,TAU2,26),.014,{n:7,closed:false,caps:false}).turned(1,Math.PI/2).moved(x,.305,-.05)],[F.CHROME,kit.tubeMesh(kit.arc(.245,0,TAU2,22),.007,{n:6,caps:false}).turned(1,Math.PI/2).moved(x+s*.035,.305,-.05)])
    for(let i=0;i<12;i++){const a=i*TAU2/12;spokes.add(kit.bar([x+s*.01,.305,-.05],[x,.305+.28*Math.sin(a),-.05+.28*Math.cos(a)],.0016,3,false))}
    out.push([F.STEEL,kit.bar([x-.02,.305,-.05],[x+.03,.305,-.05],.02,8)])
    steel.add(kit.tubeMesh(kit.bend([[s*w,.93,-.36],[s*w,.9,-.27],[s*w,.48,-.24],[s*w,.48,.2],[s*w,.16,.36]],.05),.011,{n:7}))
    steel.add(kit.tubeMesh(kit.bend([[s*w,.48,-.2],[s*w,.7,-.2],[s*w,.7,.12],[s*w,.48,.14]],.04),.01,{n:7}),kit.bar([s*w,.48,.12],[s*w,.12,.16],.01,6),kit.bar([s*w,.17,-.2],[s*w,.17,.16],.01,6),kit.bar([s*w,.48,-.2],[s*w,.17,-.2],.01,6))
    out.push([F.TYRE,kit.disc(.07,-.014,.014,14,.008).turned(1,Math.PI/2).moved(s*w,.07,.18)],[F.BLACK,kit.box(.045,.028,.26,[s*w,.715,-.04],.01)],[F.BLACK,kit.box(.12,.012,.16,[s*.14,.1,.42],.005)],[F.RUBBER,kit.bar([s*w,.93,-.36],[s*w,.935,-.47],.015,7)])
  }
  out.push([F.CHROME,steel],[F.STEEL,spokes],[F.BLUE,kit.box(.5,.022,.42,[0,.485,-.02],.01)],[F.BLUE,kit.box(.5,.4,.018,[0,.7,-.262],.008)],[F.CHROME,kit.bar([-w,.48,-.1],[w,.17,-.1],.009,6)],[F.CHROME,kit.bar([w,.48,-.1],[-w,.17,-.1],.009,6)])
  return kit.gather(out)
}
const TAU2=Math.PI*2
// Skirt of a column: steel sheet to the height of a trolley, a bumper, a bollard.
function guard(){
  const out=[],x0=-2.36,x1=-1.68,z=.87
  out.push([F.STEEL,bx(x0-.012,x1+.012,.32,1.18,.2,z+.012,.02)],[F.RUBBER,bx(x0-.03,x1+.03,.72,.84,.22,z+.03,.02)])
  const rivets=new Mesh()
  for(const x of [x0+.05,(x0+x1)/2,x1-.05])for(const y of [.4,1.12])rivets.add(kit.dome(.009,.005,7,2,z+.012).moved(x,y,0))
  out.push([F.STEEL,rivets],...plaque([['P',.13],['30 MIN',.045]],.3,.36,{x:-2.02,y:1.95,z:z+.002,ground:F.BLUE}))
  return kit.gather(out)
}
export function bollard(){
  return [[F.YELLOW,kit.spin([[0,0],[.1,0],[.1,.9],[.092,.95],[.06,.985],[0,.995]],20)],[F.BLACK,kit.spin([[.1015,.62],[.1025,.625],[.1025,.7],[.1015,.705]],20)],[F.WHITE,kit.spin([[.1015,.74],[.1025,.745],[.1025,.82],[.1015,.825]],20)],
    [F.STEEL,kit.spin([[.1,.012],[.15,.012],[.153,0]],20)]]
}
// The same bay from afar: only what gives the facade its colour.
function plainWard(){
  const m=new Mesh(),a=2.6-PIER,z=WALL+.1
  const strip=(x0,x1,y0,y1,d=z)=>m.add(quad([x0,y0,d],[x1,y0,d],[x1,y1,d],[x0,y1,d],[0,0,1]))
  for(const [x0,x1] of [[-a,-PIER],[PIER,a]]){
    strip(x0-.06,x0+.01,SILL-.06,HEAD+.06);strip(x1-.01,x1+.06,SILL-.06,HEAD+.06);strip(x0,x1,HEAD-.01,HEAD+.06);strip(x0,x1,SILL-.06,SILL+.01)
    strip((x0+x1)/2-.98,(x0+x1)/2+.98,.18,.62,WALL+.028)
  }
  return [[F.TINT,m]]
}
export function* hospitals(){
  const shade={reach:.6,strength:1}
  yield {name:'hospitalWard',box:HERE,parts:plainWard(),shade:false}
  const drops=[[0,.45],[.75,.12],[1,1],[.3,.62]]
  for(const [i,d] of drops.entries())yield {name:'hospitalWard'+'ABCD'[i]+'+',box:HERE,parts:ward(d,dice(31+i*7)),shade:{reach:.3,strength:1}}
  yield {name:'hospitalCurtain+',box:HERE,parts:curtain(),shade}
  yield {name:'hospitalCanopy+',box:HERE,parts:canopy(dice(4)),shade}
  yield {name:'hospitalDoors+',box:HERE,parts:doors(),shade}
  yield {name:'hospitalWaitA+',box:HERE,parts:waiting('board'),shade}
  yield {name:'hospitalWaitB+',box:HERE,parts:waiting('bench'),shade}
  yield {name:'hospitalGuard+',box:HERE,parts:guard(),shade}
  yield {name:'hospitalBollard+',box:HERE,parts:bollard(),shade}
}
