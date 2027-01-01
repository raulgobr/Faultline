import {F,HALF,Model,SIDES,TAU,kit,pod,sheet,steps} from './west-parts.mjs'

// What stands on the summit: the dome of the observatory with its telescope, the glasses
// for visitors, tables and parasols, the hang gliders, a cairn. Metres; y=0 is the floor
// where nothing else is said.

// ---- the dome: a ball around the origin, cut off at y=0. Its slit looks to -z and is
// bounded by two planes, so the ball is laid out in arcs beside those planes: `a` runs
// from the horizon in front over the top to the one behind.
export const DOME={r:6.6,slit:1.2,low:.2,high:1.75}
const {r:R,slit:W,low:LOW,high:HIGH}=DOME
const arch=(x,a,r=R)=>{const s=Math.sqrt(Math.max(0,r*r-x*x));return [x,s*Math.sin(a),-s*Math.cos(a)]}
// Seen from outside, whichever way the rows run.
const shellOf=(xs,as,r=R)=>sheet(xs,as,(x,a)=>arch(x,a,r),{flip:xs.at(-1)>xs[0]})
const inward=m=>m.reversed()

export function cableDome(fine){
  const m=new Model(fine),across=fine?16:8,round=fine?28:14
  for(const s of SIDES){
    // Closer together towards the edge, where the ball turns away.
    const xs=steps(0,1,across).map(t=>s*(W+(R-.004-W)*Math.sin(t*HALF)))
    m.put(F.WHITE,shellOf(xs,steps(0,Math.PI,round)))
    m.put(F.BLACK,inward(shellOf(xs.map(x=>x*.985),steps(0,Math.PI,round),R-.1)))
  }
  const mid=steps(-W,W,2)
  m.put(F.WHITE,shellOf(mid,steps(0,LOW,2)),shellOf(mid,steps(HIGH,Math.PI,fine?14:7)))
  m.put(F.BLACK,inward(shellOf(mid,steps(HIGH,Math.PI,8),R-.1)))
  // The frame of the slit, with the rails of its shutter.
  for(const s of SIDES){
    const line=steps(LOW,HIGH,fine?24:10).map(a=>arch(s*(W+.03),a,R+.07))
    m.tube(F.GREY,line,.09,fine?6:4)
    m.tube(F.GALVANISED,steps(LOW-.05,Math.PI-.12,fine?30:12).map(a=>arch(s*(W+.28),a,R+.05)),.035,4)
  }
  for(const a of [LOW,HIGH])m.tube(F.GREY,[arch(-W,a,R+.05),arch(W,a,R+.05)],.09,4)
  // The ring that it turns on, with rollers.
  m.spin(F.WHITE,[[R+.02,-.34],[R+.16,-.34],[R+.16,.05],[R+.02,.16]],fine?48:24)
  m.spin(F.RUBBER,[[R-.1,-.5],[R+.06,-.5],[R+.06,-.34],[R-.1,-.34]],fine?48:24)
  m.near(()=>{
    // Seams of the sheets, with their rivets.
    for(const s of SIDES)for(const x of [2.3,3.4,4.5,5.5,6.2])m.tube(F.WHITE,steps(.02,Math.PI-.02,30).map(a=>arch(s*x,a,R+.012)),.018,4)
    for(const a of [.5,1,HALF,2.14,2.64])for(const s of SIDES)m.tube(F.WHITE,steps(W+.35,R-.05,14).map(x=>arch(s*x,a,R+.01)),.014,4)
    for(const s of SIDES)for(let i=0;i<12;i++)m.tube(F.DARK_STEEL,steps(.05,Math.PI-.05,20).map(a=>arch(s*(W+.4+i*.42),a,R-.16)),i%3?.02:.05,4)
    for(let i=0;i<24;i++){const a=(i+.5)*TAU/24;m.box(F.GALVANISED,Math.cos(a)*(R+.2),-.2,Math.sin(a)*(R+.2),.16,.26,.16,.02)}
    // A hatch and a ladder for whoever clears the snow.
    m.tube(F.GALVANISED,steps(2.2,Math.PI-.05,14).map(a=>arch(1.9,a,R+.16)),.022,5).tube(F.GALVANISED,steps(2.2,Math.PI-.05,14).map(a=>arch(2.35,a,R+.16)),.022,5)
    for(const a of steps(2.25,Math.PI-.08,15))m.bar(F.GALVANISED,arch(1.9,a,R+.16),arch(2.35,a,R+.16),.014,5)
  })
  return m
}
// The shutter as it lies when it is closed. It turns about the x axis over the top.
export function cableShutter(fine){
  const m=new Model(fine),w=W+.22,n=fine?20:9,span=steps(LOW-.05,HIGH+.05,n),r=R+.14
  m.put(F.WHITE,shellOf(steps(-w,w,4),span,r))
  m.put(F.GREY,inward(shellOf(steps(-w,w,4),span,r-.07)))
  for(const s of SIDES)m.tube(F.WHITE,span.map(a=>arch(s*w,a,r-.03)),.06,4)
  for(const a of [LOW-.05,HIGH+.05])m.tube(F.WHITE,[arch(-w,a,r-.03),arch(0,a,r-.02),arch(w,a,r-.03)],.06,4)
  m.near(()=>{for(const a of steps(LOW+.15,HIGH-.15,6))m.tube(F.WHITE,steps(-w,w,4).map(x=>arch(x,a,r+.02)),.022,4)})
  return m
}
// The fork of the telescope on its pier; y=0 is the axis on which the tube nods.
export function cableYoke(fine){
  const m=new Model(fine)
  m.drum(F.CONCRETE,0,-3.9,0,1.1,2.2).drum(F.STEEL,0,-2.55,0,1.45,.5).drum(F.CHROME,0,-2.25,0,1.3,.1)
  for(const s of SIDES){
    m.put(F.OWN,kit.tubeMesh([[s*.5,-2.05,0],[s*1.3,-1.7,0],[s*1.36,-.8,0],[s*1.36,.1,0]],t=>.34-.1*t,{n:fine?12:6}))
    m.axle(F.CHROME,s*1.38,0,0,.36,.3,fine?22:10)
  }
  m.box(F.OWN,0,-2.05,0,2.3,.34,1.2,.05)
  m.near(()=>{
    m.box(F.GREY,-1.75,-1.2,.1,.3,.7,.5,.03).box(F.SCREEN,-1.91,-1.1,.1,.01,.3,.36,.004)
    m.tube(F.RUBBER,kit.bend([[-1.7,-1.5,.1],[-1.6,-2.3,.4],[-1.2,-2.7,.9],[-1,-4,1.1]],.2,4),.05,7)
  })
  return m
}
// An open tube with a mirror at its foot, looking to -z.
export function cableTube(fine){
  const m=new Model(fine),n=fine?28:12,ring=(z,r,w=.12)=>m.axle(F.OWN,0,0,z,r,w,n,1)
  m.put(F.OWN,kit.turn([[.62,2.1],[.95,2.1],[.95,.7],[.9,.6]],n))
  m.put(F.BLACK,kit.turn([[0,2.12],[.62,2.12]],n))
  m.box(F.OWN,0,0,0,2.3,.9,.9,.08)
  for(const z of [-3.3,-3.7])m.put(F.WHITE,kit.turn([[.78,z-.06],[.86,z-.06],[.86,z+.06],[.78,z+.06],[.78,z-.06]],n))
  for(let i=0;i<8;i++){
    const a=i*TAU/8,b=(i+1)*TAU/8,p=(t,r,z)=>[Math.cos(t)*r,Math.sin(t)*r,z]
    m.bar(F.WHITE,p(a,.62,-.4),p((a+b)/2,.82,-3.3),.03,fine?7:4).bar(F.WHITE,p(b,.62,-.4),p((a+b)/2,.82,-3.3),.03,fine?7:4)
  }
  m.axle(F.BLACK,0,0,-3.5,.24,.5,fine?18:8,1)
  for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]])m.beam(F.BLACK,[x*.2,y*.2,-3.5],[x*.8,y*.8,-3.5],.012,.1)
  m.near(()=>{
    m.put(F.CHROME,kit.disc(.6,1.98,2.02,28))
    m.axle(F.BLACK,.72,.62,.2,.12,1.9,16,1).axle(F.CHROME,.72,.62,-.78,.1,.05,16,1)
    m.box(F.GREY,0,-.1,2.4,.7,.6,.6,.05).box(F.BLACK,0,-.1,2.75,.4,.3,.12,.02)
    ring(-.42,.68,.1)
  })
  return m
}

// ---- for the visitors
export function cableViewer(fine){
  const m=new Model(fine),n=fine?16:7
  m.drum(F.DARK_STEEL,0,.03,0,.24,.06,n).spin(F.OWN,[[.12,.06],[.075,.16],[.06,1.05],[.09,1.1],[0,1.1]],n)
  m.box(F.OWN,0,1.27,0,.3,.24,.34,.07).axle(F.OWN,0,1.18,0,.1,.3,n)
  for(const s of SIDES){
    m.axle(F.OWN,s*.085,1.31,-.24,.075,.26,n,1).axle(F.WINDOW,s*.085,1.31,-.375,.06,.01,n,1)
    m.axle(F.RUBBER,s*.05,1.31,.21,.036,.1,n,1)
  }
  m.near(()=>{
    m.box(F.CHROME,.155,1.25,.02,.02,.14,.09,.008).box(F.BLACK,.168,1.28,.02,.004,.03,.006,.001)
    for(const s of SIDES)m.bar(F.CHROME,[s*.15,1.2,.1],[s*.3,1.14,.22],.014,8,true)
    m.bolts([0,1,2,3].map(i=>[Math.cos(i*HALF+.8)*.19,.065,Math.sin(i*HALF+.8)*.19]),[0,1,0],.018)
    m.box(F.GALVANISED,0,.12,.42,.5,.03,.3,.008)
    for(const s of SIDES)m.beam(F.GALVANISED,[s*.2,.0,.42],[s*.2,.12,.42],.03,.2)
  })
  return m
}
export function cableTable(fine){
  const m=new Model(fine),rows=fine?6:1
  for(let i=0;i<rows;i++)m.box(F.WOOD,0,.74,rows>1?-.36+i*.144:0,1.95,.045,rows>1?.13:.85,.008)
  for(const s of SIDES)for(let i=0;i<(fine?2:1);i++)m.box(F.WOOD,0,.44,s*(fine?.62+i*.15:.7),1.95,.04,fine?.135:.29,.008)
  for(const x of [-.72,.72]){
    m.box(F.WOOD_TINT,x,.41,0,.07,.1,1.5,.008).box(F.WOOD_TINT,x,.69,0,.07,.08,.8,.008)
    for(const s of SIDES)m.beam(F.WOOD_TINT,[x,.0,s*.56],[x,.7,s*.24],.07,.1)
  }
  m.near(()=>{
    m.beam(F.WOOD_TINT,[-.72,.42,0],[.72,.42,0],.06,.08)
    // Somebody has been here: mugs, plates and a folded map.
    for(const [x,z,f] of [[-.5,.18,F.WHITE],[.32,-.2,F.WHITE],[.6,.2,F.RED]])m.spin(f,[[0,0],[.035,0],[.042,.09],[.036,.09],[.03,.012]],12,x,.763,z)
    for(const [x,z] of [[-.3,-.18],[.1,.22]])m.spin(F.WHITE,[[0,0],[.06,0],[.115,.018],[.112,.022],[0,.008]],16,x,.763,z)
    m.box(F.CREAM,.36,.767,.12,.24,.006,.17,.001)
  })
  return m
}
export function cableParasol(fine){
  const m=new Model(fine),n=8,r=1.55
  m.drum(F.CONCRETE,0,.05,0,.28,.1,fine?20:8).bar(F.WOOD,[0,.1,0],[0,2.55,0],.028,fine?10:5)
  const tip=[0,2.62,0],edge=i=>[Math.cos(i*TAU/n)*r,2.12,Math.sin(i*TAU/n)*r]
  const cloth=(low,high,f,k)=>m.put(f,sheet([0,1],steps(0,1,fine?5:2),(u,t)=>{
    const a=edge(k),b=edge(k+1),p=[a[0]+(b[0]-a[0])*u,0,a[2]+(b[2]-a[2])*u]
    return [p[0]*t,2.62-.5*t-.07*Math.sin(t*Math.PI),p[2]*t]
  },{up:true}))
  for(let k=0;k<n;k++){
    cloth(0,1,k%2?F.WHITE:F.OWN,k)
    m.put(k%2?F.WHITE:F.OWN,sheet([0,1],[0,1],(u,t)=>{const a=edge(k),b=edge(k+1);return [a[0]+(b[0]-a[0])*u,2.12-.2*t,a[2]+(b[2]-a[2])*u]},{}))
    m.near(()=>m.bar(F.WOOD,[0,2.56,0],edge(k).map((v,i)=>i===1?v-.02:v),.01,5).bar(F.WOOD,[0,1.8,0],edge(k).map((v,i)=>i===1?2.33:v*.5),.009,5))
  }
  m.near(()=>m.spin(F.WOOD,[[0,0],[.03,.02],[.02,.08],[0,.11]],10,...tip))
  return m
}
// Two metres of railing with a net of wire and a rail of wood.
export function cableFence(fine){
  const m=new Model(fine)
  m.box(F.WOOD,0,1.09,0,2,.05,.13,.015)
  for(const x of [-.98,.98])m.box(F.DARK_STEEL,x,.53,0,.05,1.07,.05,.006)
  for(const y of [.1,1])m.box(F.DARK_STEEL,0,y,0,1.94,.03,.03,.004)
  m.near(()=>{
    for(let i=-12;i<=12;i++){
      const x=i*.15
      for(const s of SIDES){
        // Diagonals of the net, cut off at the frame.
        const ax=Math.max(-.95,Math.min(.95,x-s*.44)),bx=Math.max(-.95,Math.min(.95,x+s*.44)),y=t=>.12+(t-(x-s*.44))/(s*.88)*.86
        if(Math.abs(ax-bx)>.08)m.bar(F.GALVANISED,[ax,y(ax),0],[bx,y(bx),0],.0045,4)
      }
    }
    for(const x of [-.98,.98])m.box(F.DARK_STEEL,x,.012,0,.14,.024,.14,.004).bolts([[x-.045,.03,.045],[x+.045,.03,-.045]],[0,1,0],.011)
  })
  m.far(()=>{for(const x of [-.6,-.2,.2,.6])m.slab(F.GALVANISED,x,.55,0,.02,.9,.02)})
  return m
}
export function cableCairn(fine){
  const m=new Model(fine),random=(()=>{let s=77;return ()=>{s=Math.imul(s,1664525)+1013904223|0;return (s>>>0)/4294967296}})()
  const rows=fine?11:6,high=2.7
  for(let i=0;i<rows;i++){
    const t=i/rows,r=1.35*(1-t*.86),n=Math.max(1,Math.round(TAU*r/(fine?.42:.8)))
    for(let k=0;k<n;k++){
      const a=(k+random()*.5+(i%2)*.5)*TAU/n,w=(fine?.52:.95)*(1-t*.35)*(.8+random()*.4)
      const stone=pod([0,0,0],[w,high/rows*(1.15+random()*.35),w*.82],.62,fine?8:5,fine?4:3).turned(1,-a+random()).moved(Math.cos(a)*r*.82,(i+.5)*high/rows,Math.sin(a)*r*.82)
      m.put(i%3===k%2?F.STONE:F.ROCK,stone)
    }
  }
  m.spin(F.ROCK,[[1.15,0],[.14,high-.1],[0,high-.1]],8)
  return m
}

// ---- the hang glider: nose to -z, the origin where the pilot hangs from the keel
export function cableGlider(fine){
  const m=new Model(fine),span=5.1,nose=[0,.1,-1.75],tip=s=>[s*span,.34,1.35],n=fine?22:10
  const at=(u,t)=>{
    // u from the middle to a tip, t from the leading edge to the trailing one.
    const x=span*u,lead=nose[2]+(1.35-nose[2])*u,root=2.35*(1-u)+.28*u+(1-u)*u*.35
    return [x,.1+.24*u+.2*Math.sin(Math.PI*Math.min(1,t*1.25))*(1-u*.7)*(t<.8?1:.8),lead+root*t]
  }
  for(const s of SIDES){
    const cloth=(u0,u1,f)=>{
      const us=steps(u0,u1,Math.max(2,Math.round(n*(u1-u0)))),grid=sheet(us,steps(0,1,fine?8:4),(u,t)=>{const p=at(u,t);return [s*p[0],p[1],p[2]]},{up:true})
      m.put(f,grid,grid.raised(-.012).reversed())
    }
    cloth(0,.34,F.OWN);cloth(.34,.46,F.WHITE);cloth(.46,1,F.OWN)
    m.bar(F.ALUMINIUM,nose,tip(s),.032,fine?8:4)
    m.bar(F.ALUMINIUM,[0,.02,.05],[s*span*.56,.16,.12],.03,fine?8:4)
    m.near(()=>{
      // Battens in the sail, and the rigging.
      for(const u of [.1,.2,.3,.42,.54,.66,.78,.9])m.tube(F.BLACK,steps(.02,.98,8).map(t=>{const p=at(u,t);return [s*p[0],p[1]+.012,p[2]]}),.007,4)
      m.bar(F.STEEL,[s*.78,-1.55,-.1],[s*span*.56,.14,.12],.004,3).bar(F.STEEL,[s*.78,-1.55,-.1],nose,.004,3).bar(F.STEEL,[s*.78,-1.55,-.1],[0,.0,2.2],.004,3)
      m.bar(F.STEEL,[0,.95,-.1],[s*span*.56,.17,.12],.004,3)
    })
    m.bar(F.ALUMINIUM,[0,-.02,-.15],[s*.78,-1.55,-.1],.022,fine?9:4)
  }
  m.bar(F.ALUMINIUM,[0,.06,-1.8],[0,.02,2.35],.03,fine?9:4)
  m.bar(F.RUBBER,[-.78,-1.55,-.1],[.78,-1.55,-.1],.021,fine?9:4)
  m.bar(F.ALUMINIUM,[0,.02,-.1],[0,.95,-.1],.02,fine?8:4)
  m.near(()=>{
    m.bar(F.STEEL,[0,.95,-.1],nose,.004,3).bar(F.STEEL,[0,.95,-.1],[0,.05,2.3],.004,3)
    for(const s of SIDES)m.axle(F.RUBBER,s*.86,-1.55,-.1,.09,.05,14)
    m.tube(F.LEATHER,[[0,.02,.1],[0,-.5,.14],[0,-.9,.16]],.014,5)
    // The instrument sits on the bar and shows its face to the pilot.
    m.box(F.BLACK,.3,-1.49,-.1,.13,.08,.03,.008).slab(F.SCREEN,.3,-1.482,-.084,.1,.05,.003)
  })
  return m
}
// Dishes and rods at the top of a mast; y=0 is the top of the mast.
export function cableAerials(fine){
  const m=new Model(fine)
  for(const [y,a,r] of [[-1.6,.6,.85],[-3.4,2.7,.65],[-5,4.4,.75]]){
    const parts=[[F.WHITE,kit.bowl(r,.24,fine?24:10,fine?5:2,.3)],[F.WHITE,kit.bowl(r,.24,fine?24:10,fine?5:2,.3).reversed().moved(0,0,-.02)],
      [F.GALVANISED,kit.bar([0,0,-.35],[0,0,.32],.05,8)],[F.GREY,kit.disc(.09,.62,.78,12)]]
    if(fine)for(let i=0;i<3;i++)parts.push([F.GALVANISED,kit.bar([Math.cos(i*TAU/3)*r*.8,Math.sin(i*TAU/3)*r*.8,.42],[0,0,.7],.012,5)])
    m.add(kit.place(parts,{at:[Math.sin(a)*1.05,y,Math.cos(a)*1.05],yaw:a}))
    m.bar(F.GALVANISED,[0,y,0],[Math.sin(a)*.8,y,Math.cos(a)*.8],.05,6)
  }
  for(const [x,z,h] of [[.5,.5,3.4],[-.5,.45,2.3],[.05,-.6,4.6]])m.bar(F.WHITE,[x,-.4,z],[x,h,z],.028,fine?8:4,true).bar(F.GALVANISED,[x,-.4,z],[x,.5,z],.045,6)
  m.near(()=>{
    // Wind vane and cups.
    m.bar(F.GALVANISED,[-.1,0,0],[-.1,1.9,0],.02,6).bar(F.BLACK,[-.1,1.9,-.3],[-.1,1.9,.3],.012,5).box(F.BLACK,-.1,1.95,.28,.01,.16,.2,.002)
    for(let i=0;i<3;i++){const a=i*TAU/3;m.bar(F.BLACK,[-.1,1.7,0],[-.1+Math.cos(a)*.24,1.7,Math.sin(a)*.24],.008,4).put(F.BLACK,kit.ball(.05,8,5).moved(-.1+Math.cos(a)*.26,1.7,Math.sin(a)*.26))}
    m.spin(F.STEEL,[[.012,4.6],[.004,5.4],[0,5.4]],6,.05,0,-.6)
  })
  return m
}
