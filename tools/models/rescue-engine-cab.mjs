import {Coachwork} from '../../src/game/automotive-cab.js'
import {bar,cut,strip,sweep,box2 as area} from '../../src/game/automotive-mesh.js'
import {F,Model,Mesh,merge,block,steps,mix,TAU,Face,front,above,pane,box2,glyphs,tube,rail,drum,ring,disc,dome,turned,
  hex,rivet,cube,barrel,plus,screws,inset,coarse} from './rescue-kit.mjs'

// The crew cab of the fire engine: four doors, a flat face with a chrome
// grille between its lamps, and a deep bumper with a hose tray.
export const CREW={w:2.44,front:-5.02,back:-1.87,low:.62,high:2.98,corner:.3,rake:.1,
  screen:{to:1.2,y:[1.78,2.68]},windows:[[1.52,2.44,1.78,2.62],[2.76,3.66,1.78,2.62]],arch:{z:[-3.58],y:.545,r:.62}}
const SPLIT=1.68,STRIPE=[1.265,1.355],HUB=-3.58,LIP=.7
const X=CREW.w/2

export class Cab extends Coachwork{
  constructor(fine){
    super(CREW)
    this.fine=fine
    // From afar nobody sees a bevel.
    this.block=fine?block:cube
    if(!fine)coarse(this,3,[CREW.low,CREW.low+.1,1.6,2.3,CREW.high])
    this.model=new Model()   // the right-hand half, mirrored at the end
    this.whole=new Model()   // what is not the same on both sides
  }
  // The strip behind a shut line stays narrow where the sill curves away.
  slot([a,b],[c,d]){
    const l=Math.hypot(c-a,d-b),x=(c-a)/l*.0045,y=(d-b)/l*.0045
    this.take([[a+y,b-x],[c+y,d-x],[c-y,d+x],[a-y,b+x]])
    this.dark.push(this.along([[a,b],[c,d]],strip(.03,0),{closed:false,step:.2,lift:-.009}))
  }
  a(z){return this.shell.side(z)}
  on(z,y,l=0){return this.shell.on(this.a(z),y,l)}
  // Letters on the side of the cab, readable from both sides.
  sign(finish,text,z,y,h,l,options){
    for(const s of [1,-1])for(const q of glyphs(text,h,options)){
      const v=q.map(([a,b])=>this.on(z-s*a,y+b,l)),mesh=new Mesh()
      for(let i=2;i<v.length;i++)mesh.tri(v[0],v[i-1],v[i])
      this.whole.add(finish,s>0?mesh:mesh.mirrored())
    }
  }
  panes(){
    const {screen,windows}=CREW,{to,y:[y0,y1]}=screen,{model,fine}=this,n=fine?4:2
    const edge=pane(-.4,to,y0,y1,.09,n),half=[[-.2,y0],...edge.filter(p=>p[0]>.2),[-.2,y1]]
    this.glass.push(this.take(half).raised(-.016))
    const seal=(line,closed,step,w)=>this.along(line,bar(w,.014),{closed,step:fine?step:.6,lift:-.004})
    model.add(F.RUBBER,seal(half,false,.14,.062))
    for(const window of windows){
      const hole=pane(...window,.08,n)
      this.glass.push(this.take(hole).raised(-.016))
      model.add(F.RUBBER,seal(hole,true,.45,.05))
      if(!fine)continue
      // A bright line in the seal, and the rail of the sliding half.
      model.add(F.CHROME,this.along(pane(window[0]-.028,window[1]+.028,window[2]-.028,window[3]+.028,.1,n),bar(.008,.007),{step:.45,lift:.008}))
      const m=mix(window[0],window[1],.52)
      model.add(F.PLASTIC,this.along([[m,window[2]],[m,window[3]]],bar(.026,.012),{closed:false,lift:-.012}))
    }
    model.add(F.PLASTIC,sweep(steps(y0,y1,4).map(y=>this.shell.on(.0001,y,-.004)),bar(.034,.016)))
  }
  // Shut lines run down to the sill and around the wheel.
  doors(){
    const top=2.8,low=.8,arc=(from,to)=>steps(from,to,this.fine?7:4).map(t=>[this.a(HUB+LIP*Math.cos(t)),.545+LIP*Math.sin(t)])
    const foot=Math.asin((low-.545)/LIP),up=side=>Math.acos((side-HUB)/LIP)
    const line=points=>points.slice(1).forEach((p,i)=>this.slot(points[i],p))
    const front=[-4.69,-3.55],back=[-3.45,-2.33]
    line([[this.a(front[1]),top],[this.a(front[0]),top],[this.a(front[0]),low],...arc(TAU/2-foot,up(front[1])),[this.a(front[1]),top]])
    line([[this.a(back[0]),top],[this.a(back[1]),top],[this.a(back[1]),low],...arc(foot,up(back[0])),[this.a(back[0]),top]])
    this.model.add(F.GAP,merge(...this.dark));this.dark=[]
    for(const [z0,z1] of [front,back])this.fittings(z0,z1)
  }
  // Handle in its cup, lock, hinges and the lamp that shows an open door.
  fittings(z0,z1){
    const {model,fine}=this,z=z1-.2,cup=pane(this.a(z)-.1,this.a(z)+.1,1.57,1.645,.03,fine?3:1)
    if(!fine)return model.add(F.GAP,this.sheetOf(cup,.002))
    model.add(F.GAP,this.sheetOf(cup,.002));model.add(F.CHROME,this.along(cup,bar(.012,.008),{step:.1}))
    model.add(F.CHROME,sweep(steps(z-.078,z+.05,3).map(q=>this.on(q,1.615,.006)),bar(.036,.016),{caps:true}))
    model.add(F.STEEL,drum(this.on(z+.075,1.607,.002).slice(0,3),[1,0,0],.011,.006,10))
    for(const y of [1.0,1.45,2.72])for(const k of [0,1])model.add(F.STEEL,barrel([X-.012,y-.05+k*.054,z0-.006],[0,1,0],.012,.046,6,0))
  }
  sheetOf(points,l){
    const mesh=new Mesh(),v=points.map(([a,y])=>this.shell.on(a,y,l))
    for(let i=2;i<v.length;i++)mesh.tri(v[0],v[i-1],v[i])
    return mesh
  }
  wheel(){
    this.arches()
    const {model}=this
    model.add(F.PLASTIC,merge(...this.dark));this.dark=[]
    const from=Math.asin((CREW.low-.545)/LIP),arc=r=>steps(from,TAU/2-from,this.fine?18:8).map(t=>this.on(HUB+r*Math.cos(t),.545+r*Math.sin(t),-.002))
    model.add(F.ALUMINIUM,sweep(arc(.665),bar(.072,.024)));model.add(F.RUBBER,sweep(arc(.628),bar(.022,.034)))
    if(this.fine)for(const t of steps(.3,TAU/2-.3,8))model.add(F.STEEL,rivet(this.on(HUB+.668*Math.cos(t),.545+.668*Math.sin(t),.02).slice(0,3),[1,0,0],.008))
    // Mud flap behind the wheel.
    model.add(F.RUBBER,this.block([1.02,.42,-2.9],[.36,.44,.018],.004))
  }
  // A band of paint around the side, and the thin lines beside it.
  bands(){
    const {model}=this,from=1.05,to=this.a(-1.9),lay=(finish,y0,y1,l)=>model.add(finish,cut(this.paint,area(from,to,y0,y1))[0].raised(l))
    lay(F.WHITE,...STRIPE,.003);lay(F.BRASS,STRIPE[0]-.022,STRIPE[0]-.008,.003);lay(F.BRASS,STRIPE[1]+.008,STRIPE[1]+.022,.003)
    model.add(F.BRASS,cut(this.paint,area(-.01,this.shell.length-.6,SPLIT-.012,SPLIT+.012))[0].raised(.0025))
  }
  letters(){
    const options=this.fine?{}:{arc:1},gold=(text,z,y,h)=>{
      if(this.fine)this.sign(F.GLOSS_BLACK,text,z-.012,y-.01,h,.0035,{grow:h*.055})
      this.sign(F.YELLOW,text,z,y,h,.0055,options)
    }
    gold('FIRE',-2.89,1.505,.2);gold('LADDER 7',-4.13,1.49,.115)
    if(this.fine)this.sign(F.RED,'BREAKWATER CITY',-2.9,2.89,.062,.003)
    const {shell}=this
    for(const q of glyphs('LADDER 7',.115,options)){
      const v=q.map(([a,b])=>shell.on(-a,2.86+b,.004)),mesh=new Mesh()
      for(let i=2;i<v.length;i++)mesh.tri(v[0],v[i-1],v[i])
      this.whole.add(F.RED,mesh)
    }
  }
  wipers(){
    const {model,shell,fine}=this,reach=t=>[mix(.2,.98,t),1.86+.1*Math.sin(t*2.6)]
    if(fine)model.add(F.PLASTIC,drum(shell.on(.56,1.735,0).slice(0,3),[0,.2,-1],.026,.035,10),
      tube([shell.on(.56,1.735,.03),shell.on(.6,1.84,.035),shell.on(...reach(.5),.024)].map(v=>v.slice(0,3)),.0085,{n:5,turn:.03}))
    model.add(F.RUBBER,sweep(steps(0,1,fine?8:3).map(t=>shell.on(...reach(t),.006)),bar(.014,.02),{caps:true}))
    if(fine)model.add(F.PLASTIC,...[.2,.5,.8].map(t=>cube(shell.on(...reach(t),.024).slice(0,3),[.05,.014,.012])))
  }
  // West-coast mirrors: two glasses clamped to a loop of tube.
  mirrors(){
    const {model,fine}=this,x=1.42,z=-4.9
    model.add(F.CHROME,tube([[1.17,2.66,-4.66],[x,2.66,z],[x,1.86,z],[1.2,1.86,-4.68]],.0125,{n:fine?7:3,turn:.07,k:fine?3:1,caps:fine}),
      tube([[1.18,2.27,-4.68],[x,2.27,z]],.009,{n:fine?6:3,caps:fine}))
    for(const [y,w,h] of [[2.39,.2,.4],[2.02,.19,.17]]){
      const back=new Face([x,y,z-.012],[-1,0,0],[0,0,-1]),glass=new Face([x,y,z+.03],[1,0,0],[0,0,1]),line=pane(-w/2,w/2,-h/2,h/2,.045,fine?4:1)
      model.add(F.CHROME,back.slab(line,-.042,.034,fine?.02:0));if(fine)model.add(F.RUBBER,glass.frame(line,inset(line,.012),-.004,.006))
      model.add(F.WINDOW,glass.poly(inset(line,.012),.001))
      if(fine)model.add(F.STEEL,...[-.3,.3].map(k=>hex([x,y+h*k,z-.046],[0,0,-1],.01)))
    }
    if(fine)model.add(F.DARK_STEEL,...[[2.66,1.17,-4.66],[1.86,1.2,-4.68],[2.27,1.18,-4.68]].map(([y,px,pz])=>drum([px,y,pz],[1,0,-.5],.03,.012,10)))
  }
  rails(){
    const {model,fine}=this,n=fine?7:3
    for(const [z,y0,y1] of [[-4.755,1.42,2.34],[-3.5,1.42,2.34],[-2.255,1.42,2.34]]){
      const [p,q]=[y0,y1].map(y=>this.on(z,y,-.002).slice(0,3))
      model.add(F.CHROME,rail(p,q,[1,0,0],{r:.0155,n,k:fine?3:1,off:.062,feet:fine}))
      if(fine)model.add(F.RUBBER,tube([[p[0]+.062,y0+.16,z],[mix(p[0],q[0],.8)+.062,y1-.16,z]],.0185,{n:8}))
    }
  }
  // Tread plate below both doors, on brackets, with a bright nose.
  steps(){
    const {model,fine}=this,plate=(z0,z1,y,x0,x1)=>{
      const top=above(y)
      model.add(F.ALUMINIUM,this.block([(x0+x1)/2,y-.025,(z0+z1)/2],[x1-x0,.05,z1-z0],.008))
      model.add(F.STEEL,this.block([x1-.004,y-.022,(z0+z1)/2],[.018,.036,z1-z0+.004],.005))
      if(fine)model.add(F.ALUMINIUM,top.tread(x0+.015,x1-.02,-z1+.015,-z0-.015,0,.07))
    }
    plate(-4.68,-4.27,.5,.98,1.26);plate(-2.86,-1.95,.6,1.0,1.4);plate(-2.76,-2.05,.33,1.12,1.36)
    model.add(F.DARK_STEEL,...[-4.66,-4.29].map(z=>this.block([1.1,.56,z],[.2,.12,.012],.002)),
      ...[-2.7,-2.1].map(z=>tube([[1.05,.58,z],[1.24,.34,z]],.014,{n:fine?6:4})),this.block([1.02,.56,-4.475],[.012,.12,.38],.002))
    if(fine)model.add(F.LAMP,drum([1.262,.476,-4.475],[1,0,0],.009,.004,8,0))
  }
  grille(){
    const {whole,fine}=this,face=front(-5.02),n=fine?5:1
    const outer=pane(-.635,.635,.8,1.64,.09,n),inner=pane(-.565,.565,.865,1.575,.05,n)
    whole.add(F.CHROME,face.frame(outer,inner,-.02,.082),...fine?[face.frame(inset(inner,-.001),inset(inner,.012),0,.05)]:[])
    whole.add(F.GAP,face.poly(inner,.004))
    if(fine)for(let i=0;i<27;i++)whole.add(F.DARK_STEEL,new Face([mix(-.545,.545,i/26),0,-5.041],[-1,0,0],[0,0,-1]).rect(-.0035,.0035,.87,1.57))
    for(let i=0;i<9;i++)whole.add(F.CHROME,this.block([0,.915+i*.0765,-5.068],[1.135,.026,.03],.008))
    for(const x of [-.19,.19])whole.add(F.CHROME,this.block([x,1.22,-5.062],[.018,.7,.03],.005))
    this.cross(face,0,1.22,.155)
  }
  // The badge of the service: a cross with flared arms, and the number.
  cross(face,a,b,r){
    const {whole}=this,arm=(k,d)=>[[-.12-d,.1],[.12+d,.1],[.42+d,.86+d],[0,1+d],[-.42-d,.86+d]].map(([x,y])=>{
      const c=[1,0,-1,0][k],s=[0,1,0,-1][k];return [a+(x*c-y*s)*r,b+(x*s+y*c)*r]})
    for(const k of [0,1,2,3]){
      if(this.fine)whole.add(F.CHROME,face.slab(arm(k,.09),.04,.088))
      whole.add(F.RED,face.slab(arm(k,0),.08,.093))
    }
    const at=l=>face.at(a,b,l)
    whole.add(F.WHITE,disc(at(.0985),face.n,r*.38,this.fine?18:7))
    if(this.fine)whole.add(F.CHROME,drum(at(.06),face.n,r*.46,.038,20)).add(F.RED,face.text('7',a,b,r*.46,.1))
  }
  // Each lamp has a bezel, a bowl behind its glass and a socket for the light.
  lamps(){
    const {model,fine}=this,face=new Face([.865,0,-5.02],[-1,0,0],[0,0,-1]),n=fine?5:1
    const housing=pane(-.215,.215,.8,1.64,.07,n)
    model.add(F.CHROME,face.slab(housing,-.13,.075,fine?.014:0))
    for(const a of [-.1,.1])this.bowl(face,a,1.245,.088)
    for(const [b,h,lens] of [[1.505,.135,F.RED_LENS],[1.0,.105,F.AMBER_LENS]]){
      const line=pane(-.185,.185,b-h/2,b+h/2,.03,fine?3:1)
      if(fine)model.add(F.GLOSS_BLACK,face.frame(line,inset(line,.014),.07,.092))
      model.add(lens,face.poly(inset(line,.014),.081))
    }
    if(fine)model.add(F.STEEL,screws(face,[[-.195,1.62],[.195,1.62],[-.195,.82],[.195,.82],[0,1.38],[0,1.09]],.0065,.074))
  }
  bowl(face,a,b,r){
    const {model,fine}=this,n=18,at=l=>face.at(a,b,l),d=face.n
    if(!fine)return model.add(F.REFLECTOR,disc(at(.078),d,r,8))
    model.add(F.CHROME,ring(at(.073),d,r+.017,.018,.02,n))
    model.add(F.REFLECTOR,turned([[r,.091],[r*.86,.086],[r*.62,.081],[r*.3,.078]],at(0),d,n))
    model.add(F.CHROME,ring(at(.078),d,r*.4,r*.05,.012,14))
    model.add(F.CLEAR,dome(at(.09),d,r,.014,16,2))
  }
  bumper(){
    const {whole,model,fine}=this,plan=above(0),n=fine?7:2,line=pane(-1.281,1.281,4.95,5.484,.13,n)
    whole.add(F.CHROME,plan.slab(line,.8,.837,fine?.01:0).add(plan.wall(line,.5,.8),plan.wall(inset(line,-.001),.463,.5,inset(line,.02),true)))
    whole.add(F.CHROME,plan.slab(line,.505,.463,0))
    const deck=inset(line,.035)
    whole.add(F.ALUMINIUM,plan.poly(deck,.838))
    if(fine)whole.add(F.ALUMINIUM,plan.tread(-1.2,-.5,5.06,5.44,.838,.07),plan.tread(.5,1.2,5.06,5.44,.838,.07))
    this.tray(plan)
    this.face(front(-5.484))
    // Mechanical siren on one side, two horns on the other.
    this.siren([.9,.985,-5.27]);for(const x of [-.78,-.94])this.horn(x)
    model.add(F.RED,tube([[.68,.5,-5.34],[.68,.4,-5.42],[.78,.4,-5.42],[.78,.5,-5.34]],.019,{n:fine?7:3,turn:.04,k:fine?3:1,caps:false}))
  }
  // Flat hose in a tray, ready to pull.
  tray(plan){
    const {whole,fine}=this,edge=pane(-.45,.45,5.07,5.43,.03,2)
    if(!fine)return whole.add(F.CANVAS,cube([0,.86,-5.25],[.84,.05,.32]))
    whole.add(F.STEEL,plan.frame(edge,inset(edge,.022),.83,.872));whole.add(F.GAP,plan.poly(inset(edge,.02),.841))
    const rows=6
    for(let i=0;i<rows;i++){
      const z=-5.1-(i+.5)*.3/rows,y=.866+(i%2)*.012
      whole.add(i%3===1?F.RED:F.CANVAS,tube([[-.4,y,z],[.4,y,z],[.4,y+.03,z],[-.4,y+.03,z]],.3/rows*.47,{n:6,flat:.42,turn:.018,k:2}))
    }
    for(const x of [-.25,.25])whole.add(F.BLACK,this.block([x,.925,-5.25],[.045,.006,.34],.002))
    whole.add(F.BRASS,drum([.05,.945,-5.2],[1,0,.12],.027,.05,12),drum([.24,.945,-5.177],[1,0,.12],.021,.03,12))
    whole.add(F.BLACK,drum([.1,.945,-5.194],[1,0,.12],.024,.13,12))
  }
  face(face){
    const {whole,fine}=this,n=fine?18:8,slot=pane(-.2,.2,.61,.775,.03,3)
    face.stripes(whole,[F.RED,F.WHITE],[0,1.14,.51,.585],.105,1,.0015);face.stripes(whole,[F.RED,F.WHITE],[-1.14,0,.51,.585],.105,-1,.0015)
    whole.add(F.GAP,face.poly(inset(slot,.022),.003))
    for(const s of [-1,1]){
      const lamp=pane(s*.98-.115,s*.98+.115,.63,.76,.02,2)
      whole.add(F.GAP,disc(face.at(s*.4,.69,.002),face.n,.08,n));whole.add(F.REFLECTOR,face.poly(inset(lamp,.012),.004))
      if(!fine)continue
      whole.add(F.CHROME,ring(face.at(s*.4,.69,0),face.n,.092,.014,.02,n));whole.add(F.GLOSS_BLACK,face.frame(lamp,inset(lamp,.014),0,.018))
      for(const r of [.064,.042,.02])whole.add(F.DARK_STEEL,ring(face.at(s*.4,.69,.003),face.n,r,.008,.008,14))
      for(let i=0;i<8;i++)whole.add(F.CLEAR,dome(face.at(s*.98-.0765+(i%4)*.051,.667+(i>>2)*.054,.005),face.n,.0235,.012,8,1))
    }
    if(fine)this.winch(face,slot)
  }
  // Winch between its rollers with the hook out, plate and number beside it.
  winch(face,slot){
    const {whole}=this,plate=pane(.535,.835,.625,.765,.012,2)
    whole.add(F.STEEL,face.frame(slot,inset(slot,.024),0,.014))
    whole.add(F.DARK_STEEL,drum(face.at(-.17,.655,.014),face.u,.015,.34,8),drum(face.at(-.17,.73,.014),face.u,.015,.34,8))
    whole.add(F.STEEL,tube([face.at(.02,.692,.004),face.at(.02,.69,.045),face.at(.02,.655,.05)],.006,{n:5}))
    whole.add(F.RED,tube([face.at(.02,.655,.05),face.at(.055,.6,.05),face.at(.02,.565,.05),face.at(-.012,.6,.05)],.0105,{n:6,turn:.03,k:3}))
    whole.add(F.STEEL,face.slab(plate,0,.006));whole.add(F.WHITE,face.poly(inset(plate,.006),.0068));whole.add(F.BLUE,face.text('BC 0713',.685,.695,.052,.0078))
    whole.add(F.GLOSS_BLACK,face.text('7',-.685,.693,.13,.002,{grow:.009}));whole.add(F.YELLOW,face.text('7',-.685,.693,.13,.004))
  }
  siren(at){
    const {whole,fine}=this,n=18,d=[0,0,-1],on=(x,y,z)=>plus(at,[x,y,z])
    if(!fine)return whole.add(F.CHROME,barrel(on(0,0,.1),d,.12,.2,8,0))
    whole.add(F.CHROME,turned([[0,-.13],[.05,-.128],[.085,-.1],[.1,-.05],[.103,.03],[.118,.075],[.128,.09],[.128,.09],[.12,.1],[.108,.094]],at,d,n))
    whole.add(F.GAP,disc(on(0,0,-.07),d,.11,n))
    for(let i=0;i<12;i++){const t=TAU*i/12;whole.add(F.CHROME,tube([on(.02*Math.cos(t),.02*Math.sin(t),-.088),on(.108*Math.cos(t),.108*Math.sin(t),-.09)],.0052,{n:3,caps:false}))}
    whole.add(F.CHROME,dome(on(0,0,-.084),d,.036,.026,12,3),this.block(on(0,-.125,.02),[.09,.05,.14],.012))
  }
  horn(x){
    const {whole,fine}=this,n=12,y=.915
    if(!fine)return whole.add(F.CHROME,tube([[x,y,-4.96],[x,y,-5.26],[x,y,-5.4]],t=>t<.8?.03:.07,{n:5}))
    whole.add(F.CHROME,tube([[x,y,-4.96],[x,y,-5.12],[x,y,-5.26],[x,y,-5.34],[x,y,-5.38],[x,y,-5.4]],t=>[.026,.026,.031,.043,.062,.074][Math.round(t*5)],{n,caps:false}),
      ring([x,y,-5.396],[0,0,-1],.077,.008,.008,n),drum([x,y,-4.93],[0,0,-1],.036,.05,n),this.block([x,.865,-5.1],[.03,.06,.05],.006))
    whole.add(F.GAP,disc([x,y,-5.33],[0,0,-1],.04,n))
  }
  // Beacon bar, clearance lamps and aerials.
  roof(){
    const paint=super.roof(),{model,whole,fine}=this
    whole.add(F.BLACK,this.block([0,3.075,-4.778],[2.3,.03,.24],.008));whole.add(F.ALUMINIUM,this.block([0,3.248,-4.778],[2.31,.014,.27],.006))
    model.add(F.RED_LENS,this.block([.72,3.165,-4.778],[.82,.155,.25],.03));model.add(F.PLASTIC,this.block([1.148,3.165,-4.778],[.03,.17,.28],.012),this.block([.292,3.165,-4.778],[.022,.165,.268],.006))
    whole.add(F.CLEAR,this.block([0,3.165,-4.778],[.56,.15,.246],.02));whole.add(F.GLOSS_BLACK,this.block([0,3.165,-4.778],[.55,.14,.1],.01))
    if(fine)for(let i=1;i<6;i++)model.add(F.GLOSS_BLACK,cube([.31+i*.137,3.165,-4.778],[.006,.158,.254]))
    model.add(F.STEEL,this.block([.95,3.045,-4.778],[.08,.05,.16],.01))
    for(const x of [0,.32,.95]){
      const pod=new Mesh([...dome([x,3.02,-4.86],[0,.75,-1],.036,.026,fine?8:5,fine?2:1).v])
      model.add(F.AMBER_LENS,pod);if(fine)model.add(F.CHROME,drum([x,3.012,-4.856],[0,.75,-1],.045,.01,10,0))
    }
    whole.add(F.PLASTIC,tube([[-.5,3.08,-2.5],[-.5,3.13,-2.5],[-.52,3.95,-2.3]],.005,{n:5}),drum([-.5,3.07,-2.5],[0,1,0],.024,.05,8))
    return paint
  }
  build(){
    this.panes();this.doors();this.wheel();this.bands()
    this.letters();this.wipers();this.mirrors();this.rails();this.steps();this.lamps()
    this.grille();this.bumper()
    const roof=this.roof(),[lower,upper]=cut(this.paint,box2(-1,this.shell.length+1,CREW.low-1,SPLIT))
    this.model.add(F.PLASTIC,merge(...this.dark));this.dark=[]
    const half=this.model
    return {skirt:this.whole.join(half).join(half,m=>m.mirrored()).add(F.OWN,lower.both()),
      top:new Model().add(F.OWN,merge(upper,roof).both()),glass:merge(...this.glass).both()}
  }
}
export const engineCab=fine=>new Cab(fine).build()
