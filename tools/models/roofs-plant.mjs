// Machines on the roof: condensers, air handlers, the walls of the plant room,
// pipes, ducts, cooling tower, exhaust fans, the head of a radio mast.
import {F,TAU,pair,aim,extrude,face,lathe,vertex,Mesh,plus} from './roofs-kit.mjs'
import {ladder} from './roofs-tank.mjs'

// --- condenser: coils on both long sides, one big fan that blows upwards --------
function condenser(k,fine){
  for(const x of [-1.02,1.02]){
    k.box(F.GALVANISED,x,-.655,0,.1,.13,2.82,.006)
    for(const z of [-1.25,0,1.25])k.box(F.RUBBER,x,-.73,z,.3,.03,.24,.006)
  }
  k.box(F.TINT,0,-.53,0,2.38,.12,2.84,.012)
  k.box(F.TINT,0,.665,0,2.4,.15,2.86,.014)
  for(const x of [-1,1])for(const z of [-1,1])k.box(F.TINT,x*1.14,.05,z*1.37,.12,1.1,.12,.012)
  k.crate(F.GAP,0,.05,0,2.16,1.1,2.6,'tb')
  const n=fine?58:18
  for(const s of [-1,1]){
    for(let i=0;i<n;i++)k.crate(F.ALUMINIUM,s*1.11,.05,-1.3+2.6*(i+.5)/n,.05,1.08,fine?.012:.04,s>0?'ltb':'rtb')
    // Copper bends and a wire grid that keeps hands and hail away.
    for(let i=0;i<(fine?7:3);i++)k.crate(F.TINT,s*1.17,-.42+.95*i/(fine?6:2),0,.012,.014,2.64,'kf')
    if(fine)for(let i=0;i<10;i++)k.crate(F.TINT,s*1.176,.05,-1.24+i*.275,.01,1.06,.012,'tb')
    k.box(F.TINT,s*1.15,.05,0,.08,1.1,.1,.01)
  }
  // The end with the service panels, and the other one with ribs.
  for(const e of [-1,1]){
    k.crate(F.TINT,0,.05,e*1.33,2.2,1.08,.06,'tb')
    for(const s of [-1,1])k.box(F.TINT,s*.55,.05,e*1.372,1.02,1,.035,.012)
  }
  const z=1.392
  for(const s of [-1,1]){
    k.box(F.GLOSS_BLACK,s*.55-.4*s,.07,z+.012,.035,.16,.03,.008)
    for(const y of [-.3,.42])if(fine)k.box(F.STEEL,s*.55+.49*s,y,z,.05,.1,.02,.004)
    k.bolts(F.STEEL,[-.42,-.14,.16,.5].flatMap(y=>[[s*.55-.47,y,z],[s*.55+.47,y,z]]),[0,0,1],.012)
  }
  if(fine){
    k.box(F.WHITE,.62,.34,z+.002,.3,.2,.004,0);k.box(F.YELLOW,-.75,.38,z+.002,.14,.12,.004,0)
    for(let i=0;i<5;i++)k.crate(F.BLACK,.62,.4-i*.03,z+.005,.22-.03*(i%3),.008,.002,'k')
    k.slats(F.TINT,-.98,-.12,-.4,-.12,z+.012,{pitch:.05,deep:.03})
  }
  k.box(F.GREY,.78,-.02,1.5,.36,.52,.2,.014)
  if(fine){k.crate(F.RED,.9,.06,1.606,.05,.11,.02);k.box(F.STEEL,.62,-.02,1.602,.02,.12,.01,.003)}
  k.tube(F.GALVANISED,[[.78,-.28,1.5],[.78,-.66,1.5],[.2,-.7,1.62]],.022,{n:8,bend:.07})
  // Suction and liquid line, one of them in black insulation.
  k.tube(F.RUBBER,[[-.55,-.25,1.38],[-.55,-.25,1.62],[-.55,-.7,1.62],[-1.5,-.7,1.62]],.055,{n:10,bend:.1})
  k.tube(F.COPPER,[[-.75,-.32,1.38],[-.75,-.32,1.55],[-.75,-.71,1.55],[-1.5,-.71,1.52]],.02,{n:8,bend:.06})
  k.lathe(F.TINT,0,.74,0,[[.98,0],[.96,.03],[.945,.15],[.92,.17],[.9,.15],[.9,.0]],36)
}
const condenserFan=k=>k.fan(0,.075,0,.9,{rings:9,spokes:10,blades:5,drop:.13})

// --- air handler: ribbed sections on a kerb, a rain hood and a roof fan --------
function handler(k,fine){
  k.box(F.ROOFING,0,-.4,0,2.36,.1,1.43,.01)
  k.box(F.GALVANISED,0,-.345,0,2.46,.03,1.53,.004)
  k.box(F.TINT,0,.02,0,2.4,.72,1.46,.02)
  k.put(F.TINT,extrude([[-.8,.38],[.8,.38],[.8,.41],[0,.455],[-.8,.41]],-1.27,1.27,0))
  for(let i=0;i<3;i++)for(const s of [-1,1]){
    const x=-.8+i*.8
    if(s>0&&i===1)continue
    k.box(F.TINT,x,.02,s*.74,.72,.62,.03,.012)
    for(let j=0;j<(fine?5:2);j++)k.box(F.TINT,x-.26+.52*j/(fine?4:1),.02,s*.757,.05,.54,.018,.006)
  }
  for(const s of [-1,1])for(const z of [-.36,.36])k.box(F.TINT,s*1.21,.02,z,.03,.62,.62,.012)
  k.slats(F.ALUMINIUM,-.34,.34,-.28,.32,.76,{pitch:.075,deep:.05})
  for(const x of [-.36,.36])k.box(F.ALUMINIUM,x,.02,.75,.04,.66,.06,.006)
  for(const y of [-.3,.34])k.box(F.ALUMINIUM,0,y,.75,.76,.04,.06,.006)
  for(const x of [-1.08,-.52])k.box(F.GLOSS_BLACK,x,.05,.785,.04,.13,.03,.008)
  // The hood over the intake, open below, with a bird screen.
  k.put(F.TINT,extrude([[.76,.34],[1.12,-.02],[1.12,-.1],[1.09,-.1],[1.09,-.04],[.76,.28]],.46,1.16,0))
  for(const x of [.46,1.16])k.put(F.TINT,extrude([[.76,.32],[1.1,-.03],[1.1,-.1],[.76,-.1]],x-.008,x+.008,0))
  k.crate(F.GAP,.81,-.02,.775,.66,.36,.01)
  if(fine)for(let i=0;i<9;i++){k.rod(F.STEEL,[.48+i*.082,-.09,.77],[.48+i*.082,-.09,1.09],.004,3);if(i<5)k.rod(F.STEEL,[.47,-.09,.8+i*.068],[1.15,-.09,.8+i*.068],.004,3)}
  k.lathe(F.ALUMINIUM,-.7,.42,0,[[.3,0],[.3,.1],[.2,.12],[.2,.2],[.36,.2],[.42,.24],[.4,.31],[.26,.4],[.08,.44],[0,.445]],24)
  k.lathe(F.GAP,-.7,.62,0,[[.36,.0],[.2,-.02]],16)
  k.tube(F.YELLOW,[[1.21,-.2,-.5],[1.42,-.2,-.5],[1.42,-.42,-.5],[1.42,-.42,-1.1]],.027,{n:8,bend:.06})
  k.box(F.GREY,1.42,-.2,-.5,.11,.13,.11,.03)
  k.box(F.GREY,1.26,.14,.42,.09,.3,.24,.01)
  k.tube(F.GALVANISED,[[1.27,0,.42],[1.27,-.44,.42],[1.5,-.44,.42]],.016,{n:6,bend:.05})
  k.bolts(F.STEEL,[-1.18,-.42,.42,1.18].flatMap(x=>[[x,.33,.745],[x,-.3,.745],[x,.33,-.745]]),[0,0,1],.011)
}

// --- the walls of the plant room -------------------------------------------------
// One length of wall, 3.6 m wide and `h` high: a kerb, ribbed sheet, louvres in
// three frames, a cap. `door` puts a service door into the first frame.
function wall(k,fine,h,door){
  const y0=-h/2,low=Math.min(.95,h*.3),top=h/2-.2
  k.crate(F.ROOFING,0,y0+.1,.0,3.8,.2,.2,'k')
  k.put(F.GALVANISED,extrude([[.1,y0+.2],[.125,y0+.17],[.125,y0+.15],[.1,y0+.15]],-1.92,1.92,0,false))
  // Kerb, cap and the outer posts reach round the corner to the next wall.
  k.box(F.TINT,0,h/2-.09,.02,3.84,.18,.2,.012,'k')
  k.box(F.GALVANISED,0,h/2-.005,.03,3.9,.03,.24,.005,'k')
  for(let i=-1;i<=1;i++){
    const x=i*1.2,way=door&&i<0
    if(!way){
      // Trapezoid sheet below, a bank of louvres above it.
      const n=fine?8:4,step=1.12/n,m=new Mesh(),line=[]
      for(let j=0;j<n;j++){const a=x-.56+j*step;line.push([a,.03],[a+step*.45,.03],[a+step*.6,.065],[a+step*.85,.065])}
      line.push([x+.56,.03])
      for(let j=1;j<line.length;j++){
        const [a,p]=line[j-1],[b,q]=line[j],l=Math.hypot(b-a,q-p),d=[-(q-p)/l,0,(b-a)/l]
        m.quad(vertex([a,y0+.2,p],d,a,0),vertex([b,y0+.2,q],d,b,0),vertex([b,y0+low,q],d,b,low),vertex([a,y0+low,p],d,a,low))
      }
      k.put(F.TINT,m)
      k.box(F.GALVANISED,x,y0+low+.02,.05,1.16,.05,.11,.006,'lrk')
      k.slats(F.TINT,x-.55,x+.55,y0+low+.05,top,.07,{pitch:.115,deep:.075})
      if(h>3.4)for(let y=y0+low+1.6;y<top-.8;y+=1.6)k.box(F.GALVANISED,x,y,.05,1.16,.07,.1,.006,'lrk')
    }
  }
  for(const x of [-1.8,-.6,.6,1.8])k.box(F.GALVANISED,x,y0+(h-.2)/2+.1,.06,Math.abs(x)>1?.24:.08,h-.36,.12,.008,'tbk')
  k.bolts(F.STEEL,[-1.8,-.6,.6,1.8].flatMap(x=>[y0+.4,y0+low,top-.1].map(y=>[x,y,.12])),[0,0,1],.013)
  if(!door)return
  const high=Math.min(2.1,h-.34),x=-1.2,y=y0+.18
  k.crate(F.TINT,x,(y+high+top)/2,.04,1.12,Math.max(.02,top-y-high),.06,'lrk')
  k.box(F.DARK_STEEL,x,y+high/2,.075,1.04,high,.05,.006,'k')
  k.box(F.GREY,x,y+high/2-.01,.105,.92,high-.08,.035,.006,'k')
  k.slats(F.GREY,x-.3,x+.3,y+.2,y+.62,.135,{pitch:.06,deep:.03})
  k.box(F.STEEL,x+.36,y+high*.48,.13,.05,.2,.012,.003)
  k.tube(F.STEEL,[[x+.36,y+high*.5,.12],[x+.36,y+high*.5,.185],[x+.24,y+high*.5,.185]],.012,{n:8,bend:.02})
  k.box(F.YELLOW,x-.02,y+high*.76,.125,.26,.18,.004,0)
  for(const t of [.18,.5,.82])k.box(F.STEEL,x-.47,y+high*t,.12,.03,.12,.03,.006)
  if(fine){k.crate(F.BLACK,x-.02,y+high*.76,.128,.16,.012,.002,'k');k.box(F.GREY,x-.1,y+high-.08,.15,.34,.06,.06,.01);k.beam(F.STEEL,[x+.05,y+high-.07,.18],[x+.34,y+high-.05,.13],.02,.012)}
  // Step, mat, and a caged lamp over the door.
  k.box(F.CONCRETE,x,y0+.08,.5,1.3,.16,.75,.02)
  k.crate(F.RUBBER,x,y0+.166,.48,.9,.012,.5)
  const l=Math.min(y+high+.16,h/2-.3)
  k.box(F.DARK_STEEL,x,l,.13,.24,.14,.1,.02);k.box(F.LAMP,x,l-.005,.19,.18,.09,.05,.02)
  if(fine)for(let i=-1;i<=1;i++)k.tube(F.DARK_STEEL,[[x+i*.07,l+.06,.16],[x+i*.07,l+.06,.235],[x+i*.07,l-.06,.235],[x+i*.07,l-.06,.16]],.005,{n:4,bend:.02,steps:2})
}

// --- pipes on their feet ---------------------------------------------------------
function pipes(k,fine){
  for(const [x,r,f] of [[-.3,.115,F.GALVANISED],[.3,.09,F.GALVANISED]]){
    k.rod(f,[x,0,-2.5],[x,0,2.5],r,14)
    for(const z of fine?[-2.1,-1.25,-.4,.45,1.3,2.15]:[-2.1,-.4,1.3])k.put(F.STEEL,aim(lathe([[r+.004,-.02],[r+.004,.02]],fine?14:8),[x,0,z-.01],[x,0,z+.01]))
  }
  for(const z of [-1.7,.8]){
    k.box(F.RUBBER,0,-.275,z,1.1,.12,.18,.02)
    k.box(F.GALVANISED,0,-.19,z,1.02,.045,.05,.004)
    for(const x of [-.43,-.15,.17,.44])k.rod(F.GALVANISED,[x,-.2,z],[x,.16,z],.009,6)
    for(const x of [-.29,.305])k.box(F.GALVANISED,x,.14,z,.34,.03,.045,.004)
  }
  // Flanges and a valve on the larger pipe.
  for(const d of [-.1,-.055,.1,.055])k.put(F.TINT,aim(lathe([[0,-.016],[.19,-.016],[.19,.016],[0,.016]],fine?18:10),[-.3,0,1.9+d-.01],[-.3,0,1.9+d+.01]))
  k.box(F.BLUE,-.3,.0,1.9,.24,.24,.1,.03);k.rod(F.STEEL,[-.3,.1,1.9],[-.3,.3,1.9],.02,8);k.wheel(F.BLUE,[-.3,.24,1.9],[0,1,0],.12)
  if(fine)for(let i=0;i<6;i++){const a=i/6*TAU;k.rod(F.RUSTY,[-.3+Math.cos(a)*.155,Math.sin(a)*.155,1.76],[-.3+Math.cos(a)*.155,Math.sin(a)*.155,2.04],.01,6,true)}
  // A cable tray rides between the pipes.
  for(const s of [-1,1])k.crate(F.GALVANISED,s*.12,-.1,0,.008,.07,5,'kf')
  for(let i=0;i<(fine?18:7);i++)k.crate(F.GALVANISED,0,-.13,-2.45+4.9*i/(fine?17:6),.24,.01,.03,'kf')
  for(const [x,r,f] of [[-.07,.022,F.BLACK],[-.02,.018,F.BLACK],[.035,.024,F.GREY],[.085,.014,F.ORANGE]])k.rod(f,[x,-.105,-2.5],[x,-.105,2.5],r,6)
}

// --- a duct that comes out of the roof, runs along it and ends in a hood --------
function duct(k,fine){
  const w=.72,h=.5,y=.62
  k.crate(F.GALVANISED,.1,y,0,4.6,h,w,'lr')
  for(let i=0;i<=4;i++){
    const x=-2.2+i*1.15
    k.box(F.STEEL,x,y,0,.05,h+.07,w+.07,.004)
    if(fine)k.bolts(F.STEEL,[-1,1].flatMap(s=>[-.18,.18].map(v=>[x+.03,y+v,s*(w/2+.02)])),[1,0,0],.011)
    // Every sheet is creased crosswise so that it does not drum.
    if(i<4)for(const s of [-1,1]){
      const c=[x+.575,y,s*(w/2+.018)],q=[[-.55,-.24],[.55,-.24],[.55,.24],[-.55,.24]].map(([a,b])=>[c[0]+a,y+b,s*(w/2+.002)]),m=new Mesh()
      for(let j=0;j<4;j++){const a=q[j],b=q[(j+1)%4];m.tri(vertex(a,[(j===3)-(j===1),(j===0)-(j===2),6*s].map((v,o)=>o===2?v:-v)),vertex(b,[(j===3)-(j===1),(j===0)-(j===2),6*s].map((v,o)=>o===2?v:-v)),vertex(c,[(j===3)-(j===1),(j===0)-(j===2),6*s].map((v,o)=>o===2?v:-v)))}
      k.put(F.GALVANISED,m)
    }
  }
  for(const x of [-1.6,.7]){
    k.box(F.RUBBER,x,.05,0,.2,.1,1,.015)
    for(const z of [-.44,.44])k.beam(F.GALVANISED,[x,.1,z],[x,y+.1,z],.04,.04)
    k.beam(F.GALVANISED,[x,y-h/2-.03,-.46],[x,y-h/2-.03,.46],.04,.04)
  }
  // Down into the roof at one end.
  k.put(F.GALVANISED,extrude([[-2.2,y+h/2],[-2.75,y+h/2],[-2.98,y+.02],[-2.98,.1],[-2.3,.1],[-2.3,y-h/2],[-2.2,y-h/2]],-w/2,w/2))
  k.box(F.ROOFING,-2.64,.1,0,.95,.22,1,.02);k.box(F.STEEL,-2.64,.225,0,.8,.04,.86,.006)
  // A damper with its lever, and the hood at the far end.
  k.box(F.GREY,1.1,y,w/2+.07,.2,.24,.12,.015);k.rod(F.YELLOW,[1.1,y+.02,w/2+.14],[1.24,y+.17,w/2+.14],.012,6,true)
  k.put(F.GALVANISED,extrude([[2.4,y+h/2+.02],[3.05,y-.06],[3.05,y-.14],[3.02,y-.14],[2.4,y+h/2-.03]],-w/2-.03,w/2+.03))
  for(const s of [-1,1])k.put(F.GALVANISED,extrude([[2.4,y+h/2],[3.03,y-.08],[3.03,y-.14],[2.4,y-h/2]],s*(w/2+.02)-.006,s*(w/2+.02)+.006))
  k.crate(F.GAP,2.42,y,0,.01,h-.04,w-.04)
}

// --- cooling tower ----------------------------------------------------------------
function cooling(k,fine){
  const W=3.2,H=3.3
  for(const x of [-1.4,1.4])k.box(F.GALVANISED,x,.12,0,.2,.24,3.4,.01)
  k.box(F.TINT,0,.5,0,W+.1,.52,W+.1,.03)
  k.crate(F.GAP,0,1.35,0,W-.2,1.2,W-.2,'tb')
  k.box(F.TINT,0,2.55,0,W,1.3,W,.03)
  k.box(F.TINT,0,H-.06,0,W+.14,.12,W+.14,.02)
  for(let q=0;q<4;q++){
    const t=new (k.constructor)(fine)
    t.slats(F.CREAM,-W/2+.1,W/2-.1,.8,1.88,W/2,{pitch:.13,deep:.12,back:false})
    for(let i=0;i<=3;i++)t.box(F.TINT,-W/2+.05+(W-.1)*i/3,1.35,W/2+.0,.1,1.2,.08,.01)
    // Corrugated casing above the inlets.
    const n=fine?22:9
    for(let i=0;i<n;i++)t.crate(F.TINT,-W/2+.12+(W-.24)*(i+.5)/n,2.55,W/2+.012,(W-.24)/n*.5,1.16,.03,'k')
    t.bolts(F.STEEL,[0,1,2,3].flatMap(i=>[.62,2.0,3.1].map(y=>[-W/2+.05+(W-.1)*i/3,y,W/2+.045])),[0,0,1],.018)
    for(const [f,m] of t.bins)k.put(f,m.turned(1,q*TAU/4))
  }
  k.lathe(F.CREAM,0,H,0,[[1.38,0],[1.3,.12],[1.24,.35],[1.3,.62],[1.33,.62],[1.33,.66],[1.24,.66],[1.18,.35],[1.2,.0]],40)
  k.fan(0,H+.6,0,1.2,{rings:8,spokes:12,blades:6,drop:.24,paint:F.GREY})
  // Supply and return, a ladder and a panel.
  for(const [x,r] of [[-.7,.13],[.7,.13]]){
    k.tube(F.TINT,[[x,1.9+.3*(x>0),-W/2],[x,1.9+.3*(x>0),-W/2-.45],[x,.2,-W/2-.45],[x,.2,-W/2-1.3]],r,{n:14,bend:.2,steps:5})
    k.put(F.RUSTY,aim(lathe([[r,-.02],[r+.07,-.02],[r+.07,.02],[r,.02]],16),[x,1,-W/2-.46],[x,1.04,-W/2-.46]))
  }
  ladder(k,1.05,W/2+.2,.05,H+.9,{f:F.GALVANISED})
  k.box(F.GREY,-1.1,1.15,W/2+.14,.6,.8,.2,.02)
}

// --- small vents --------------------------------------------------------------------
function vents(k,fine){
  // A spun fan on its kerb.
  k.box(F.ROOFING,-1,.1,0,.86,.2,.86,.03);k.box(F.GALVANISED,-1,.24,0,.72,.1,.72,.01)
  k.lathe(F.ALUMINIUM,-1,.29,0,[[.24,0],[.24,.16],[.5,.13],[.53,.17],[.5,.26],[.34,.42],[.3,.44],[.28,.52],[.1,.57],[0,.575]],28)
  k.lathe(F.GAP,-1,.44,0,[[.49,-.01],[.24,-.0]],18)
  k.tube(F.GALVANISED,[[-.62,.28,0],[-.45,.28,0],[-.45,.03,0],[-.1,.03,.2]],.014,{n:6,bend:.05})
  k.box(F.GREY,-.62,.42,0,.08,.16,.12,.01)
  // Two goosenecks and three soil pipes with lead collars.
  for(const [x,z,r] of [[.15,-.3,.11],[.62,-.3,.09]]){
    k.lathe(F.GALVANISED,x,0,z,[[r+.13,0],[r+.12,.02],[r+.02,.12]],16)
    k.tube(F.GALVANISED,[[x,0,z],[x,.72,z],[x,.72,z+.3],[x,.5,z+.3]],r,{n:14,bend:.15,steps:5})
    k.put(F.GAP,face(Array.from({length:10},(_,i)=>[x+Math.cos(TAU*i/10)*r*.93,.502,z+.3+Math.sin(TAU*i/10)*r*.93]),[0,-1,0]))
  }
  for(const [x,z,h,r,cap] of [[1.1,.2,.9,.055,1],[1.35,-.1,.6,.055,0],[1.55,.25,1.15,.075,1]]){
    k.lathe(F.GREY,x,0,z,[[r+.14,0],[r+.13,.012],[r+.03,.05],[r+.012,.16]],14)
    k.lathe(F.DARK_STEEL,x,0,z,[[r,0],[r,h],[r-.012,h],[r-.012,h-.1]],12)
    if(cap)k.lathe(F.GALVANISED,x,h+.05,z,[[r*2.1,0],[r*2.05,.03],[0,.13]],14)
    if(cap)for(let i=0;i<3;i++)k.beam(F.GALVANISED,[x+Math.cos(i*2.1)*r,h-.03,z+Math.sin(i*2.1)*r],[x+Math.cos(i*2.1)*r*1.6,h+.06,z+Math.sin(i*2.1)*r*1.6],.02,.004)
  }
}

// --- radio ----------------------------------------------------------------------------
function mastHead(k,fine){
  for(const y of [-.75,.75])k.put(F.GALVANISED,lathe([[.14,-.06],[.17,-.06],[.17,.06],[.14,.06]],10).moved(0,y,0))
  for(let i=0;i<3;i++){
    const t=new (k.constructor)(fine),a=i*TAU/3
    for(const y of [-.75,.75])t.beam(F.GALVANISED,[0,y,.12],[0,y,.62],.05,.05)
    t.rod(F.GALVANISED,[0,-1.15,.62],[0,1.15,.62],.035,8,true)
    for(const x of [-.24,.24]){
      t.box(F.WHITE,x,.05,.82,.28,1.95,.13,.045)
      for(const y of [-.7,.8])t.box(F.STEEL,x*.5,y,.71,.3,.06,.1,.006)
      for(const u of [-.07,.07]){t.rod(F.STEEL,[x+u,-.93,.82],[x+u,-1.0,.82],.014,6);t.tube(F.BLACK,[[x+u,-1,.82],[x+u,-1.2,.8],[.05,-1.3,.3],[.05,-1.9,.17]],.011,{n:5,bend:.12,steps:3})}
    }
    t.box(F.GREY,0,-.35,.5,.3,.5,.16,.02)
    if(fine)for(let j=0;j<7;j++)t.crate(F.GREY,-.12+j*.04,-.35,.6,.008,.44,.05)
    for(const [f,m] of t.bins)k.put(f,m.turned(1,a))
  }
  // A drum for the link to the next roof.
  const d=[.8,0,-.6],at=t=>[d[0]*t,-1.75,d[2]*t]
  k.put(F.WHITE,aim(lathe([[0,-.16],[.3,-.16],[.33,-.12],[.33,.1],[.3,.13],[0,.15]],fine?28:14),at(.42),at(.44)))
  k.beam(F.GALVANISED,at(.1),at(.35),.07,.07)
  for(let i=0;i<4;i++)k.rod(F.BLACK,[.13+.02*i,-1.9,.1-i*.05],[.13+.02*i,-5,.1-i*.05],.011,5)
}
function dishes(k,fine){
  for(const [x,z,R,yaw] of [[-.7,0,.6,.5],[.75,.1,.42,.9]]){
    const c=[x,1.05*R/.6+.1,z],d=[Math.sin(yaw)*.72,.62,Math.cos(yaw)*.72]
    k.put(F.WHITE,aim(lathe([[0,-.13],[R*.4,-.11],[R*.75,-.04],[R,.045],[R+.012,.05],[R+.012,.03]],fine?30:14),plus(c,d,-.01),plus(c,d,.01)),
      aim(lathe([[R+.012,.03],[R*.75,-.06],[R*.4,-.13],[0,-.15]],fine?30:14),plus(c,d,-.01),plus(c,d,.01)))
    const f=[c[0]+d[0]*R*1.05,c[1]+d[1]*R*1.05-.12,c[2]+d[2]*R*1.05]
    k.beam(F.GREY,[c[0]+d[0]*.05,c[1]-R*.92,c[2]+d[2]*.2],f,.03,.03)
    k.box(F.GREY,f[0],f[1]+.02,f[2],.1,.1,.14,.03)
    k.rod(F.GALVANISED,[x,.06,z],[x,c[1]-.05,z],.04,10)
    for(const s of [-1,1]){k.box(F.CONCRETE,x+s*.36,.05,z,.38,.1,.4,.012);k.beam(F.GALVANISED,[x+s*.42,.1,z],[x,.62*R/.6,z],.03,.03)}
    k.crate(F.GALVANISED,x,.115,z,1.05,.03,.06)
    k.tube(F.BLACK,[[f[0],f[1],f[2]],[x+.05,c[1]-R*.7,z+.1],[x+.05,.15,z+.06],[x+.5,.02,z+.5]],.009,{n:5,bend:.12})
  }
  // An old comb aerial on a pole.
  k.rod(F.GALVANISED,[0,0,-.35],[0,3.1,-.35],.024,8);k.box(F.CONCRETE,0,.06,-.35,.4,.12,.4,.015)
  k.rod(F.ALUMINIUM,[-.75,2.95,-.35],[.85,2.95,-.35],.011,6)
  for(let i=0;i<9;i++)k.rod(F.ALUMINIUM,[-.72+i*.19,2.95,-.35-.42+i*.028],[-.72+i*.19,2.95,-.35+.42-i*.028],.006,4)
  if(fine)k.tube(F.BLACK,[[0,2.9,-.37],[.03,1.5,-.38],[.03,.2,-.38],[.3,.02,-.3]],.006,{n:4})
}

export const wallHeights=[1.9,2.9,5.4,7.6]
export function* plant(){
  const box=(x,y,z)=>[[0,0,0],[x,y,z]]
  yield* pair('condenser',...box(2.4,1.48,2.86),condenser,{reach:.4})
  yield* pair('condenserFan',...box(1.85,.1,1.85),condenserFan,{reach:.2})
  yield* pair('airHandler',...box(2.48,.9,1.55),handler,{reach:.35})
  for(const [i,h] of wallHeights.entries()){
    yield* pair('plantWall'+i,...box(3.6,h,.16),(k,fine)=>wall(k,fine,h,false),{reach:.25})
    yield* pair('plantDoor'+i,...box(3.6,h,.16),(k,fine)=>wall(k,fine,h,true),{reach:.25})
  }
  yield* pair('pipeRun',...box(.84,.24,5),pipes,{reach:.3})
  yield* pair('ductRun',[0,.6,0],[5.2,.6,.8],duct,{reach:.4})
  yield* pair('coolingTower',[0,1.65,0],[3.2,3.3,3.2],cooling,{reach:.5})
  yield* pair('roofVents',[0,.5,0],[3,1,1.2],vents,{reach:.3})
  yield* pair('mastHead',box(1,1,1)[0],[1.6,2.2,1.6],mastHead,{reach:.3})
  yield* pair('roofDishes',[0,.8,0],[2.6,1.6,1.4],dishes,{reach:.3})
}
