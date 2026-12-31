import {FINISH as F} from '../../src/game/finishes.js'
import {Bay,cap,halfOf,louvres,shifted,W,HALF,FRONT} from './curtain-kit.mjs'

// The towers whose glass stands back: precast concrete frames, clad piers and
// black steel. Openings as GRID, PIERS and STEEL in facade-layout.js.

// Folded sheet in a recess, with rivets along its edges.
function cassette(bay,[x0,x1,y0,y1],z,{fold=.03,lift=.022,rivets=0,kind='panel'}={}){
  bay.ring(kind,[x0,x1,y0,y1],[[0,z-.03],[.008,z-.03],[.008,z+lift-.006],[.014,z+lift],[fold+.008,z+lift],[fold+.016,z+lift-.01],[fold+.02,z+lift-.01]])
  bay.sheet(kind,[x0+fold+.02,x1-fold-.02,y0+fold+.02,y1-fold-.02],z+lift-.01,.09)
  for(let i=0;i<rivets;i++)for(const y of [y0+.022,y1-.022])
    bay.stud(F.STEEL,x0+.06+(x1-x0-.12)*i/(rivets-1),y,z+lift,.006,.003,5)
}
// The slots a cooling unit under the window breathes through.
function intake(bay,[x0,x1,y0,y1],z,n){
  bay.ring('trim',[x0,x1,y0,y1],[[0,z],[0,z+.012],[.014,z+.012],[.014,z-.03]])
  bay.sheet(F.GAP,[x0+.012,x1-.012,y0+.012,y1-.012],z-.03,0)
  for(let i=0;i<n;i++){
    const y=y0+.02+(y1-y0-.036)*i/n
    bay.bar('trim','x',x0+.013,x1-.013,[[y,z+.002],[y+.005,z+.006],[y+.022,z-.022]])
  }
}
// A metal window: frame, middle bars, gaskets and glass, on a sloping sill.
export function window_(bay,[x0,x1,y0,y1],z,{frame=.05,panes=1,mid=.03,rail=0,open=-1,sill=.1,handle=true}={}){
  const f=frame,deep=.045
  bay.ring('trim',[x0,x1,y0,y1],[[0,z-.01],[0,z+deep-.005],[.005,z+deep],[f-.012,z+deep],[f-.006,z+deep-.006],[f-.006,z+deep-.018],[f,z+deep-.018],[f,z]])
  const wide=(x1-x0-2*f-(panes-1)*2*mid)/panes
  for(let i=0;i<panes;i++){
    const a=x0+f+i*(wide+2*mid),b=a+wide
    if(i)bay.bar('trim','y',y0+f-.004,y1-f+.004,cap(mid,z,z+deep-.008,.005,a-mid))
    const parts=rail?[[y0+f,rail-.022],[rail+.022,y1-f]]:[[y0+f,y1-f]]
    if(rail)bay.bar('trim','x',a,b,[[rail-.022,z],[rail-.022,z+deep-.014],[rail-.017,z+deep-.009],[rail+.017,z+deep-.009],[rail+.022,z+deep-.014],[rail+.022,z]])
    parts.forEach(([c,d],k)=>{
      if(open!==i||k){bay.glazing('glass',[a,b,c,d],z+.006,{bead:.009,seal:.013});return}
      sash(bay,[a,b,c,d],z,.17)
    })
  }
  if(!sill)return
  // Flashing with a turned-down nose and stop ends.
  const nose=z+sill
  bay.bar(F.ALUMINIUM,'x',x0+.004,x1-.004,[[y0-.06,nose-.004],[y0-.06,nose+.004],[y0-.022,nose+.004],[y0-.016,nose-.002],[y0+.006,z+deep-.01]])
  for(const x of [x0+.004,x1-.01])bay.box(F.ALUMINIUM,[x,x+.006],[y0-.02,y0+.02],[z+deep-.01,nose+.002])
}
// A bottom-hung or top-hung sash that stands open, with its stay and handle.
export function sash(bay,[a,b,c,d],z,angle){
  bay.sheet('glass',[a,b,c,d],z-.03,0)
  bay.ring('trim',[a,b,c,d],[[0,z+.02],[.004,z+.02],[.004,z-.03]])
  bay.hinged(d-.008,z+.02,angle,s=>{
    const y=z+.02
    s.ring('trim',[a+.006,b-.006,c+.006,d-.008],[[0,y-.02],[0,y+.013],[.005,y+.018],[.034,y+.018],[.038,y+.014],[.038,y+.004]])
    s.glazing('glass',[a+.044,b-.044,c+.044,d-.046],y+.004,{bead:.009,seal:.012})
    s.put(F.DARK_STEEL,[[a+.006,c+.006,y-.02],[b-.006,c+.006,y-.02],[b-.006,d-.008,y-.02],[a+.006,d-.008,y-.02]],[0,0,-1])
    s.box(F.ALUMINIUM,[(a+b)/2-.05,(a+b)/2+.05],[c+.012,c+.028],[y-.045,y-.02],{skip:'f'})
  })
  const high=d-c-.014
  for(const x of [a+.014,b-.014])
    bay.rod(F.STEEL,[x,d-high*.8,z-.01],[x,d-high*.7*Math.cos(angle),z+.02+high*.7*Math.sin(angle)-.02],.0045,4)
}

// ---- Precast concrete frames, two deep windows in a bay -------------------
export const GRID_NOSE=FRONT+.09
export function gridBay({pier,sill,kind='a'}){
  const bay=new Bay(),front=GRID_NOSE,glass=FRONT-.3,HEAD=3.3,JOINT=3.6
  bay.shell(FRONT-.02)
  for(const s of [-1,1]){
    const x0=s<0?-HALF:0,x1=s<0?0:HALF,rect=[x0+pier,x1-pier,sill,HEAD]
    // The face around the opening, in strips so that the shade has corners.
    const xs=[x0,x0+.007,x0+pier-.05,x1-pier+.05,x1-.007,x1],ys=[0,sill-.05,HEAD+.05,JOINT-.007,JOINT+.007,4]
    for(let i=0;i<5;i++)for(let j=0;j<5;j++){
      if(i===2&&j===1)continue
      const gap=(s<0?i===4:i===0)||(s<0?i===0:i===4)||j===3
      const z=gap?front-.02:front,a=xs[i],b=xs[i+1],c=ys[j],d=ys[j+1]
      bay.put(gap?F.GAP:'wall',[[a,c,z],[b,c,z],[b,d,z],[a,d,z]],[0,0,1])
    }
    // Rounded arrises along every joint.
    for(const [a,b] of [[xs[1],xs[1]+.012],[xs[4]-.012,xs[4]]])
      for(const [c,d] of [[0,ys[3]],[ys[4],4]]){
        const left=a<b&&a===xs[1],n0=[left?-.8:.8,0,.6]
        bay.put('wall',left?[[a,c,front-.018],[b,c,front+.0015],[b,d,front+.0015],[a,d,front-.018]]:[[b,c,front-.018],[a,c,front+.0015],[a,d,front+.0015],[b,d,front-.018]],[n0,[0,0,1],[0,0,1],n0])
      }
    for(const [y,z] of [[ys[3],-1],[ys[4],1]])
      bay.put('wall',[[xs[1],y,front-.018],[xs[4],y,front-.018],[xs[4],y+z*.012,front+.0015],[xs[1],y+z*.012,front+.0015]],[[0,-z*.8,.6],[0,-z*.8,.6],[0,0,1],[0,0,1]])
    // Splayed reveals run back to the window. The sill slopes and throws the
    // water off over a drip.
    bay.ring('wall',[rect[0]-.05,rect[1]+.05,sill-.05,HEAD+.05],[[0,front],[.006,front-.002],[.05,front-.2],[.05,glass+.05],[.05,glass]])
    bay.bar('wall','x',rect[0]-.03,rect[1]+.03,[[sill-.085,front],[sill-.085,front+.035],[sill-.04,front+.045],[sill-.03,front+.04],[sill+.012,glass+.05]],{ends:2})
    bay.put(F.GAP,[[rect[0]-.02,sill-.0855,front+.012],[rect[1]+.02,sill-.0855,front+.012],[rect[1]+.02,sill-.0855,front+.022],[rect[0]-.02,sill-.0855,front+.022]],[0,-1,0])
    window_(bay,rect,glass,{frame:.05,panes:2,mid:.028,rail:kind==='b'?sill+.74:0,open:kind==='b'?(s<0?1:0):-1,sill:.12})
    // Where the shutters were tied together: plugs of mortar in the concrete.
    for(const x of [x0+pier*.5,x1-pier*.5])for(const y of [sill+.35,HEAD-.35])
      bay.stud(F.GAP,x,y,front-.002,.021,.0035,8).stud('wall',x,y-.002,front+.0006,.0165,.0035,8)
    // The drip under the head.
    bay.box(F.GAP,[rect[0]+.02,rect[1]-.02],[HEAD-.001,HEAD+.004],[front-.07,front-.055],{skip:'uf'})
  }
  if(kind==='b'){
    // An eye for the ropes of the window cleaners, and a leader for lightning.
    bay.stud(F.STEEL,0,JOINT+.12,front,.035,.008,8).rod(F.STEEL,[-.022,JOINT+.12,front],[-.022,JOINT+.12,front+.05],.006,5)
      .rod(F.STEEL,[.022,JOINT+.12,front],[.022,JOINT+.12,front+.05],.006,5).rod(F.STEEL,[-.026,JOINT+.12,front+.05],[.026,JOINT+.12,front+.05],.006,5)
  }
  return bay
}

// ---- Clad piers with dark bands between them ------------------------------
export function pierBay({n,pier,kind='a'}){
  const bay=new Bay(),c=W/n,front=FRONT+.012,glass=FRONT-.3+.06,SILL=.74,HEAD=3.1
  bay.shell(FRONT-.1)
  for(let i=0;i<=n;i++){
    const x=-HALF+i*c,side=i===0?1:i===n?-1:0,lo=side>0?0:-pier,hi=side<0?0:pier
    // Two sheets to a storey with an open joint, folded round into the recess.
    for(const [y0,y1] of [[0,1.994],[2.006,3.994]]){
      const profile=[[-pier,glass-.02],[-pier,front-.02],[-pier+.004,front-.009],[-pier+.014,front],[pier-.014,front],[pier-.004,front-.009],[pier,front-.02],[pier,glass-.02]]
      const half=!side?profile:side>0?[[.005,front-.02],[.005,front-.004],[.01,front],...profile.slice(4)]:[...profile.slice(0,4),[-.01,front],[-.005,front-.004],[-.005,front-.02]]
      bay.bar('wall','y',y0,y1,shifted(half,x),{ends:2})
      for(const q of [-1,1])if(q*side>=0||!side)bay.stud(F.STEEL,x+q*(pier-.045),y1-.05,front,.007,.003,5)
    }
    bay.put(F.GAP,[[x+lo,0,front-.022],[x+hi,0,front-.022],[x+hi,4,front-.022],[x+lo,4,front-.022]],[0,0,1])
  }
  for(let i=0;i<n;i++){
    const a=-HALF+i*c+pier,b=a+c-2*pier
    if(kind==='p')louvres(bay,[a,b,SILL,HEAD],glass+.03,{pitch:n<3?.155:.2})
    else window_(bay,[a,b,SILL,HEAD],glass,{frame:.045,panes:n<3?2:1,mid:.028,rail:kind==='b'&&i===1?SILL+.8:0,open:kind==='b'&&i===1?0:-1,sill:.09})
    cassette(bay,[a,b,HEAD,3.996],glass,{rivets:n<3?5:2})
    cassette(bay,[a,b,.004,SILL-.06],glass,{rivets:n<3&&kind!=='c'?5:0})
    if(kind==='c')intake(bay,[a+.12,b-.12,.2,.52],glass+.02,5)
  }
  return bay
}
// The rib in front of every second pier: a hollow fin with a groove down its
// nose, in lengths of a storey on brackets. Its box is .28 x 4 x .93 m.
export function pierFin(){
  const bay=new Bay(),h=.14,z0=-.25,nose=.465,y0=.007
  const profile=[[-h,z0],[-h,nose-.05],[-h+.012,nose-.02],[-h+.04,nose],[-.017,nose],[-.017,nose-.02],[.017,nose-.02],[.017,nose],[h-.04,nose],[h-.012,nose-.02],[h,nose-.05],[h,z0]]
  bay.bar('wall','y',y0,3.993,profile)
  // The joint between two lengths, and the bolts of its splice.
  bay.bar(F.GAP,'y',-.01,.012,[[-h+.012,z0],[-h+.012,nose-.03],[h-.012,nose-.03],[h-.012,z0]])
  for(const s of [-1,1]){
    bay.put('wall',[[s*(h+.004),.05,.2],[s*(h+.004),.27,.2],[s*(h+.004),.27,.36],[s*(h+.004),.05,.36]],[s,0,0])
    for(const [p,q,n] of [[[.05,.2],[.05,.36],[0,-1]],[[.27,.2],[.27,.36],[0,1]]])
      bay.put('wall',[[s*h,p[0],p[1]],[s*h,q[0],q[1]],[s*(h+.004),q[0],q[1]],[s*(h+.004),p[0],p[1]]],[0,n[1],0])
    for(const y of [.09,.23])for(const z of [.235,.325])knob(bay,s*(h+.004),y,z,s)
  }
  return bay
}
// A bolt head on a side that looks along x.
function knob(bay,x,y,z,s,r=.013,h=.009,kind=F.STEEL){
  const at=(i,d)=>{const a=i*Math.PI/3;return [x+s*d,y+Math.cos(a)*r,z+Math.sin(a)*r]}
  for(let i=0;i<6;i++){
    const a=(i+.5)*Math.PI/3
    bay.put(kind,[at(i,0),at(i+1,0),at(i+1,h),at(i,h)],[0,Math.cos(a),Math.sin(a)])
    if(i>1)bay.put(kind,[at(0,h),at(i-1,h),at(i,h)],[s,0,0])
  }
}

// ---- Black steel: rolled sections in front of bronze glass ----------------
// An I section standing on the wall. b, d: width and depth, t: thickness.
const section=(b,d,z,t=.014,web=.01)=>{
  const h=b/2,n=z+d
  return [[-h,z],[-h,z+t],[-web/2-.012,z+t],[-web/2,z+t+.012],[-web/2,n-t-.012],[-web/2-.012,n-t],[-h,n-t],[-h,n],[h,n],[h,n-t],[web/2+.012,n-t],[web/2,n-t-.012],[web/2,z+t+.012],[web/2+.012,z+t],[h,z+t],[h,z]]
}
// Its two ends: flanges and web, one by one, because the outline is hollow.
function sawn(bay,x,ys,b,d,z,t=.014,web=.01,side=0){
  const lo=v=>side>0?x:x-v,hi=v=>side<0?x:x+v
  for(const [y,n] of [[ys[0],-1],[ys[1],1]])for(const [w,z0,z1] of [[b/2,z,z+t],[web/2,z+t,z+d-t],[b/2,z+d-t,z+d]])
    bay.put('wall',[[lo(w),y,z0],[hi(w),y,z0],[hi(w),y,z1],[lo(w),y,z1]],[0,n,0])
}
export function steelBay({kind='a'}={}){
  const bay=new Bay(),n=4,c=W/n,pier=.055,glass=FRONT-.17,SILL=.42,HEAD=3.04
  bay.shell(FRONT-.12)
  for(let i=0;i<=n;i++){
    const x=-HALF+i*c,side=i===0?1:i===n?-1:0
    const whole=section(.11,.15,FRONT-.045,.012,.009),box=[[-pier,glass-.01],[-pier,FRONT-.045],[pier,FRONT-.045],[pier,glass-.01]]
    const cut=points=>shifted(side?halfOf(points,side):points,x)
    bay.bar('wall','y',0,4,cut(box))
    // The big fin in the middle of the bay is a part of its own.
    if(i!==2){bay.bar('wall','y',.006,3.994,cut(whole));sawn(bay,x,[.006,3.994],.11,.15,FRONT-.045,.012,.009,side)}
    if(!side&&i!==2)for(const y of [.11,3.89])for(const s of [-1,1])bay.stud(F.DARK_STEEL,x+s*.034,y,FRONT+.105,.012,.008,6)
  }
  for(let i=0;i<n;i++){
    const a=-HALF+i*c+pier,b=a+c-2*pier
    if(kind==='p')louvres(bay,[a,b,SILL,HEAD],glass+.03,{pitch:n<3?.155:.2})
    else window_(bay,[a,b,SILL,HEAD],glass,{frame:.04,panes:1,rail:kind==='b'&&i===2?SILL+.7:0,open:kind==='b'&&i===2?0:-1,sill:.07})
    cassette(bay,[a,b,HEAD,3.996],glass,{rivets:kind==='c'?0:2})
    if(kind==='c')intake(bay,[a+.09,b-.09,3.3,3.72],glass+.02,7)
    cassette(bay,[a,b,.004,SILL-.055],glass)
  }
  return bay
}
// The deep fin at the middle of a bay: a rolled beam with a splice at every
// floor and stiffeners in its web. Its box is .123 x 4 x 1.39 m.
export function steelFin(){
  const bay=new Bay(),z=-.02,d=.715
  bay.bar('wall','y',.005,3.995,section(.2,d,z,.02,.014))
  sawn(bay,0,[.005,3.995],.2,d,z,.02,.014)
  for(const s of [-1,1]){
    const x=s*.007
    // Cover plate on the web with eight bolts.
    bay.box('wall',s>0?[x,x+.011]:[x-.011,x],[-.17,.17],[z+.17,z+.6],{skip:s>0?'l':'r'})
    for(const y of [-.12,-.045,.045,.12])for(const q of [.24,.53])knob(bay,s*.018,y,z+q,s,.016,.012,F.DARK_STEEL)
    for(const y of [.72,3.3])bay.box('wall',s>0?[.007,.088]:[-.088,-.007],[y-.006,y+.006],[z+.02,z+d-.02],{skip:s>0?'l':'r'})
  }
  bay.box('wall',[-.085,.085],[-.2,.2],[z+d,z+d+.012],{bevel:.003})
  for(const x of [-.055,.055])for(const y of [-.15,-.06,.06,.15])bay.stud(F.DARK_STEEL,x,y,z+d+.012,.0155,.012,6)
  return bay
}
