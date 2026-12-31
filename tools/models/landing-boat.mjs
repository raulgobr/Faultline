import {Mesh,merge,sheet,steps,unit,vertex} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {railBeam,railHeight,waterBeam} from '../../src/game/hull-mesh.js'
import * as kit from './kit.mjs'
import {Build,brick,cube,lettering,mirrorZ,rod} from './landing-kit.mjs'

// The motor boat: a moulded hull on the lines of hull-mesh.js, so that it lies
// where shots and feet meet it, a teak sole between padded coamings, a foredeck
// with rail and anchor. Bow along +X, water line at y 0.
const L=8.2,B=2.6,LINE=.14,HIGH=.98
export const railY=x=>LINE+(railHeight(Math.min(.5,x/L))+.5)*HIGH
export const railZ=x=>Math.max(.03,railBeam(Math.min(.5,x/L))*B)
const rake=(u,v)=>u-(u>0?.055*(1-v)*(u/.5)**3:0)
const clampU=u=>Math.min(.5,Math.max(-.5,u))
// The side of the hull at the height v, 0 at the water line and 1 at the rail,
// with a spray rail low down and a soft fold below the stripe.
function skin(u,v,s=1,lift=0){
  const a=clampU(u),k=Math.max(0,v),flare=waterBeam(a)+(railBeam(a)-waterBeam(a))*k**1.35
  const fold=.022*Math.exp(-(((v-.2)/.045)**2))+.012*Math.max(0,Math.min(1,(v-.6)/.04))
  return [rake(a,v)*L,LINE+(railHeight(a)+.5)*HIGH*v,s*(Math.max(.004,flare)*B+(a>.47?fold*(.5-a)/.03:fold)+lift)]
}
const US=fine=>fine?[...steps(-.5,.3,26),...steps(.3,.5,18).slice(1)]:[-.5,-.3,-.05,.15,.28,.38,.45,.485,.5]
// A band of the side between two heights.
const band=(fine,v0,v1,s,lift=0,rows=2,u0=-.5,u1=.5)=>sheet(US(fine).filter(u=>u>=u0&&u<=u1),steps(v0,v1,rows),(u,v)=>skin(u,v,s,lift),{flip:s<0})
const railPath=(s,n,lift=0,out=0,from=-.5,to=.497)=>steps(from,to,n).map(u=>[u*L,railY(u*L)+lift,s*(railZ(u*L)+out)])
// Bend something flat onto the side: x is the way forward, y the share of the height.
const drape=(mesh,x,s)=>{
  const out=mesh.map(w=>{
    const u=(x+s*w[0])/L,v=w[1],p=skin(u,v,s),q=skin(u+.004,v,s),r=skin(u,v+.02,s)
    const a=q.map((e,k)=>e-p[k]),b=r.map((e,k)=>e-p[k]),n=unit((a[1]*b[2]-a[2]*b[1])*s,(a[2]*b[0]-a[0]*b[2])*s,(a[0]*b[1]-a[1]*b[0])*s)
    for(let k=0;k<3;k++){w[k]=p[k]+n[k]*(.004+w[2]);w[3+k]=n[k]}
  })
  return out
}

export function keel(fine){
  const b=new Build(fine),us=US(fine),low=(u,v)=>{
    const a=clampU(u),half=waterBeam(a)*B*(.12+.88*Math.max(0,v)**.62),lift=a>.2?((a-.2)/.3)**2*.42:0
    return [rake(a,0)*L-(a>0?.05*(1-v)*(a/.5)**4*L:0),-.5+.64*(lift*(1-v)+v),half]
  }
  for(const s of [1,-1])b.put(F.OWN,sheet(us,steps(.001,1,fine?6:2),(u,v)=>{const p=low(u,v);return [p[0],p[1],s*p[2]]},{flip:s<0}))
  const flat=new Mesh(),n=[0,-1,0]
  for(let i=1;i<us.length;i++){
    const [p,q]=[low(us[i-1],.001),low(us[i],.001)]
    flat.quad(...[[p,-1],[q,-1],[q,1],[p,1]].map(([a,s])=>vertex([a[0],a[1],a[2]*s],n,a[0],s)))
  }
  const back=new Mesh(),m=[-1,0,0],rows=steps(.001,1,4)
  for(let i=1;i<rows.length;i++){
    const p=low(-.5,rows[i-1]),q=low(-.5,rows[i])
    back.quad(...[[p,-1],[p,1],[q,1],[q,-1]].map(([a,s])=>vertex([a[0],a[1],a[2]*s],m,a[2]*s,a[1])))
  }
  b.put(F.OWN,flat,back)
  // Two lifting strakes on each side.
  if(fine)for(const s of [-1,1])for(const v of [.35,.68])b.put(F.OWN,kit.tubeMesh(steps(-.48,.36,16).map(u=>{const p=low(u,v);return [p[0],p[1]-.004,s*p[2]]}),t=>.022*Math.min(1,(1-t)*6),{n:4}))
  return b
}

export function side(fine){
  const b=new Build(fine),n=fine?44:10
  for(const s of [1,-1]){
    b.put(F.CERAMIC,band(fine,0,.62,s,0,fine?9:2),band(fine,.9,1,s,0,1))
    b.put(F.BLUE,band(fine,.62,.9,s,0,fine?3:1))
    if(fine)b.put(F.RED,band(true,.585,.605,s,.0025,1,-.5,.46))
    b.put(F.WHITE,band(fine,.0,.05,s,.003,1))
    // Rubber on the edge with a strip of steel in it.
    b.put(F.RUBBER,kit.tubeMesh(railPath(s,n,-.02,.012),fine?.034:.04,{n:fine?8:4}))
    if(fine)b.put(F.CHROME,kit.tubeMesh(railPath(s,n,-.02,.04),.0125,{n:6}))
    b.put(F.CERAMIC,sheet(steps(-.497,.492,fine?40:8),[0,1],(u,t)=>[u*L*.99,railY(u*L)+.012-.2*t,s*Math.max(.012,railZ(u*L)-.075-.02*t)],{flip:s>0}),
      sheet(steps(-.5,.497,fine?40:8),[0,1],(u,t)=>[u*L,railY(u*L)+.012,s*Math.max(.004,railZ(u*L)+.01-.09*t)],{up:true}))
  }
  // The transom, with a well for the engines.
  const stern=new Mesh(),m=[-1,0,0],p=(v,s)=>{const [,y,z]=skin(-.5,v,s);return vertex([-L/2,y,z],m,z,y)},rows=[0,.2,.45,.62,.9,1]
  for(let i=1;i<rows.length;i++)stern.quad(p(rows[i-1],-1),p(rows[i-1],1),p(rows[i],1),p(rows[i],-1))
  b.put(F.CERAMIC,stern)
  if(!fine)return b
  for(const s of [-1,1]){
    b.put(F.WHITE,drape(squash(lettering('BR 4471 H',.19)),2.05,s))
    // Vents, drains and the lamp at the bow.
    b.add(kit.louvre({w:.46,h:.13,blades:4,d:.018,frame:.016,screws:true,finish:F.CHROME,at:[-2.5,.52,s*(Math.abs(skin(-2.5/L,.5)[2])+.004)],out:[0,.12,s]}))
    for(const x of [-3.3,-1.1])b.add(kit.place([[F.CHROME,kit.turn([[.036,0],[.034,.008],[.022,.012],[.019,.004]],14)],[F.GAP,kit.disc(.02,0,.004,10,0)]],{at:[x,.34,s*(Math.abs(skin(x/L,.27)[2])+.002)],out:[0,.05,s]}))
    // Swim platforms beside the engines, and the ladder folded on one of them.
    for(let i=0;i<7;i++)b.put(F.WOOD,cube(true,[-4.4,.36,s*(.73+i*.063)],[.6,.03,.054],.007))
    b.put(F.CERAMIC,cube(true,[-4.4,.325,s*.92],[.62,.045,.5],.02))
    for(const z of [.76,1.08])b.put(F.STEEL,kit.tubeMesh(kit.bend([[-4.1,.12,s*z],[-4.5,.3,s*z],[-4.62,.3,s*z]],.05,3),.014,{n:7}))
    b.add(kit.grabHandle({w:.32,r:.011,stand:.05,finish:F.CHROME,at:[-4.1,.72,s*.96],out:[-1,0,0]}))
    b.add(kit.place(kit.tailLamp({w:.16,h:.05,d:.02,segments:[[F.RED_LENS,1]],screws:false}),{at:[-4.1,.55,s*1.0],out:[-1,0,0]}))
  }
  for(let i=0;i<3;i++)b.put(F.STEEL,rod([-4.5+i*.17,.39,.78],[-4.5+i*.17,.39,1.08],.011,7))
  for(const z of [.78,1.08])b.put(F.STEEL,rod([-4.66,.39,z],[-4.12,.39,z],.012,7))
  b.put(F.BLUE,lettering('SANDPIPER',.13,{y:.62}).turned(1,-Math.PI/2).moved(-L/2-.003,-.0,0))
  // Bow eye, and a towing eye on each side of the transom.
  b.add(kit.towHook({kind:'eye',w:.075,finish:F.CHROME,at:[3.86,.5,0],out:[1,.15,0]}))
  return b
}
// drape() takes heights as shares, letters come in metres.
const squash=mesh=>mesh.map(w=>{w[1]=.66+w[1]/HIGH})

// --- sole, coamings and side decks -------------------------------------------------------

const coamZ=x=>Math.min(1.03,railZ(x)-.13)
export function deck(fine){
  const b=new Build(fine),x0=-3.98,x1=.95,y=.755
  if(!fine){
    const us=[-.497,-.2,.1,.25,.36,.44,.485],mesh=new Mesh(),n=[0,1,0]
    const p=(u,s)=>vertex([u*L*.99,railY(u*L)-.17,s*Math.max(.01,railZ(u*L)-.06)],n,u,s)
    for(let i=1;i<us.length;i++)mesh.quad(p(us[i-1],1),p(us[i],1),p(us[i],-1),p(us[i-1],-1))
    b.put(F.OWN,mesh)
  }else{
    // Planks with black seams, a margin plank around them.
    b.put(F.BLACK,brick([(x0+x1)/2,y-.006,0],[x1-x0,.012,2.12]))
    for(let i=-15;i<=15;i++)for(const [from,to] of i%2?[[x0,-2.2],[-2.194,.1],[.106,x1]]:[[x0,-3.1],[-3.094,-.9],[-.894,x1]])
      b.put(F.WOOD,brick([(from+to)/2,y+.002,i*.066],[to-from,.008,.0605]))
    b.put(F.CERAMIC,brick([-.9,y+.004,0],[.62,.01,.62]))
    b.put(F.WOOD,...[0,1,2,3,4,5,6,7].map(i=>brick([-.9,y+.0105,-.24+i*.0685],[.56,.006,.062])))
    b.add(kit.place([[F.CHROME,kit.turn([[.045,0],[.043,.006],[.03,.008]],14)],[F.GAP,kit.disc(.031,0,.007,12,0)]],{at:[-1.13,y+.012,0],out:[0,1,0]}))
  }
  for(const s of [1,-1]){
    // A moulded coaming rises from the side deck, with a padded edge.
    const xs=steps(x0+.02,.92,fine?26:4),line=[[.0,-.16],[.03,.02],[.1,.20],[.16,.235],[.21,.225],[.235,.17],[.24,-.17]]
    b.put(F.CERAMIC,sheet(xs,steps(0,1,fine?12:3),(x,t)=>{
      const k=Math.max(0,Math.min(line.length-1.001,t*(line.length-1))),i=Math.floor(k),f=k-i,[a,c]=[line[i],line[i+1]],ends=Math.min(1,(x-x0)/.35)
      return [x,railY(x)+(a[1]+(c[1]-a[1])*f)*(.35+.65*ends),s*(railZ(x)-.075-(a[0]+(c[0]-a[0])*f))]
    },{flip:s>0}))
    if(!fine)continue
    const pad=steps(-3.5,.7,24).map(x=>[x,railY(x)+.232,s*(railZ(x)-.26)])
    b.put(F.CREAM,kit.tubeMesh(pad,t=>.05*(1+.05*Math.cos(t*kit.TAU*14)),{n:10,caps:'round',flat:.8}))
    for(const x of [-3.45,-1.6,.55])b.add(cleat([x,railY(x)+.03,s*(railZ(x)-.045)],0))
    // Side pockets with a net, speakers, a grab rail, courtesy lamps.
    for(const x of [-2.1,-.1]){
      b.add(kit.place([[F.PLASTIC,kit.border(kit.rect(.66,.17,.05,4),kit.rect(.6,.12,.035,4),{z1:.012,bevel:.004})],[F.GAP,kit.plate(kit.rect(.6,.12,.035,4),{z1:.003})],
        ...[-.24,-.16,-.08,0,.08,.16,.24].map(v=>[F.ROPE,rod([v-.05,-.055,.012],[v+.05,.055,.012],.003,4)]),...[-.24,-.16,-.08,0,.08,.16,.24].map(v=>[F.ROPE,rod([v+.05,-.055,.014],[v-.05,.055,.014],.003,4)])]
        ,{at:[x,.93,s*(railZ(x)-.318)],out:[0,0,-s]}))
    }
    b.add(kit.place([[F.CHROME,kit.turn([[.085,0],[.084,.012],[.07,.014]],22)],[F.PLASTIC,kit.turn([[.07,.012],[.03,.004],[.016,.016],[0,.018]],18)]],{at:[-1.1,.95,s*(railZ(-1.1)-.318)],out:[0,0,-s]}))
    b.add(kit.grabHandle({w:.4,r:.011,stand:.045,finish:F.CHROME,at:[-3.0,railY(-3)+.05,s*(railZ(-3)-.03)],out:[0,1,0]}))
    b.add(kit.fuelCap({kind:'cap',r:.045,at:[-2.4,railY(-2.4)+.02,s*(railZ(-2.4)-.05)],out:[0,1,0]}))
    // Fenders over the side on short lines.
    if(s>0)for(const x of [-2.9,1.35])b.add(fender([x,railY(x)-.42,s*(railZ(x)+.12)],railY(x)+.03))
    else for(const x of [-2.9,1.35])b.add(fender([x,railY(x)-.42,s*(railZ(x)+.12)],railY(x)+.03))
  }
  return b
}
function cleat(p,yaw){
  return kit.place([[F.CHROME,merge(kit.tubeMesh(kit.curve([[-.1,.052,0],[-.05,.047,0],[.05,.047,0],[.1,.052,0]],3),t=>.007+.007*Math.sin(Math.PI*t),{n:8}),
    rod([-.03,0,0],[-.03,.045,0],.011,8),rod([.03,0,0],[.03,.045,0],.011,8),cube(true,[0,.004,0],[.12,.008,.04],.003))]],{at:p,yaw})
}
function fender([x,y,z],top){
  return [[F.WHITE,kit.spin([[0,-.27],[.06,-.265],[.1,-.21],[.105,0],[.1,.21],[.06,.265],[0,.27]],16).moved(x,y,z)],[F.BLUE,kit.spin([[.025,.25],[.045,.27],[.03,.32],[0,.33]],10).moved(x,y,z),],
    [F.ROPE,kit.tubeMesh([[x,y+.32,z],[x,top-.05,z-Math.sign(z)*.02],[x,top,z-Math.sign(z)*.15]],.008,{n:5})]]
}

// --- the moulded foredeck with rail, hatch and anchor -----------------------------------------

export function foredeck(fine){
  const b=new Build(fine),x0=.8,x1=3.98,crown=x=>.075+.235*Math.max(0,1-((x-x0)/3.1)**2)
  const at=(x,t)=>{const w=Math.max(.012,railZ(x)-.07),k=Math.abs(t);return [x,railY(x)-.005+crown(x)*(1-k**3.2),w*t]}
  b.put(F.CERAMIC,sheet(steps(x0,x1,fine?26:6),steps(-1,1,fine?20:6),(x,t)=>at(x,t),{up:true}))
  if(!fine)return b
  // Two lanes of non-slip, a hatch of smoked glass with hinges, a cushion.
  const up=(x,t,lift)=>{const p=at(x,t);return [p[0],p[1]+lift,p[2]]}
  for(const s of [-1,1])b.put(F.GREY,sheet(steps(1.15,3.35,18),steps(.62,.86,4),(x,t)=>up(x,s*t,.004),{up:true}))
  const [,h]=at(1.95,0)
  b.add(kit.place([[F.ALUMINIUM,kit.border(kit.rect(.74,.74,.1,5),kit.rect(.64,.64,.07,5),{z0:-.03,z1:.035,bevel:.008})],[F.WINDOW,kit.plate(kit.rect(.65,.65,.07,5),{z0:-.02,z1:.024,bevel:.006})],
    [F.STEEL,...[]]].filter(([,m])=>m),{at:[1.95,h+.0,0],out:[-.09,1,0]}))
  for(const z of [-.2,.2])b.add(kit.hinge({h:.08,at:[2.31,h+.015,z],out:[0,1,0],roll:0}))
  b.add(kit.grabHandle({w:.14,r:.008,stand:.03,at:[1.66,h+.055,0],out:[0,1,0],roll:Math.PI/2}))
  // The rail leans outwards on five posts a side and closes at the stem.
  for(const s of [-1,1]){
    const line=steps(1.25,3.86,16).map(x=>[x,railY(x)+.30+.06*(x-1.25)/2.6,s*Math.max(.09,railZ(x)-.03)])
    b.put(F.CHROME,kit.tubeMesh(kit.bend([[1.05,railY(1.05)+.0,s*(railZ(1.05)-.05)],...line],.1,3),.0135,{n:9}))
    for(const x of [1.7,2.3,2.9,3.4,3.8])b.put(F.CHROME,rod([x,railY(x)+.01,s*Math.max(.05,railZ(x)-.06)],[x,railY(x)+.30+.06*(x-1.25)/2.6,s*Math.max(.09,railZ(x)-.03)],.0105,8),
      kit.spin([[.03,0],[.029,.008],[.012,.014]],12).moved(x,railY(x)+.012,s*Math.max(.05,railZ(x)-.06)))
    b.add(cleat([3.3,railY(3.3)+.035,s*(railZ(3.3)-.12)],s*.45))
    b.add(kit.place([[F.CHROME,cube(true,[0,.02,0],[.12,.05,.05],.016)],[s>0?F.GREEN:F.RED_LENS,cube(true,[.03,.024,s*.018],[.07,.034,.036],.012)]],{at:[3.55,railY(3.55)+.03,s*(railZ(3.55)-.05)]}))
  }
  b.put(F.CHROME,rod([3.86,railY(3.86)+.36,-.09],[3.86,railY(3.86)+.36,.09],.0135,9))
  // Anchor on its roller, chain into the locker, and a coiled line.
  const y=railY(3.8)+.05
  b.put(F.STEEL,cube(true,[3.98,y-.01,.055],[.5,.05,.008],.003),cube(true,[3.98,y-.01,-.055],[.5,.05,.008],.003),rod([4.16,y-.01,-.055],[4.16,y-.01,.055],.026,12))
  b.put(F.GALVANISED,rod([3.55,y+.05,0],[4.22,y+.02,0],.016,8),...[-1,1].map(s=>kit.plate([[0,0],[.26,.02],[.05,.13]],{z0:-.006,z1:.006,back:true}).turned(0,s*1.9).moved(4.05,y-.02,s*.01)),kit.tubeMesh([[4.2,y+.03,-.12],[4.2,y+.03,.12]],.012,{n:6}))
  b.add(kit.chain({path:[[3.55,y+.05,0],[3.38,y+.06,0],[3.2,y+.05,0]],r:.006,n:5}))
  b.put(F.CHROME,kit.spin([[.07,0],[.07,.02],[.045,.05],[.05,.09],[.03,.1],[0,.1]],16).moved(3.16,railY(3.16)+.09,0))
  return b
}

// --- outboard engine: cowl and leg, each on its own ----------------------------------------------

export function cowl(fine){
  const b=new Build(fine),[x,y]=[-4.3,1.02]
  const shape=t=>{const k=Math.max(0,1-Math.abs(t*2-1)**(t>.5?3.2:7));return k**.42}
  const hood=sheet(steps(0,kit.TAU,fine?28:10),steps(0,1,fine?14:4),(a,t)=>{
    const p=.62,c=Math.cos(a),s=Math.sin(a),w=.12+.88*shape(t),lean=(t-.4)*.1
    return [x+lean+.315*w*Math.sign(c)*Math.abs(c)**p*(c>0?.94:1),y-.24+.55*t,.215*w*Math.sign(s)*Math.abs(s)**p*(1-.18*t)]
  },{h:.004,k:.004,flip:true})
  b.put(F.GLOSS_BLACK,hood)
  b.put(F.PLASTIC,cube(fine,[x,y-.235,0],[.56,.13,.36],.05))
  if(!fine)return b
  b.put(F.RUBBER,kit.tubeMesh(steps(0,kit.TAU,26).slice(0,-1).map(a=>{const c=Math.cos(a),s=Math.sin(a);return [x+.302*Math.sign(c)*Math.abs(c)**.62*(c>0?.94:1),y-.165,.2*Math.sign(s)*Math.abs(s)**.62]}),.011,{n:6,closed:true}))
  for(const s of [-1,1]){
    const wall=parts=>kit.place(parts,{at:[x-.0,y,s*.197],out:[0,.14,s]})
    b.add(wall([[F.RED,kit.plate([[-.24*s,.02],[.25*s,.075],[.25*s,.1],[-.24*s,.05]],{z0:.006,z1:.0095})],[F.CHROME,lettering('225',.085,{y:-.085,z:.011})]]))
  }
  b.add(kit.slats({w:.24,h:.09,at:[x-.3,y+.13,0],out:[-1,.35,0]}))
  b.add(kit.latch({w:.03,h:.09,at:[x-.285,y-.19,0],out:[-1,0,0]}))
  b.put(F.CHROME,cube(true,[x+.05,y+.302,0],[.2,.012,.05],.005))
  return b
}
export function leg(fine){
  const b=new Build(fine),x=-4.42
  const strut=(y0,y1,l0,l1,w0,w1,lean=0)=>sheet(steps(0,kit.TAU,fine?18:8),steps(0,1,fine?5:1),(a,t)=>[x+.02+lean*t+(l0+(l1-l0)*t)*Math.cos(a)*(Math.cos(a)<0?1.15:.85),y0+(y1-y0)*t,(w0+(w1-w0)*t)*Math.sin(a)],{flip:true})
  b.put(F.DARK_STEEL,strut(-.12,.8,.13,.2,.045,.12,.08))
  b.put(F.DARK_STEEL,cube(fine,[x-.03,.02,0],[.44,.022,.26],.008))
  if(!fine)return b
  // Gear case, propeller, clamp on the transom and its tilt ram.
  b.add(kit.place([[F.DARK_STEEL,kit.turn([[0,-.3],[.03,-.28],[.062,-.18],[.07,0],[.062,.16],[.045,.22],[0,.23]],16)]],{at:[x,-.17,0],out:[-1,0,0]}))
  for(let i=0;i<3;i++)b.put(F.STEEL,sheet(steps(-.55,.55,6),steps(.03,.17,5),(a,r)=>[x-.27-.055*Math.sin(a*1.5),-.17+Math.cos(a*1.2)*r,Math.sin(a*1.2)*r],{}).turned(0,0).map(rotate(i*kit.TAU/3)),
    sheet(steps(-.55,.55,6),steps(.03,.17,5),(a,r)=>[x-.273-.055*Math.sin(a*1.5),-.17+Math.cos(a*1.2)*r,Math.sin(a*1.2)*r],{flip:true}).map(rotate(i*kit.TAU/3)))
  b.put(F.DARK_STEEL,kit.plate([[-.12,-.1],[.09,0],[-.02,0],[-.2,-.13]],{z0:-.012,z1:.012,back:true}).moved(x,-.22,0))
  for(const s of [-1,1])b.put(F.DARK_STEEL,cube(true,[-4.17,.66,s*.115],[.17,.46,.03],.012),cube(true,[-4.09,.8,s*.115],[.08,.16,.09],.02))
  for(const s of [-1,1])for(const y of [.5,.62])b.add(kit.bolt({r:.016,at:[-4.235,y,s*.07],out:[-1,0,0]}))
  b.put(F.DARK_STEEL,rod([-4.15,.4,0],[-4.24,.58,0],.036,12))
  b.put(F.CHROME,rod([-4.24,.58,0],[-4.3,.72,0],.018,10))
  b.add(kit.cable({path:[[-4.12,.93,.06],[-4.0,1.06,.1],[-3.85,.95,.16],[-3.8,.8,.2]],r:.016}),kit.cable({path:[[-4.12,.9,-.05],[-4.0,1.0,-.02],[-3.86,.92,.04],[-3.8,.8,.06]],r:.011}))
  return b
}
const rotate=angle=>v=>{
  const c=Math.cos(angle),s=Math.sin(angle),oy=-.17
  for(const [i,o] of [[1,oy],[4,0]]){const y=v[i]-o,z=v[i+1];v[i]=o+y*c-z*s;v[i+1]=y*s+z*c}
}
