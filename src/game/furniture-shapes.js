import {BoxGeometry,CylinderGeometry,SphereGeometry} from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {vec,rot,TAU} from './common.js'
import {tube,bounds,boxed,panel,loft} from './bake.js'
import {BIT} from './room-kinds.js'

// Furniture that would take ten or more boxes, baked into one shape each. A
// storey holds hundreds of these. Metres, standing on y=0, front toward +z.
// Every triangle names its material in the whole part of u, see BIT.
const {CLOTH,DARK,CHROME,HARD,WHITE,SHADE,SCREEN,KEYS,SECOND,WOOD,GARMENT,GLASS}=BIT
const point=vec(),slope=vec()

class Model{
  constructor(){this.out=[]}
  // Everything that `draw` appends is made of `bit`.
  as(bit,draw){
    const from=this.out.length
    draw(this.out)
    for(let i=from;i<this.out.length;i+=8)this.out[i+6]=bit+.02+.96*Math.min(1,Math.max(0,this.out[i+6]))
    return this
  }
  mesh(bit,geometry,x,y,z,q){
    const g=geometry.index?geometry.toNonIndexed():geometry,{position,normal,uv}=g.attributes
    return this.as(bit,out=>{for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i)
      slope.fromBufferAttribute(normal,i)
      if(q){point.applyQuaternion(q);slope.applyQuaternion(q)}
      out.push(point.x+x,point.y+y,point.z+z,slope.x,slope.y,slope.z,uv.getX(i),uv.getY(i))
    }})
  }
  // Cushions are round, boards only lose their sharp edge, small fittings
  // stay plain boxes: rounding everything would triple the time to load.
  pad(bit,x,y,z,w,h,d,r=.03,q){
    const g=r<.013?new BoxGeometry(w,h,d):new RoundedBoxGeometry(w,h,d,r<.035?1:2,Math.min(r,w*.49,h*.49,d*.49))
    return this.mesh(bit,g,x,y,z,q)
  }
  drum(bit,x,y,z,r,h,top=r,sides=16,q){return this.mesh(bit,new CylinderGeometry(top,r,h,sides),x,y,z,q)}
  ball(bit,x,y,z,r,squash=1){return this.mesh(bit,new SphereGeometry(r,r<.05?8:16,r<.05?6:12).scale(1,squash,1),x,y,z)}
  bar(bit,r,...points){return this.as(bit,out=>tube(out,points.map(p=>vec(...p)),points.map(()=>r),r<.012?5:7))}
}

function officeChair(){
  const m=new Model()
  for(let i=0;i<5;i++){
    const a=i/5*TAU,x=Math.sin(a),z=Math.cos(a)
    m.bar(CHROME,.017,[x*.03,.115,z*.03],[x*.3,.075,z*.3]).ball(DARK,x*.3,.03,z*.3,.03)
  }
  m.drum(CHROME,0,.26,0,.025,.32,.025,10).pad(DARK,0,.415,0,.24,.04,.26)
  m.pad(CLOTH,0,.475,.02,.5,.085,.48,.04)
  m.pad(CLOTH,0,.86,-.245,.45,.56,.065,.032,rot(-.13))
  m.bar(DARK,.02,[0,.41,-.1],[0,.45,-.27],[0,.72,-.262])
  for(const s of [-1,1])m.bar(DARK,.014,[s*.2,.42,0],[s*.285,.45,0],[s*.285,.66,.02]).pad(DARK,s*.285,.675,.04,.065,.03,.25,.014)
  return m.out
}
function chair(){
  const m=new Model(),h=.45
  for(const s of [-1,1]){
    m.bar(WOOD,.017,[s*.2,0,.2],[s*.18,h,.18]).bar(WOOD,.017,[s*.2,0,-.23],[s*.18,h,-.19],[s*.185,.86,-.25])
  }
  m.pad(WOOD,0,h,0,.43,.035,.42,.015).pad(CLOTH,0,h+.028,.005,.4,.035,.39,.016)
  for(const y of [.62,.74,.84])m.pad(WOOD,0,y,-.2-(y-.45)*.12,.37,y>.8?.07:.035,.018,.008)
  return m.out
}
function stool(){
  const m=new Model()
  for(let i=0;i<4;i++){
    const a=(i+.5)/4*TAU,x=Math.sin(a),z=Math.cos(a)
    m.bar(DARK,.013,[x*.21,0,z*.21],[x*.13,.71,z*.13])
  }
  m.bar(DARK,.009,...Array.from({length:17},(_,i)=>[Math.sin(i/16*TAU)*.187,.25,Math.cos(i/16*TAU)*.187]))
  return m.drum(DARK,0,.715,0,.16,.02).drum(CLOTH,0,.75,0,.175,.055,.165).out
}
function lounge(width,seats){
  const m=new Model(),half=width/2,inner=(width-.34)/seats
  m.pad(CLOTH,0,.235,0,width-.06,.2,.82,.03).pad(CLOTH,0,.5,-.34,width-.1,.62,.17,.07)
  for(const s of [-1,1]){
    m.pad(CLOTH,s*(half-.085),.385,.01,.17,.46,.86,.07)
    for(const z of [-.33,.33])m.bar(WOOD,.018,[s*(half-.12),.14,z],[s*(half-.1),0,z*1.06])
  }
  for(let i=0;i<seats;i++){
    const x=(i-(seats-1)/2)*inner
    m.pad(CLOTH,x,.4,.06,inner-.012,.16,.68,.05).pad(CLOTH,x,.64,-.2,inner-.03,.4,.17,.075,rot(-.17))
  }
  if(seats>1)for(const s of [-1,1])
    m.pad(SECOND,s*(half-.38),.64,-.06,.4,.38,.13,.06,rot(-.34,s*-.3,s*.12))
  return m.out
}
function bedding(){
  const m=new Model()
  m.pad(WOOD,0,.17,.0,1.66,.22,2.1,.02).pad(WOOD,0,.55,-1.04,1.72,.95,.07,.02)
  m.pad(WHITE,0,.37,.01,1.56,.24,2.0,.06)
  // The duvet hangs over both sides and lies in long, soft folds.
  m.as(CLOTH,out=>loft(out,5,28,(v,a)=>{
    const c=Math.cos(a),s=Math.sin(a),grow=v<.5?1:1-(v-.5)*.16
    const x=Math.sign(s)*Math.pow(Math.abs(s),.36)*.86*grow,z=.28+Math.sign(c)*Math.pow(Math.abs(c),.36)*.79*grow
    return vec(x,.3+v*.27+.014*Math.sin(x*7+z*3)*v,z)
  }))
  for(const s of [-1,1])m.pad(WHITE,s*.39,.56,-.72,.66,.17,.42,.08,rot(.24,s*.06,0))
  return m.out
}
function desk(){
  const m=new Model()
  m.pad(HARD,0,.725,0,1.6,.03,.8,.006)
  for(const s of [-1,1]){
    m.pad(DARK,s*.74,.355,0,.05,.71,.06,.008).pad(DARK,s*.74,.015,0,.06,.03,.72,.008).pad(DARK,s*.74,.695,0,.05,.03,.7,.008)
  }
  return m.pad(DARK,0,.66,-.2,1.42,.07,.14,.01).out
}
// Screen, keyboard, mouse and a mat, standing on a desk top at y=0.
function workset(){
  const m=new Model()
  m.pad(DARK,0,.32,-.2,.62,.37,.03,.01).pad(DARK,0,.12,-.23,.05,.24,.03,.01).drum(DARK,0,.008,-.21,.11,.014)
  m.as(SCREEN,out=>panel(out,[vec(-.3,.145,-.1835),vec(.3,.145,-.1835),vec(.3,.495,-.1835),vec(-.3,.495,-.1835)]))
  m.pad(DARK,-.04,.011,.13,.43,.018,.135,.006)
  m.as(KEYS,out=>panel(out,[vec(-.245,.0212,.19),vec(.165,.0212,.19),vec(.165,.0212,.07),vec(-.245,.0212,.07)]))
  return m.ball(DARK,.27,.012,.14,.034,.55).out
}
function roundTable(){
  return new Model().drum(HARD,0,.735,0,.5,.03,.5,36).drum(DARK,0,.37,0,.045,.7,.035,14).drum(DARK,0,.014,0,.28,.026,.25,28).out
}
function toilet(){
  const m=new Model()
  m.as(WHITE,out=>loft(out,7,22,(v,a)=>{
    const r=[.12,.115,.12,.145,.175,.188,.19,.186][Math.round(v*7)],z=Math.cos(a)
    return vec(Math.sin(a)*r,v*.39,z*r*(z>0?1.42:1.05)+.03)
  }))
  // The bowl is a dark, shallow hollow under the raised seat.
  m.drum(DARK,0,.392,.06,.115,.006,.115,20).bar(WHITE,.022,...Array.from({length:21},(_,i)=>{
    const a=i/20*TAU,z=Math.cos(a)
    return [Math.sin(a)*.155,.405,z*.155*(z>0?1.4:1.05)+.03]
  }))
  m.pad(WHITE,0,.6,-.135,.36,.44,.03,.014,rot(-.1)).pad(WHITE,0,.6,-.27,.38,.38,.17,.03)
  return m.drum(CHROME,0,.8,-.27,.024,.016,.024,14).out
}
function basin(){
  const m=new Model()
  m.pad(WHITE,0,.42,-.06,.17,.84,.17,.05)
  m.pad(WHITE,0,.83,-.17,.56,.12,.12,.03).pad(WHITE,0,.83,.2,.56,.12,.05,.024).pad(WHITE,0,.785,.02,.5,.03,.4,.012)
  for(const s of [-1,1])m.pad(WHITE,s*.255,.83,.02,.05,.12,.42,.022)
  m.bar(CHROME,.013,[0,.88,-.16],[0,1.0,-.16],[0,1.03,-.12],[0,1.01,-.03]).pad(CHROME,.05,.93,-.16,.07,.014,.016,.006)
  return m.drum(CHROME,0,.803,.03,.02,.006,.02,12).out
}
function bathtub(){
  const m=new Model()
  m.pad(WHITE,0,.14,0,1.6,.05,.62,.02)
  for(const s of [-1,1])m.pad(WHITE,0,.29,s*.345,1.7,.58,.07,.03).pad(WHITE,s*.82,.29,0,.07,.58,.74,.03)
  m.bar(CHROME,.015,[-.75,.62,0],[-.75,.8,0],[-.62,.82,0],[-.58,.78,0])
  // A rail and a riser with the shower head.
  m.bar(CHROME,.01,[-.8,.8,-.3],[-.8,2.05,-.3],[-.55,2.1,-.2]).drum(CHROME,-.55,2.08,-.2,.09,.02,.05,18)
  return m.bar(CHROME,.011,[-.84,2.02,.36],[.84,2.02,.36]).out
}
function sink(){
  // Sits on a worktop at y=0: a steel rim, a dark bowl and a bent tap.
  const m=new Model().pad(CHROME,0,.004,.02,.52,.014,.42,.006).pad(DARK,0,.009,.04,.42,.009,.31,.004)
  return m.bar(CHROME,.012,[0,.01,-.15],[0,.26,-.15],[0,.31,-.11],[0,.29,-.02],[0,.25,-.015]).pad(CHROME,.06,.06,-.15,.08,.014,.016,.006).out
}
function doorLeaf(){
  // Hinged at x=0, closed along +x. Handles on both faces.
  const m=new Model().pad(HARD,.45,1.075,0,.9,2.13,.044,.004)
  for(const s of [-1,1])m.bar(CHROME,.009,[.83,1.04,s*.02],[.83,1.04,s*.062],[.72,1.04,s*.062]).drum(CHROME,.83,1.04,s*.026,.026,.008,.026,14,rot(TAU/4))
  for(const y of [.25,1.1,1.9])m.drum(CHROME,-.004,y,.026,.009,.1,.009,8)
  return m.out
}
function doorFrame(){
  // Unit width, centred. Lining plus an architrave on both faces.
  const m=new Model()
  for(const s of [-1,1])m.pad(HARD,s*.485,1.1,0,.03,2.2,.132,.004)
  m.pad(HARD,0,2.185,0,1,.03,.132,.004)
  for(const z of [-.068,.068]){
    for(const s of [-1,1])m.pad(HARD,s*.532,1.13,z,.07,2.26,.018,.005)
    m.pad(HARD,0,2.232,z,1.134,.07,.018,.005)
  }
  return m.out
}
function pendant(){
  // Hangs from y=0 to its rim at -.95.
  return new Model().bar(DARK,.004,[0,0,0],[0,-.72,0]).drum(DARK,0,-.012,0,.05,.024,.045,16)
    .drum(DARK,0,-.75,0,.05,.07,.035,16).drum(HARD,0,-.86,0,.2,.16,.055,28).drum(SHADE,0,-.938,0,.178,.008,.178,24).out
}
function globe(){
  return new Model().bar(DARK,.004,[0,0,0],[0,-.6,0]).drum(DARK,0,-.012,0,.05,.024,.045,16).drum(CHROME,0,-.61,0,.04,.05,.03,14).ball(SHADE,0,-.76,0,.15).out
}
function floorLamp(){
  return new Model().drum(DARK,0,.012,0,.15,.022,.14,24).bar(DARK,.009,[0,.02,0],[0,1.42,0]).drum(SHADE,0,1.53,0,.2,.26,.15,28).out
}
function tableLamp(){
  return new Model().drum(HARD,0,.13,0,.06,.24,.035,18).bar(CHROME,.006,[0,.24,0],[0,.32,0]).drum(SHADE,0,.4,0,.15,.2,.1,24).out
}
function extinguisher(){
  // Hangs on a wall behind it.
  return new Model().drum(HARD,0,.27,.1,.075,.42,.075,20).ball(HARD,0,.48,.1,.075,.7).drum(DARK,0,.555,.1,.02,.06,.02,10)
    .pad(DARK,0,.6,.13,.03,.022,.14,.008).bar(DARK,.01,[.01,.55,.12],[.09,.5,.15],[.095,.2,.14]).pad(WHITE,0,.3,.172,.09,.16,.012,.004)
    .pad(DARK,0,.3,.012,.05,.4,.02,.006).out
}
function clothesRail(){
  const m=new Model()
  for(const s of [-1,1])m.bar(DARK,.013,[s*.74,.03,0],[s*.74,1.52,0]).bar(DARK,.013,[s*.74,.03,-.24],[s*.74,.03,.24])
  m.bar(DARK,.013,[-.74,1.52,0],[.74,1.52,0])
  for(let i=0;i<17;i++){
    const x=(i-8)*.082,long=.62+.36*Math.abs(Math.sin(i*2.3+1)),lean=Math.sin(i*5.1)*.02,wide=.2+.03*Math.sin(i*1.7)
    m.bar(CHROME,.003,[x,1.53,0],[x,1.47,0])
    // Shoulders, body and hem of one garment, a few centimetres thick.
    m.as(GARMENT,out=>{
      const from=out.length
      loft(out,7,14,(v,a)=>{
        const s=Math.sin(a),c=Math.cos(a),span=v>.86?wide*(1-(v-.86)/.14*.8):wide*(1+.12*(1-v))
        const y=1.45-long+v*long
        return vec(x+lean*(1-v)+s*(.022+.007*Math.sin(c*9+i))*(v>.93?.5:1),y,Math.sign(c)*Math.pow(Math.abs(c),.7)*span)
      })
      for(let k=from;k<out.length;k+=8)out[k+7]=(i+.5)/17
    })
  }
  return m.out
}
function crate(){
  const m=new Model()
  for(const s of [-1,1]){
    m.pad(WOOD,0,.06,s*.19,.56,.05,.014,.004).pad(WOOD,0,.13,s*.19,.56,.05,.014,.004).pad(WOOD,s*.28,.1,0,.014,.16,.38,.004)
  }
  m.pad(WOOD,0,.012,0,.56,.018,.38,.004)
  for(let i=0;i<6;i++)for(let k=0;k<4;k++)m.ball(CLOTH,(i-2.5)*.088+(k%2)*.03-.015,.115+.045*Math.sin(i*2.1+k*3.7)*.5+.02,(k-1.5)*.087,.045)
  return m.out
}
function till(){
  return new Model().pad(DARK,0,.05,0,.38,.09,.36,.012).pad(DARK,0,.24,.02,.3,.22,.025,.01,rot(-.45))
    .as(SCREEN,out=>{const q=rot(-.45);panel(out,[[-.13,-.09],[.13,-.09],[.13,.09],[-.13,.09]].map(([x,y])=>vec(x,y,.0135).applyQuaternion(q).add(vec(0,.24,.02))))})
    .pad(WHITE,.14,.105,.1,.07,.03,.09,.01).out
}
function espresso(){
  const m=new Model().pad(CHROME,0,.33,-.04,.66,.26,.42,.03).pad(DARK,0,.05,0,.66,.07,.5,.015).pad(CHROME,0,.17,-.18,.64,.18,.1,.01)
  for(const s of [-1,1])m.drum(CHROME,s*.16,.19,.09,.035,.05,.035,14).bar(DARK,.013,[s*.16,.18,.1],[s*.16,.17,.27])
  for(let i=0;i<8;i++)m.drum(WHITE,(i%4-1.5)*.13,.49,-.12+(i>>2)*.12,.028,.06,.038,12)
  return m.pad(GLASS,.0,.29,.172,.3,.05,.006,.002).out
}
function ladder(){
  const m=new Model()
  for(const s of [-1,1]){
    for(const x of [-1,1])m.pad(CHROME,x*.22,.9,s*.28,.03,1.84,.055,.006,rot(s*-.3))
    for(let i=0;i<6;i++)m.pad(CHROME,0,.25+i*.27,s*(.5-(.25+i*.27)*.3),.42,.02,.05,.006)
  }
  return m.pad(DARK,0,1.79,0,.46,.03,.14,.01).out
}
function potted(){
  // A leaning bundle of stems with long blades, for the corners of rooms.
  const m=new Model().drum(HARD,0,.17,0,.14,.34,.18,24).drum(DARK,0,.335,0,.165,.012,.165,20)
  return m.out
}

// The baked models of a set of things on a desk come in three kinds, see
// tools/models/furniture-office.mjs. Without them all look like the first.
const builders={officeChair,chair,stool,sofa:()=>lounge(2.1,3),armchair:()=>lounge(.86,1),bedding,desk,workset,worksetTwin:workset,worksetLight:workset,roundTable,
  toilet,basin,bathtub,sink,doorLeaf,doorFrame,pendant,globe,floorLamp,tableLamp,extinguisher,clothesRail,crate,till,espresso,ladder,potted}
let baked
function bake(){
  baked={shapes:{},boxes:{}}
  for(const [name,build] of Object.entries(builders)){
    const mesh=build()
    baked.boxes[name]=bounds(mesh)
    baked.shapes[name]=boxed(mesh,baked.boxes[name])
  }
  return baked
}
export const roomShapes=()=>(baked??bake()).shapes
export const roomsBaked=()=>!!baked
// Middle and size of a model in its own metres.
export const roomBox=name=>(baked??bake()).boxes[name]
