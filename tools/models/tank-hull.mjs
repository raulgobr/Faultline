// The hull of the tank: tub, glacis, deck, engine room and rear plate, and all
// that is bolted, welded and strapped to them. Metres, the bow points to -z.
import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,merge,TAU,SIDES,slab,cube,prism,hexa,disc,turned,bolt,bolts,boltRing,weld,seam,tube,bent,rope,slack,stand,sheet,steps,worn,lathe} from './tank-solid.mjs'
import {Pile} from './tank-pile.mjs'
import {spade,axe,crowbar,hammer,clamp,shackle,spareLinks} from './tank-tools.mjs'

const {sin,cos,PI}=Math
export const DECK=1.53
const WIDE=1.665,NOSE=-3.7,BREAK=-2.05,LOW=1.12,ENGINE=1.74,STERN=3.62
const tilt=Math.atan2(DECK-LOW,BREAK-NOSE)
// Height of the glacis, and a place on it that stands off by `up`.
const slope=z=>LOW+(z-NOSE)*Math.tan(tilt)
const up=[0,cos(tilt),-sin(tilt)]
const on=(x,z,h=0)=>[x,slope(z)+up[1]*h,z+up[2]*h]
const both=m=>m.both()
// Things made for a level floor, laid on the glacis: their origin goes to (x,z).
const laid=(m,x,z,h=0)=>m.turned(0,-tilt).moved(...on(x,z,h))

// ---- Tub ---------------------------------------------------------------------
function tub(close){
  const out=new Pile(),b=close?.012:0
  out.add(F.OWN,prism(0,[[-3.04,.45],[3.42,.45],[3.64,.72],[3.64,1.16],[NOSE+.03,1.16],[NOSE+.03,LOW-.06]],-1.06,1.06,{bevel:b,rim:close?.05:0}))
  if(!close)return out
  // Lower bow plate: seams, spare links, tow eyes with shackles.
  const low=z=>.45+(-3.04-z)*(LOW-.06-.45)/(-3.04-NOSE-.03),n=[0,-.66,-.75]
  out.add(F.OWN,weld([-1.05,LOW-.055,NOSE+.03],[1.05,LOW-.055,NOSE+.03],[0,-.2,-1],.013,.05))
  out.join(spareLinks(5,.215),m=>m.turned(0,-2.373).moved(0,low(-3.4)-.022,-3.421))
  for(const s of SIDES){
    const eye=merge(prism(0,[[-3.6,.98],[-3.6,.80],[-3.72,.74],[-3.79,.79],[-3.79,.9],[-3.7,1.0]],s*.86-.032,s*.86+.032,{bevel:.01}))
    out.add(F.OWN,eye,weld([s*.86-.034,1.0,-3.62],[s*.86-.034,.78,-3.48],[-s,0,-1],.012,.05))
    out.join(shackle(.062,.021),m=>m.turned(0,-.35).moved(s*.86,.845,-3.735))
  }
  // Belly and side: drain plugs, arms of the wheels.
  for(const s of SIDES){
    for(let i=0;i<7;i++){
      const z=-2.425+i*.8083
      out.add(F.OWN,tube([[s*1.05,.66,z+.2],[s*1.12,.66,z+.2]],.105,7,{wear:.3,caps:false}),tube([[s*1.11,.65,z+.19],[s*1.13,.46,z]],.055,5,{wear:.4,caps:false}))
    }
  }
  // Rear end: a pintle, towing eyes and a wading plug.
  const z=3.64
  out.add(F.OWN,cube([0,.62,z+.02],[.44,.2,.05],{bevel:.01}),cube([0,.62,z+.075],[.2,.11,.1],{bevel:.014}))
  out.add(F.DARK_STEEL,bolts([-.18,.69,z+.045],[.18,.69,z+.045],3,[0,0,1],.017,.014),bolts([-.18,.55,z+.045],[.18,.55,z+.045],3,[0,0,1],.017,.014),
    tube(bent([[-.045,.66,z+.12],[-.045,.66,z+.24],[-.045,.56,z+.24],[-.045,.56,z+.15]],.04,3),.02,7,{wear:.8}),tube([[.045,.71,z+.16],[.045,.53,z+.16]],.018,8,{wear:.8}))
  for(const s of SIDES){
    out.add(F.OWN,prism(0,[[z-.02,1.0],[z-.02,.76],[z+.09,.76],[z+.13,.82],[z+.13,.92],[z+.07,1.0]],s*.84-.032,s*.84+.032,{bevel:.01}))
    out.join(shackle(.062,.021),m=>m.turned(1,PI).turned(0,.3).moved(s*.84,.86,z+.075))
  }
  out.add(F.OWN,boltPlate([.52,.58,z],.09))
  return out
}
const boltPlate=(p,r)=>merge(stand(disc(r,.022,14),p,[0,0,1]),boltRing([p[0],p[1],p[2]+.02],[0,0,1],r*.72,6,.011,.009))

// ---- Bow ---------------------------------------------------------------------
const bowPlate=[[NOSE,LOW-.03],[ENGINE,LOW-.03],[ENGINE,DECK],[BREAK,DECK],[NOSE,LOW]]
// Sheet over the track in front, with a rubber flap below it.
function guard(close){
  const out=new Pile(),line=[[-3.42,1.215],[-3.62,1.165],[-3.75,1.06],[-3.8,.92],[-3.79,.8]]
  const path=(close?bent(line.map(([z,y])=>[0,y,z]),.1,3):line.map(([z,y])=>[0,y,z]))
  const lay=(x0,x1,lift,flip)=>{
    const m=new Mesh()
    // The sheet is bent smoothly, so its normals run over the corners.
    const normal=i=>{
      const [,y0,z0]=path[Math.max(0,i-1)],[,y1,z1]=path[Math.min(path.length-1,i+1)],l=Math.hypot(y1-y0,z1-z0)
      return [(z0-z1)/l,(y1-y0)/l]
    }
    const v=(x,i)=>{const [,y,z]=path[i],[b,c]=normal(i);return [x,y+b*lift,z+c*lift,0,b,c,0,.12,0,0]}
    for(let i=1;i<path.length;i++)m.quad(v(x0,i-1),v(x1,i-1),v(x1,i),v(x0,i))
    return flip?m.reversed():m
  }
  out.add(F.OWN,lay(1.075,1.795,0,false),lay(1.075,1.795,-.004,true))
  out.add(F.RUBBER,slab([1.085,.53,-3.797],[1.785,.83,-3.783],{bevel:close?.004:0}))
  if(!close)return out
  // Rolled edges, a stiffener pressed into the sheet, the strip that holds the flap.
  for(const x of [1.078,1.792])out.add(F.OWN,tube(path.map(p=>[x,p[1],p[2]]),.011,6,{wear:.9}))
  for(const x of [1.28,1.59])out.add(F.OWN,tube(path.slice(1).map(p=>[x,p[1]-.002,p[2]-.002]),.016,6,{wear:.6}))
  out.add(F.OWN,slab([1.09,.795,-3.81],[1.78,.835,-3.795],{bevel:.003}))
  out.add(F.DARK_STEEL,bolts([1.13,.815,-3.81],[1.74,.815,-3.81],6,[0,0,-1],.013,.009))
  return out
}
// Main lamp, blackout lamp and horn behind a guard of bent bars. The light itself
// is a part of its own, because it goes out with the tank.
export const LAMP=[1.19,1.345,-3.402]
function lamps(close){
  const [x,y,z]=LAMP,out=new Pile(),floor=slope(z)
  if(!close)return out.add(F.OWN,cube([x,floor+.1,z+.05],[.4,.2,.12],{bevel:0,skip:[3]}))
  const front=[0,0,-1]
  out.add(F.OWN,hexa([[x-.24,floor-.03,z-.02],[x+.24,floor-.03,z-.02],[x+.24,floor+.02,z+.16],[x-.24,floor+.02,z+.16]],
    [[x-.24,floor+.055,z-.02],[x+.24,floor+.055,z-.02],[x+.24,floor+.07,z+.16],[x-.24,floor+.07,z+.16]],{bevel:.008}))
  const can=(cx,r,deep)=>{
    out.add(F.OWN,stand(merge(turned([[r*.55,-deep],[r,-deep*.35],[r,-deep*.35],[r,.012]],13,.5),turned([[r*1.12,-.004],[r*1.12,.014],[r*1.12,.014],[r*.94,.018]],13,.9)),[cx,y,z],front))
  }
  can(x,.088,.12)
  out.add(F.REFLECTOR,stand(worn(lathe([[.03,-.05],[.06,-.03],[.082,.004]],16,{inward:true}),0),[x,y,z],front))
  out.add(F.CLEAR,stand(worn(lathe([[.083,.008],[.06,.018],[0,.024]],14),0),[x,y,z],front))
  // Blackout lamp with its hood, and a marker.
  const q=x+.165
  out.add(F.OWN,stand(turned([[.03,-.07],[.045,-.03],[.045,.01],[.045,.01],[.036,.012]],12,.6),[q,y-.028,z],front),slab([q-.05,y-.01,z-.075],[q+.05,y+.022,z],{bevel:.006}))
  out.add(F.GLOSS_BLACK,stand(turned([[.036,.008],[0,.012]],10,0),[q,y-.028,z],front))
  out.add(F.AMBER_LENS,stand(turned([[.032,0],[.032,.018],[.032,.018],[.02,.03],[0,.032]],10,0),[x-.155,y-.035,z],front))
  out.add(F.OWN,stand(turned([[.02,-.06],[.04,-.03],[.04,.004]],10,.6),[x-.155,y-.035,z],front))
  for(const a of [x-.155,x,q])out.add(F.OWN,tube([[a,floor+.05,z+.05],[a,y-.02,z+.05]],.017,6,{wear:.4}))
  out.add(F.RUBBER,tube(bent([[x,y,z+.1],[x,y-.02,z+.17],[x+.06,floor+.09,z+.2],[x+.1,floor+.08,z+.13]],.05,3),.009,5))
  // The guard: three hoops and a cross bar, welded to a foot.
  for(const a of [x-.215,x-.075,x+.09,x+.225])out.add(F.OWN,tube(bent([[a,floor+.0,z-.115],[a,y+.105,z-.11],[a,y+.125,z+.03],[a,slope(z+.2)+.01,z+.2]],.05,2),.0105,5,{wear:.95,caps:false}))
  out.add(F.OWN,tube([[x-.215,y+.108,z-.08],[x+.225,y+.108,z-.08]],.0105,7,{wear:.95}),tube([[x-.215,y-.1,z-.113],[x+.225,y-.1,z-.113]],.0105,7,{wear:.95}))
  for(const a of [x-.215,x+.225])out.add(F.DARK_STEEL,bolt([a,slope(z+.23)+.012,z+.235],up,.013,.01,{ring:true}))
  return out
}
const HATCH=[0,-2.44]
function periscope(w=.2,h=.085,d=.12){
  // Stands on its place and looks to -z.
  const out=new Pile()
  out.add(F.OWN,prism(0,[[-d/2,0],[d/2,0],[d/2,h*.55],[d*.2,h],[-d/2,h]],-w/2,w/2,{bevel:.006,skip:[0]}))
  out.add(F.WINDOW,slab([-w*.4,h*.28,-d/2-.0025],[w*.4,h*.86,-d/2+.01],{bevel:0}))
  out.add(F.RUBBER,...[[-w*.43,h*.2,w*.43,h*.28],[-w*.43,h*.86,w*.43,h*.93],[-w*.46,h*.2,-w*.4,h*.93],[w*.4,h*.2,w*.46,h*.93]].map(([a,b,c,e])=>slab([a,b,-d/2-.007],[c,e,-d/2+.005],{bevel:0})))
  return out
}
export {periscope}
function driver(close){
  const out=new Pile(),[x,z]=HATCH
  const plan=[[-.38,.2],[-.3,-.27],[.3,-.27],[.38,.2],[.27,.28],[-.27,.28]]
  if(!close)return out.join(new Pile().add(F.OWN,prism(1,plan,-.02,.055,{bevel:0,skip:[6]})),m=>laid(m,x,z))
  const lid=new Pile()
  lid.add(F.OWN,prism(1,plan.map(([a,b])=>[a*1.13,b*1.13]),-.02,.022,{bevel:.007}),prism(1,plan,.028,.062,{bevel:.014,rim:.03}))
  lid.add(F.GAP,prism(1,plan.map(([a,b])=>[a*.985,b*.985]),.02,.03,{bevel:0,skip:[6,7]}))
  // Hinge arm, grab handle, bolts of the mounting ring.
  lid.add(F.OWN,tube([[-.4,.05,.06],[-.4,.05,.2]],.028,9,{wear:.7}),hexa([[-.41,.05,.09],[-.16,.062,.09],[-.16,.062,.17],[-.41,.05,.17]],[[-.41,.085,.1],[-.16,.082,.1],[-.16,.082,.16],[-.41,.085,.16]],{bevel:.008}))
  lid.add(F.STEEL,tube(bent([[.12,.06,.08],[.12,.115,.08],[.12,.115,.2],[.12,.06,.2]],.03,3),.009,6,{caps:false,wear:.9}))
  lid.add(F.DARK_STEEL,bolts([-.27,.062,-.21],[.27,.062,-.21],5,[0,1,0],.013,.01),bolts([.41,.022,.16],[.345,.022,-.24],4,[0,1,0],.012,.01),bolts([-.375,.022,-.05],[-.345,.022,-.24],2,[0,1,0],.012,.01))
  for(const [a,turn] of [[-.235,.42],[0,0],[.235,-.42]])lid.join(periscope(.2,.1,.12),m=>m.turned(1,turn).moved(a,.004,-.335+Math.abs(a)*.2))
  return out.join(lid,m=>laid(m,x,z))
}
function bow(close){
  const out=new Pile()
  out.add(F.OWN,prism(0,bowPlate,-WIDE,WIDE,{bevel:close?.012:0,rim:close?.05:0,skip:[1]}))
  out.join(driver(close))
  for(const s of SIDES){
    const side=m=>s<0?m.mirrored():m
    out.join(guard(close),side)
    out.join(lamps(close),side)
  }
  if(!close)return out
  // The welds of the glacis, a bolted cover for its armour, the splash board.
  out.add(F.OWN,weld([-WIDE,DECK+.001,BREAK],[WIDE,DECK+.001,BREAK],[0,1,-.12],.012,.065))
  for(const s of SIDES)out.add(F.OWN,weld([s*(WIDE-.01),slope(NOSE+.1),NOSE+.1],[s*(WIDE-.01),DECK,BREAK],[s*.6,.8,-.1],.01,.07))
  const cover=[[-.98,-3.56],[.98,-3.56],[.98,-2.96],[.7,-2.86],[-.7,-2.86],[-.98,-2.96]],flat=pts=>pts.map(([a,b])=>[a,(b+3.2)])
  out.add(F.OWN,laid(prism(1,flat(cover),-.01,.016,{bevel:.006,rim:.03,skip:[6]}),0,-3.2))
  const bolted=[]
  for(const [a,b] of [[[-.92,-3.5],[.92,-3.5]],[[-.66,-2.91],[.66,-2.91]]])bolted.push(bolts(on(a[0],a[1],.016),on(b[0],b[1],.016),9,up,.0165,.013,{ring:true}))
  for(const s of SIDES)bolted.push(bolts(on(s*.93,-3.34,.016),on(s*.93,-3.02,.016),3,up,.0165,.013,{ring:true}))
  out.add(F.DARK_STEEL,...bolted)
  for(const s of SIDES)out.add(F.OWN,...[[[s*.02,-2.94],[s*1.15,-2.7]]].map(([a,b])=>{
    const p=on(a[0],a[1]),q=on(b[0],b[1])
    return merge(hexa([[p[0],p[1]-.01,p[2]-.008],[q[0],q[1]-.01,q[2]-.008],[q[0],q[1]-.01,q[2]+.008],[p[0],p[1]-.01,p[2]+.008]],
      [[p[0],p[1]+.075,p[2]-.03],[q[0],q[1]+.05,q[2]-.03],[q[0],q[1]+.05,q[2]-.014],[p[0],p[1]+.075,p[2]-.014]],{bevel:.003,skip:[0]}),weld(on(a[0],a[1]-.012),on(b[0],b[1]-.012),up,.008,.06))
  }))
  // Lifting eyes, and a fire extinguisher handle behind glass.
  for(const [a,b] of [[-1.44,-2.24],[1.44,-2.24],[-1.44,-3.0],[1.44,-3.0]])out.add(F.OWN,tube(bent([on(a-.06,b,-.01),on(a-.06,b,.075),on(a+.06,b,.075),on(a+.06,b,-.01)],.04,2),.016,6,{caps:false,wear:.85}))
  return out
}

// ---- Deck --------------------------------------------------------------------
// Slats across a frame. Each leans, so one looks into the dark below it.
function louvres(x0,x1,z0,z1,y,count,{lean=.5,thick=.007,deep=.05}={}){
  const m=new Mesh(),d=(z1-z0)/count
  for(let i=0;i<count;i++){
    const z=z0+(i+.5)*d,h=deep/2
    m.add(hexa([[x0,y-h,z-thick/2-h*lean],[x1,y-h,z-thick/2-h*lean],[x1,y-h,z+thick/2-h*lean],[x0,y-h,z+thick/2-h*lean]],
      [[x0,y+h,z-thick/2+h*lean],[x1,y+h,z-thick/2+h*lean],[x1,y+h,z+thick/2+h*lean],[x0,y+h,z+thick/2+h*lean]],{bevel:0,skip:[0,3,5]}))
  }
  return worn(m,.45)
}
function grille(out,[x0,x1],[z0,z1],y,count){
  const w=.034
  out.add(F.OWN,slab([x0-w,y-.03,z0-w],[x1+w,y+.016,z0],{bevel:.006,skip:[3]}),slab([x0-w,y-.03,z1],[x1+w,y+.016,z1+w],{bevel:.006,skip:[3]}),
    slab([x0-w,y-.03,z0-w],[x0,y+.016,z1+w],{bevel:.006,skip:[3]}),slab([x1,y-.03,z0-w],[x1+w,y+.016,z1+w],{bevel:.006,skip:[3]}))
  out.add(F.OWN,louvres(x0,x1,z0,z1,y-.022,count),slab([(x0+x1)/2-.012,y-.03,z0],[(x0+x1)/2+.012,y+.008,z1],{bevel:0,skip:[3]}))
  out.add(F.GAP,slab([x0,y-.07,z0],[x1,y-.052,z1],{bevel:0,skip:[0,1,3,4,5]}))
  out.add(F.DARK_STEEL,...[[x0-w/2,z0-w/2],[x1+w/2,z0-w/2],[x0-w/2,z1+w/2],[x1+w/2,z1+w/2],[(x0+x1)/2,z0-w/2],[(x0+x1)/2,z1+w/2]].map(([a,b])=>bolt([a,y+.016,b],[0,1,0],.011,.009)))
}
// The two fans of the radiator below a round guard.
function fan(out,x,z,y,r){
  out.add(F.OWN,turned([[r+.045,-.03],[r+.045,.014],[r+.045,.014],[r+.032,.022],[r+.032,.022],[r,.022],[r,.022],[r,-.03]],22,.6).moved(x,y,z))
  out.add(F.GAP,turned([[r,-.06],[0,-.06]],20,0).moved(x,y,z))
  const wire=new Mesh()
  for(const q of [.3,.52,.76])wire.add(tube(Array.from({length:16},(_,i)=>[x+r*q*sin(TAU*i/16),y+.012,z+r*q*cos(TAU*i/16)]),.0075,4,{closed:true,wear:.8}))
  for(let i=0;i<12;i++){const a=TAU*i/12,s=sin(a),c=cos(a);wire.add(tube([[x+s*r*.12,y+.006,z+c*r*.12],[x+s*r,y+.006,z+c*r]],.0085,4,{caps:false,wear:.6}))}
  out.add(F.OWN,wire,turned([[.07,-.02],[.07,.02],[.07,.02],[.05,.03],[0,.032]],12,.5).moved(x,y,z))
  // Blades deep in the dark.
  for(let i=0;i<9;i++)out.add(F.DARK_STEEL,hexa([[.05,-.05,-.03],[r-.02,-.05,-.075],[r-.02,-.044,-.075],[.05,-.044,-.03]],[[.05,-.028,.03],[r-.02,-.028,.075],[r-.02,-.022,.075],[.05,-.022,.03]],{bevel:0}).turned(1,TAU*i/9).moved(x,y-.004,z))
  out.add(F.DARK_STEEL,boltRing([x,y+.02,z],[0,1,0],r+.022,10,.0095,.008))
}
const HIGH=1.575
function deck(close){
  const out=new Pile(),b=close?.01:0
  out.add(F.OWN,slab([-WIDE,LOW-.03,ENGINE],[WIDE,DECK-.004,STERN],{bevel:b,rim:close?.05:0,skip:[3,5]}))
  out.add(F.OWN,slab([-1.27,DECK-.02,ENGINE+.03],[1.27,HIGH,STERN-.06],{bevel:b,skip:[3]}))
  if(!close){
    out.add(F.GAP,...SIDES.map(s=>slab([Math.min(s*.12,s*1.12),HIGH,1.92],[Math.max(s*.12,s*1.12),HIGH+.008,2.42],{bevel:0,skip:[3]})),...SIDES.map(s=>turned([[.36,.008],[0,.008]],12,0).moved(s*.68,HIGH,3.0)))
    return out
  }
  for(const s of SIDES)grille(out,s<0?[-1.14,-.12]:[.12,1.14],[1.9,2.42],HIGH+.012,11)
  for(const s of SIDES)fan(out,s*.7,3.0,HIGH+.01,.37)
  // Service hatches between them, hinged and bolted.
  const lid=(x0,z0,x1,z1,h=.014)=>{
    out.add(F.GAP,slab([x0-.007,HIGH,z0-.007],[x1+.007,HIGH+.002,z1+.007],{bevel:0,skip:[3]}))
    out.add(F.OWN,slab([x0,HIGH-.01,z0],[x1,HIGH+h,z1],{bevel:.006,rim:.025,skip:[3]}))
    const w=.045
    out.add(F.DARK_STEEL,...[[x0+w,z0+w],[x1-w,z0+w],[x0+w,z1-w],[x1-w,z1-w]].map(([a,c])=>bolt([a,HIGH+h,c],[0,1,0],.017,.012)))
  }
  lid(-.27,2.52,.27,3.02);lid(-.27,3.06,.27,3.5);lid(-1.23,2.5,-1.08,3.5,.01);lid(1.08,2.5,1.23,3.5,.01)
  for(const z of [2.68,3.2])out.add(F.STEEL,tube(bent([[-.08,HIGH+.01,z],[-.08,HIGH+.055,z],[.08,HIGH+.055,z],[.08,HIGH+.01,z]],.025,3),.009,6,{caps:false,wear:.9}))
  // Fuel fillers under armoured caps with a chain.
  for(const s of SIDES){
    const x=s*1.46,z=2.18
    out.add(F.OWN,disc(.115,.02,18).moved(x,DECK-.004,z),disc(.085,.055,18,.012).moved(x,DECK,z),slab([x-.012,DECK+.05,z-.07],[x+.012,DECK+.078,z+.07],{bevel:.006}))
    out.add(F.STEEL,tube(slack([x+s*.02,DECK+.05,z+.08],[x-s*.05,DECK+.02,z+.2],.02,5),.005,4))
  }
  out.add(F.OWN,weld([-WIDE,DECK,ENGINE],[-1.28,DECK,ENGINE],[0,1,0],.01,.05),weld([1.28,DECK,ENGINE],[WIDE,DECK,ENGINE],[0,1,0],.01,.05))
  return out
}
// Two towing cables lie along the edges of the deck, clamped, an eye at each end.
function cables(out){
  for(const s of SIDES){
    const x=s*1.585,y=DECK+.019,path=[[x,y,-1.74],[x+s*.012,y,-.9],[x-s*.006,y,.1],[x+s*.01,y,1.1],[x,y,2.1],[x+s*.004,y,2.9],[x-s*.03,y,3.3]]
    out.add(F.DARK_STEEL,rope(path,.0185,{step:.065,n:6,strands:3,twist:.95}))
    for(const [z,turn] of [[-1.74,1],[3.3,-1]]){
      const X=z>0?x-s*.03:x
      out.add(F.STEEL,tube([[X,y,z+turn*.17],[X,y,z-turn*.015]],.028,8,{wear:.7}),
        tube(Array.from({length:10},(_,i)=>[X+.045*sin(TAU*i/10),y,z-turn*.075+.068*cos(TAU*i/10)]),.017,5,{closed:true,wear:.9}))
    }
    for(const z of [-1.2,-.1,1.35,2.72])out.join(clamp(.05),m=>m.moved(x,DECK,z))
  }
}
// Tools on the fenders beside the engine room.
function tools(out){
  const y=DECK+.03
  out.join(spade(),m=>m.turned(1,PI).moved(1.415,y,2.88))
  out.join(axe(),m=>m.moved(-1.42,y,2.95))
  out.join(crowbar(),m=>m.moved(-1.33,y-.008,2.86))
  out.join(hammer(),m=>m.turned(1,PI).moved(1.325,y,3.12))
  for(const [x,z] of [[1.37,2.55],[1.37,3.26],[-1.375,2.6],[-1.375,3.3]])out.join(clamp(.085,.05),m=>m.moved(x,DECK,z))
}

// ---- Stern -------------------------------------------------------------------
export const TAIL=[1.38,1.31,STERN+.075]
function stern(close){
  const out=new Pile(),b=close?.012:0,z=STERN
  out.add(F.OWN,slab([-WIDE,1.06,z-.03],[WIDE,DECK-.03,z+.03],{bevel:b,rim:close?.05:0,skip:[5]}))
  if(!close){
    out.add(F.GAP,slab([-.78,.98,z+.03],[.78,1.46,z+.05],{bevel:0,skip:[5]}))
    for(const s of SIDES)out.add(F.RUBBER,slab([s<0?-1.75:1.11,.55,z+.02],[s<0?-1.11:1.75,1.1,z+.034],{bevel:0}))
    return out
  }
  // The exhaust: a deep box full of heavy slats, burnt around its mouth.
  const x=.8,y0=.93,y1=1.46,w=.05
  out.add(F.OWN,slab([-x-w,y0-w,z],[x+w,y0,z+.12],{bevel:.01}),slab([-x-w,y1,z],[x+w,y1+w,z+.12],{bevel:.01}),slab([-x-w,y0-w,z],[-x,y1+w,z+.12],{bevel:.01}),slab([x,y0-w,z],[x+w,y1+w,z+.12],{bevel:.01}))
  out.add(F.GAP,slab([-x,y0,z+.03],[x,y1,z+.034],{bevel:0,skip:[0,1,2,3,5]}))
  const slats=louvres(-x,x,0,y1-y0,0,9,{lean:.55,thick:.014,deep:.085}).turned(0,-PI/2)
  out.add(F.RUSTY,slats.moved(0,y0,z+.075))
  for(const a of [-.4,0,.4])out.add(F.RUSTY,slab([a-.014,y0,z+.04],[a+.014,y1,z+.112],{bevel:0}))
  out.add(F.DARK_STEEL,bolts([-x-w/2,y0,z+.12],[-x-w/2,y1,z+.12],4,[0,0,1],.014,.011),bolts([x+w/2,y0,z+.12],[x+w/2,y1,z+.12],4,[0,0,1],.014,.011),
    bolts([-x+.1,y1+w/2,z+.12],[x-.1,y1+w/2,z+.12],7,[0,0,1],.014,.011),bolts([-x+.1,y0-w/2,z+.12],[x-.1,y0-w/2,z+.12],7,[0,0,1],.014,.011))
  for(const s of SIDES){
    // Tail lamps in a guard, a reflector, the flap behind the track.
    const [lx,ly,lz]=TAIL,q=s*lx
    out.add(F.OWN,cube([q,ly,z+.045],[.3,.13,.04],{bevel:.01}),stand(turned([[.066,0],[.066,.035],[.066,.035],[.054,.035]],14,.7),[q,ly,z+.06],[0,0,1]),...SIDES.map(k=>tube(bent([[q+k*.17,ly-.1,z+.03],[q+k*.17,ly-.1,z+.13],[q+k*.17,ly+.1,z+.13],[q+k*.17,ly+.1,z+.03]],.04,3),.01,6,{caps:false,wear:.95})))
    for(const k of [-.05,.05])out.add(F.OWN,tube([[q-.17,ly+k,z+.13],[q+.17,ly+k,z+.13]],.008,6,{wear:.95}))
    out.add(F.RED_LENS,stand(turned([[.028,0],[.028,.014],[.028,.014],[0,.018]],10,0),[s*1.58,1.19,z+.03],[0,0,1]),stand(turned([[.03,0],[.03,.012],[.03,.012],[0,.017]],10,0),[q+s*.1,ly,z+.065],[0,0,1]))
    out.add(F.AMBER_LENS,stand(turned([[.03,0],[.03,.012],[.03,.012],[0,.017]],10,0),[q-s*.1,ly,z+.065],[0,0,1]))
    out.add(F.RUBBER,slab([s<0?-1.77:1.1,.5,z+.034],[s<0?-1.1:1.77,1.1,z+.048],{bevel:.004}))
    out.add(F.OWN,slab([s<0?-1.78:1.09,1.07,z+.03],[s<0?-1.09:1.78,1.13,z+.062],{bevel:.005}))
    out.add(F.DARK_STEEL,bolts([s*1.15,1.1,z+.062],[s*1.72,1.1,z+.062],6,[0,0,1],.013,.01))
    // Steps to climb on.
    out.add(F.OWN,tube(bent([[s*.98-.12,.95,z],[s*.98-.12,.95,z+.1],[s*.98+.12,.95,z+.1],[s*.98+.12,.95,z]],.035,3),.013,7,{caps:false,wear:.95}))
  }
  // The box with the telephone for the men outside, and a stowage box beside it.
  out.add(F.OWN,cube([-1.13,1.36,z+.085],[.17,.2,.11],{bevel:.01}),cube([1.13,1.35,z+.085],[.17,.22,.11],{bevel:.01}))
  out.add(F.OWN,cube([-1.13,1.36,z+.145],[.14,.17,.012],{bevel:.004}),cube([1.13,1.35,z+.145],[.14,.19,.012],{bevel:.004}))
  out.add(F.RED,cube([1.13,1.35,z+.153],[.085,.022,.004],{bevel:0}),cube([1.13,1.35,z+.153],[.022,.085,.0041],{bevel:0}))
  out.add(F.STEEL,cube([-1.075,1.36,z+.155],[.014,.05,.014],{bevel:.003}))
  // Number plate: an invented sign and a row of blocks.
  out.add(F.CREAM,cube([1.42,1.445,z+.034],[.3,.075,.006],{bevel:0}))
  out.add(F.BLACK,...[0,1,2,3,4].map(i=>cube([1.31+i*.055,1.445,z+.038],[i%2?.03:.018,.042,.002],{bevel:0})))
  return out
}
// The collar below the turret.
const collar=close=>turned([[1.27,0],[1.27,.05],[1.27,.05],[1.24,.075]],close?56:18,.4).moved(0,DECK-.003,-.213)

export function hull(close){
  const out=new Pile().join(bow(close)).join(deck(close)).join(stern(close)).add(F.OWN,collar(close))
  if(!close)return out
  cables(out)
  tools(out)
  // A row of bolts and a weld along each side of the deck.
  for(const s of SIDES)out.add(F.DARK_STEEL,bolts([s*1.5,DECK,-1.55],[s*1.5,DECK,1.5],7,[0,1,0],.016,.011))
  return out
}
export {tub}
