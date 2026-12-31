import {EAVES as E,LAMPS,ROOF} from '../../src/game/station-shapes.js'
import {PLATFORM as P} from '../../src/game/viaduct-route.js'
import {F,Mesh,TAU,Work,angle,beam,bolt,bow,curl,even,flat,iron,pipe,plate,ring,rivets,row,slab,spread,strap,tee,tube,turned} from './stations-kit.mjs'
import {vertex} from '../../src/game/automotive-mesh.js'

// The roof over a platform: every five metres an iron column with a capital and
// curled brackets, a lattice girder from column to column, rafters under a corrugated
// roof, a cut timber valance towards the train and a gutter behind.
const H=ROOF/2,POST=4.4,UP=[0,1,0]
const FRONT=1.94,REAR=5.2,HIGH=E+.24,LOW=E+.03
// Underside of the roof: it falls away from the train, so that nobody gets wet.
const under=x=>HIGH+(LOW-HIGH)*(x-FRONT)/(REAR-FRONT)

// A shaft with twelve flutes, thinner at the top.
function flutes(p,y0,y1,r0,r1,n=12){
  const mesh=new Mesh(),m=n*4,at=(i,y,r)=>{
    const a=TAU*i/m,k=i%4,d=k===2?.84:k?.89:1,c=Math.cos(a),s=Math.sin(a),lean=k===1?.55:k===3?-.55:0
    const nx=c-s*-lean,nz=s+c*-lean,l=Math.hypot(nx,nz)
    return vertex([p[0]+c*r*d,y,p[1]+s*r*d],[nx/l,0,nz/l],i/m,y)
  }
  for(let i=0;i<m;i++)mesh.quad(at(i,y0,r0),at(i+1,y0,r0),at(i+1,y1,r1),at(i,y1,r1))
  return mesh
}
function column(w,fine){
  const at=[POST,P,0]
  if(!fine){
    w.put(F.OWN,turned(at,UP,[[.15,0],[.15,.1],[.1,.12],[.1,.95],[.12,.97],[.12,1.03],[.082,1.06],[.07,2.55],[.1,2.6],[.15,2.78]],8),slab(POST-.16,POST+.16,P+2.78,P+2.84,-.16,.16))
    return
  }
  w.put(F.OWN,slab(POST-.18,POST+.18,P,P+.05,-.18,.18,'y'),turned(at,UP,[[.165,.05],[.165,.09],[.15,.11],[.158,.13],[.158,.15],[.128,.18],[.112,.2],[.108,.24]],16))
  for(const x of [-.145,.145])for(const z of [-.145,.145])w.put(F.DARK_STEEL,bolt([POST+x,P+.05,z],UP,.017))
  // Lower drum with panels, a ring, the fluted shaft, another ring.
  w.put(F.OWN,turned(at,UP,[[.108,.24],[.104,.88],[.104,.88],[.122,.9],[.128,.925],[.122,.95],[.108,.97],[.114,.99],[.114,1.01],[.09,1.03]],16))
  for(let i=0;i<8;i++){
    const a=TAU*(i+.5)/8,panel=plate([[-.026,.3],[.026,.3],[.026,.78],[0,.83],[-.026,.78]],.1,.112,{back:false})
    w.put(F.OWN,panel.turned(1,a).moved(POST,P,0))
  }
  w.put(F.OWN,flutes([POST,0],P+1.03,P+2.36,.09,.074),turned(at,UP,[[.076,2.36],[.09,2.375],[.094,2.39],[.09,2.405],[.074,2.42],[.074,2.46],[.08,2.52],[.1,2.62],[.135,2.7],[.15,2.73],[.15,2.75]],16))
  // The capital: eight leaves that roll outward below a square slab.
  for(let i=0;i<8;i++){
    const a=TAU*i/8,big=i%2===0,h=big?.27:.2,r=big?.165:.14
    const leaf=strap([[.078,2.44,0],[.09,2.44+h*.45,0],[.112,2.44+h*.78,0],[r-.012,2.44+h*.97,0],[r,2.44+h,0],[r+.004,2.44+h*.93,0]],big?.066:.05,.008)
    w.put(F.OWN,leaf.turned(1,a).moved(POST,P,0))
  }
  w.put(F.OWN,slab(POST-.16,POST+.16,P+2.75,P+2.785,-.16,.16),slab(POST-.18,POST+.18,P+2.785,P+2.83,-.18,.18),
    slab(POST-.055,POST+.055,P+2.83,E-.02,-.055,.055,'yY'))
}
// A bracket that carries the roof: a curved bar from the column, with a ring and a
// scroll in the corner. `reach` metres along x or z, `way` 1 or -1.
function bracket(w,plane,way,reach,top,fine){
  const y0=P+2.02,n=fine?8:5,rise=top-y0,point=(along,y)=>plane==='x'?[POST+way*along,y,0]:[POST,y,way*along]
  const across=plane==='x'?[0,0,1]:[1,0,0]
  const arch=Array.from({length:n+1},(_,i)=>{
    const a=Math.PI/2*i/n
    return point(.075+(reach-.075)*(1-Math.cos(a)),y0+rise*Math.sin(a))
  })
  w.put(F.OWN,strap(arch,.055,.022,across))
  const cx=.075+Math.min(reach,rise)*.27,cy=top-Math.min(reach,rise)*.27,r=Math.min(reach,rise)*.2
  const loop=Array.from({length:(fine?13:8)+1},(_,i)=>{const a=TAU*i/(fine?13:8);return point(cx+r*Math.cos(a),cy+r*Math.sin(a))})
  w.put(F.OWN,strap(loop,.045,.018,across))
  if(!fine)return
  const inner=curl([0,0,0],r*.78,1.6,14).map(([x,y])=>point(cx+x,cy+y))
  w.put(F.OWN,strap(inner,.03,.012,across),turned(point(cx,cy),across,[[.03,-.02],[.03,.018],[0,.026]],8),
    turned(point(cx,cy),across.map(x=>-x),[[.03,-.02],[.03,.018],[0,.026]],8))
  // The small scroll where the bar leaves the column.
  const foot=curl([0,0,0],.075,1.1,9,'x',Math.PI/2,-1).map(([x,y])=>point(.15+x,y0+.02+y))
  w.put(F.OWN,strap(foot,.04,.012,across))
  const out=across,mid=arch[Math.round(n*.45)]
  w.put(F.OWN,rivets([arch[1],mid,arch[n-1]].map(p=>p.map((v,k)=>v+out[k]*.0275)),out,.012),
    rivets([arch[1],mid,arch[n-1]].map(p=>p.map((v,k)=>v-out[k]*.0275)),out.map(x=>-x),.012))
}
function lattice(w,fine){
  const top=E+.02,low=E-.36,n=fine?12:8,out=[1,0,0]
  for(const y of [top,low]){
    const s=y===top?-1:1
    if(fine)for(const side of [-1,1])w.put(F.OWN,beam([POST+side*.008,y,-H],[POST+side*.008,y,H],side*s>0?[[0,0],[.06,0],[.06,.008],[.008,.008],[.008,.06],[0,.06]].map(([x,v])=>[x*-side,v*s]):[[0,0],[.06,0],[.06,.008],[.008,.008],[.008,.06],[0,.06]].map(([x,v])=>[x*-side,v*s]),{caps:false}))
    else w.put(F.OWN,slab(POST-.06,POST+.06,y-.012,y+.012,-H,H,'zZ'),slab(POST-.012,POST+.012,Math.min(y,y+s*.06),Math.max(y,y+s*.06),-H,H,'zZ'))
  }
  const step=ROOF/n
  for(let i=0;i<n;i++){
    const a=-H+i*step,b=a+step
    w.put(F.OWN,flat([POST-.006,low+.02,a],[POST-.006,top-.02,b],.01,.038,{up:UP,caps:false}),flat([POST+.006,top-.02,a],[POST+.006,low+.02,b],.01,.038,{up:UP,caps:false}))
    if(!fine)continue
    const mid=(a+b)/2,y=(top+low)/2
    w.put(F.OWN,rivets([[POST+.012,y,mid],[POST+.012,top-.03,a+.03],[POST+.012,low+.03,a+.03]],out,.013),
      rivets([[POST-.012,y,mid],[POST-.012,top-.03,a+.03],[POST-.012,low+.03,a+.03]],[-1,0,0],.013))
  }
}
function rafters(w,fine){
  for(const z of [-ROOF/3,0,ROOF/3]){
    const main=!z,h=main?.15:.1,a=[FRONT+.03,under(FRONT+.03)-h/2-.05,z],b=[REAR-.02,under(REAR-.02)-h/2-.05,z]
    w.put(F.OWN,beam(a,b,fine?(main?iron(.09,h,.012):tee(.08,h,.01)):[[-.03,-h/2],[.03,-h/2],[.03,h/2],[-.03,h/2]]))
    if(!fine)continue
    const n=main?14:8
    if(main)for(const s of [-1,1])w.put(F.OWN,row([a[0]+.1,a[1],z+s*.006],[b[0]-.1,b[1],z+s*.006],n,[0,0,s],.012))
    // Cleats that hold the purlins.
    for(const x of [2.15,2.95,3.75,4.9])w.put(F.OWN,slab(x+.02,x+.028,under(x)-.1,under(x)-.004,z-.03,z+.03),rivets([[x+.028,under(x)-.03,z],[x+.028,under(x)-.075,z]],[1,0,0],.009,5))
  }
  for(const x of [2.15,2.95,3.75,4.9]){
    const y=under(x)-.048
    w.put(F.OWN,fine?angle([x,y,-H],[x,y,H],.045,.007,{caps:false}):slab(x-.022,x+.022,y,y+.044,-H,H,'zZ'))
  }
}
// Boards cut to a point hang from the front edge, below a moulding.
function valance(w,fine){
  const n=32,wide=ROOF/n,top=HIGH+.02,x0=FRONT-.034,x1=FRONT-.012
  w.put(F.CREAM,slab(x0-.02,x1+.012,top-.03,top+.035,-H,H,'zZ'),slab(x0-.012,x1+.006,top-.1,top-.082,-H,H,'zZ'))
  w.put(F.OWN,slab(x1,x1+.03,top-.12,top+.01,-H,H,'zZ'))
  for(let i=0;i<n;i++){
    const z=-H+i*wide,long=i%2?.29:.235,g=fine?.004:.003
    const outline=i%2?[[g,-.08],[wide-g,-.08],[wide-g,-long+.05],[wide/2,-long],[g,-long+.05]]
      :[[g,-.08],[wide-g,-.08],[wide-g,-long+.02],[wide*.72,-long+.004],[wide/2,-long],[wide*.28,-long+.004],[g,-long+.02]]
    const hole=fine&&i%2?[Array.from({length:6},(_,k)=>[wide/2+.022*Math.cos(TAU*k/6),-long+.082+.022*Math.sin(TAU*k/6)])]:[]
    const board=plate(fine?outline:outline.filter((_,k)=>i%2||k!==3&&k!==5),0,x1-x0,{holes:hole,rim:fine})
    // The page is y-z here: across becomes z, its front looks at the train.
    w.put(F.CREAM,board.turned(1,-Math.PI/2).moved(x1,top,z))
  }
  if(fine)w.put(F.DARK_STEEL,row([x0-.0005,top-.115,-H],[x0-.0005,top-.115,H],n,[-1,0,0],.006,5))
}
function gutter(w,fine){
  const x=REAR+.035,y=LOW-.035,n=fine?8:4,r=.062
  const bowl=Array.from({length:n+1},(_,i)=>{const a=Math.PI+Math.PI*i/n;return [r*Math.cos(a),r*Math.sin(a)]})
  const hull=[...bowl,...bowl.slice().reverse().map(([a,b])=>[a*.9,b*.9])].map(([a,b])=>[a,b])
  w.put(F.GALVANISED,beam([x,y,-H],[x,y,H],hull,{caps:false,smooth:false}))
  if(!fine){
    w.put(F.GALVANISED,tube([[x,y-r,.22],[x,y-.32,.22],[5.13,y-.5,.22],[5.13,P+.02,.22]],.04,5))
    return
  }
  w.put(F.GALVANISED,pipe([x-r,y+.002,-H],[x-r,y+.002,H],.008,6),pipe([x+r,y+.002,-H],[x+r,y+.002,H],.008,6))
  for(const z of even(ROOF,5))w.put(F.DARK_STEEL,strap(bow([x,y,z],r+.006,-Math.PI,0,4),.022,.005),slab(x-r-.07,x-r,y-.002,y+.004,z-.011,z+.011))
  // The funnel, the swan neck and the pipe that takes the water down behind the screen.
  w.put(F.GALVANISED,turned([x,y-r+.012,.22],[0,-1,0],[[.056,0],[.056,.02],[.05,.03],[.042,.075],[.042,.1]],14),
    tube([[x,y-r-.05,.22],[x,y-r-.13,.22],[x-.012,y-r-.19,.22],[5.142,y-r-.36,.22],[5.13,y-r-.43,.22],[5.13,P-.55,.22]],.04,12))
  for(const [h,s] of [[2.55,1],[1.35,1],[.2,1]]){
    w.put(F.GALVANISED,turned([5.13,P+h-.03,.22],UP,[[.041,0],[.048,.004],[.048,.05],[.041,.058]],12))
    w.put(F.DARK_STEEL,slab(5.05,5.13,P+h-.06,P+h-.045,.2,.24),rivets([[5.172*s,P+h-.052,.22]],[1,0,0],.007,5))
  }
}
// Conduit along the lattice, a box where it branches, enamel lamps on their stems.
function lamps(w,fine){
  for(const [x,z] of LAMPS){
    const y=E-.3
    w.put(F.GLOSS_BLACK,pipe([x,under(x)-.05,z],[x,y+.12,z],.011,fine?8:4))
    const shade=[[.03,.13],[.034,.075],[.05,.06],[.11,.045],[.19,.004],[.2,-.012]]
    w.put(F.GREEN,turned([x,y,z],UP,fine?shade:shade.filter((_,i)=>i%2),fine?18:10))
    w.put(F.WHITE,turned([x,y-.004,z],UP,shade.slice(2).reverse().map(([r,h])=>[r*.985,h]),fine?18:10))
    if(!fine)continue
    w.put(F.GLOSS_BLACK,turned([x,y+.12,z],UP,[[.03,0],[.03,.03],[.018,.045],[.012,.05]],12),turned([x,under(x)-.075,z],UP,[[.012,0],[.04,.012],[.045,.03]],12))
    w.put(F.WHITE,turned([x,y+.01,z],[0,-1,0],[[.034,-.03],[.034,.02],[.026,.028]],12))
    w.put(F.DARK_STEEL,tube([[x,under(x)-.06,z],[x+.4,under(x+.4)-.055,z],[POST-.05,under(POST)-.05,z],[POST-.05,E-.02,z]],.008,5))
  }
  if(!fine)return
  w.put(F.DARK_STEEL,pipe([POST-.07,E-.02,-H],[POST-.07,E-.02,H],.013,6),pipe([POST-.07,E-.052,-H],[POST-.07,E-.052,H],.009,6))
  for(const z of [-1.25,1.25])w.put(F.GREY,slab(POST-.11,POST-.045,E-.09,E+.02,z-.055,z+.055),rivets([[POST-.11,E-.075,z-.04],[POST-.11,E-.075,z+.04],[POST-.11,E+.005,z-.04],[POST-.11,E+.005,z+.04]],[-1,0,0],.005,5))
  // A loudspeaker looks down at whoever waits.
  const horn=turned([0,0,0],[-.8,-.6,0],[[.028,-.09],[.034,-.02],[.034,-.02],[.03,0],[.045,.05],[.085,.1],[.13,.125],[.132,.13]],16).moved(POST-.12,P+2.42,.0)
  w.put(F.GREY,horn,slab(POST-.12,POST-.05,P+2.41,P+2.43,-.02,.02))
  w.put(F.GAP,turned([POST-.12-.8*.05,P+2.42-.6*.05,0],[-.8,-.6,0],[[.115,.066],[.07,.03],[.03,-.005],[0,-.01]],16))
}
export function canopy(fine){
  const w=new Work()
  column(w,fine)
  bracket(w,'x',-1,1.35,E-.03,fine)
  bracket(w,'x',1,.62,E-.1,fine)
  for(const way of [-1,1])bracket(w,'z',way,.95,E-.37,fine)
  lattice(w,fine)
  rafters(w,fine)
  valance(w,fine)
  gutter(w,fine)
  lamps(w,fine)
  return w.parts
}

// Corrugated sheets, lapped every other metre, with a cap at the front.
export function roof(fine){
  const w=new Work(),mesh=new Mesh(),waves=50,per=fine?4:2,n=waves*per,deep=.013,thick=.004
  const at=(x,i,side)=>{
    const z=-H+ROOF*i/n,a=TAU*i/per,h=deep*Math.cos(a),slope=-deep*Math.sin(a)*TAU*waves/ROOF,l=Math.hypot(slope,1)
    return vertex([x,under(x)+.02+h+(side>0?thick:-thick),z],[0,side/l,-slope*side/l],x,z)
  }
  // The middle of a zigzag has no slope of its own, so from afar the sheet gets it from its sides.
  const cuts=fine?[FRONT-.05,3.56,3.575,REAR+.03]:[FRONT-.05,REAR+.03]
  for(let k=0;k<cuts.length-1;k++)for(let i=0;i<n;i++)for(const side of [1,-1]){
    const lap=fine&&k===0&&side>0?.006:0,lift=v=>{v[1]+=lap;return v}
    mesh.quad(lift(at(cuts[k],i,side)),lift(at(cuts[k],i+1,side)),lift(at(cuts[k+1],i+1,side)),lift(at(cuts[k+1],i,side)))
  }
  w.put(F.OWN,mesh)
  if(!fine)return w.parts
  for(const x of [2.15,2.95,3.55,3.75,4.9])w.put(F.GALVANISED,rivets(even(ROOF,12).map(z=>[x,under(x)+.039,z]),UP,.012,5))
  w.put(F.OWN,slab(FRONT-.06,FRONT+.11,HIGH+.036,HIGH+.042,-H,H,'zZ'),slab(FRONT-.062,FRONT-.056,HIGH-.02,HIGH+.042,-H,H,'zZ'))
  return w.parts
}

// Name board: enamel in an iron frame, hung from the roof on two rods.
export function board(fine){
  const w=new Work(),x=3.6,y0=10.11,y1=10.73,half=2
  w.put(F.TINT,slab(x-.03,x+.03,y0+.03,y1-.03,.03-half,half-.03,'yYzZ'))
  for(const [a,b,c,d] of [[y0,y0+.04,-half,half],[y1-.04,y1,-half,half],[y0,y1,-half,.04-half],[y0,y1,half-.04,half]])w.put(F.BLACK,slab(x-.045,x+.045,a,b,c,d))
  for(const z of [-1.5,1.5]){
    w.put(F.BLACK,pipe([x,y1,z],[x,under(x)-.05,z],.011,fine?8:4))
    if(!fine)continue
    w.put(F.BLACK,turned([x,y1,z],UP,[[.03,0],[.03,.016],[.014,.03],[.014,.07]],10),turned([x,y1+.17,z],UP,[[.011,0],[.019,.01],[.019,.075],[.011,.085]],6),slab(x-.05,x+.05,under(x)-.06,under(x)-.05,z-.04,z+.04))
  }
  if(!fine)return w.parts
  for(const s of [-1,1]){
    // A cream line inside the frame, screws in the corners.
    for(const [a,b,c,d] of [[y0+.062,y0+.072,.07-half,half-.07],[y1-.072,y1-.062,.07-half,half-.07],[y0+.072,y1-.072,.07-half,.08-half],[y0+.072,y1-.072,half-.08,half-.07]])
      w.put(F.CREAM,slab(Math.min(x+s*.029,x+s*.0315),Math.max(x+s*.029,x+s*.0315),a,b,c,d))
    w.put(F.BRASS,rivets([-1.98,-1.2,-.4,.4,1.2,1.98].flatMap(z=>[[x+s*.045,y0+.02,z],[x+s*.045,y1-.02,z]]),[s,0,0],.009,6))
  }
  // The top of the frame ends in small knobs.
  for(const z of [-half+.02,half-.02])w.put(F.BRASS,turned([x,y1,z],UP,[[.02,0],[.02,.008],[.012,.016],[.026,.036],[.026,.052],[.012,.07],[0,.076]],10))
  return w.parts
}

// The clock over the middle of the platform, with a face on either side.
export function clock(fine){
  const w=new Work(),c=[3.5,10.5,0],r=.27,n=fine?36:14,x=3.5
  w.put(F.BLACK,turned([c[0],c[1],-.09],[0,0,1],[[r+.012,0],[r+.03,.012],[r+.03,.168],[r+.012,.18]],n))
  w.put(F.BLACK,pipe([x,c[1]+r,0],[x,under(x)-.05,0],.016,fine?10:4))
  for(const s of [-1,1]){
    w.put(F.WHITE,turned([...c.slice(0,2),s*.08],[0,0,s],[[r+.01,0],[0,0]],n))
    w.put(F.BRASS,turned([...c.slice(0,2),s*.08],[0,0,s],[[r-.004,.002],[r+.002,.012],[r+.012,.01]],n))
    const hand=(turn,long,wide,z)=>{
      const o=plate([[-wide,-long*.2],[wide,-long*.2],[wide*.55,long],[-wide*.55,long]],0,.003,{back:false})
      w.put(F.BLACK,o.turned(2,-turn).turned(1,s>0?0:Math.PI).moved(c[0],c[1],s*(.082+z)))
    }
    hand(TAU*(10+8/60)/12,.13,.011,.004);hand(TAU*8/60,.2,.008,.008)
    for(let i=0;i<(fine?60:12);i++){
      const big=fine?i%5===0:true,a=TAU*i/(fine?60:12),mark=plate([[-(big?.007:.0025),big?.195:.222],[big?.007:.0025,big?.195:.222],[big?.007:.0025,.242],[-(big?.007:.0025),.242]],0,.001,{back:false,rim:false})
      w.put(F.BLACK,mark.turned(2,a).turned(1,s>0?0:Math.PI).moved(c[0],c[1],s*.082))
    }
    if(fine)w.put(F.BRASS,turned([...c.slice(0,2),s*.09],[0,0,s],[[.014,0],[.012,.006],[0,.008]],10))
  }
  if(!fine)return w.parts
  // Iron curls on both sides of the stem, a knob below.
  for(const s of [-1,1]){
    w.put(F.BLACK,strap(curl([0,0,0],.11,1.4,20,'x',s>0?Math.PI:0,-s).map(([a,b])=>[x+s*.13+a,c[1]+r+.14+b,0]),.022,.008))
    w.put(F.BLACK,strap([[x+s*.02,c[1]+r+.32,0],[x+s*.12,c[1]+r+.26,0],[x+s*.24,c[1]+r+.12,0],[x+s*.26,c[1]+r-.06,0]],.022,.008))
  }
  w.put(F.BLACK,turned([x,c[1]-r-.02,0],[0,-1,0],[[.05,0],[.05,.012],[.02,.03],[.032,.055],[.032,.07],[.014,.09],[0,.1]],12),turned([x,c[1]+r+.02,0],UP,[[.05,0],[.05,.014],[.024,.04],[.024,.06]],12))
  return w.parts
}
