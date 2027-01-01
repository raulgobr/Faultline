import {F,bag,pair,box,face,rod,beam,range,sides} from './goldfield-tools.mjs'

// Half a bay of a greenhouse, from the ridge at x=0 out to the wall at x=4.5, and its
// end with a sliding door. The panes are real glass: one looks through three houses.
export const GLASS={half:4.5,bay:4,eave:2.4,ridge:4.3}
const {half,bay,eave,ridge}=GLASS
const roofAt=x=>ridge-(ridge-eave)*x/half
function halfBay(close){
  const b=bag(),bars=close?6:3,bead=close?.05:.075
  const pane=(p,q,r,s)=>b.put(F.CLEAR,face(p,q,r,s))
  if(close)for(let i=0;i<bars;i++){
    const z0=-bay/2+i*bay/bars+.02,z1=z0+bay/bars-.04
    pane([half,.42,z1],[half,.42,z0],[half,eave/2+.18,z0],[half,eave/2+.18,z1])
    pane([half,eave/2+.24,z1],[half,eave/2+.24,z0],[half,eave-.04,z0],[half,eave-.04,z1])
    for(let k=0;k<3;k++){const x0=.05+k*(half-.05)/3,x1=x0+(half-.05)/3-.03;pane([x1,roofAt(x1)+.03,z1],[x1,roofAt(x1)+.03,z0],[x0,roofAt(x0)+.03,z0],[x0,roofAt(x0)+.03,z1])}
  }else{
    pane([half,.42,bay/2],[half,.42,-bay/2],[half,eave,-bay/2],[half,eave,bay/2])
    pane([half,eave+.03,bay/2],[half,eave+.03,-bay/2],[0,ridge+.03,-bay/2],[0,ridge+.03,bay/2])
  }
  for(let i=0;i<=bars;i++){
    const z=-bay/2+i*bay/bars,w=i===0||i===bars?bead:bead*.8
    b.put(F.WHITE,box(half,(eave+.4)/2,z,.06,eave-.4,w,'tb'),beam([half,eave,z],[0,ridge,z],w,.07,close?'':'e'))
  }
  // Foot wall, gutter, ridge and the purlins that tie the bars.
  b.put(F.CONCRETE,box(half,.2,0,.16,.42,bay)).put(F.WHITE,box(half,eave/2+.21,0,.07,.06,bay),box(.02,ridge+.05,0,.12,.12,bay)).put(F.GALVANISED,box(half+.05,eave+.02,0,.2,.1,bay))
  for(const k of [1/3,2/3])b.put(F.WHITE,box(half*k,roofAt(half*k)-.02,0,.05,.06,bay))
  if(close){
    // A portal of light steel, heating pipes along the wall, a vent flap on the ridge.
    b.put(F.GALVANISED,rod([half-.12,0,-bay/2],[half-.12,eave-.05,-bay/2],.035,6),rod([half-.12,eave-.05,-bay/2],[0,ridge-.12,-bay/2],.032,6),rod([half-.12,eave-.1,-bay/2],[0,eave-.1,-bay/2],.02,5),rod([1.6,eave-.1,-bay/2],[1.1,ridge-.55,-bay/2],.016,5))
    for(const y of [.16,.3])b.put(F.GREEN,rod([half-.2,y,-bay/2],[half-.2,y,bay/2],.028,6))
    b.put(F.CLEAR,face([1.25,ridge+.02,1.3],[1.25,ridge+.02,-1.3],[.1,ridge+.14,-1.3],[.1,ridge+.14,1.3])).put(F.WHITE,...sides.map(s=>beam([1.25,ridge+.02,s*1.3],[.1,ridge+.14,s*1.3],.05,.05)),box(1.25,ridge+.02,0,.05,.05,2.64))
    b.put(F.STEEL,...sides.map(s=>rod([.8,ridge-.38,s*.9],[1.2,ridge,s*.9],.012,4)))
  }
  return b
}
function glassEnd(close){
  const b=bag(),w=half*2,at=x=>roofAt(Math.abs(x)),n=close?10:6,door=1.15
  for(let i=0;i<n;i++){
    const x0=-half+i*w/n+.03,x1=x0+w/n-.06,low=Math.abs((x0+x1)/2)<door?2.36:.42
    b.put(F.CLEAR,face([x0,low,0],[x1,low,0],[x1,at(x1)-.03,0],[x0,at(x0)-.03,0]))
  }
  for(let i=0;i<=n;i++){const x=-half+i*w/n,low=Math.abs(x)<door-.05?2.36:.4;b.put(F.WHITE,box(x,(low+at(x))/2,0,.06,at(x)-low,.07))}
  for(const s of sides)b.put(F.WHITE,beam([s*half,eave,0],[0,ridge,0],.09,.09)).put(F.CONCRETE,box(s*(half+door)/2,.2,0,half-door,.42,.16))
  b.put(F.WHITE,box(0,eave,0,w,.07,.07))
  // Two sliding leaves on their rail, one pushed aside.
  b.put(F.GALVANISED,box(.6,2.42,.12,3.7,.1,.08))
  for(const x of [-.55,1.75]){
    b.put(F.WHITE,...sides.map(s=>box(x+s*.52,1.2,.12,.07,2.3,.05)),...[.1,1.15,2.3].map(y=>box(x,y,.12,1.1,.08,.05))).put(F.CLEAR,face([x-.5,.12,.12],[x+.5,.12,.12],[x+.5,2.28,.12],[x-.5,2.28,.12]))
  }
  if(close)b.put(F.STEEL,rod([-.12,1,.17],[-.12,1.35,.17],.014,6)).put(F.DARK_STEEL,...[-.9,-.2,1.4,2.1].map(x=>rod([x,2.38,.18],[x,2.38,.21],.05,8,true)))
  return b
}
// A row of tomato plants on strings, over its gutter; four metres of it.
function vines(close){
  const b=bag(),n=close?9:4
  b.put(F.WHITE,box(0,.35,0,.34,.14,4,'b')).put(F.SOIL,box(0,.425,0,.28,.02,4,'b'))
  let k=7
  const roll=()=>(k=k*16807%2147483647)/2147483647
  for(let i=0;i<n;i++){
    const z=-2+(i+.5)*4/n
    b.put(F.GREEN,rod([0,.42,z],[.03,2.3,z],.016,4))
    for(let j=0;j<(close?13:6);j++){
      const y=.55+roll()*1.75,a=roll()*6.283,l=(close?.3:.5)+roll()*.2,c=Math.cos(a),s=Math.sin(a),t=l*.42
      b.put(F.LEAF,face([0,y,z],[c*l*.5-s*t,y+.05,z+s*l*.5+c*t],[c*l,y-.12,z+s*l],[c*l*.5+s*t,y+.05,z+s*l*.5-c*t]),face([0,y,z],[c*l*.5+s*t,y+.04,z+s*l*.5-c*t],[c*l,y-.13,z+s*l],[c*l*.5-s*t,y+.04,z+s*l*.5+c*t]))
    }
    if(close)for(let j=0;j<4;j++){const y=.7+roll()*1.1,a=roll()*6.283;b.put(F.RED,box(Math.cos(a)*.13,y,z+Math.sin(a)*.13,.08,.075,.08))}
  }
  return b
}

export function* glass(){
  yield* pair('farmGlass',[half/2,2.2,0],[half+.3,4.6,bay],halfBay,{shade:false})
  yield* pair('farmGlassEnd',[0,2.2,.05],[half*2,4.6,.3],glassEnd,{shade:false})
  yield* pair('farmVines',[0,1.25,0],[1,2.5,4],vines,{shade:{reach:.3,strength:.6}})
}
export {range}
