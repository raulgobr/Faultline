import {F,Mesh,Model,SIDES,TAU,facing,flatDisc,kit,letters,sheet,steps,vertex} from './west-parts.mjs'
import {dice,stem} from './pinewood-logs.mjs'

// Camp Pinewood: tents, canoes, the fire and everything around it.
// Everything stands on y=0 around its own origin, its front at +z.
const W=F.WOOD_TINT

// A dome of cloth on two crossed poles, with a porch over its door.
export const pineTent=fine=>{
  const m=new Model(fine),a=1.35,h=1.32,n=fine?28:12,rows=fine?9:4
  const at=(u,t)=>{
    const c=Math.cos(u),s=Math.sin(u),k=1/Math.max(.72,(Math.abs(c)**3+Math.abs(s)**3)**(1/3)),q=Math.cos(t*Math.PI/2)**.72
    const sag=fine?.03*Math.sin(u*4)*Math.sin(t*3):0
    return [c*a*k*q*(1-.0*t)+sag,Math.sin(t*Math.PI/2)*h,s*a*k*q]
  }
  m.put(F.OWN,sheet(steps(0,TAU,n),steps(0,1,rows),(u,t)=>at(-u,t),{h:.01,k:.01}))
  // The door and the porch in front of it.
  const porch=sheet(steps(-1,1,fine?10:4),steps(0,1,fine?6:2),(x,t)=>[x*.72*(1-t*.55),.02+(1-Math.abs(x)**1.8)*(1.02-.0*t)+t*.0,1.18+.75*(1-t)-(1-t)*.12*x*x],{h:.01,k:.01})
  m.put(F.GREY,porch,porch.reversed().moved(0,-.004,0)).put(F.BLACK,flatDisc(.42,fine?18:8,1.05).moved(0,.5,1.24))
  return m.near(()=>{
    for(const s of [-1,1]){m.put(F.YELLOW,kit.tubeMesh(steps(.02,.98,16).map(t=>{const u=Math.PI/4*s+(t>.5?Math.PI:0),k=t>.5?2-2*t:2*t,[x,y,z]=at(-u,k);return [x*1.012,y+.012,z*1.012]}),.008,{n:5}))}
    for(let i=0;i<8;i++){const u=i/8*TAU,[x,,z]=at(-u,0);m.bar(F.ROPE,[x*.98,.34,z*.98],[x*1.42,.01,z*1.42],.005,4).bar(F.STEEL,[x*1.42,.09,z*1.42],[x*1.38,-.03,z*1.38],.006,5)}
    m.put(F.OWN,facing(sheet(steps(-.4,.4,10),steps(0,.95,4),(x,y)=>[x,y,1.27+.03*Math.sin(x*30)*(1-y)]),0)).tube(F.CHROME,steps(0,.95,5).map(y=>[.02,y,1.31]),.004,4)
    m.box(F.CARPET,.1,.02,1.9,.6,.03,.4,.01).put(F.LEATHER,kit.box(.1,.09,.26,[-.55,.06,1.75],.03),kit.box(.1,.09,.26,[-.42,.06,1.78],.03))
  })
}
// A wall tent on a floor of planks: canvas over peeled poles.
export const pineWallTent=fine=>{
  const m=new Model(fine),w=1.9,l=2.4,eave=1.35,top=2.55
  m.box(F.WOOD,0,.12,0,4.1,.12,5.6,.01)
  for(const s of SIDES){
    const roof=sheet(steps(-l,l,fine?18:3),steps(0,1,fine?6:1),(z,t)=>[s*(w+.2)*(1-t),eave+(top-eave)*t+(fine?-.05*Math.abs(Math.sin((z+l)*1.31))*Math.sin(t*Math.PI*.8+.2):0),z])
    m.put(F.CANVAS,s>0?roof:roof.reversed(),(s>0?roof.reversed():roof).moved(0,-.015,0))
    m.put(F.CANVAS,facing(sheet(steps(-l,l,fine?18:2),steps(.18,eave,fine?3:1),(z,y)=>[z,y,w+(fine?.03*Math.sin(z*5):0)]),s>0?1:3))
    m.bar(W,[s*(w+.25),.18,l],[s*(w+.25),eave,l],.04).bar(W,[s*(w+.25),.18,-l],[s*(w+.25),eave,-l],.04).bar(W,[s*(w+.25),eave,-l-.3],[s*(w+.25),eave,l+.3],.035)
  }
  for(const k of SIDES){
    const end=sheet(steps(-1,1,fine?16:4),steps(0,1,fine?5:1),(u,t)=>[u*w,.18+(eave-.18+(1-Math.abs(u))*(top-eave))*t,l+(fine?.02*Math.sin(u*14):0)])
    m.put(F.CANVAS,facing(end,k>0?0:2))
  }
  m.bar(W,[0,top+.03,-l-.4],[0,top+.03,l+.5],.045).bar(W,[0,.18,l+.4],[0,top,l+.4],.045).slab(F.GAP,0,1.05,l+.03,.95,1.72,.02)
  return m.near(()=>{
    for(const s of SIDES){
      const fold=sheet(steps(0,1,14),steps(.2,1.95,5),(u,y)=>[s*(.98-u*(.5+.14*Math.cos((y-1)*2.4))),y,l+.075+.04*Math.sin(u*17+y)])
      m.put(F.CANVAS,s>0?fold.reversed():fold,(s>0?fold:fold.reversed()).moved(0,0,-.01)).slab(F.ROPE,s*.76,1.1,l+.1,.3,.04,.06)
      for(const z of [-1.6,0,1.6])m.bar(F.ROPE,[s*(w+.25),eave,z],[s*(w+1.15),.05,z*1.05],.007,5)
    }
    m.add(kit.wallLamp({kind:'lantern',size:.22,at:[.55,1.9,l+.05]})).box(W,1.4,.3,l+.3,.6,.24,.3,.01)
  })
}
// ---- canoes ----
export const CANOE={long:5,wide:.9,high:.52}
export const pineCanoe=fine=>{
  const m=new Model(fine),{long,wide}=CANOE,n=fine?26:10,k=fine?12:6
  // Along z. A full section amidships, both stems drawn up and in.
  const hull=(z,a)=>{
    const t=Math.abs(z)/(long/2),w=wide/2*Math.sqrt(Math.max(0,1-t**2.6)),rise=.3+.2*t**3,s=Math.sin(a),c=Math.cos(a)
    return [w*Math.sign(s)*Math.abs(s)**.62,rise-rise*Math.abs(c)**.8+(t**8)*.12,z]
  }
  const skin=sheet(steps(-long/2,long/2,n),steps(-Math.PI/2,Math.PI/2,k),hull,{h:.01,k:.02})
  m.put(F.WOOD,skin.moved(0,.014,0)).put(F.OWN,skin.reversed())
  for(const s of SIDES)m.put(F.WOOD,kit.tubeMesh(steps(-long/2,long/2,n).map(z=>hull(z,s*Math.PI/2)),fine?.018:.024,{n:fine?6:3}))
  for(const z of [-1.5,1.35])m.box(F.WOOD,0,.27,z,wide*.76,.03,.26,.006)
  m.bar(F.WOOD,[-.42,.31,0],[.42,.31,0],.02)
  return m.near(()=>{
    for(let i=-9;i<=9;i++)m.put(F.WOOD,kit.tubeMesh(steps(-1.35,1.35,8).map(a=>{const p=hull(i*.23,a);return [p[0]*.97,p[1]+.018,p[2]]}),.009,{n:4}))
    m.bar(W,[.16,.33,-1.2],[.2,.35,.5],.014,7)
  })
}
export const pinePaddle=fine=>{
  const m=new Model(fine)
  m.bar(W,[0,.52,0],[0,1.5,0],.016,fine?8:4).bar(W,[-.07,1.5,0],[.07,1.5,0],.018,fine?8:4)
  return m.put(W,kit.plate([[-.03,.54],[-.085,.42],[-.09,.12],[-.05,.01],[.05,.01],[.09,.12],[.085,.42],[.03,.54]],{z0:-.008,z1:.008,back:true,bevel:fine?.003:0}))
}
// A rack for five boats, three on one side.
export const pineCanoeRack=fine=>{
  const m=new Model(fine)
  for(const z of [-1.35,1.35]){
    m.bar(W,[0,0,z],[0,2.3,z],.07)
    for(const y of [.62,1.35,2.08])m.bar(W,[-1.1,y,z],[1.1,y,z],.045)
    for(const s of SIDES)m.bar(W,[s*1.05,.62,z],[0,.1,z],.04)
  }
  return m.bar(W,[0,.14,-1.35],[0,.14,1.35],.05).bar(W,[0,2.24,-1.35],[0,2.24,1.35],.05)
}
// ---- the small house with the heart in its door ----
export const pineOuthouse=fine=>{
  const m=new Model(fine),w=1.35,d=1.4,h=2.1
  if(fine)for(let i=0;i<9;i++){
    const x=(i-4)*w/9
    for(const s of SIDES)m.box(W,x,h/2,s*d/2,w/9-.008,h+(s>0?.22:0),.03,.004).box(W,s*w/2,h/2+.06,(i-4)*d/9,.03,h+.1,d/9-.008,.004)
  }else m.box(W,0,h/2+.06,0,w,h+.12,d)
  m.beam(F.OWN,[0,h+.36,d/2+.28],[0,h+.06,-d/2-.2],w+.36,.06,[0,1,0])
  m.box(F.GAP,0,1.04,d/2+.018,.76,1.92,.01).box(W,0,1.04,d/2+.035,.72,1.88,.035,.006)
  return m.near(()=>{
    m.put(F.GAP,kit.plate(steps(0,TAU,22).slice(0,-1).map(t=>[.0055*16*Math.sin(t)**3,.0055*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))]),{z0:0,z1:.003}).moved(0,1.62,d/2+.053))
    for(const y of [.4,1.6])m.box(W,0,y,d/2+.062,.68,.09,.02,.004).add(kit.hinge({kind:'door',h:.1,at:[-.37,y,d/2+.05]}))
    m.add(kit.grabHandle({w:.13,at:[.28,1.05,d/2+.054],roll:Math.PI/2})).add(kit.ventPipe({kind:'pipe',r:.05,h:1,at:[.45,h+.1,-.4]})).slab(F.WHITE,0,1.86,d/2+.055,.26,.11,.005).add(letters('WC',.07,F.BLACK,{at:[0,1.86,d/2+.059]}))
  })
}
// ---- the fire ----
export const pineFireRing=fine=>{
  const m=new Model(fine),roll=dice(41),n=13
  m.spin(F.SOIL,[[.86,0],[.8,.035],[0,.05]],fine?18:9)
  for(let i=0;i<n;i++){const a=i/n*TAU,s=.24+.1*roll();m.put(F.STONE,kit.box(s*1.1,s*.8,s,[0,0,0],s*.3).turned(1,roll()*3).turned(0,roll()*.5).moved(Math.sin(a)*.82,.12,Math.cos(a)*.82))}
  for(let i=0;i<7;i++){const a=i/7*TAU+.3,r=.045+.02*roll();m.put(F.OWN,stem({r,long:.86,n:fine?9:5,taper:.1,seed:i}).turned(2,.95).turned(1,a).moved(Math.cos(a)*-.26,.29,Math.sin(a)*.26))}
  m.put(F.BLACK,kit.box(.62,.06,.62,[0,.06,0],.02))
  return m
}
// A kettle on three poles beside it, two forked sticks with a spit.
export const pineTripod=fine=>{
  const m=new Model(fine)
  for(let i=0;i<3;i++){const a=i/3*TAU+.5;m.bar(W,[Math.sin(a)*1.02,0,Math.cos(a)*1.02],[Math.sin(a)*-.1,1.9,Math.cos(a)*-.1],.028)}
  m.bar(F.DARK_STEEL,[0,1.75,0],[0,.92,0],.008).spin(F.BLACK,[[0,.58],[.13,.6],[.17,.7],[.16,.86],[.14,.88]],fine?20:8)
  return m.near(()=>m.tube(F.STEEL,kit.arc(.14,0,Math.PI,10,[0,.87,0]),.006,5).add(kit.chain({from:[0,1.75,0],to:[0,1.02,0],drop:0,r:.004})))
}
export const pineTable=fine=>{
  const m=new Model(fine),l=1.9
  for(let i=0;i<(fine?5:1);i++)m.box(W,0,.76,fine?(i-2)*.155:0,l,.045,fine?.145:.77,.006)
  for(const s of SIDES)for(let i=0;i<(fine?2:1);i++)m.box(W,0,.45,s*(.66+(fine?(i-.5)*.14:0)),l,.045,fine?.13:.27,.006)
  for(const x of [-.62,.62]){
    m.box(W,x,.42,0,.09,.09,1.56,.006).box(W,x,.7,0,.09,.09,.74,.006)
    for(const s of SIDES)m.beam(W,[x+.05,0,s*.62],[x+.05,.74,s*.24],.045,.1)
  }
  return m.near(()=>{
    // Somebody was having breakfast.
    m.spin(F.BLUE,[[.03,.785],[.042,.79],[.045,.87]],14,.4,0,.1).spin(F.WHITE,[[.02,.785],[.1,.79],[.12,.805],[.09,.8],[0,.797]],18,-.3,0,-.1).box(F.RED,-.55,.86,.16,.3,.16,.2,.02)
    for(const x of [-.62,.62])for(const s of SIDES)m.add(kit.bolt({r:.012,at:[x+.1,.46,s*.4],out:[1,0,0]}))
  })
}
// A camper trailer with a round back and an awning.
export const pineCamper=fine=>{
  const m=new Model(fine),l=4.6,w=2.05,shape=kit.curve([[-2.1,.5],[2.1,.5],[2.34,.9],[2.3,1.7],[1.9,2.3],[1.2,2.46],[-1.2,2.46],[-1.95,2.26],[-2.32,1.6],[-2.34,.9]],fine?5:2,true).map(p=>p.slice(0,2))
  m.put(F.CREAM,kit.plate(shape,{z0:-w/2,z1:w/2,back:true,bevel:fine?.05:0,crease:1}))
  m.box(F.TINT,0,.98,0,l+.02,.34,w+.03,.02)
  for(const s of SIDES){
    m.axle(F.RUBBER,-.15,.36,s*(w/2-.1),.36,.2,fine?22:10,1).axle(F.CHROME,-.15,.36,s*(w/2+.005),.18,.03,fine?16:7,1)
    m.box(F.WINDOW,-1.35,1.62,s*(w/2+.012),1,.6,.02,.01).box(F.WINDOW,.95,1.62,s*(w/2+.012),1.1,.6,.02,.01)
  }
  m.box(F.CREAM,-.25,1.35,w/2+.02,.68,1.62,.04,.02).box(F.WINDOW,-.25,1.72,w/2+.045,.4,.46,.01).beam(F.DARK_STEEL,[2.2,.5,0],[3.35,.5,0],.1,.1).box(F.WINDOW,-2.28,1.64,0,.05,.55,1.2,.01)
  return m.near(()=>{
    for(const s of SIDES)for(const x of [-1.35,.95])m.put(F.ALUMINIUM,kit.border(kit.rect(x<0?1.08:1.18,.68,.06),kit.rect(x<0?.98:1.08,.58,.04),{z0:0,z1:.02}).moved(x,1.62,w/2+.018).turned(1,s>0?0:Math.PI))
    m.add(kit.stepPlate({w:.6,d:.26,at:[-.25,.36,w/2]})).add(kit.grabHandle({w:.22,at:[.13,1.2,w/2+.045],roll:Math.PI/2})).add(kit.roofFan({kind:'box',r:.2,at:[.2,2.46,0]}))
    for(const s of SIDES)m.add(kit.tailLamp({w:.16,h:.1}),{at:[-2.35,.8,s*.8],out:[-1,0,0]})
    m.add(kit.jerryCan({h:.44}),{at:[2.7,.55,0]}).add(kit.markerLamp({w:.1,h:.04}),{at:[2.0,2.2,w/2+.01]})
  })
}
export {vertex}
