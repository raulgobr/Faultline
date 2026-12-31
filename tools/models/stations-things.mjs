import {F,TAU,Work,angle,beam,bolt,bow,curl,disc,even,flat,pipe,plate,rivets,row,slab,soft,spread,strap,tube,turned} from './stations-kit.mjs'

// What stands on a platform. The foot is at y=0; benches, posters and the window of the
// booth look towards the rails, which is -x.
const UP=[0,1,0],TRACK=[-1,0,0]

export function bench(fine){
  const w=new Work(),seat=[[-.26,.425],[-.19,.44],[-.12,.446],[-.05,.446],[.02,.44],[.09,.43]],back=[[.17,.54],[.2,.63],[.228,.72],[.252,.81]]
  const list=fine?seat:[[-.21,.436],[-.07,.446],[.06,.436]],high=fine?back:[[.185,.59],[.24,.77]],wide=fine?.056:.115
  for(const [x,y] of list)w.put(F.WOOD,slab(x-wide/2,x+wide/2,y-.013,y+.013,-1.05,1.05).map(v=>{v[6]+=x*9}))
  for(const [x,y] of high){
    const board=slab(-.012,.012,-wide/1.45,wide/1.45,-1.05,1.05).turned(2,-.3).moved(x,y,0)
    w.put(F.WOOD,board.map(v=>{v[6]+=y*9}))
  }
  for(const z of fine?[-.88,0,.88]:[-.88,.88]){
    // Cast legs: a curved foreleg, a hind leg that goes on into the back, a scroll between.
    const t=.034
    w.put(F.BLACK,strap([[-.3,0,z],[-.27,.05,z],[-.255,.14,z],[-.27,.26,z],[-.29,.36,z],[-.27,.41,z],[-.18,.424,z],[0,.424,z],[.11,.412,z]],t,.022),
      strap([[.33,0,z],[.29,.05,z],[.24,.15,z],[.16,.3,z],[.13,.41,z],[.165,.52,z],[.215,.65,z],[.262,.8,z],[.278,.87,z]],t,.022))
    if(!fine)continue
    w.put(F.BLACK,strap(curl([0,0,0],.1,1.5,18,'x',Math.PI/2,1).map(([x,y])=>[x-.03,y+.29,z]),.026,.011),strap([[-.255,.14,z],[-.1,.17,z],[.06,.18,z],[.22,.18,z]],.026,.012))
    w.put(F.BLACK,slab(-.34,-.26,0,.014,z-.03,z+.03),slab(.29,.37,0,.014,z-.03,z+.03))
    if(z)w.put(F.BLACK,strap([[-.27,.41,z],[-.29,.5,z],[-.285,.6,z],[-.23,.645,z],[-.1,.65,z],[.06,.645,z],[.21,.65,z]],t,.018),strap(curl([0,0,0],.055,1.2,12,'x',Math.PI,-1).map(([x,y])=>[x-.21,y+.57,z]),.024,.009))
    w.put(F.STEEL,rivets(list.map(([x,y])=>[x,y+.013,z]),UP,.008,6))
    w.put(F.STEEL,rivets(high.map(([x,y])=>[x-.013,y,z]),TRACK,.008,6))
  }
  if(fine)w.put(F.BLACK,pipe([0,.24,-.88],[0,.24,.88],.011,8))
  return w.parts
}

export function bin(fine){
  const w=new Work(),n=fine?20:10
  if(!fine){
    w.put(F.GREEN,turned([0,0,0],UP,[[.19,.04],[.23,.8]],n),turned([0,0,0],UP,[[.24,.8],[.25,.83],[.24,.86],[.2,.86]],n))
    w.put(F.GAP,turned([0,0,0],UP,[[.2,.84],[0,.8]],n))
    return w.parts
  }
  // A basket of flat bars round a galvanised bucket.
  w.put(F.GALVANISED,turned([0,0,0],UP,[[.165,.06],[.165,.06],[.2,.8],[.205,.81]],n))
  w.put(F.GAP,turned([0,0,0],UP,[[.198,.8],[.185,.55],[0,.53]],n))
  for(let i=0;i<22;i++)w.put(F.GREEN,strap([[.188,.035,0],[.186,.08,0],[.21,.45,0],[.226,.76,0],[.25,.83,0]],.03,.005).turned(1,TAU*i/22))
  for(const [y,r] of [[.07,.192],[.42,.214],[.74,.231]])w.put(F.GREEN,turned([0,y,0],UP,[[r,-.012],[r+.007,-.012],[r+.007,.012],[r,.012]],n))
  w.put(F.GREEN,turned([0,.84,0],UP,[[.225,0],[.236,.016],[.255,.018],[.262,0],[.252,-.014]],n))
  for(let i=0;i<3;i++){const a=TAU*i/3;w.put(F.DARK_STEEL,slab(.15,.21,0,.045,-.022,.022).turned(1,a))}
  // Somebody left a paper and a cup.
  w.put(F.WHITE,plate([[-.1,-.07],[.09,-.09],[.11,.06],[-.07,.09]],0,.012).turned(0,-1.2).moved(.03,.6,.02))
  w.put(F.CREAM,turned([-.08,.56,-.05],[.25,.95,.1],[[.028,0],[.038,.1],[.041,.104],[.036,.1],[.026,.01]],12))
  w.put(F.RED,turned([-.075,.59,-.047],[.25,.95,.1],[[.0325,0],[.037,.045]],12))
  return w.parts
}

// An advertisement in a frame: a sun over the harbour in the colours of the part.
export function poster(fine){
  const w=new Work(),face=mesh=>mesh.turned(1,-Math.PI/2)
  w.put(F.TINT,slab(-.02,.01,.04,.98,-.74,.74))
  for(const [a,b,c,d] of [[0,.055,-.78,.78],[.965,1.02,-.78,.78],[.055,.965,-.78,-.725],[.055,.965,.725,.78]])w.put(F.BLACK,slab(-.045,.02,a,b,c,d))
  const at=(m,lift)=>face(m).moved(-.02-lift,0,0),shape=(o,lift,finish)=>w.put(finish,at(plate(o,0,.0012,{back:false,rim:false}),lift))
  const n=fine?32:12,round=(x,y,r,from=0,to=TAU)=>Array.from({length:n},(_,i)=>{const a=from+(to-from)*i/(to-from<TAU?n-1:n);return [x+r*Math.cos(a),y+r*Math.sin(a)]})
  shape([[-.725,.055],[.725,.055],[.725,.3],[-.725,.3]],.0002,F.CREAM)
  shape(round(.3,.36,.24,0,Math.PI),.0004,F.YELLOW)
  shape([[-.725,.3],[.725,.3],[.725,.36],[-.725,.36]],.0008,F.BLUE)
  if(!fine)return w.parts
  // Rays, waves, a skyline, a steamer.
  for(let i=1;i<8;i++){const a=Math.PI*i/8,c=Math.cos(a),s=Math.sin(a);shape([[.3+.27*c-.008*s,.36+.27*s+.008*c],[.3+.27*c+.008*s,.36+.27*s-.008*c],[.3+.36*c+.014*s,.36+.36*s-.014*c],[.3+.36*c-.014*s,.36+.36*s+.014*c]],.0004,F.YELLOW)}
  ;[.08,.16,.11,.24,.13,.19,.09,.28,.15,.1].forEach((h,i)=>shape([[-.7+i*.062,.36],[-.645+i*.062,.36],[-.645+i*.062,.36+h],[-.7+i*.062,.36+h]],.0006,F.BLACK))
  shape([[-.09,.345],[.2,.345],[.235,.4],[-.12,.4]],.001,F.WHITE)
  shape([[-.05,.4],[.15,.4],[.14,.43],[-.04,.43]],.001,F.CREAM)
  for(const x of [0,.07])shape([[x,.43],[x+.03,.43],[x+.028,.5],[x-.002,.5]],.001,F.RED)
  for(let i=0;i<12;i++)shape(round(-.66+i*.12,.312,.028,0,Math.PI),.001,F.WHITE)
  for(const z of [-.75,0,.75])w.put(F.BRASS,rivets([[-.045,.028,z],[-.045,.992,z]],TRACK,.009,6))
  // Glass clips and the lamp over the frame.
  w.put(F.GLOSS_BLACK,tube([[-.02,1.0,0],[-.05,1.07,0],[-.13,1.09,0],[-.17,1.06,0]],.009,7),beam([-.17,1.06,-.32],[-.17,1.06,.32],Array.from({length:7},(_,i)=>{const a=Math.PI*(i/6);return [.032*Math.cos(a),.032*Math.sin(a)]})))
  w.put(F.WHITE,slab(-.198,-.142,1.055,1.059,-.31,.31))
  return w.parts
}

// The booth of the ticket clerk: panelled wood, windows on three sides, a brass grille,
// a roof with a cornice and a knob.
export function booth(fine){
  const w=new Work(),X=.56,Z=.89,sill=1.04,head=2.04
  w.put(F.BLACK,slab(-X-.02,X+.02,0,.12,-Z-.02,Z+.02,'y'))
  w.put(F.TINT,slab(-X,X,.12,sill,-Z,Z,'yY'),slab(-X,X,head,2.28,-Z,Z,'yY'))
  for(const x of [-X+.04,X-.04])for(const z of [-Z+.04,Z-.04])w.put(F.TINT,slab(x-.045,x+.045,.12,2.28,z-.045,z+.045,'yY'))
  w.put(F.WINDOW,slab(-X+.03,X-.03,sill,head,-Z+.03,Z-.03,'yY'))
  // Cornice in three steps, a low roof, the counter.
  for(const [o,a,b] of [[.03,2.24,2.29],[.07,2.29,2.33],[.05,2.33,2.36]])w.put(F.CREAM,slab(-X-o,X+o,a,b,-Z-o,Z+o))
  const top=turned([0,2.36,0],UP,[[.86,0],[.5,.13],[.07,.2]],4).turned(1,Math.PI/4)
  w.put(F.OWN,top.map(v=>{v[0]*=.98;v[2]*=1.5}))
  w.put(F.WOOD,slab(-X-.15,-X+.02,sill-.02,sill+.02,-.5,.5))
  if(!fine)return w.parts
  w.put(F.BRASS,turned([0,2.555,0],UP,[[.07,0],[.075,.02],[.03,.04],[.03,.06],[.055,.09],[.06,.115],[.04,.15],[.008,.18],[.006,.24],[0,.25]],16))
  // Raised panels with a moulding below the windows.
  const panel=(u0,u1,v0,v1,put)=>{
    const o=(k)=>[[u0+k,v0+k],[u1-k,v0+k],[u1-k,v1-k],[u0+k,v1-k]]
    put(F.CREAM,plate(o(0),0,.012,{holes:[o(.03)],back:false}))
    put(F.TINT,plate(o(.055),0,.009,{back:false}))
  }
  const front=(finish,m)=>w.put(finish,m.turned(1,-Math.PI/2).moved(-X,0,0)),rear=(finish,m)=>w.put(finish,m.turned(1,Math.PI/2).moved(X,0,0))
  for(const [a,b] of [[-.79,-.29],[-.25,.25],[.29,.79]]){panel(a,b,.2,.94,front);panel(a,b,.2,.94,rear)}
  for(const s of [-1,1])for(const [a,b] of [[-.46,-.02],[.02,.46]])panel(a,b,.2,.94,(finish,m)=>w.put(finish,m.turned(1,s>0?0:Math.PI).moved(0,0,s*Z)))
  // Sashes: a frame and bars before the dark glass on all sides.
  const bars=(along,half,out,count)=>{
    const place=(a,b,y0,y1)=>along==='z'?slab(Math.min(out*(X-.03),out*(X+.004)),Math.max(out*(X-.03),out*(X+.004)),y0,y1,a,b):slab(a,b,y0,y1,Math.min(out*(Z-.03),out*(Z+.004)),Math.max(out*(Z-.03),out*(Z+.004)))
    w.put(F.CREAM,place(-half,half,sill,sill+.045),place(-half,half,head-.045,head),place(-half,half,1.72,1.745))
    for(let i=0;i<=count;i++){const u=-half+2*half*i/count;w.put(F.CREAM,place(u-.014,u+.014,sill+.04,head-.04))}
  }
  bars('z',Z-.085,-1,4);bars('z',Z-.085,1,4);bars('x',X-.085,-1,2);bars('x',X-.085,1,2)
  // The ticket window: an arch of brass, bars behind it, a worn dish in the counter.
  w.put(F.BRASS,strap([[-X-.02,1.08,-.24],[-X-.02,1.42,-.24],...bow([-X-.02,1.42,0],.24,Math.PI,0,14,'z'),[-X-.02,1.08,.24]],.03,.016,[1,0,0]))
  for(let i=1;i<8;i++){
    const z=-.24+i*.06,h=1.42+Math.sqrt(Math.max(0,.0576-z*z))
    w.put(F.BRASS,pipe([-X-.018,i>2&&i<6?1.24:1.07,z],[-X-.018,h,z],.006,6))
  }
  w.put(F.BRASS,pipe([-X-.018,1.24,-.12],[-X-.018,1.24,.12],.007,6),pipe([-X-.018,1.42,-.24],[-X-.018,1.42,.24],.006,6))
  w.put(F.STEEL,turned([-X-.07,sill+.021,0],UP,[[.085,0],[.08,.004],[.06,-.002],[0,-.006]],20))
  for(const z of [-.42,.42])w.put(F.BLACK,strap([[-X-.13,sill-.025,z],[-X-.09,sill-.08,z],[-X-.02,sill-.22,z],[-X,sill-.24,z]],.035,.014))
  // Tariff in a frame, a lamp over the window, the door knob behind.
  w.put(F.WHITE,slab(-X-.012,-X-.004,1.3,1.62,.38,.62));w.put(F.BLACK,...[0,1,2,3,4,5].map(i=>slab(-X-.0135,-X-.012,1.34+i*.043,1.348+i*.043,.41,.52+(i*7%4)*.02)))
  w.put(F.GLOSS_BLACK,tube([[-X-.02,2.18,0],[-X-.12,2.24,0],[-X-.22,2.22,0],[-X-.25,2.16,0]],.011,8))
  w.put(F.GREEN,turned([-X-.25,2.08,0],UP,[[.1,0],[.085,.03],[.035,.06],[.03,.09]],18));w.put(F.LAMP,turned([-X-.25,2.07,0],[0,-1,0],[[.05,-.02],[.045,.01],[0,.03]],14))
  w.put(F.BRASS,turned([X+.004,1.0,.6],[1,0,0],[[.028,0],[.028,.006],[.012,.012],[.012,.04],[.03,.05],[.03,.07],[0,.08]],14))
  return w.parts
}

// A turnstile of cast iron: its three arms reach over the way to the right.
export function gate(fine){
  const w=new Work(),n=fine?18:8
  w.put(F.OWN,slab(-.13,.13,.05,.9,-.15,.15,'yY'));w.put(F.DARK_STEEL,slab(-.15,.15,0,.05,-.17,.17,'y'))
  w.put(F.STEEL,plate(soft(.29,.33,.05),0,.028).turned(0,-Math.PI/2).moved(0,.9,0))
  const hub=[.13,.78,0],out=[.94,.34,0]
  w.put(F.STEEL,turned(hub,out,[[.075,-.02],[.075,.03],[.05,.05],[0,.056]],n))
  for(let i=0;i<3;i++){
    const a=TAU*i/3+.35,dir=[.5,-.24+Math.sin(a)*.2,Math.cos(a)*.2],l=Math.hypot(...dir),d=dir.map(x=>x/l)
    const from=[.17,.795,0],to=i?[.17+.12+d[0]*.02,.795-.14*(i===1?1:-1)*0-.32,(i===1?1:-1)*.3]:[.62,.79,0]
    w.put(F.STEEL,pipe(from,to,.017,fine?10:5,true))
    if(fine)w.put(F.RUBBER,turned(to,[to[0]-from[0],to[1]-from[1],to[2]-from[2]].map((x,_,v)=>x/Math.hypot(...v)),[[.019,-.03],[.022,-.02],[.022,0],[.012,.01],[0,.012]],10))
  }
  if(!fine)return w.parts
  for(const s of [-1,1]){
    w.put(F.CREAM,plate(soft(.2,.5,.03),0,.006,{holes:[soft(.17,.47,.02)],back:false}).turned(1,s>0?0:Math.PI).moved(0,.42,s*.15))
    w.put(F.BRASS,rivets([[-.1,.12,s*.15],[.1,.12,s*.15],[-.1,.84,s*.15],[.1,.84,s*.15]],[0,0,s],.009))
  }
  // Coin slot in a brass plate, the little window with the counter.
  w.put(F.BRASS,plate(soft(.09,.12,.02),0,.007).turned(0,-Math.PI/2).moved(-.05,.928,.04),turned([-.05,.935,.045],UP,[[.026,0],[.026,.012],[.02,.018],[.02,.004]],14))
  w.put(F.GAP,slab(-.066,-.034,.936,.937,.043,.047));w.put(F.WINDOW,slab(.03,.1,.928,.931,-.02,.07));w.put(F.DARK_STEEL,...[-.13,.13].flatMap(x=>[-.15,.15].map(z=>bolt([x,.05,z],UP,.012))))
  return w.parts
}

// The laced leg below the landing: two channels with a lattice between them.
export function leg(fine){
  const w=new Work(),top=7.76,n=fine?18:7,Z=.36
  for(const s of [-1,1]){
    w.put(F.OWN,slab(-.09,.09,.02,top,s*Z-.012,s*Z+.012,'yY'))
    for(const x of [-1,1])w.put(F.OWN,slab(x*.084-.006,x*.084+.006,.02,top,s>0?Z-.07:-Z,s>0?Z:.07-Z,'yY'))
    if(fine)w.put(F.OWN,row([0,.4,s*(Z+.012)],[0,top-.2,s*(Z+.012)],24,[0,0,s],.011,5))
  }
  const step=(top-.5)/n
  for(const x of fine?[-1,1]:[0])for(let i=0;i<n;i++){
    const a=.35+i*step,b=a+step,k=i%2?1:-1
    w.put(F.OWN,flat([x*.092,a,k*(Z-.035)],[x*.092,b,-k*(Z-.035)],.05,.008,{up:[1,0,0],caps:false}))
    if(fine)w.put(F.OWN,rivets([[x*.097,b,-k*(Z-.035)]],[x,0,0],.014))
  }
  w.put(F.OWN,slab(-.12,.12,0,.02,-Z-.06,Z+.06),slab(-.1,.1,.02,.34,-Z-.013,Z+.013,'yY'),slab(-.1,.1,top-.3,top,-Z-.013,Z+.013))
  w.put(F.CONCRETE,slab(-.17,.17,-.02,.004,-Z-.12,Z+.12))
  if(fine){
    for(const x of [-.105,.105])for(const z of [-Z-.04,Z+.04])w.put(F.DARK_STEEL,bolt([x,.02,z],UP,.015))
    for(const x of [-1,1])w.put(F.OWN,rivets(spread(-.3,.3,5).flatMap(z=>[[x*.1,.09,z],[x*.1,.28,z],[x*.1,top-.24,z],[x*.1,top-.06,z]]),[x,0,0],.013))
  }
  return w.parts
}
