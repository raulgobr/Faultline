import {F,HERE,TAU,around,bx,dice,holed,kit,letters,moulding,quad} from './hospital-tools.mjs'
import {Mesh,sheet,steps} from '../../src/game/automotive-mesh.js'

// The landing deck on the roof of Northbank General. Its frame stands in the
// middle of the roof, y=0 on the covering, the stair house towards -z.
const HALF=10.4,NET=1.35
function side(rng){
  const out=[],frame=new Mesh(),wires=new Mesh()
  // Kerb with a rounded nose, lights of the edge, drain grating.
  out.push([F.GALVANISED,moulding(-HALF-.12,HALF+.12,[[HALF-.05,0],[HALF+.12,0],[HALF+.12,.15],[HALF+.09,.18],[HALF-.02,.18],[HALF-.05,.15]])],
    [F.YELLOW,bx(-HALF+.1,HALF-.1,.18,.183,HALF-.015,HALF+.085,.001)],[F.DARK_STEEL,bx(-HALF,HALF,.036,.05,HALF-.3,HALF-.1,.003)])
  const bars=new Mesh()
  for(let x=-HALF+.05;x<HALF;x+=.09)bars.add(quad([x,.06,HALF-.11],[x+.03,.06,HALF-.11],[x+.03,.06,HALF-.29],[x,.06,HALF-.29],[0,1,0]))
  out.push([F.GALVANISED,bars])
  // Safety net on arms that lean outwards.
  const at=(x,u)=>[x,.1+u*.42,HALF+.14+u*NET]
  for(let i=0;i<=12;i++){
    const x=-HALF+i*HALF/6
    frame.add(kit.bar(at(x,0),at(x,1),.022,6),kit.bar([x,.02,HALF+.62],at(x,.62),.014,5))
  }
  frame.add(kit.bar(at(-HALF,1),at(HALF,1),.024,6),kit.bar(at(-HALF,.02),at(HALF,.02),.018,6))
  for(let x=-HALF;x<HALF;x+=.13)wires.add(kit.bar(at(x,0),at(x,1),.0035,3,false))
  for(let u=.09;u<1;u+=.095)wires.add(kit.bar(at(-HALF,u),at(HALF,u),.0035,3,false))
  out.push([F.GALVANISED,frame],[F.STEEL,wires])
  for(const x of [-7.8,-2.6,2.6,7.8])out.push(...kit.place(edgeLamp(),{at:[x,.18,HALF+.03]}))
  return kit.gather(out)
}
const edgeLamp=()=>[[F.YELLOW,kit.spin([[.08,0],[.08,.02],[.055,.03],[.05,.07]],12)],[F.LAMP,kit.spin([[.047,.07],[.047,.115],[.03,.135],[0,.14]],12)],[F.DARK_STEEL,kit.gather([0,1,2].flatMap(i=>kit.place([[0,kit.tubeMesh([[.058,.05,0],[.058,.13,0],[.0,.158,0]],.004,{n:4})]],{yaw:i*TAU/3})))[0][1]]]
function windsock(){
  const out=[],sock=[new Mesh(),new Mesh()]
  out.push([F.WHITE,kit.spin([[.06,0],[.05,2.4],[.035,2.42],[.032,4.6],[0,4.62]],10)],[F.STEEL,kit.spin([[.0,.03],[.17,.03],[.17,0]],16)])
  for(let i=0;i<4;i++)out.push(...kit.bolt({at:[.12*Math.cos(i*TAU/4+.8),.03,.12*Math.sin(i*TAU/4+.8)],out:[0,1,0],r:.012}))
  const path=u=>[.1+u*2.2,4.35-.5*u*u*1.2,.18*u*Math.sin(u*4)],r=u=>.3-.16*u
  for(let i=0;i<5;i++)sock[i%2].add(sheet(steps(0,TAU,14),steps(i/5,(i+1)/5,3),(a,u)=>{const [x,y,z]=path(u),k=r(u)*(1+.05*Math.sin(a*3+u*9));return [x+.3*k*Math.sin(a)*u,y+k*Math.sin(a),z+k*Math.cos(a)]}))
  for(const m of sock)m.add(m.reversed())
  out.push([F.ORANGE,sock[0]],[F.WHITE,sock[1]],[F.STEEL,kit.tubeMesh(kit.arc(.3,0,TAU,18).map(([a,b])=>[.1,4.35+a,b]),.01,{n:5,caps:false})],[F.STEEL,kit.bar([0,4.6,0],[.1,4.65,0],.01,5)])
  out.push(...kit.place(edgeLamp(),{at:[0,4.6,0]}))
  return kit.gather(out)
}
// Foam cabinet, extinguishers and rules beside the stair house; ramp and rail.
function house(){
  const z=-10.62,out=[],rail=new Mesh()
  out.push([F.WHITE,holed(around(2.4,2.5,0,1.25),around(2.14,2.26,0,1.13),z,z+.05,.008)])
  for(const s of [-1,1]){
    out.push([F.TINT,holed(around(1.03,2.2,s*.53,1.12),around(.46,.9,s*.53,1.62),z-.02,z+.022,.005)],[F.CLEAR,quad([s*.53-.23,1.17,z],[s*.53+.23,1.17,z],[s*.53+.23,2.07,z],[s*.53-.23,2.07,z],[0,0,1])],
      [F.STEEL,bx(s*.53-.46,s*.53+.46,.05,.35,z+.022,z+.026,.001)],[F.STEEL,kit.tubeMesh(kit.bend([[s*.1,1.28,z+.02],[s*.1,1.28,z+.08],[s*.1,.88,z+.08],[s*.1,.88,z+.02]],.03),.012,{n:7})])
  }
  out.push(...kit.place([[F.RED,kit.plate(kit.rect(1.0,.34,.01,2),{z0:0,z1:.012,bevel:.003})],[F.WHITE,letters('NO SMOKING',{y:.03,z:.0125,h:.075,w:.17})],[F.WHITE,letters('ROTORS TURN UNSEEN',{y:-.09,z:.0125,h:.042,w:.16})]],{at:[-1.86,1.9,z-.16]}))
  // The cabinet is open towards the deck: a hose on its reel.
  const x=1.92
  out.push([F.RED,kit.box(.9,1.1,.32,[x,.65,z+.02],.02)],[F.RED,kit.disc(.34,z+.18,z+.21,26,.008).moved(x,.68,0)],[F.STEEL,kit.disc(.06,z+.2,z+.25,12,.01).moved(x,.68,0)])
  for(let i=0;i<5;i++)out.push([F.BLACK,kit.tubeMesh(kit.arc(.16+i*.035,0,TAU,22,[x,.68,z+.225]),.018,{n:6,caps:false})])
  out.push(...kit.place(kit.valveWheel({r:.07}),{at:[x-.3,1.05,z+.2]}),...kit.place(kit.extinguisher({h:.55}),{at:[x+.62,0,z+.05]}),...kit.place(kit.extinguisher({h:.55}),{at:[x+.84,0,z+.05]}))
  out.push(...kit.place(kit.wallLamp({kind:'bulkhead',lit:true}),{at:[-1.5,2.45,z-.12]}))
  // Rails to both sides of the way onto the deck.
  for(const s of [-1,1]){
    const u=s*1.6
    rail.add(kit.tubeMesh(kit.bend([[u,0,z+.35],[u,1.05,z+.35],[u,1.05,z+1.9],[u,0,z+1.9]],.12,6),.024,{n:8}),kit.bar([u,.55,z+.35],[u,.55,z+1.9],.016,7))
  }
  out.push([F.YELLOW,rail])
  return kit.gather(out)
}
// A chiller on the roof: louvred coils, doors, fans under guards, pipes.
function plant(){
  const out=[],w=1.56,d=1.61,h=1.34
  out.push([F.GALVANISED,bx(-w,w,.06,.16,-d,d,.01)])
  for(const x of [-w+.1,w-.1])for(const z of [-d+.1,0,d-.1])out.push([F.RUBBER,kit.spin([[.06,0],[.06,.02],[.045,.03],[.06,.04],[.06,.06]],10).moved(x,0,z)])
  const blades=new Mesh(),posts=new Mesh(),bars=new Mesh()
  for(let k=0;k<4;k++){
    const wide=k%2?d:w,deep=k%2?w:d,put=m=>m.turned(1,k*TAU/4)
    for(let i=0;i<11;i++)if(k!==0||true)blades.add(put(moulding(-wide+.1,wide-.1,[[deep-.03,.22+i*.095],[deep+.02,.2+i*.095],[deep+.02,.208+i*.095],[deep-.03,.262+i*.095]])))
    for(const s of [-1,-.33,.33,1])posts.add(put(bx(s*(wide-.03)-.03,s*(wide-.03)+.03,.14,h-.01,deep-.05,deep+.026,.006)))
    posts.add(put(bx(-wide,wide,h-.08,h+.02,deep-.05,deep+.03,.008)))
  }
  out.push([F.GREY,blades],[F.CREAM,posts],[F.CREAM,bx(-w-.02,w+.02,h-.01,h+.035,-d-.02,d+.02,.01)])
  // Two fans, a control door with handle and plate, insulated pipes.
  for(const s of [-1,1])out.push(...kit.place(kit.fan({r:.56,blades:6,guard:'rings',d:.2}),{at:[s*.76,h+.17,0],out:[0,1,0]}))
  out.push([F.CREAM,kit.plate(kit.rect(.8,.92,.01,2,-.98,.68),{z0:d+.02,z1:d+.045,bevel:.006})],...kit.place(kit.latch({}),{at:[-.68,.7,d+.045]}),[F.YELLOW,kit.plate([[-1.05,.95],[-.91,.95],[-.98,1.07]],{z0:d+.045,z1:d+.048})])
  for(const x of [.7,.92,1.14])out.push([x>1?F.COPPER:F.GREY,kit.tubeMesh(kit.bend([[x,.42,d-.02],[x,.42,d+.22],[x,.09,d+.22],[x,.09,d+1.4]],.09,5),x>1?.02:.045,{n:9})])
  for(const z of [.55,1.1])out.push([F.GALVANISED,bx(.58,1.24,.02,.045,d+z,d+z+.05,.004)])
  return kit.gather(out)
}
export function* roof(){
  const edge=side(dice(2))
  yield {name:'hospitalDeck+',box:HERE,parts:kit.gather([0,1,2,3].filter(k=>k!==2).flatMap(k=>kit.place(edge,{yaw:k*TAU/4}))),shade:false}
  yield {name:'hospitalSock+',box:HERE,parts:windsock(),shade:{reach:.2}}
  yield {name:'hospitalStair+',box:HERE,parts:house(),shade:{reach:.4}}
  yield {name:'hospitalPlant+',box:HERE,parts:plant(),shade:{reach:.4}}
}
