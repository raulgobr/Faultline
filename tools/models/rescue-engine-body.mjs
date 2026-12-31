import {Coachwork} from '../../src/game/automotive-cab.js'
import {bar,cut,sweep,box2 as area} from '../../src/game/automotive-mesh.js'
import {F,Model,merge,block,steps,mix,TAU,Face,right,left,rear,above,pane,box2,tube,rail,drum,ring,disc,dome,
  rivet,cube,screws,skyward,coarse,inset,gauge,outlet,lever,shutter,marker,turned,barrel} from './rescue-kit.mjs'

// The equipment body of the fire engine: pump panel, roller shutters, hose
// bed and the rear with its steps. Seen from the right; the left is the same.
const GEAR={w:2.43,front:-1.85,back:5.08,low:.72,high:2.64,corner:.07,rake:0,lean:0,arch:{z:[2.61,4.017],y:.545,r:.62}}
const X=GEAR.w/2,DEEP=.04,BACK=5.08
const PUMP=[-1.79,-.35,.76,2.56],REEL=[-1.55,-.6,2.0,2.52]
const DOORS=[[-.27,.79,.9,2.5],[.85,1.93,.9,2.5],[2.02,3.42,1.4,2.5],[3.5,4.93,1.4,2.5]]
const STRIPE=[1.265,1.355],LIP=.7

export class Body extends Coachwork{
  constructor(fine){
    super(GEAR)
    this.fine=fine
    // From afar nobody sees a bevel.
    this.block=fine?block:cube
    if(!fine)coarse(this,1,[GEAR.low,GEAR.low+.1,GEAR.high])
    this.model=new Model()
    this.whole=new Model()
    // Metres along the vehicle, counted from the front: a is minus z.
    this.side=right(X)
  }
  // Cut an opening into the paint and line its edges.
  recess([z0,z1,y0,y1],depth=DEEP,lining=F.OWN){
    const {shell,model,side}=this
    this.take(area(shell.side(z0),shell.side(z1),y0,y1))
    model.add(lining,side.wall(box2(-z1,-z0,y0,y1),-depth,.001,undefined,true))
    return new Face([X-depth,0,0],[0,0,-1],[1,0,0])
  }
  // Lettering that reads from the left to the right on both sides.
  label(finish,text,z,y,h,x,options){
    this.whole.add(finish,right(x).text(text,-z,y,h,0,options),left(x).text(text,z,y,h,0,options))
  }
  doors(){
    const {model,fine}=this
    DOORS.forEach(door=>shutter(model,this.recess(door),-door[1],-door[0],door[2],door[3],fine))
    // Posts between the doors, with the lamp that lights the ground.
    if(fine)for(const z of [.82,1.975,3.46]){
      model.add(F.CHROME,this.block([X+.004,2.42,z],[.012,.07,.03],.004))
      model.add(F.LAMP,this.block([X+.009,2.42,z],[.006,.05,.018],.002))
    }
  }
  pump(){
    const {model,fine}=this,face=this.recess(PUMP,.02,F.STEEL),[z0,z1,y0,y1]=PUMP
    model.add(F.ALUMINIUM,...[[-z1,-z0,y0,REEL[2]-.02],[-z1,-REEL[1],REEL[2]-.02,y1],[-REEL[0],-z0,REEL[2]-.02,y1],[-REEL[1],-REEL[0],REEL[3],y1]].map(q=>skyward(face.rect(...q))))
    const mid=1.07,edge=box2(-z1,-z0,y0,y1)
    if(fine)model.add(F.STEEL,face.frame(edge,inset(edge,.03),0,.014),face.slab(box2(-z1+.03,-z0-.03,1.462,1.476),0,.008),face.slab(box2(-z1+.03,-z0-.03,1.965,1.98),0,.01),...steps(y0+.05,y1-.05,9).flatMap(y=>[-z1+.015,-z0-.015].map(a=>rivet(face.at(a,y,.014),face.n,.0065))))
    this.gauges(face,mid);this.valves(face,mid);this.reel(face)
  }
  gauges(face,mid){
    const {model,fine}=this,board=pane(mid-.66,mid+.66,1.5,1.945,.03,fine?3:1)
    model.add(F.GLOSS_BLACK,face.slab(board,0,.012,fine?.003:0))
    const on=new Face(face.at(0,0,.012),face.u,face.n)
    // From afar the board is black with two white faces on it.
    if(!fine)return model.add(F.WHITE,disc(on.at(mid-.12,1.79,.002),face.n,.09,8),disc(on.at(mid+.12,1.79,.002),face.n,.09,8))
    for(const [a,b,r,t] of [[mid-.12,1.79,.098,.62],[mid+.12,1.79,.098,.38],[mid-.33,1.83,.056,.3],[mid-.47,1.83,.056,.55],[mid-.6,1.83,.05,.45],
      [mid+.33,1.83,.056,.7],[mid+.47,1.83,.056,.2],[mid+.6,1.83,.05,.5]])gauge(model,on,a,b,r,t,fine)
    model.add(F.SCREEN,on.rect(mid-.085,mid+.085,1.575,1.65,.004));model.add(F.CHROME,on.frame(pane(mid-.1,mid+.1,1.56,1.665,.012,2),pane(mid-.085,mid+.085,1.575,1.65,.004,2),0,.009))
    // Plates below the small gauges, warning lamps and switches.
    const plates=[F.RED,F.YELLOW,F.BLUE,F.GREEN,F.ORANGE,F.WHITE]
    for(const s of [-1,1])[.33,.47,.6].forEach((a,i)=>model.add(plates[i+(s>0?3:0)],on.rect(mid+s*a-.045,mid+s*a+.045,1.735,1.762,.003)))
    for(const s of [-1,1])for(let i=0;i<5;i++){
      const a=mid+s*(.17+i*.105)
      model.add([F.RED_LENS,F.AMBER_LENS,F.GREEN,F.RED_LENS,F.AMBER_LENS][i],dome(on.at(a,1.67,.005),face.n,.0125,.01,7,1))
      model.add(F.CHROME,disc(on.at(a,1.67,.004),face.n,.0165,8),drum(on.at(a,1.6,0),face.n,.012,.008,6,0),tube([on.at(a,1.6,.006),on.at(a+.004,1.612,.032)],.0045,{n:3}))
      model.add(F.WHITE,on.rect(a-.022,a+.022,1.546,1.556,.002))
    }
    this.label(F.WHITE,'PUMP',-mid,1.905,.026,X-.02+.0145)
    this.label(F.WHITE,'INTAKE',-mid-.12,1.672,.014,X-.02+.0145);this.label(F.WHITE,'PRESSURE',-mid+.12,1.672,.014,X-.02+.0145)
  }
  valves(face,mid){
    const {model,fine}=this,colours=[F.RED,F.YELLOW,F.BLUE,F.GREEN,F.ORANGE,F.WHITE,F.RED]
    colours.forEach((c,i)=>lever(model,face,mid-.54+i*.18,1.405,c,fine))
    for(const s of [-1,1])for(const a of [.2,.47])outlet(model,face,mid+s*a,1.16,.05,s*a<-.3?F.BRASS:F.CHROME,fine)
    this.intake(face,mid-.13,.94)
    outlet(model,face,mid+.38,.92,.062,F.CHROME,fine)
    // Instructions in lines that nobody can read from the pavement.
    for(const [a,b,w,h,c] of [[mid-.56,.93,.17,.12,F.WHITE],[mid+.6,.93,.09,.13,F.YELLOW]]){
      model.add(c,face.rect(a-w/2,a+w/2,b-h/2,b+h/2,.003))
      for(let i=0;i<(fine?6:0);i++)model.add(i?F.BLACK:F.RED,face.rect(a-w*.42,a+w*(.42-.1*(i%3)),b+h*(.36-.145*i)-.004,b+h*(.36-.145*i)+(i?0:.008),.0036))
    }
    if(!fine)return
    // Drain cocks in a row at the bottom, and a hand wheel beside the intake.
    for(let i=0;i<6;i++){
      const a=mid-.6+i*.24
      model.add(F.STEEL,drum(face.at(a,.8,0),face.n,.012,.03,6,0));model.add(F.RED,cube(face.at(a,.8,.034),[.008,.012,.05]))
    }
    const at=(l,t=0,r=0)=>face.at(mid+.17+Math.cos(t)*r,1.005+Math.sin(t)*r,l)
    model.add(F.RED,ring(at(.05),face.n,.05,.012,.012,14),drum(at(0),face.n,.01,.06,8),...[0,1,2].map(i=>tube([at(.055),at(.055,TAU*i/3,.044)],.0055,{n:4})))
  }
  // The large suction inlet with its long-handled cap.
  intake(face,a,b){
    const {model}=this,n=20,at=(l,x=0,y=0)=>face.at(a+x,b+y,l),d=face.n,r=.105
    if(!this.fine)return model.add(F.CHROME,drum(at(0),d,r*1.2,.13,10,0))
    model.add(F.STEEL,drum(at(0),d,r*1.4,.016,n));model.add(F.CHROME,drum(at(.014),d,r*1.02,.06,n),drum(at(.07),d,r*1.2,.05,n,.008),drum(at(.118),d,r*.95,.02,n,.008))
    for(const s of [-1,1])model.add(F.CHROME,tube([at(.1,s*r*.8,s*r*.5),at(.1,s*r*1.75,s*r*1.05)],t=>mix(.015,.011,t),{n:8}),dome(at(.1,s*r*1.75,s*r*1.05),face.dir(s*.86,s*.5),.0125,.012,8,2))
    for(let i=0;i<8;i++){const t=TAU*i/8;model.add(F.DARK_STEEL,disc(at(.0175,Math.cos(t)*r*1.27,Math.sin(t)*r*1.27),d,.0105,6))}
    this.label(F.RED,'7',-a,b,.07,X-.02+.1385)
  }
  // Booster hose on a reel, in an open locker above the gauges.
  reel(face){
    const {model,fine}=this,[z0,z1,y0,y1]=REEL,c=[(y0+y1)/2,(z0+z1)/2],hole=box2(-z1,-z0,y0,y1)
    model.add(F.GAP,face.wall(hole,-.34,0,undefined,true),face.rect(-z1,-z0,y0,y1,-.34))
    const n=fine?20:10,r=.225,at=(x,y=0,z=0)=>[x,c[0]+y,c[1]+z],out=[1,0,0]
    if(!fine)return model.add(F.RED,drum(at(X-.3),out,r-.03,.21,n,0)).add(F.CHROME,drum(at(X-.09),out,.05,.03,6,0))
    model.add(F.CHROME,face.frame(inset(hole,-.022),hole,-.002,.016))
    model.add(F.CHROME,ring(at(X-.075),out,r+.012,.02,.016,n),drum(at(X-.33),out,.05,.28,14))
    for(let i=0;i<6;i++){const t=TAU*i/6;model.add(F.CHROME,tube([at(X-.066,.04*Math.cos(t),.04*Math.sin(t)),at(X-.066,r*Math.cos(t),r*Math.sin(t))],.009,{n:6,caps:false}))}
    const d=.235/2
    for(let i=0;i<2;i++)model.add(F.RED,ring(at(X-.32+(i+.5)*d),out,r-.03+d*.4,d*.9,d*.64,n))
    model.add(F.RED,disc(at(X-.09),out,r-.03,n))
    // The free end with its nozzle hangs over the rollers.
    model.add(F.RED,tube([at(X-.09,-.17,.13),at(X-.03,-.225,.2),at(X-.012,-.2,.3)],.017,{n:8,turn:.05,k:3}))
    model.add(F.BRASS,drum(at(X-.012,-.2,.3),[.1,.5,1],.02,.05,10));model.add(F.BLACK,drum(at(X-.006,-.172,.35),[.1,.5,1],.023,.055,10))
    for(const y of [y0+.012,y0+.035])model.add(F.STEEL,drum([X-.03,y,z0+.03],[0,0,1],.009,z1-z0-.06,8,0))
  }
  // Lower edge: rub rail with reflectors, and the plate one stands on.
  sill(){
    const {model,side,fine}=this,run=(z0,z1,y)=>{
      model.add(F.ALUMINIUM,this.block([X-.006,y,(z0+z1)/2],[.05,.075,z1-z0],.008))
      if(!fine)return
      model.add(F.GAP,side.rect(-z1+.02,-z0-.02,y-.016,y+.016,.0195))
      for(let z=z0+.2;z<z1-.1;z+=.38)model.add(F.AMBER_LENS,side.slab(box2(-z-.07,-z+.07,y-.013,y+.013),.018,.023))
    }
    run(-.31,1.9,.79);run(4.68,5.06,.79)
    const top=above(.62)
    model.add(F.ALUMINIUM,this.block([X+.055,.595,-1.07],[.31,.05,1.5],.008));model.add(F.STEEL,this.block([X+.208,.597,-1.07],[.012,.04,1.504],.004))
    if(!fine)return
    model.add(F.DARK_STEEL,...[-1.7,-1.07,-.44].map(z=>this.block([X-.08,.52,z],[.26,.1,.014],.003)))
    model.add(F.ALUMINIUM,top.tread(X-.09,X+.195,.34,1.8,0,.07))
    // Kick plate under the shutters.
    model.add(F.ALUMINIUM,side.tread(-1.88,.28,.842,.888,.001,.056))
  }
  arch(){
    this.arches()
    const {model,fine}=this,[a,b]=GEAR.arch.z,foot=Math.asin((GEAR.low-.545)/LIP),n=fine?10:5
    model.add(F.PLASTIC,merge(...this.dark));this.dark=[]
    const arc=r=>[...steps(TAU/2-foot,TAU/4,n).map(t=>[a+r*Math.cos(t),.545+r*Math.sin(t)]),...steps(TAU/4,foot,n).map(t=>[b+r*Math.cos(t),.545+r*Math.sin(t)])]
    const line=r=>arc(r).map(([z,y])=>this.shell.on(this.shell.side(z),y,-.002))
    model.add(F.ALUMINIUM,sweep(line(.665),bar(.07,.024)));model.add(F.RUBBER,sweep(line(.628),bar(.022,.036)))
    if(fine)model.add(F.STEEL,...arc(.668).filter((_,i)=>i%2).map(([z,y])=>rivet([X+.021,y,z],[1,0,0],.008)))
    for(const z of [1.92,4.72])model.add(F.RUBBER,this.block([1.02,.44,z],[.36,.5,.018],.004))
  }
  bands(){
    const {model,shell}=this,lay=(finish,z0,z1,y0,y1,l=.003)=>model.add(finish,cut(this.paint,area(shell.side(z0),shell.side(z1),y0,y1))[0].raised(l))
    const thin=[[STRIPE[0]-.022,STRIPE[0]-.008],[STRIPE[1]+.008,STRIPE[1]+.022]]
    for(const [z0,z1] of [[1.95,5.0]]){lay(F.WHITE,z0,z1,...STRIPE);if(this.fine)for(const t of thin)lay(F.BRASS,z0,z1,...t)}
    // On the slats of the two long doors the stripe is a film on the front.
    const face=new Face([X-DEEP+.0062,0,0],[0,0,-1],[1,0,0])
    for(const [z0,z1] of DOORS.slice(0,2)){
      model.add(F.WHITE,face.rect(-z1+.035,-z0-.035,...STRIPE));if(this.fine)for(const t of thin)model.add(F.BRASS,face.rect(-z1+.035,-z0-.035,...t))
    }
    for(const [face,s] of [[right(X),-1],[left(X),1]]){
      if(this.fine)this.whole.add(F.GLOSS_BLACK,face.text('BREAKWATER CITY FIRE DEPARTMENT',s*2.32-.006,2.587,.078,.002,{grow:.006}))
      this.whole.add(F.YELLOW,face.text('BREAKWATER CITY FIRE DEPARTMENT',s*2.32,2.59,.078,.004,this.fine?{}:{arc:1}))
    }
  }
  lamps(){
    const {model,side,fine}=this
    for(const [z,y] of [[-.31,1.31],[1.96,.98],[5.0,.98]])marker(model,side,-z,y,.075,.04,F.AMBER_LENS,fine)
    // Scene lights and the red flashers at the top edge.
    for(const [z,w] of [[4.846,.13]]){
      const line=pane(-z-w/2,-z+w/2,2.16,2.44,.025,fine?3:1)
      if(fine)model.add(F.CHROME,side.frame(inset(line,-.018),line,0,.03))
      model.add(F.RED_LENS,side.slab(line,0,.024,fine?.006:0))
    }
  }
  chassis(){
    const {whole,model,fine}=this
    whole.add(F.DARK_STEEL,this.block([0,.8,1.6],[.86,.26,6.9],.01));whole.add(F.BLACK,this.block([0,.8,1.3],[1.7,.3,7.4],.01),this.block([0,.712,-3.4],[1.7,.476,3.0],.01))
    model.add(F.STEEL,barrel([.96,.5,.2],[0,0,1],.2,1.25,fine?16:9,fine?.03:0));if(fine)for(const z of [.5,1.15])model.add(F.DARK_STEEL,ring([.96,.5,z],[0,0,1],.208,.012,.05,16))
    model.add(F.DARK_STEEL,barrel([.93,.45,-1.95],[0,0,1],.13,.62,fine?14:6,fine?.02:0),tube([[.93,.45,-1.2],[.93,.45,-.4],[1.1,.4,-.15],[1.27,.38,-.1]],.05,{n:fine?10:5,turn:.12,k:fine?4:1,caps:false}))
    for(const z of [2.61,4.017])whole.add(F.DARK_STEEL,drum([-.8,.545,z],[1,0,0],.09,1.6,fine?12:6),dome([0,.545,z],[0,0,1],.2,.2,fine?12:5,fine?3:1))
  }
  // Roof: tread plate beside the hose bed, lockers, suction hoses, rails.
  roof(){
    const {model,whole,fine}=this,top=above(2.76),n=fine?10:5
    whole.add(F.ALUMINIUM,this.block([0,2.7,1.62],[2.4,.12,6.92],.02))
    if(fine)model.add(F.ALUMINIUM,top.tread(.98,1.19,-4.4,1.7,0,.16))
    model.add(F.CHROME,rail([1.12,2.76,-1.62],[1.12,2.76,2.1],[0,1,0],{r:.017,off:.17,n:fine?6:3,k:fine?3:1,feet:fine}),...[-.7,.25,1.2].map(z=>drum([1.12,2.76,z],[0,1,0],.012,.17,fine?6:3,0)))
    // Hard suction hose with its couplings, strapped down.
    if(!fine)model.add(F.RUBBER,tube([[.86,2.86,-1.3],[.86,2.86,1.9]],.082,{n,caps:false}))
    if(fine)model.add(F.RUBBER,turned(steps(0,3.1,26).map((z,i)=>[i%2?.077:.088,z]),[.86,2.86,-1.26],[0,0,1],8))
    for(const z of [-1.42,1.86]){model.add(F.CHROME,barrel([.86,2.86,z],[0,0,1],.092,.14,fine?12:6));if(fine)for(let i=0;i<3;i++){const t=TAU*i/3;model.add(F.CHROME,drum([.86+.09*Math.cos(t),2.86+.09*Math.sin(t),z+.07],[Math.cos(t),Math.sin(t),0],.014,.028,5,0))}}
    if(fine)for(const z of [-.75,1.3])model.add(F.BLACK,ring([.86,2.86,z],[0,0,1],.09,.01,.04,n))
    this.hoses();this.boxes()
  }
  // Flat hose folded to and fro, its bends at both ends.
  fold(path,layers,w,h){
    const {fine}=this,points=[]
    for(let i=0;i<layers;i++)points.push(...(i%2?[1,0]:[0,1]).map(k=>path(k,i*h)))
    return tube(points,w/2,{n:fine?6:4,flat:h*.47/(w/2),turn:h*.5,k:fine?2:1,caps:false})
  }
  hoses(){
    const {whole,fine}=this,finishes=[F.CREAM,F.YELLOW,F.YELLOW,F.CREAM,F.RED,F.CREAM,F.YELLOW,F.CREAM]
    // Across the pump, ready for either side.
    const rows=fine?8:4
    for(let i=0;i<rows;i++){
      const z=mix(-1.7,-.44,(i+.5)/rows)
      whole.add(finishes[i%8],this.fold((k,y)=>[mix(-1.2,1.2,k),2.785+y,z],fine?4:2,1.26/rows*.92,fine?.043:.085))
    }
    for(const s of [-1,1]){
      whole.add(F.CHROME,this.block([s*1.2,2.755,-1.07],[.03,.03,1.42],.006),...[-1.77,-.37].map(z=>this.block([s*1.19,2.85,z],[.05,.2,.03],.006)))
      if(fine)for(const z of [-1.46,-.83]){
        whole.add(F.BRASS,drum([s*1.17,2.86,z],[s*.3,-1,0],.026,.06,12));whole.add(F.BLACK,drum([s*1.188,2.8,z],[s*.3,-1,0],.024,.12,12),drum([s*1.222,2.685,z],[s*.3,-1,0],.034,.05,12))
        whole.add(F.RED,tube([[s*1.19,2.8,z-.028],[s*1.215,2.8,z-.06],[s*1.235,2.73,z-.06],[s*1.21,2.73,z-.028]],.007,{n:6,turn:.02,k:2}))
      }
    }
    // Lengthways in the bed.
    const columns=fine?6:3
    for(let i=0;i<columns;i++){
      const x=mix(-.6,.6,(i+.5)/columns)
      // Only the bends at the rear show, so each pair of layers is a loop.
      for(let j=0;j<3;j++)whole.add(finishes[(i+3)%8],this.fold((k,y)=>[x,2.4+j*.104+y,mix(4.6,5.045,k)],2,1.2/columns*.92,.052))
    }
  }
  boxes(){
    const {model,fine}=this
    model.add(F.ALUMINIUM,this.block([.86,2.89,4.72],[.5,.24,.56],.012))
    model.add(F.STEEL,this.block([.86,3.02,4.72],[.53,.03,.59],.008))
    if(fine)model.add(F.CHROME,this.block([1.115,2.96,4.62],[.012,.06,.04],.003),this.block([1.115,2.96,4.84],[.012,.06,.04],.003))
    // Beacon on each corner.
    model.add(F.DARK_STEEL,drum([1.08,3.035,4.86],[0,1,0],.1,.03,fine?18:8));model.add(F.RED_LENS,dome([1.08,3.06,4.86],[0,1,0],.088,.13,fine?16:7,fine?3:1),drum([1.08,3.055,4.86],[0,1,0],.088,.03,fine?18:8,0))
  }
  build(){
    this.pump();this.doors();this.arch();this.bands();this.sill();this.lamps();this.roof();this.chassis()
    const roof=super.roof();this.dark=[]
    engineRear(this)
    return this.whole.join(this.model).join(this.model,m=>m.mirrored()).add(F.OWN,merge(this.paint,roof).both())
  }
}

// The rear: shutter, chevrons, lamps, ladder steps and the step board.
function engineRear(body){
  const {whole,model,fine}=body,face=rear(BACK)
  // The paint of the rear wall lies in the columns past the last corner.
  const {shell}=body,hole=(x,y0,y1)=>body.take(area(shell.length-x,shell.length+.1,y0,y1))
  const door=[-.5,.5,.84,2.0]
  hole(.5,door[2],door[3])
  const inner=rear(BACK-DEEP)
  whole.add(F.OWN,face.wall(box2(...door),-DEEP,.001,undefined,true));shutter(whole,inner,...door,fine)
  // Open end of the hose bed.
  const bed=[-.63,.63,2.36,2.72]
  hole(.63,bed[2],bed[3])
  whole.add(F.GAP,face.wall(box2(...bed),-.75,0,undefined,true),rear(BACK-.75).rect(...bed));whole.add(F.CHROME,face.frame(inset(box2(...bed),-.025),box2(...bed),-.002,.02))
  for(const x of [-.21,.21])whole.add(F.ALUMINIUM,body.block([x,2.54,BACK-.36],[.008,.35,.7],.002))
  // Red and yellow film that points up to the middle.
  const film=[F.YELLOW,F.RED]
  face.stripes(whole,film,[.52,.985,.84,2.32],.16,-.8,.0025);face.stripes(whole,film,[-.985,-.52,.84,2.32],.16,.8,.0025,.0)
  face.stripes(whole,film,[0,.52,2.03,2.32],.16,-.8,.0025);face.stripes(whole,film,[-.52,0,2.03,2.32],.16,.8,.0025)
  whole.add(F.BLACK,face.slab(pane(-.44,.44,2.1,2.25,.02,fine?3:1),.002,.006));whole.add(F.WHITE,face.text('KEEP BACK 50 M',0,2.175,.075,.0075))
  const lamps=new Face([1.085,0,BACK],[1,0,0],[0,0,1]),line=pane(-.095,.095,.9,1.98,.03,fine?4:2)
  model.add(F.CHROME,lamps.slab(line,0,.035,fine?.008:0))
  for(const [b,h,lens] of [[1.86,.17,F.RED_LENS],[1.66,.17,F.RED_LENS],[1.46,.17,F.AMBER_LENS],[1.26,.17,F.CERAMIC],[1.04,.2,F.RED_LENS]]){
    const w=pane(-.075,.075,b-h/2,b+h/2,.02,fine?3:1)
    if(fine)model.add(F.GLOSS_BLACK,lamps.frame(w,inset(w,.01),.034,.048))
    model.add(lens,lamps.poly(inset(w,.01),.04))
  }
  if(fine)model.add(F.STEEL,screws(lamps,[[-.082,1.965],[.082,1.965],[-.082,.915],[.082,.915]],.006,.034))
  engineSteps(body,face)
}
function engineSteps(body,face){
  const {whole,model,fine}=body
  // Grab rails, folding steps on one side, a ground ladder in its tunnel on the other.
  model.add(F.CHROME,rail([.95,1.0,BACK+.0],[.95,2.28,BACK+.0],[0,0,1],{r:.0165,off:.085,n:fine?7:3,k:fine?3:1,feet:fine}))
  whole.add(F.CHROME,rail([-.45,2.79,BACK-.04],[.45,2.79,BACK-.04],[0,0,1],{r:.0165,off:.07,n:fine?7:3,k:fine?3:1,feet:fine}))
  for(let i=0;i<4;i++){
    const y=1.0+i*.36
    whole.add(F.STEEL,body.block([.74,y,BACK+.06],[.24,.022,.13],.006))
    if(!fine)continue
    whole.add(F.STEEL,...[-1,1].map(s=>cube([.74+s*.105,y-.04,BACK+.02],[.018,.09,.05])));whole.add(F.ALUMINIUM,above(y+.011).tread(.635,.845,-(BACK+.115),-(BACK+.01),0,.05))
  }
  if(fine)whole.add(F.BRASS,drum([-.74,1.05,BACK],[0,0,1],.07,.02,16))
  outlet(whole,face,-.74,1.05,.05,F.CHROME,fine);outlet(whole,face,-.74,1.42,.05,F.CHROME,fine)
  extinguisher(whole,[-.74,1.62,BACK+.09],fine)
  // Step board with a bright nose, reflectors, tow eyes and a plate.
  const y=.7,plan=above(0),line=pane(-1.23,1.23,-(BACK+.265),-BACK+.02,.05,fine?4:2)
  whole.add(F.ALUMINIUM,plan.slab(line,y-.07,y,fine?.006:0));whole.add(F.CHROME,plan.wall(inset(line,-.003),y-.15,y-.006),plan.poly(line,y-.07))
  if(fine)whole.add(F.ALUMINIUM,plan.tread(-1.18,1.18,-(BACK+.25),-BACK-.01,y,.07))
  const back=rear(BACK+.268)
  back.stripes(whole,[F.RED,F.WHITE],[-1.16,1.16,y-.125,y-.055],.15,0,.0035)
  model.add(F.RUBBER,body.block([1.02,y-.2,BACK+.2],[.16,.14,.09],.015));model.add(F.RED,tube([[.6,y-.1,BACK+.1],[.6,y-.24,BACK+.2],[.7,y-.24,BACK+.2],[.7,y-.1,BACK+.1]],.019,{n:fine?8:4,turn:fine?.05:0,k:3}))
  if(!fine)return
  const plate=pane(-.15,.15,y-.3,y-.16,.012,2)
  whole.add(F.STEEL,back.slab(plate,-.02,-.012));whole.add(F.WHITE,back.poly(inset(plate,.006),-.0115));whole.add(F.BLUE,back.text('BC 0713',0,y-.23,.051,-.0105))
}
// Held by two straps, its hose and horn hanging down one side.
function extinguisher(model,[x,y,z],fine){
  model.add(F.RED,barrel([x,y,z],[0,1,0],.072,.4,fine?18:7,fine?.03:.02))
  if(!fine)return
  model.add(F.BLACK,...[.08,.3].map(h=>ring([x,y+h,z],[0,1,0],.076,.008,.025,18)),
    tube([[x,y+.44,z],[x+.07,y+.47,z+.01],[x+.09,y+.33,z+.04],[x+.085,y+.16,z+.04]],.01,{n:6,turn:.05}))
  model.add(F.STEEL,drum([x,y+.4,z],[0,1,0],.022,.05,10));model.add(F.WHITE,new Face([x,y+.18,z+.073],[1,0,0],[0,0,1]).rect(-.035,.035,-.05,.05))
}
export const engineBody=fine=>new Body(fine).build()
