import {F,H,HERE,GLASS,around,at,bx,dice,holed,kit,letters,moulding,quad,stone} from './hospital-tools.mjs'
import {Mesh,sheet,steps,sweep,vertex} from '../../src/game/automotive-mesh.js'

// The market halls: a brick arcade before the glass, striped awnings, doors.
// The column of the tile stands at x -2.36..-1.68 and out to z=.87, its foot and
// head a little wider. The brick closes around it.
const FACE=.4,PIER=.93,X0=-2.47,X1=-1.57
const arched=(x,half,spring,rise,n=20)=>steps(0,Math.PI,n).map(a=>[x+half*Math.cos(a),spring+rise*Math.sin(a)])
const opening=(x,half,sill,spring,rise,n)=>[[x-half,sill],[x+half,sill],...arched(x,half,spring,rise,n)]
const CENTRE=.5,HALF=1.88,SILL=.62,SPRING=2.02,RISE=1.12

// The plain fronts are drawn from afar, as many as there are bays.
function plainArch(){
  const hole=opening(CENTRE,HALF,SILL,SPRING,RISE,8),wall=kit.plate(kit.rect(5.2,H,0,1,0,H/2),{z0:GLASS,z1:FACE,holes:[hole]})
  return [[F.BRICK,wall],[F.BRICK,bx(X0,X1,0,3.7,FACE,PIER,.01)],[F.STONE,bx(X0-.04,X1+.04,3.66,4.05,FACE,PIER+.12,.01)],[F.STONE,bx(X0-.05,X1+.05,0,.42,FACE,PIER+.06,.01)],
    [F.STONE,bx(-2.6,2.6,3.56,3.98,FACE-.02,FACE+.3,.04)],[F.STONE,bx(CENTRE-HALF-.08,CENTRE+HALF+.08,SILL-.12,SILL,GLASS,FACE+.08,.01)],
    ...bars(false)]
}
// Steel window: mullions, cross bars, the spokes and the rim of the fanlight.
function bars(rich){
  const m=new Mesh(),z=GLASS+.03,put=(x,y0,y1,w=.034)=>m.add(rich?bx(x-w/2,x+w/2,y0,y1,z-.02,z+.03,.006):quad([x-w/2,y0,z+.02],[x+w/2,y0,z+.02],[x+w/2,y1,z+.02],[x-w/2,y1,z+.02],[0,0,1]))
  const across=(y,x0,x1,w=.034)=>m.add(rich?bx(x0,x1,y-w/2,y+w/2,z-.02,z+.03,.006):quad([x0,y-w/2,z+.02],[x1,y-w/2,z+.02],[x1,y+w/2,z+.02],[x0,y+w/2,z+.02],[0,0,1]))
  const x0=CENTRE-HALF,x1=CENTRE+HALF
  for(let i=1;i<6;i++)put(x0+(x1-x0)*i/6,SILL,SPRING,i%2?.03:.044)
  across(SPRING,x0,x1,.075);across(SILL+.025,x0,x1,.05)
  for(const y of [.47])across(SILL+(SPRING-SILL)*y,x0,x1)
  // Fan: spokes to a small half circle over the middle.
  for(let i=1;i<6;i++){
    const a=Math.PI*i/6,c=Math.cos(a),s=Math.sin(a),p=[CENTRE+.62*c,SPRING+.42*s,z+.005],q=[CENTRE+(HALF-.02)*c,SPRING+(RISE-.02)*s,z+.005]
    m.add(kit.tubeMesh([p,q],.017,{n:rich?6:3,caps:false}))
  }
  m.add(kit.tubeMesh(steps(0,Math.PI,rich?14:6).map(a=>[CENTRE+.62*Math.cos(a),SPRING+.42*Math.sin(a),z+.005]),.02,{n:rich?6:3,caps:false}))
  const rim=arched(CENTRE,HALF-.02,SPRING,RISE-.02,rich?28:8).map(([x,y])=>[x,y,z])
  m.add(kit.tubeMesh([[x1-.02,SILL,z],...rim,[x0+.02,SILL,z]],.032,{n:rich?6:4,caps:false}))
  return [[F.GREEN,m]]
}
function richArch(){
  const rng=dice(5),hole=opening(CENTRE,HALF,SILL,SPRING,RISE,28),out=[]
  // The outer skin of brick with its reveal, then rings of voussoirs.
  out.push([F.BRICK,kit.plate(kit.rect(5.2,H,0,1,0,H/2),{z0:GLASS,z1:FACE,holes:[hole]})])
  const stones=new Mesh(),dark=new Mesh(),n=27
  for(let i=0;i<n;i++){
    const a=Math.PI*(i+.5)/n,c=Math.cos(a),s=Math.sin(a),key=i===(n-1)/2
    const p=[CENTRE+HALF*c,SPRING+RISE*s],nx=c/HALF,ny=s/RISE,l=Math.hypot(nx,ny),angle=Math.atan2(ny/l,nx/l)
    const w=key?.2:Math.PI*Math.hypot(HALF*s,RISE*c)/n-.012,deep=key?.44:.26
    const b=(key?kit.box(deep,w,.13,[deep/2,0,0],.012):stone(0,deep,-w/2,w/2,-.03,.037)).turned(2,angle).moved(p[0]+nx/l*.004,p[1]+ny/l*.004,FACE+(key?.04:.0))
    ;(key?stones:dark).add(b)
  }
  out.push([F.BRICK,dark],[F.STONE,stones])
  // Two courses that step out along the ring, and the band at the springing.
  out.push([F.STONE,bx(-2.6,X0-.02,SPRING-.06,SPRING+.07,FACE-.02,FACE+.05,.012)],[F.STONE,bx(X1+.02,CENTRE-HALF+.0,SPRING-.06,SPRING+.07,FACE-.02,FACE+.05,.012)],
    [F.STONE,bx(CENTRE+HALF,2.6,SPRING-.06,SPRING+.07,FACE-.02,FACE+.05,.012)])
  // Sill with a drip and two brackets, panel of soldier bricks below it.
  out.push([F.STONE,moulding(CENTRE-HALF-.12,CENTRE+HALF+.12,[[GLASS,SILL-.13],[FACE+.03,SILL-.13],[FACE+.03,SILL-.105],[FACE+.12,SILL-.09],[FACE+.12,SILL-.035],[GLASS,SILL+.012]])])
  for(const x of [CENTRE-1.5,CENTRE,CENTRE+1.5])out.push([F.STONE,moulding(x-.06,x+.06,[[FACE-.01,SILL-.38],[FACE+.03,SILL-.36],[FACE+.1,SILL-.13],[FACE-.01,SILL-.13]])])
  const soldiers=new Mesh()
  for(let x=CENTRE-1.8;x<CENTRE+1.8;x+=.075)soldiers.add(stone(x+.004,x+.071,.06,.27,FACE-.01,FACE+.016+rng(0,.006)))
  out.push([F.BRICK,soldiers])
  out.push(...pier(4.06,rng,true),...cornice(rng))
  // Window: steel sections, putty line, a hopper that stands open, its stay.
  out.push(...bars(true))
  const w=HALF*2/6,x=CENTRE-w,y=SILL+(SPRING-SILL)*.47
  out.push(...kit.place([[F.GREEN,holed(around(w*2-.05,SPRING-y-.06,0,-(SPRING-y-.06)/2),around(w*2-.13,SPRING-y-.14,0,-(SPRING-y-.06)/2),0,.035,.005)],
    [F.GREEN,bx(-.016,.016,-(SPRING-y-.09),-.03,.002,.03,.004)],[F.WINDOW,quad([-w+.06,-(SPRING-y-.12),.012],[w-.06,-(SPRING-y-.12),.012],[w-.06,-.05,.012],[-w+.06,-.05,.012],[0,0,1])]],
    {at:[x+w,SPRING-.035,GLASS+.07],pitch:-.3}))
  out.push([F.BRASS,kit.tubeMesh(kit.bend([[x+w,y+.05,GLASS+.05],[x+w,y+.09,GLASS+.2],[x+w+.03,y+.16,GLASS+.3]],.03),.007,{n:6})])
  return kit.gather(out)
}
// Brick around a column with stone foot and capital, courses in relief.
function pier(top,rng,capital){
  const out=[],m=new Mesh(),x0=X0,x1=X1,z=PIER
  m.add(bx(x0,x1,.42,top-.4,FACE-.05,z,.006))
  // Bricks that stand out by a few millimetres break the flat face.
  for(let y=.5;y<top-.5;y+=.225)for(let k=0;k<4;k++)if(rng()<.55){
    const w=.2,x=x0+.02+k*.205+(Math.round(y/.225)%2)*.05
    if(x+w<x1)m.add(stone(x,x+w,y,y+.062,z-.02,z+.004+rng(0,.006)))
  }
  out.push([F.BRICK,m])
  out.push([F.STONE,moulding(x0-.05,x1+.05,[[FACE-.05,0],[z+.07,0],[z+.07,.3],[z+.045,.33],[z+.03,.4],[z,.425],[FACE-.05,.425]])])
  out.push([F.STONE,moulding(x0-.05,x1+.05,[[FACE-.05,top-.42],[z+.02,top-.42],[z+.045,top-.37],[z+.02,top-.33],[z+.03,top-.2],[z+.08,top-.14],[z+.13,top-.1],[z+.13,top-.02],[FACE-.05,top+.03]])])
  if(capital)out.push([F.STONE,kit.disc(.1,z+.005,z+.06,20,.014).moved((x0+x1)/2,top-.62,0)],[F.STONE,kit.ring([[F.STONE,kit.box(.03,.075,.03,[0,.06,z+.055],.008)]],8).map(([f,m])=>m.moved((x0+x1)/2,top-.62,0))[0]])
  return out
}
function cornice(rng){
  const out=[],dent=new Mesh(),brick=new Mesh()
  for(let i=0;i<26;i++)brick.add(stone(-2.6+i*.2+.03,-2.6+i*.2+.14,3.5,3.63,FACE-.01,FACE+.075))
  brick.add(bx(-2.6,2.6,3.63,3.7,FACE-.02,FACE+.09,.005))
  for(let i=0;i<20;i++)dent.add(stone(-2.6+i*.26+.05,-2.6+i*.26+.2,3.71,3.8,FACE,FACE+.17))
  out.push([F.BRICK,brick],[F.STONE,dent],[F.STONE,moulding(-2.6,2.6,[[FACE-.05,3.7],[FACE+.1,3.7],[FACE+.1,3.8],[FACE+.2,3.805],[FACE+.215,3.83],[FACE+.26,3.85],[FACE+.33,3.9],[FACE+.345,3.98],[FACE+.345,4.01],[FACE-.05,4.06]])])
  // Lead over the top, joints between the stones, a gutter outlet.
  out.push([F.GALVANISED,moulding(-2.6,2.6,[[FACE-.05,4.055],[FACE+.355,4.005],[FACE+.355,3.985],[FACE+.35,4.015],[FACE-.05,4.068]])])
  for(const x of [-2.598,-1.3,0,1.3])out.push([F.GAP,bx(x-.003,x+.003,3.7,4.02,FACE+.02,FACE+.347,.001)])
  return out
}
// Street storey: pier, riveted girder over the opening and brick above it.
function plainBase(){
  return [[F.BRICK,bx(X0,X1,.42,4,GLASS,PIER,.01)],[F.STONE,bx(X0-.05,X1+.05,0,.42,GLASS,PIER+.06,.01)],[F.BRICK,bx(-2.6,2.6,3.5,4,GLASS,FACE,.01)],[F.GREEN,bx(-2.6,2.6,3.16,3.5,GLASS,FACE-.04,.01)],
    [F.STONE,bx(-2.6,2.6,3.74,4.06,GLASS,FACE+.1,.01)],[F.STONE,bx(X0-.04,X1+.04,3.66,4.05,FACE,PIER+.12,.01)]]
}
function richBase(){
  const rng=dice(9),out=[...pier(4.04,rng,false)]
  out.push([F.BRICK,bx(-2.6,2.6,3.52,4,GLASS,FACE,.004)],[F.STONE,moulding(-2.6,2.6,[[GLASS,3.72],[FACE+.06,3.72],[FACE+.07,3.86],[FACE+.12,3.92],[FACE+.13,3.96],[FACE+.13,4.03],[GLASS,4.07]])])
  // Girder: web, two flanges, stiffeners, rivets.
  out.push([F.GREEN,bx(-2.6,2.6,3.2,3.5,GLASS,FACE-.09,.003)],[F.GREEN,bx(-2.6,2.6,3.47,3.52,GLASS,FACE+.02,.006)],[F.GREEN,bx(-2.6,2.6,3.17,3.215,GLASS,FACE+.02,.006)])
  const web=new Mesh(),rivets=new Mesh()
  for(let x=-1.4;x<2.6;x+=.66)web.add(bx(x-.008,x+.008,3.21,3.47,FACE-.1,FACE+.01,.002))
  out.push([F.GREEN,web])
  for(let x=-1.5;x<2.58;x+=.11)for(const y of [3.24,3.445])rivets.add(kit.dome(.014,.009,5,1,FACE-.09).moved(x,y,0))
  out.push([F.GREEN,rivets])
  // Timber stall riser under the glass, a brass rail, post box, conduit.
  const riser=new Mesh()
  for(let i=0;i<5;i++)riser.add(kit.border(kit.rect(.76,.3,0,1,-1.1+i*.8,.17),kit.rect(.62,.17,0,1,-1.1+i*.8,.17),{z0:GLASS,z1:GLASS+.035,bevel:.008}))
  return kit.gather(out)
}
// Quoins at a corner of the hall. The corner of the glass is the origin, the
// two fronts look along +x and +z.
function corner(rich){
  const m=new Mesh(),t=FACE-GLASS
  if(!rich)return [[F.STONE,bx(-.52,t+.04,0,H,-.52,t+.04,.02)]]
  for(let i=0;i<10;i++){
    const a=i%2?.62:.4,b=i%2?.4:.62,y=i*.4
    m.add(bx(-a,t+.045,y+.006,y+.394,-b,t+.045,.022))
  }
  return [[F.STONE,m],[F.GAP,bx(-.38,t+.02,0,H,-.38,t+.02,.004)]]
}
// Awning: cloth from the roller under the girder to the front bar, scallops,
// folding arms, and a string of lamps below it.
const BACK=[.42,3.62],FRONT=[1.86,2.98],DROOP=.05
const cloth=(x,v)=>[x,BACK[1]+(FRONT[1]-BACK[1])*v-DROOP*Math.sin(Math.PI*v)*(.75+.25*Math.cos(x*6.04)),BACK[0]+(FRONT[0]-BACK[0])*v]
const STRIPES=13,WIDE=4.98
function canvas(rich){
  const tint=new Mesh(),white=new Mesh(),step=WIDE/STRIPES
  for(let i=0;i<STRIPES;i++){
    const x0=-WIDE/2+i*step,into=i%2?white:tint
    const top=sheet(steps(x0,x0+step,rich?3:1),steps(0,1,rich?8:2),(x,v)=>cloth(x,v),{up:true})
    into.add(top,top.reversed())
    // The valance: a scallop of the same stripe, with a hem.
    const n=rich?8:3,loop=[[x0,FRONT[1]+.01],...steps(0,Math.PI,n).map(a=>[x0+step/2-step/2*Math.cos(a),FRONT[1]-.17-.085*Math.sin(a)]),[x0+step,FRONT[1]+.01]].reverse()
    const flap=kit.plate(loop,{z0:-.002,z1:.002,back:true}).map(v=>{v[2]+=FRONT[0]+.03+(FRONT[1]-v[1])*.1+(rich?.012*Math.sin(v[0]*9.1)*(FRONT[1]-v[1])/.25:0)})
    into.add(flap)
    if(rich)(i%2?tint:white).add(kit.tubeMesh(steps(0,Math.PI,n).map(a=>{
      const x=x0+step/2-(step/2-.004)*Math.cos(a),y=FRONT[1]-.17-.081*Math.sin(a)
      return [x,y,FRONT[0]+.03+(FRONT[1]-y)*.1+.012*Math.sin(x*9.1)*(FRONT[1]-y)/.25]
    }),.0055,{n:4,caps:false}))
  }
  return [[F.OWN,tint],[F.WHITE,white]]
}
function awning(){
  const out=canvas(true),steel=new Mesh(),joints=new Mesh()
  out.push([F.WHITE,kit.bar([-WIDE/2-.02,FRONT[1]+.012,FRONT[0]+.01],[WIDE/2+.02,FRONT[1]+.012,FRONT[0]+.01],.032,10)],[F.GREY,kit.bar([-WIDE/2,BACK[1]+.02,BACK[0]-.01],[WIDE/2,BACK[1]+.02,BACK[0]-.01],.07,14)],
    [F.GREY,moulding(-WIDE/2-.05,WIDE/2+.05,[[.2,BACK[1]+.06],[.2,BACK[1]+.15],[.4,BACK[1]+.15],[.53,BACK[1]+.09],[.54,BACK[1]+.05],[.53,BACK[1]+.05],[.4,BACK[1]+.135],[.21,BACK[1]+.135],[.21,BACK[1]+.06]])])
  for(const s of [-1,1]){
    const x=s*1.62,a=[x,3.42,.46],b=[x+s*.62,3.17,1.12],c=[x-s*.02,2.99,1.8]
    steel.add(kit.tubeMesh([a,b],.021,{n:6}),kit.tubeMesh([b,c],.018,{n:6}),kit.tubeMesh([[x+s*.03,3.47,.5],[x+s*.6,3.225,1.08]],.006,{n:5}))
    for(const p of [a,b,c])joints.add(kit.spin([[0,-.04],[.034,-.04],[.036,.036],[0,.04]],10).moved(...p))
    joints.add(bx(x-.05,x+.05,3.3,3.56,GLASS+.18,.47,.008))
  }
  out.push([F.WHITE,steel],[F.GREY,joints])
  // Crank with its eye, hanging at the right end.
  out.push([F.STEEL,kit.tubeMesh(kit.arc(.022,0,6.1,10,[2.38,3.42,.62]),.004,{n:5})])
  // Festoon: a cable with lamps in enamelled shades.
  const wire=kit.sag([-2.5,2.92,1.5],[2.5,2.92,1.5],.09,20)
  out.push([F.BLACK,kit.tubeMesh(wire,.005,{n:5})])
  for(let i=0;i<5;i++){
    const x=-2+i*1,y=2.92-.09*4*((x+2.5)/5)*(1-(x+2.5)/5)
    out.push(...lamp([x,y,1.5]))
  }
  return kit.gather(out)
}
function lamp([x,y,z]){
  return [[F.BLACK,kit.bar([x,y,z],[x,y-.09,z],.012,6)],[F.GREEN,kit.spin([[.016,.0],[.022,-.02],[.05,-.035],[.11,-.075],[.118,-.09],[.113,-.09]],16).moved(x,y-.07,z)],
    [F.WHITE,kit.spin([[.113,-.09],[.105,-.076],[.045,-.04],[0,-.034]],16).moved(x,y-.07,z)],[F.LAMP,kit.spin([[0,-.125],[.022,-.118],[.032,-.098],[.026,-.07],[.013,-.045]],10).moved(x,y-.07,z)]]
}
const plainAwning=()=>canvas(false)
// Doors of the hall. The frame stands in front of the passage, 1.8 x 2.6 m, that
// opens when somebody comes near; the two timber leaves are there until then.
const DOOR=.62
function portal(){
  const out=[],z=DOOR,frame=new Mesh()
  for(const s of [-1,1]){
    frame.add(bx(s*1.63-.07,s*1.63+.07,0,3.05,GLASS,z+.02,.012),bx(s*.95-.04,s*.95+.04,0,2.64,GLASS+.1,z+.01,.008))
    // Side light with a fielded panel below.
    frame.add(holed(around(.6,2.62,s*1.27,1.31),around(.46,1.62,s*1.27,1.68),z-.06,z,.01))
    frame.add(kit.border(kit.rect(.44,.56,0,1,s*1.27,.45),kit.rect(.3,.42,0,1,s*1.27,.45),{z0:z-.004,z1:z+.014,bevel:.012}))
    out.push([F.CLEAR,quad([s*1.27-.24,.86,z-.03],[s*1.27+.24,.86,z-.03],[s*1.27+.24,2.5,z-.03],[s*1.27-.24,2.5,z-.03],[0,0,1])])
  }
  frame.add(moulding(-1.68,1.68,[[GLASS+.1,2.62],[z+.01,2.62],[z+.04,2.66],[z+.04,2.7],[z+.01,2.74],[GLASS+.1,2.74]]),moulding(-1.74,1.74,[[GLASS,3.0],[z+.03,3.0],[z+.05,3.05],[z+.1,3.08],[z+.1,3.13],[GLASS,3.16]]))
  for(const x of [-1.27,-.63,0,.63,1.27])frame.add(bx(x-.02,x+.02,2.72,3.02,z-.05,z,.006))
  out.push([F.GREEN,frame],[F.STONE,bx(-1.75,1.75,0,.03,GLASS,z+.2,.008)],[F.RUBBER,bx(-.9,.9,0,.02,z+.26,z+1.12,.006)])
  const ribs=new Mesh()
  for(let i=0;i<24;i++)ribs.add(bx(-.87,.87,.018,.027,z+.29+i*.034,z+.305+i*.034,.002))
  out.push([F.RUBBER,ribs],...kit.place(hours(),{at:[1.27,1.75,z-.022]}))
  return kit.gather(out)
}
function leaves(){
  const z=DOOR-.02,leaf=new Mesh(),brass=new Mesh()
  for(const s of [-1,1]){
    const x=s*.452
    leaf.add(holed(around(.885,2.58,x,1.31),around(.66,1.5,x,1.68),z-.06,z-.01,.008))
    leaf.add(kit.border(kit.rect(.68,.6,0,1,x,.52),kit.rect(.54,.46,0,1,x,.52),{z0:z-.012,z1:z+.008,bevel:.012}))
    leaf.add(bx(x-.01,x+.01,.94,2.42,z-.045,z-.015,.003))
    brass.add(bx(x-.4,x+.4,.03,.18,z-.01,z-.004,.001),kit.plate(kit.rect(.055,.5,.012,2,s*.085,1.2),{z0:z-.012,z1:z-.004,bevel:.002}))
    brass.add(kit.tubeMesh(kit.bend([[s*.085,1.4,z-.01],[s*.085,1.4,z+.055],[s*.085,1.0,z+.055],[s*.085,1.0,z-.01]],.03),.012,{n:8}))
    for(const y of [.35,1.35,2.35])brass.add(kit.bar([s*.9,y-.05,z+.002],[s*.9,y+.05,z+.002],.009,6))
  }
  return [[F.GREEN,leaf],[F.BRASS,brass]]
}
const hours=()=>[[F.CREAM,kit.plate(kit.rect(.34,.42,.01,2),{z0:0,z1:.008,bevel:.002})],[F.GREEN,letters('OPEN',{y:.12,z:.009,h:.055,w:.17})],[F.BLACK,letters('MON-SAT 7-19',{y:.04,z:.009,h:.026})],
  [F.BLACK,letters('SUNDAY 8-14',{y:-.02,z:.009,h:.026})],[F.RED,letters('FISH ON FRIDAY',{y:-.1,z:.009,h:.021})]]
// A folding board with today's prices, on the pavement beside the doors.
export function board(lines,rng){
  const w=.6,h=1.02,side=(sign)=>{
    const out=[[F.WOOD,holed(around(w,h,0,h/2),around(w-.11,h-.24,0,h/2+.05),-.014,.014,.004)],
      [F.SLATE,kit.plate(kit.rect(w-.1,h-.23,0,1,0,h/2+.05),{z0:-.006,z1:.002})]]
    if(sign>0)lines.forEach(([text,size],i)=>out.push([[F.WHITE,F.YELLOW,F.WHITE,F.CREAM][i%4],letters(text,{y:.86-i*.135,z:.0035,h:size,w:.13,rng})]))
    return out
  }
  return kit.gather([...kit.place(side(1),{at:[0,0,.19],pitch:-.17}),...kit.place(side(-1),{at:[0,0,-.19],yaw:Math.PI,pitch:-.17}),
    [F.STEEL,kit.bar([-.29,.45,-.12],[-.29,.45,.12],.004,5)],[F.STEEL,kit.bar([.29,.45,-.12],[.29,.45,.12],.004,5)]])
}
// Lamps on swan necks over the name of the hall, its board in a moulded frame.
function fascia(){
  const z=2.128,out=[[F.WHITE,kit.border(kit.rect(5.1,.82,0,1,0,3.5),kit.rect(4.98,.7,0,1,0,3.5),{z0:z-.005,z1:z+.022,bevel:.008})],
    [F.OWN,moulding(-2.6,2.6,[[2.0,3.93],[2.16,3.93],[2.2,3.97],[2.2,4.0],[1.94,4.03]])]]
  for(const x of [-1.9,-.65,.65,1.9]){
    out.push([F.BLACK,kit.tubeMesh(kit.bend([[x,3.98,2.06],[x,4.24,2.06],[x,4.28,2.44],[x,4.13,2.5]],.1,6),.013,{n:7})],...kit.place(lamp([0,0,0]),{at:[x,4.17,2.49],pitch:-.35,scale:1.25}))
  }
  return kit.gather(out)
}
// The awning is a part with a collider: a plate that slopes by .29. Its models
// stand in the frame of that plate.
const AWNING={p:[0,0,0],s:[5.13,.13,1.7]}
const sloped=parts=>parts.map(([f,m])=>[f,m.moved(0,-3.43,-.95).turned(0,-.29)])
export function* market(){
  const rng=dice(3)
  const shade={reach:.7,strength:1}
  yield {name:'marketArch',box:HERE,parts:plainArch(),shade:{reach:1.2}}
  yield {name:'marketArch+',box:HERE,parts:richArch(),shade,edge:.8}
  yield {name:'marketBase',box:HERE,parts:plainBase(),shade:{reach:1}}
  yield {name:'marketBase+',box:HERE,parts:richBase(),shade,edge:.8}
  yield {name:'marketCorner',box:HERE,parts:corner(false),shade:false}
  yield {name:'marketCorner+',box:HERE,parts:corner(true),shade:{reach:.1}}
  yield {name:'marketAwning',box:AWNING,parts:sloped(plainAwning()),shade:false}
  yield {name:'marketAwning+',box:AWNING,parts:sloped(awning()),shade}
  yield {name:'marketDoor+',box:HERE,parts:portal(),shade}
  yield {name:'marketLeaves+',box:HERE,parts:leaves(),shade}
  yield {name:'marketFascia+',box:HERE,parts:fascia(),shade:{reach:.3}}
  yield {name:'marketBoard+',box:HERE,parts:board([['TODAY',.1],['PLUMS 1-80',.062],['FIGS 3-20',.066],['HONEY 5-50',.06],['EGGS 2-10',.066]],rng),shade:{reach:.3}}
}
