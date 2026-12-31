import {sheet,steps,unit} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {TAU,arc,bar,bend,border,box,circle,curve,disc,done,measure,minus,oval,place,plate,pointAt,rect,ring,sag,spin,tubeMesh,turn} from './kit-core.mjs'
import {bolt,latch} from './kit-fasteners.mjs'

// Towing gear, cans, boxes and other loose equipment of vehicles.

// Tow fitting on a plate at z=0. kind 'eye' (cast eye, w=.09), 'hook' (open hook with latch, w=.12), 'ball' (car tow ball, w=.05), 'pintle' (jaw, w=.12).
export function towHook({kind='hook',w={eye:.09,hook:.12,ball:.05,pintle:.12}[kind],n=10,finish=kind==='ball'?F.CHROME:F.DARK_STEEL,...o}={}){
  const flat=(pw,ph)=>[[F.DARK_STEEL,plate(rect(pw,ph,pw*.12),{z1:w*.1,bevel:w*.02})],
    ...[-1,1].flatMap(x=>[-1,1].flatMap(y=>bolt({r:w*.085,at:[x*pw*.36,y*ph*.36,w*.1]})))]
  if(kind==='ball')return done([
    [finish,tubeMesh(bend([[0,-w*1.6,-w*3],[0,-w*1.6,0],[0,w*.2,0]],w*1.1,5),w*.42,{n})],
    [finish,spin([[w*.44,w*.05],[w*.62,w*.1],[w*.62,w*.24],[w*.32,w*.36],[w*.3,w*.62],...steps(-.9,Math.PI/2,7).map(a=>[w*.5*Math.cos(a),w*1.02+w*.5*Math.sin(a)])],n+8)]],o)
  if(kind==='eye')return done([...flat(w*1.1,w*1.1),
    [finish,turn([[w*.26,w*.1],[w*.22,w*.3],[w*.2,w*.45]],n)],
    [finish,tubeMesh(arc(w*.4,0,TAU,16).slice(0,-1).map(([x,y])=>[0,x,w*.78+y]),w*.14,{n,closed:true})]],o)
  if(kind==='pintle')return done([...flat(w*1.3,w*1.2),
    [finish,box(w*.62,w*.24,w*.62,[0,-w*.24,w*.4],w*.06)],[finish,box(w*.62,w*.2,w*.5,[0,w*.3,w*.34],w*.06)],
    [F.STEEL,bar([0,-w*.4,w*.52],[0,w*.62,w*.52],w*.1,n)],[F.STEEL,tubeMesh(bend([[0,w*.6,w*.52],[0,w*.76,w*.52],[0,w*.76,w*.86]],w*.06,3),w*.035,{n:6})],
    [finish,tubeMesh(arc(w*.3,-.3,Math.PI+.3,10,[0,0,0]).map(([x,y])=>[x,0,w*.52+y]),w*.07,{n:6})]],o)
  const path=curve([[0,w*.12,w*.1],[0,w*.12,w*.5],[0,w*.02,w*.86],[0,-w*.28,w*.92],[0,-w*.42,w*.62],[0,-w*.26,w*.38]],4)
  return done([...flat(w,w*1.05),[finish,tubeMesh(path,t=>w*(.14-.07*Math.max(0,t-.45)/.55),{n,caps:'round'})],
    [F.STEEL,box(w*.1,w*.03,w*.42,[0,-w*.02,w*.4],w*.01)],[F.STEEL,bar([-w*.17,w*.06,w*.24],[w*.17,w*.06,w*.24],w*.035,6)]],o)
}
// Bow shackle hanging from its pin (origin, pin along X). w inner width, r wire.
export function shackle({w=.05,r=w*.18,n=8,finish=F.GALVANISED,...o}={}){
  const h=w*1.25,q=w*.64,bow=[[-w*.5-r,0,0],[-w*.53-r,-h*.22,0],...arc(q,-Math.PI+.15,-.15,8,[0,-h+q-r,0]),[w*.53+r,-h*.22,0],[w*.5+r,0,0]]
  const parts=[[finish,tubeMesh(bow,r,{n,caps:false})],[F.STEEL,bar([-w*.5-r*2.6,0,0],[w*.5+r*2.4,0,0],r*.95,n)]]
  for(const s of [-1,1])parts.push(...place([[finish,disc(r*1.75,-r*.95,r*.95,n+2)],[finish,disc(r*1.75,-r*.95,-r*.94,n+2).reversed().moved(0,0,0)]],{at:[s*(w*.5+r),0,0],out:[s,0,0]}))
  parts.push(...place([[F.STEEL,plate(circle(r*1.5,6),{z0:r*.9,z1:r*2,bevel:r*.15,crease:.5})]],{at:[w*.5+r,0,0],out:[1,0,0]}))
  parts.push([F.STEEL,tubeMesh(arc(r*1.05,0,TAU,8).slice(0,-1).map(([x,y])=>[-w*.5-r*3.4+x,y,0]),r*.42,{n:5,closed:true})])
  return done(parts,o)
}
// Chain of real links along a path, or hanging from..to by `drop`. r = wire radius (a link is about 7r long inside).
export function chain({path,from=[0,0,0],to=[.4,0,0],drop=.08,r=.004,pitch=r*7,n=5,finish=F.GALVANISED,...o}={}){
  const line=path||sag(from,to,drop,16),total=measure(line),links=Math.max(1,Math.round(total/pitch))
  const half=pitch/2+r,bow=r*2.25,flat=half-bow
  const side=s=>steps(-Math.PI/2,Math.PI/2,3).map(a=>[s*(flat+bow*Math.cos(a)),s*bow*Math.sin(a),0])
  const link=[[finish,tubeMesh([...side(1),...side(-1)],r,{n,closed:true})]],all=[]
  for(let i=0;i<links;i++){
    const {p,dir}=pointAt(line,total*(i+.5)/links),up=Math.abs(dir[1])>.9?[0,0,1]:[0,1,0]
    const out=unit(...minus(up,dir.map(x=>x*(up[0]*dir[0]+up[1]*dir[1]+up[2]*dir[2]))))
    const top=[out[1]*dir[2]-out[2]*dir[1],out[2]*dir[0]-out[0]*dir[2],out[0]*dir[1]-out[1]*dir[0]]
    all.push(...place(link,i%2?{at:p,out,up:top}:{at:p,out:top,up:out.map(x=>-x)}))
  }
  return done(all,o)
}
// Electric winch on a base plate (y=0), rope drum along X, rope leaves towards +Z. w whole width.
export function winch({w=.52,rope=true,hook=true,n=16,finish=F.BLACK,...o}={}){
  const r=w*.115,y=r*1.35,parts=[[F.DARK_STEEL,box(w,.012,w*.34,[0,.006,0],.003)]]
  const wound=[[0,-w*.2],[r*.7,-w*.2]],turns=11
  for(let i=0;i<=turns*2;i++)wound.push([r*(i%2?.86:.78),-w*.19+w*.38*i/turns/2])
  wound.push([r*.7,w*.2],[0,w*.2])
  parts.push(...place([[rope?F.ROPE:F.STEEL,turn(wound,n-4)]],{at:[0,y,0],out:[1,0,0]}))
  for(const s of [-1,1]){
    parts.push(...place([[finish,turn([[r*1.18,-w*.012],[r*1.22,0],[r*1.18,w*.012],[r*.7,w*.02]],n)],[finish,turn([[0,-w*.0121],[r*1.18,-w*.012]],n,{inward:true})]],{at:[s*w*.215,y,0],out:[s,0,0]}))
    parts.push(...place([[finish,turn([[r*1.08,0],[r*1.12,w*.02],[r*1.12,w*.2],[r*.95,w*.235],[r*.4,w*.245],[0,w*.245]],n)],...ring([[finish,box(r*.12,r*.16,w*.15,[r*1.13,0,w*.11],r*.03)]],8),...ring(bolt({r:w*.012,n:6,at:[r*.72,0,w*.24]}),5)],{at:[s*w*.235,y,0],out:[s,0,0]}))
    for(const z of [-1,1])parts.push(...bolt({r:.011,at:[s*w*.42,.012,z*w*.135],out:[0,1,0]}))
  }
  for(const z of [-r*.85,r*.85])parts.push([F.STEEL,bar([-w*.22,y+r*1.02,z*.8],[w*.22,y+r*1.02,z*.8],w*.013,6)])
  // Roller fairlead in front, rope and hook through it.
  const z=w*.19
  parts.push([F.DARK_STEEL,border(rect(w*.62,r*2.3,.01),rect(w*.44,r*1.2,.008),{z0:z,z1:z+.008,bevel:.002,back:true}).moved(0,y,0)])
  for(const s of [-1,1])parts.push([F.STEEL,bar([-w*.22,y+s*r*.62,z+.022],[w*.22,y+s*r*.62,z+.022],.013,10)],[F.STEEL,bar([s*w*.23,y-r*.8,z+.026],[s*w*.23,y+r*.8,z+.026],.013,10)])
  if(rope)parts.push([F.ROPE,bar([0,y+r*.1,r*.7],[0,y,z+.1],.005,6)])
  if(hook)parts.push(...towHook({kind:'hook',w:.055,finish:F.RED,at:[0,y+.004,z+.09]}).filter(([f])=>f!==F.DARK_STEEL))
  return done(parts,o)
}
// 20 litre steel can standing on y=0 with pressed cross, three grips and lever cap. h height; w and d follow.
export function jerryCan({h=.47,w=h*.735,d=h*.35,finish=F.OLIVE,...o}={}){
  const body=h*.86,y=body/2,r=h*.1,outline=rect(w,body,r,4),parts=[]
  for(const s of [1,-1]){
    const half=[[finish,plate(outline,{z0:0,z1:d/2,bevel:d*.17})]]
    // Pressed cross with a raised rim around it.
    const reach=[w*.33,body*.33]
    half.push([finish,border(rect(w*.8,body*.8,r*.8,3),rect(w*.72,body*.73,r*.6,3),{z0:d*.45,z1:d*.535,bevel:d*.03})])
    for(const k of [-1,1])half.push([finish,tubeMesh([[-reach[0],-reach[1]*k,d*.49],[reach[0],reach[1]*k,d*.49]],d*.1,{n:6,flat:.5,caps:'round'})])
    parts.push(...place(half,{at:[0,y,0],yaw:s>0?0:Math.PI}))
  }
  parts.push([finish,border(rect(w+.008,body+.008,r,4),rect(w-.01,body-.01,r,4),{z0:-.003,z1:.003,bevel:.001,back:true}).moved(0,y,0)])
  for(const z of [-d*.3,0,d*.3])parts.push([finish,tubeMesh(bend([[-w*.36,body*.97,z],[-w*.28,h*.985,z],[w*.12,h*.985,z],[w*.18,body*.97,z]],.03,3),.009,{n:7})])
  const spout=place([[finish,turn([[d*.24,-.03],[d*.24,.015],[d*.27,.02],[d*.27,.034],[d*.2,.04],[0,.04]],14)],[F.DARK_STEEL,box(d*.16,h*.14,.008,[0,-h*.035,.046],.002)],[F.DARK_STEEL,box(d*.62,.012,.012,[0,h*.03,.03],.003)]],
    {at:[w*.36,body*.965,0],out:[.62,.8,0],up:[.8,-.62,0]})
  return done([...parts,...spout],o)
}
// Locker for tools under or on a truck, centred on x, standing on y=0, back at z=0. w, h, d; tread = studded lid.
export function toolBox({w=.6,h=.36,d=.34,latches=2,tread=true,finish=F.ALUMINIUM,...o}={}){
  const parts=[[finish,box(w,h,d*.93,[0,h/2,d*.465],.01)],[F.GAP,box(w*.955,h*.9,.004,[0,h/2,d*.932],.001)],
    [finish,plate(rect(w*.94,h*.875,.012),{z0:d*.925,z1:d,bevel:.004}).moved(0,h/2,0)],[finish,border(rect(w*.8,h*.66,.012),rect(w*.77,h*.61,.01),{z0:d,z1:d+.004,bevel:.0015}).moved(0,h*.46,0)]]
  for(let i=0;i<latches;i++)parts.push(...latch({w:.035,h:.09,at:[w*((i+.5)/latches-.5)*1.25,h*.88,d]}))
  parts.push([F.DARK_STEEL,bar([-w*.44,h*.045,d*.985],[w*.44,h*.045,d*.985],.007,8)])
  for(const x of [-1,1])for(const z of [.18,.78])parts.push(...bolt({r:.009,at:[x*w/2,h*.8,d*z],out:[x,0,0]}))
  if(tread){
    const step=.05,nx=Math.floor(w*.9/step),nz=Math.floor(d*.8/step),stud=[[finish,plate([[-.017,0],[0,-.004],[.017,0],[0,.004]],{z1:.0022,bevel:.001})]]
    for(let i=0;i<nx;i++)for(let k=0;k<nz;k++)parts.push(...place(stud,{at:[(i-(nx-1)/2)*step,h,d*.46+(k-(nz-1)/2)*step],out:[0,1,0],roll:(i+k)%2?.785:-.785}))
  }
  return done(parts,o)
}
// Fire extinguisher standing on y=0, seen from +Z. h total height, r bottle; bracket = wall strap (wall at z=-r).
export function extinguisher({h=.5,r=h*.155,bracket=true,n=18,finish=F.RED,...o}={}){
  const top=h*.8,parts=[
    [finish,spin([[r*.86,0],[r*.98,h*.012],[r,h*.05],[r,top*.86],[r*.9,top*.93],[r*.62,top*.98],[r*.3,top]],n)],
    [F.BLACK,spin([[r*.8,0],[r*1.03,h*.004],[r*1.03,h*.045],[r,h*.05]],n)],
    [F.BRASS,spin([[r*.27,top],[r*.27,h*.85],[r*.2,h*.86],[r*.2,h*.89],[0,h*.89]],10)],
    [F.BLACK,box(r*.3,h*.022,r*1.9,[0,h*.955,r*.45],.004)],[F.BLACK,box(r*.3,h*.02,r*1.6,[0,h*.885,r*.42],.004)],
    [F.STEEL,box(r*.12,h*.09,r*.2,[0,h*.92,-r*.3],.002)],
    [F.WHITE,sheet(steps(-1.05,1.05,10),[h*.26,h*.6],(a,y)=>[r*1.016*Math.sin(a),y,r*1.016*Math.cos(a)])],
    [F.RUBBER,tubeMesh(curve([[-r*.2,h*.86,0],[-r*.85,h*.84,r*.1],[-r*1.28,h*.62,r*.1],[-r*1.22,h*.36,r*.12]],5),r*.13,{n:7})],
    [F.BLACK,spin([[r*.16,.1*h],[r*.2,0],[r*.11,-.02*h]].reverse(),10).moved(-r*1.22,h*.27,r*.12)],
    [F.YELLOW,tubeMesh(arc(r*.16,0,TAU,8).slice(0,-1).map(([x,y])=>[r*.25,h*.92+y,x-r*.1]),r*.03,{n:4,closed:true})]]
  parts.push(...place([[F.CHROME,disc(r*.24,0,r*.12,12)],[F.WHITE,disc(r*.2,r*.12,r*.125,12)]],{at:[r*.22,h*.86,r*.12],out:[1,.2,.5]}))
  if(bracket){
    for(const y of [h*.2,h*.66])parts.push([F.STEEL,spin([[r*1.005,y-h*.018],[r*1.03,y-h*.016],[r*1.03,y+h*.016],[r*1.005,y+h*.018]],n)],[F.STEEL,box(r*.5,h*.05,r*.1,[r*.72,y,r*.78],.002)])
    parts.push([F.STEEL,box(r*.8,h*.62,r*.08,[0,h*.44,-r*1.03],.002)])
  }
  return done(parts,o)
}
// Carrier for a spare wheel on a wall z=0: arms, hub plate on a stand, threaded rod and wing nut. r = reach, stand = distance.
export function spareHolder({r=.17,stand=.12,arms=3,n=10,finish=F.DARK_STEEL,...o}={}){
  const arm=[[finish,tubeMesh(bend([[r*.95,0,0],[r*.8,0,stand*.8],[0,0,stand]],r*.2,3),r*.075,{n})],[finish,plate(rect(r*.34,r*.3,r*.06),{z1:r*.04,bevel:r*.01}).moved(r*.96,0,0)],
    ...bolt({r:r*.07,at:[r*1.02,0,r*.04]})]
  const wing=[[F.STEEL,plate(oval(r*.34,r*.16,.9,12),{z0:-r*.03,z1:r*.03,bevel:r*.015,back:true}).moved(r*.2,0,0).turned(0,.35)]]
  return done([...ring(arm,arms,{from:Math.PI/2,to:Math.PI/2+TAU}),[finish,disc(r*.42,stand-r*.05,stand+r*.05,n+8)],...ring(bolt({r:r*.06,at:[r*.3,0,stand+r*.05]}),5),
    [F.STEEL,bar([0,0,stand],[0,0,stand+r*.8],r*.05,8)],...place([[F.STEEL,disc(r*.12,-r*.08,r*.1,10)],...ring(wing,2)],{at:[0,0,stand+r*.6]}),[F.STEEL,disc(r*.24,stand+r*.44,stand+r*.5,14)]],o)
}
