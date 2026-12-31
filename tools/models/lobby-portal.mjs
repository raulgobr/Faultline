// What stands around the leaves: the wall of the bay with its openings, posts,
// side lights and transom, and what hangs beside a street door. The wall takes
// the place of the plain pane, so one looks through the lights into the lobby.
import {F,TAU,kit,slab,face,rimOf,rod,hose,panel,corners,bush} from './lobby-kit.mjs'

const L=2.6,HIGH=4          // half the bay, and the storey
const G=1.675,DOOR=.9,HEAD=2.6,TOP=3.44   // the glazed front: half width, door, its head, top
const IN=-.18
const both=make=>[-1,1].flatMap(make)

// The bare wall around the glazed front, seen from the lobby and in the reveals.
function shell(inner,lining){
  const parts=[slab(inner,2*L,HIGH-TOP,.3,0,(HIGH+TOP)/2,-.02,.002)]
  for(const s of [-1,1]){
    parts.push(slab(inner,L-G,TOP,.32,s*(L+G)/2,TOP/2,-.02,.002))
    // Lining and architrave on the side of the lobby.
    parts.push(slab(lining,.03,TOP,.36,s*(G+.012),TOP/2,-.005,.004),slab(lining,.13,TOP+.13,.03,s*(G+.075),TOP/2+.065,IN-.012,.008),
      slab(lining,.03,TOP+.13,.045,s*(G+.128),TOP/2+.065,IN-.016,.008),slab(lining,L-G-.15,.16,.02,s*(L+G+.15)/2,.08,IN-.008,.006))
  }
  parts.push(slab(lining,2*G+.3,.13,.03,0,TOP+.065,IN-.012,.008),slab(lining,2*G+.36,.03,.05,0,TOP+.14,IN-.018,.008))
  return parts
}
// Posts, transom and the frames of the lights. A light is .67 m wide.
function glazedFrame(metal,bead,{post=.08,deep=.14,rail=0,sill=.1}={}){
  const parts=[],z=.24
  for(const s of [-1,1]){
    parts.push(slab(metal,post,TOP,deep,s*(G-post/2),TOP/2,z,.008),slab(metal,.056,HEAD,.1,s*(DOOR+.036),HEAD/2,z+.02,.006))
    const x=s*(DOOR+.064+(G-post-DOOR-.064)/2),w=G-post-DOOR-.064,h=HEAD-sill
    parts.push(slab(metal,w,sill,.09,x,sill/2,z+.02,.006))
    for(const d of [1,-1]){
      const at=z+.03+d*.006,m=[[bead,kit.border(kit.rect(w,h,0,0,x,sill+h/2),kit.rect(w-.034,h-.034,.008,2,x,sill+h/2),{z0:0,z1:.022,bevel:.008})],
        [F.RUBBER,kit.border(kit.rect(w-.03,h-.03,0,0,x,sill+h/2),kit.rect(w-.046,h-.046,.006,2,x,sill+h/2),{z0:0,z1:.007,bevel:.002})]]
      parts.push(...(d>0?m:kit.mirror(m,2)).map(([f,mesh])=>[f,mesh.moved(0,0,at)]))
    }
    if(rail)parts.push(slab(bead,w,.045,.05,x,rail,z+.03,.008))
  }
  parts.push(slab(metal,2*G,.09,deep+.02,0,HEAD+.055,z,.008),slab(metal,2*G,.08,deep,0,TOP-.04,z,.008))
  parts.push(slab(bead,2*G-.02,.012,deep+.034,0,HEAD+.016,z,.004),slab(bead,2*G-.02,.012,deep+.034,0,HEAD+.094,z,.004))
  return parts
}
// A ribbed steel sill and the mats before and behind it.
function ground(edge,mat){
  const parts=[slab(edge,2*DOOR+.12,.012,.34,0,.006,.2,.003)]
  for(let i=0;i<9;i++)parts.push(slab(edge,2*DOOR+.08,.005,.012,0,.0135,.06+i*.035,.002))
  for(const x of [-.8,-.4,0,.4,.8])parts.push(...kit.screw({at:[x,.0125,.355],out:[0,1,0],r:.007}))
  parts.push(slab(edge,1.9,.014,1.06,0,.007,.96,.004),slab(mat,1.84,.018,1.0,0,.008,.96,.003))
  for(let i=0;i<24;i++)parts.push(slab(i%2?mat:F.PLASTIC,1.82,.007,.021,0,.0195,.48+i*.0415,.002))
  return parts
}
// The door station: camera eye, speaker, keys with name plates, a key switch.
function station(x,y,z,metal){
  const parts=[face(metal,.17,.43,x,y,z,z+.012,.004),rimOf(F.DARK_STEEL,.186,.446,.01,x,y,z,z+.006,.002),...corners(.17,.43,x,y,z+.012,{inset:.012})]
  parts.push(...kit.place([[F.CHROME,kit.disc(.021,0,.005,18)],[F.GLOSS_BLACK,kit.disc(.0165,.004,.0075,18)],[F.CLEAR,kit.dome(.0155,.007,16,3,.006)]],{at:[x,y+.165,z+.012]}))
  for(let i=0;i<5;i++)for(let j=0;j<3;j++)parts.push(...kit.place([[F.GAP,kit.disc(.0033,0,.0007,7,.0002)]],{at:[x-.026+i*.013,y+.092+j*.013,z+.012]}))
  for(let r=0;r<6;r++)for(const s of [-1,1]){
    const v=y+.052-r*.036
    parts.push(...kit.place([[F.CHROME,kit.disc(.0098,0,.004,14)],[F.STEEL,kit.disc(.0072,.003,.0062,12)]],{at:[x+s*.066,v,z+.012]}),
      face(F.WHITE,.044,.018,x+s*.03,v,z+.012,z+.0135,.0005),slab(F.GREY,.028,.0028,.0006,x+s*.03,v+.003,z+.0138,.0002),slab(F.GREY,.02,.0024,.0006,x+s*.027,v-.004,z+.0138,.0002))
  }
  parts.push(...kit.place([[F.BRASS,kit.disc(.0125,0,.005,14)]],{at:[x,y-.187,z+.012]}),slab(F.GAP,.002,.01,.002,x,y-.187,z+.0175,.0003),
    slab(F.LAMP,.03,.005,.002,x+.045,y-.187,z+.013,.0006))
  return parts
}
// An engraved plate on four studs. Lines stand for its small print.
function plaque(x,y,z,w,h,metal,ink=F.GAP){
  const parts=[face(metal,w,h,x,y,z+.012,z+.02,.003),rimOf(metal,w,h,.008,x,y,z+.02,z+.0235,.0015)]
  for(const a of [-1,1])for(const b of [-1,1])parts.push(rod(metal,[x+a*(w/2-.024),y+b*(h/2-.024),z],[x+a*(w/2-.024),y+b*(h/2-.024),z+.027],.007,10))
  const rows=[[.52,.026,.31],[.3,.008,.17],[.62,.007,.02],[.55,.007,-.1],[.6,.007,-.22],[.36,.007,-.34]]
  for(const [l,t,v] of rows)parts.push(slab(ink,w*l,t*h*2.6,.0012,x,y+v*h,z+.0202,.0003))
  return parts
}
// Letter boxes set in the wall: doors with a flap, a name and a lock.
function letters(x,y,z,cols,rows,metal){
  const w=.2,h=.115,W=cols*w+.05,HH=rows*h+.05,parts=[rimOf(metal,W+.03,HH+.03,.035,x,y,z,z+.03,.006),face(F.DARK_STEEL,W,HH,x,y,z,z+.006,.001)]
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const u=x+(i-(cols-1)/2)*w,v=y+(j-(rows-1)/2)*h
    parts.push(face(metal,w-.012,h-.012,u,v,z+.004,z+.02,.003),slab(F.GAP,w-.07,.009,.002,u,v+.027,z+.02,.0006),
      slab(metal,w-.06,.022,.006,u,v+.034,z+.023,.0025),face(F.WHITE,.062,.018,u-.03,v-.004,z+.02,z+.0215,.0005),slab(F.GREY,.04,.003,.0006,u-.032,v-.004,z+.0218,.0002),
      ...kit.place([[F.CHROME,kit.disc(.0085,0,.0045,12)]],{at:[u+.058,v-.012,z+.02]}),slab(F.GAP,.0016,.008,.001,u+.058,v-.012,z+.0248,.0002))
  }
  return parts
}
// A tub with a clipped tree beside the door.
function tub(x,z,make,{tall=.46,wide=.4,tree='ball'}={}){
  const parts=make(x,z,wide,tall)
  parts.push(slab(F.SOIL,wide-.07,.02,wide-.07,x,tall-.03,z,.004))
  if(tree==='ball')parts.push(rod(F.WOOD,[x,tall-.05,z],[x+.006,tall+.38,z],.016,7),bush(x,tall+.46,z,.215,560),bush(x,tall+.02,z,.15,200,.42))
  else parts.push(bush(x,tall+.2,z,.215,460,1.3),bush(x+.01,tall+.5,z,.165,330,1.35),bush(x,tall+.76,z,.1,170,1.5))
  return parts
}
const boxTub=(f,trim)=>(x,z,w,h)=>[
  slab(f,w,h-.05,w*.92,x,h/2+.01,z,.008),rimOf(trim,w+.01,h-.07,.03,x,h/2+.01,z+w*.46-.004,z+w*.46+.012,.005),
  slab(trim,w+.05,.045,.045,x,h-.022,z+w*.46,.01),slab(trim,w+.05,.045,.045,x,h-.022,z-w*.46,.01),
  slab(trim,.045,.045,w*.92,x-w/2,h-.022,z,.01),slab(trim,.045,.045,w*.92,x+w/2,h-.022,z,.01),slab(F.GAP,w-.06,.02,w*.8,x,.01,z,.002)]
const urn=f=>(x,z,w,h)=>[[f,kit.spin([[w*.3,0],[w*.3,.04],[w*.2,.07],[w*.16,.11],[w*.24,.16],[w*.44,.26],[w*.5,h-.08],[w*.56,h-.05],[w*.56,h-.01],[w*.5,h],[w*.44,h-.02],[w*.42,h-.08]],28).moved(x,0,z)]]

// Polished granite, bronze and a fan of brass over the door.
export function deco(){
  const parts=[...shell(F.PLASTER,F.WOOD),...glazedFrame(F.TINT,F.BRASS,{post:.09,rail:1.06,sill:.3}),...ground(F.BRASS,F.CARPET)]
  // Raised fields on the sills of the side lights.
  for(const s of [-1,1])parts.push(...panel(F.BRASS,.5,.19,s*1.255,.155,.305,{m:.03,d:.012}))
  // The fan: rays, two arcs and a rosette, in front of the transom light.
  const y0=HEAD+.105,z=.28
  parts.push(...kit.place([[F.BRASS,kit.turn([[.12,0],[.12,.012],[.1,.02],[.085,.014],[.06,.026],[0,.034]],28)]],{at:[0,y0+.01,z]}))
  for(let i=1;i<16;i++){
    const a=Math.PI*i/16,c=Math.cos(a),s=Math.sin(a),l=Math.min((TOP-.085-y0)/s,(G-.1)/Math.abs(c||1e-6))
    parts.push(rod(F.BRASS,[.1*c,y0+.1*s,z],[l*c,y0+l*s,z],i%2?.0058:.0085,6))
  }
  for(const r of [.3,.5])parts.push(hose(F.BRASS,kit.arc(r,.02,Math.PI-.02,30,[0,y0,z]),.008,6))
  for(const s of [-1,1])for(const r of [.72,.86])parts.push(rod(F.BRASS,[s*r,y0,z],[s*r,TOP-.09,z],.006,6))
  // Slabs of granite with open joints on a plinth, brass in the joints.
  const x0=G+.005,x1=L+.23,xm=(x0+x1)/2,w=x1-x0,front=.225
  for(const [a,b] of [[.36,1.3],[1.31,2.25],[2.26,3.43]])parts.push(slab(F.OWN,w,b-a,.05,xm,(a+b)/2,front,.005))
  for(const y of [1.305,2.255])parts.push(slab(F.BRASS,w,.008,.052,xm,y,front-.002,.001))
  parts.push(slab(F.OWN,w+.02,.35,.1,xm,.175,front+.012,.012),slab(F.BRASS,w,.012,.07,xm,.356,front+.006,.003))
  parts.push(slab(F.OWN,L-G,TOP,.05,-xm+.115,TOP/2,front,.005))
  // A fluted brass pilaster beside the frame.
  parts.push(slab(F.BRASS,.2,.11,.06,x0+.12,.42,front+.05,.008),slab(F.BRASS,.2,.16,.06,x0+.12,3.33,front+.05,.008),slab(F.TINT,.17,2.8,.02,x0+.12,1.86,front+.034,.004))
  for(let i=0;i<5;i++)parts.push(hose(F.BRASS,[[x0+.056+i*.032,.49,front+.043],[x0+.056+i*.032,3.24,front+.043]],.0125,8))
  for(const [y,k] of [[3.27,.22],[3.40,.235],[.49,.21]])parts.push(slab(F.BRASS,k,.018,.075,x0+.12,y,front+.05,.004))
  const at=x0+.72,on=front+.025
  parts.push(...station(at,1.42,on,F.BRASS),...plaque(at,1.9,on,.36,.28,F.BRASS))
  parts.push(...sconce(at,2.76,on))
  parts.push(...tub(at+.02,.52,boxTub(F.TINT,F.BRASS),{tree:'cone'}))
  return parts
}
// A stepped wall lamp of opal glass between brass fins.
function sconce(x,y,z){
  const parts=[slab(F.BRASS,.15,.42,.02,x,y,z+.01,.005),slab(F.BRASS,.11,.5,.02,x,y,z+.018,.005)]
  for(const [r,a,b] of [[.055,-.15,.15],[.042,-.2,.2]])parts.push([F.LAMP,kit.spin([[r*.98,a],[r,a+.01],[r,b-.01],[r*.98,b]],20).moved(x,y,z+.07)])
  for(const v of [-.21,-.152,0,.152,.21])parts.push([F.BRASS,kit.spin([[.03,-.007],[.066-Math.abs(v)*.06,-.006],[.066-Math.abs(v)*.06,.006],[.03,.007],[0,.007]],20).moved(x,y+v,z+.07)])
  for(const a of [-1,0,1])parts.push(slab(F.BRASS,.006,.36,.012,x+a*.036,y,z+.128-Math.abs(a)*.018,.002))
  parts.push([F.BRASS,kit.spin([[.03,0],[.022,.03],[.008,.05],[0,.075]],14).moved(x,y+.215,z+.07)],[F.BRASS,kit.spin([[0,-.075],[.008,-.05],[.022,-.03],[.03,0]],14).moved(x,y-.215,z+.07)])
  return parts
}

// Brushed steel frames, pale stone and light lines.
export function modern(){
  const parts=[...shell(F.WHITE,F.ALUMINIUM),...glazedFrame(F.ALUMINIUM,F.DARK_STEEL,{post:.07,sill:.09}),...ground(F.ALUMINIUM,F.RUBBER)]
  // The drive of the sliding doors with its cover, two sensors and a rail.
  parts.push(slab(F.ALUMINIUM,2*DOOR+.5,.17,.13,0,HEAD+.1,.36,.01),slab(F.GAP,2*DOOR+.44,.006,.004,0,HEAD+.045,.426,.001),slab(F.DARK_STEEL,2*DOOR+.36,.03,.07,0,HEAD+.008,.34,.004))
  for(const s of [-1,1])parts.push(...kit.screw({at:[s*(DOOR+.2),HEAD+.1,.425],r:.006}))
  parts.push(slab(F.GLOSS_BLACK,.24,.055,.05,0,HEAD+.12,.445,.014),slab(F.RED_LENS,.012,.012,.004,.09,HEAD+.12,.472,.002))
  for(const s of [-1,1])parts.push(...kit.place([[F.PLASTIC,kit.dome(.018,.012,14,3)]],{at:[s*.045,HEAD+.118,.468]}))
  // Bars and patch fittings of the glass above.
  for(const x of [-.56,.56])parts.push(slab(F.ALUMINIUM,.04,TOP-HEAD-.18,.06,x,(TOP+HEAD)/2+.01,.24,.005))
  for(const x of [-.56,.56])for(const y of [HEAD+.2,TOP-.17])for(const s of [-1,1])parts.push(...kit.place([[F.STEEL,kit.disc(.026,0,.012,18)]],{at:[x+s*.075,y,.262]}),
    slab(F.STEEL,.075,.02,.012,x+s*.04,y,.268,.004))
  // Large pale slabs with dark open joints, and a strip of light.
  const x0=G+.005,x1=L+.23,xm=(x0+x1)/2,w=x1-x0,front=.222
  for(const [a,b] of [[.13,1.18],[1.19,2.3],[2.31,3.43]])parts.push(slab(F.OWN,w-.09,b-a,.05,xm+.045,(a+b)/2,front,.003))
  parts.push(slab(F.DARK_STEEL,w,.12,.05,xm,.06,front-.01,.004),slab(F.GAP,w,TOP,.03,xm,TOP/2,front-.03,.002),slab(F.OWN,L-G,TOP,.05,-xm+.115,TOP/2,front,.003))
  parts.push(slab(F.ALUMINIUM,.06,TOP,.045,x0+.03,TOP/2,front,.004),slab(F.LAMP,.018,TOP-.3,.01,x0+.03,TOP/2+.02,front+.021,.003))
  const at=x0+.62,on=front+.025
  parts.push(...station(at-.2,1.42,on,F.STEEL),...letters(at+.2,1.5,on,2,4,F.ALUMINIUM),...plaque(at+.04,2.08,on,.52,.26,F.STEEL,F.DARK_STEEL))
  parts.push(...kit.camera({kind:'dome',at:[at+.28,2.86,on],out:[0,0,1]}))
  for(const s of [-1,1])parts.push(...kit.place([[F.ALUMINIUM,kit.turn([[.048,0],[.048,.17],[.044,.176],[.04,.17],[.036,.12]],22)],[F.LAMP,kit.disc(.036,.1,.122,18)]],{at:[at-.18,2.6+s*.01,on+.075],out:[0,s,0]}))
  parts.push(slab(F.ALUMINIUM,.06,.06,.06,at-.18,2.6,on+.03,.006))
  parts.push(...tub(at+.06,.52,boxTub(F.ALUMINIUM,F.STEEL),{tree:'ball',tall:.5}))
  return parts
}

// Limestone blocks, a wooden front and lanterns: the door of an old house.
export function house(){
  const parts=[...shell(F.PLASTER,F.WHITE),...glazedFrame(F.WOOD_TINT,F.WOOD_TINT,{post:.11,deep:.16,sill:.62}),...ground(F.BRASS,F.CARPET)]
  for(const s of [-1,1]){
    parts.push(...panel(F.WOOD_TINT,.48,.46,s*1.245,.33,.302,{m:.045,d:.018}))
    for(const y of [1.12,1.62,2.12])parts.push(slab(F.WOOD_TINT,.56,.022,.05,s*1.24,y,.27,.006))
    parts.push(slab(F.WOOD_TINT,.022,1.94,.05,s*1.24,1.62,.27,.006))
  }
  // Fanlight: radiating bars and a wavy ring as on the old terraces.
  const y0=HEAD+.105,z=.275
  for(let i=0;i<=12;i++){
    const a=Math.PI*i/12,c=Math.cos(a),s=Math.sin(a),l=Math.min((TOP-.09-y0)/Math.max(s,1e-6),1.5/Math.max(Math.abs(c),1e-6),1.6)
    if(i%12)parts.push(rod(F.WHITE,[.16*c,y0+.16*s,z],[l*c,y0+l*s,z],.0085,6))
  }
  parts.push(hose(F.WHITE,kit.arc(.16,0,Math.PI,20,[0,y0,z]),.011,7),hose(F.WHITE,Array.from({length:61},(_,i)=>{
    const a=Math.PI*i/60,r=.46+.035*Math.abs(Math.sin(a*6))
    return [r*Math.cos(a),y0+r*Math.sin(a),z]
  }),.009,6))
  // Pilasters of stone left and right, with base, neck and capital.
  const x0=G+.005,x1=L+.23,xm=(x0+x1)/2,w=x1-x0,front=.225
  for(let i=0;i<8;i++)parts.push(slab(F.STONE,w,.405,.055,xm,.36+.205+i*.415-.02,front,.012))
  parts.push(slab(F.STONE,w+.03,.34,.12,xm,.17,front+.01,.014),slab(F.STONE,L-G,TOP,.05,-xm+.115,TOP/2,front,.005))
  const p=x0+.13
  parts.push(slab(F.STONE,.22,2.6,.06,p,1.85,front+.05,.01),slab(F.STONE,.27,.2,.09,p,.46,front+.05,.012),slab(F.STONE,.25,.05,.08,p,.59,front+.05,.014),
    slab(F.STONE,.25,.04,.08,p,3.1,front+.05,.012),slab(F.STONE,.24,.12,.065,p,3.18,front+.05,.006),slab(F.STONE,.29,.05,.1,p,3.27,front+.055,.014),slab(F.STONE,.33,.07,.12,p,3.33,front+.06,.012))
  for(const x of [-.06,0,.06])parts.push(hose(F.STONE,[[p+x,.68,front+.075],[p+x,3.02,front+.075]],.014,7))
  const at=x0+.7,on=front+.0275
  parts.push(...kit.wallLamp({kind:'lantern',size:1.75,finish:F.BRASS,at:[at,2.42,on]}),...station(at-.12,1.42,on,F.BRASS),...plaque(at+.05,1.86,on,.38,.24,F.BRASS))
  parts.push(...letters(at+.17,1.38,on,1,3,F.BRASS))
  parts.push(...tub(at+.02,.54,urn(F.TERRACOTTA),{tree:'ball',tall:.5,wide:.42}))
  // A boot scraper by the step.
  for(const s of [-1,1])parts.push(hose(F.BLACK,[[1.12+s*.13,0,.5],[1.12+s*.13,.13,.5],[1.12+s*.165,.16,.5],[1.12+s*.15,.19,.5]],.009,7))
  parts.push(slab(F.BLACK,.26,.035,.008,1.12,.1,.5,.002))
  return parts
}
export {both,TAU}
