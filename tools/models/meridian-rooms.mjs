// What stands in the storeys of Meridian: groups of furniture, each of them one
// shape, so that a whole floor costs half a dozen parts.
import {F,TAU,ball,bar,box,build,count,crisp,pipe,rod,turned,two} from './east-core.mjs'

const soft={bevel:.05},edge={bevel:.012}
const leaves=(x,y,z,r,seed,fine)=>build(b=>{
  // A bush of bent blades in a pot.
  const n=fine?26:9
  b.add(F.CERAMIC,turned(crisp([[r*.42,y],[r*.56,y+r*.85],[r*.5,y+r*.85]]),fine?16:7).moved(x,0,z))
  for(let i=0;i<n;i++){
    const a=i*2.4+seed,l=r*(1.3+i*7%5*.16),w=fine?.05:.1,lean=.35+i%4*.2,p=t=>[x+Math.sin(a)*Math.sin(lean*t*1.6)*l,y+r*.8+Math.sin(t*1.5)*l*1.15,z+Math.cos(a)*Math.sin(lean*t*1.6)*l]
    b.add(F.LEAF,bar(p(0),p(.55),w*r*2,.012,{caps:false}),bar(p(.55),p(1),w*r*1.5,.01,{caps:false}))
  }
})
const lampOver=(b,x,y,z,long,fine)=>{
  b.add(F.BLACK,box(x,y+.03,z,long,.05,.1,fine?edge:{}))
  b.add(F.LAMP,box(x,y,z,long-.06,.014,.07))
  for(const s of two)b.add(F.BLACK,rod([x+s*long*.4,y+.05,z],[x+s*long*.4,3.2,z],.006,3))
}
// A chair on a star foot. It looks to -z, where the table is.
const chair=fine=>build(b=>{
  b.add(F.CLOTH,box(0,.46,0,.48,.08,.48,fine?soft:{}),box(0,.83,.24,.46,.56,.07,fine?soft:{}))
  b.add(F.DARK_STEEL,rod([0,.08,0],[0,.42,0],.03,fine?8:4))
  for(const i of count(5)){const a=i/5*TAU;b.add(F.DARK_STEEL,bar([0,.1,0],[Math.sin(a)*.3,.05,Math.cos(a)*.3],.05,.04))}
  if(fine)for(const s of two)b.add(F.PLASTIC,bar([s*.27,.66,.16],[s*.27,.66,-.14],.06,.03),rod([s*.27,.46,.05],[s*.27,.66,.05],.014,5))
})
// A table with a screen, keyboard, papers, a mug and its lamp. Sits at +z.
const place=(fine,k)=>build(b=>{
  b.add(F.WOOD,box(0,.73,0,1.7,.035,.82,fine?edge:{}))
  for(const s of two)b.add(F.ALUMINIUM,box(s*.8,.36,0,.05,.7,.7))
  b.add(F.GLOSS_BLACK,box(0,1.12,-.2,.66,.4,.03,fine?edge:{}))
  b.add(F.SCREEN,box(0,1.125,-.183,.62,.35,.004))
  b.add(F.GREY,box(-.55,.34,.06,.42,.62,.6,fine?edge:{}))
  b.put(chair(fine),{x:k*.1,z:.72,yaw:k*.35})
  if(!fine)return
  b.add(F.ALUMINIUM,box(0,.86,-.24,.06,.24,.04),box(0,.755,-.22,.26,.012,.18))
  b.add(F.BLACK,box(-.02,.757,.12,.44,.014,.14),box(.33,.757,.12,.06,.02,.1,edge))
  b.add(F.WHITE,box(-.6,.753,.05,.21,.004,.3),box(-.52,.757,-.08,.21,.004,.3),turned(crisp([[.036,.75],[.042,.84],[.035,.84],[.03,.77]]),10).moved(.62,0,-.05))
  b.add([F.RED,F.BLUE,F.GREEN,F.YELLOW][(k+4)%4],box(.66,.83,-.3,.06,.16,.22),box(.59,.82,-.3,.05,.14,.22))
  for(let i=0;i<3;i++)b.add(F.DARK_STEEL,box(-.55,.16+i*.2,.365,.14,.016,.012))
})
export const desks=fine=>build(b=>{
  b.add(F.CARPET,box(0,.01,0,5.6,.02,4.6,{skip:'u'}))
  for(const x of two)for(const z of two)b.put(place(fine,x+z*2),{x:x*.95,z:z*.46,yaw:z>0?0:Math.PI})
  b.add(F.CANVAS,box(0,1,0,3.6,.56,.05,fine?edge:{}))
  for(const s of two)lampOver(b,0,2.5,s*.5,2.6,fine)
  b.put(leaves(2.35,0,0,.42,1,fine))
})
export const meeting=fine=>build(b=>{
  b.add(F.CARPET,box(0,.01,0,5.2,.02,4.2,{skip:'u'}))
  b.add(F.WOOD,box(0,.73,0,3.4,.05,1.25,fine?{bevel:.02}:{}))
  for(const s of two){b.add(F.DARK_STEEL,box(s*1.1,.36,0,.09,.7,.8,fine?edge:{}));b.put(chair(fine),{x:s*2.05,yaw:s*Math.PI/2})}
  for(const s of two)for(const i of [-1,0,1])b.put(chair(fine),{x:i*1.02,z:s*.95,yaw:(s>0?0:Math.PI)+i*.12})
  for(const s of two){b.add(F.BLACK,turned([[.27,2.28],[.06,2.5],[0,2.5]],fine?18:8).moved(s*.85,0,0),rod([s*.85,2.5,0],[s*.85,3.2,0],.008,3));b.add(F.LAMP,turned([[.25,2.29],[0,2.3]],fine?18:8).moved(s*.85,0,0))}
  if(!fine)return
  for(const s of two)for(const i of [-1,0,1]){b.add(F.WHITE,box(i*1.02+.1,.762,s*.38,.21,.006,.3));b.add(F.CLEAR,turned(crisp([[.03,.757],[.034,.87],[.03,.87]]),8).moved(i*1.02-.2,0,s*.34))}
  b.add(F.BLACK,turned(crisp([[.13,.757],[.13,.79],[0,.8]]),16))
})
const seatRow=(fine,w,seats)=>build(b=>{
  const o=fine?soft:{}
  b.add(F.LEATHER,box(0,.24,0,w,.26,.84,o),box(0,.58,-.36,w,.5,.2,o))
  for(const s of two)b.add(F.LEATHER,box(s*(w/2-.08),.42,0,.16,.42,.86,o))
  for(const i of count(seats))b.add(F.CLOTH,box((i-(seats-1)/2)*(w-.36)/seats,.43,.06,(w-.4)/seats,.14,.66,o))
  for(const x of two)for(const z of two)b.add(F.DARK_STEEL,box(x*(w/2-.1),.06,z*.34,.05,.12,.05))
})
export const lounge=fine=>build(b=>{
  b.add(F.CARPET,box(0,.012,.1,4,.024,3.2,{skip:'u'}))
  b.put(seatRow(fine,2.4,3),{z:-1.35})
  for(const s of two)b.put(seatRow(fine,1,1),{x:s*1.7,z:.7,yaw:-s*(Math.PI/2+.3)})
  b.add(F.WOOD,turned(crisp([[0,.38],[.55,.38],[.55,.42],[0,.42]]),fine?28:10).moved(0,0,.1))
  for(const i of count(3)){const a=i/3*TAU;b.add(F.BRASS,bar([Math.sin(a)*.1,.38,.1+Math.cos(a)*.1],[Math.sin(a)*.42,0,.1+Math.cos(a)*.42],.035,.035))}
  b.put(leaves(-2.15,0,-1.6,.5,2,fine))
  // A standard lamp that bends over the sofa.
  b.add(F.BRASS,pipe([[1.7,.04,-1.7],[1.75,1.4,-1.75],[1.5,2,-1.6],[1,2.12,-1.2]],.018,fine?8:4),turned(crisp([[.17,0],[.17,.05],[0,.05]]),fine?18:8).moved(1.7,0,-1.7))
  b.add(F.LAMP,ball(1,2,-1.2,.15,fine?14:6,fine?8:4))
  if(!fine)return
  b.add(F.RED,box(.12,.43,.05,.2,.02,.27,edge));b.add(F.WHITE,box(-.2,.424,.2,.2,.008,.27))
})
export const bed=fine=>build(b=>{
  const o=fine?soft:{}
  b.add(F.CARPET,box(0,.012,.5,3.6,.024,3.2,{skip:'u'}))
  b.add(F.WOOD,box(0,.2,-.5,1.96,.26,2.1,fine?{bevel:.02}:{}),box(0,.9,-1.62,4.6,1.5,.08,fine?{bevel:.02}:{}))
  b.add(F.WHITE,box(0,.44,-.5,1.84,.26,2.04,o))
  b.add(F.CLOTH,box(0,.52,-.05,1.94,.16,1.2,o))
  for(const s of two){
    b.add(F.WHITE,box(s*.45,.66,-1.3,.68,.18,.42,fine?{bevel:.08}:{}))
    b.add(F.WOOD,box(s*1.34,.28,-1.35,.5,.5,.42,fine?edge:{}))
    b.add(F.BRASS,rod([s*1.34,.53,-1.4],[s*1.34,.78,-1.4],.014,5))
    b.add(F.LAMP,turned([[.15,.76],[.1,.98],[0,.98]],fine?16:7).moved(s*1.34,0,-1.4))
  }
  b.add(F.LEATHER,box(0,.25,1,1.6,.42,.45,o))
  // The wardrobe with the television at the other wall.
  b.add(F.WOOD,box(-1.5,1.05,2,1.6,2.1,.5,fine?{bevel:.02}:{}),box(.9,.4,2.02,2.4,.5,.44,fine?{bevel:.02}:{}))
  b.add(F.GLOSS_BLACK,box(.9,1.2,2.14,1.3,.75,.05,fine?edge:{}));b.add(F.SCREEN,box(.9,1.2,2.11,1.24,.69,.006))
  if(!fine)return
  for(const s of two)b.add(F.BRASS,box(-1.5+s*.07,1.1,1.735,.02,.3,.03))
  b.add(F.GAP,box(-1.5,1.05,1.748,.008,2.02,.004))
})
export const shelves=fine=>build(b=>{
  b.add(F.WHITE,box(0,.45,0,4.6,.9,.5,fine?{bevel:.015}:{}))
  b.add(F.WOOD,box(0,.92,0,4.7,.04,.56))
  for(const i of count(4)){
    const x=(i-1.5)*1.15
    for(const z of two)b.add(F.GREY,box(x,.45,z*.255,1.1,.8,.01))
    b.put(leaves(x+(i%2-.5)*.3,.94,0,.24+i%3*.05,i*1.7,fine))
    if(fine)for(const z of two)b.add(F.DARK_STEEL,box(x+.4,.6,z*.27,.02,.18,.02))
  }
  if(fine)for(const i of count(9))b.add([F.RED,F.BLUE,F.CREAM,F.GREEN,F.ORANGE][i*3%5],box(-.45+i*.055,1.07+i%3*.015,.02,.045,.26+i%3*.03,.2))
})
// The desk of the hall, a wall of slats with light behind it and two lamps.
export const reception=fine=>build(b=>{
  const bend=t=>[Math.sin(t)*3,Math.cos(t)*3-2],n=fine?18:7
  const ring=(r0,r1,y0,y1,f)=>{for(const i of count(n)){
    const a=(i/n-.5)*1.7,c=((i+1)/n-.5)*1.7,m=(a+c)/2,[x,z]=bend(m),w=3*(c-a)+.02
    b.add(f,box(0,(y0+y1)/2,0,w,y1-y0,r1-r0).moved(0,0,(r0+r1)/2).turned(1,m).moved(x,0,z))
  }}
  ring(-.1,.1,.12,1.06,F.STONE);ring(-.5,-.1,.7,.75,F.WOOD);ring(-.2,.16,1.06,1.12,F.WOOD);ring(-.06,.06,0,.12,F.LAMP)
  b.add(F.BLACK,box(0,1.6,-1.6,6.2,3.2,.08))
  for(const i of count(fine?31:16)){const x=(i/(fine?30:15)-.5)*6.1;b.add(F.WOOD,box(x,1.6,-1.53,fine?.09:.2,3.1,.1))}
  b.add(F.LAMP,box(0,3.16,-1.5,6.1,.03,.05),box(0,.05,-1.5,6.1,.03,.05))
  for(const s of two){
    b.add(F.GLOSS_BLACK,box(s*.9,1,.52,.5,.32,.03));b.add(F.BRASS,rod([s*1.3,2.5,.7],[s*1.3,3.2,.7],.008,4),turned([[.2,2.2],[.16,2.42],[.03,2.5]],fine?18:8).moved(s*1.3,0,.7))
    b.add(F.LAMP,turned([[.19,2.21],[0,2.22]],fine?18:8).moved(s*1.3,0,.7));b.put(leaves(s*2.75,0,-.9,.46,s,fine))
    b.put(chair(fine),{x:s*.8,z:-.2,yaw:Math.PI})
  }
})
// A table for four in the restaurant, laid, with a small lamp.
const seat=fine=>build(b=>{
  b.add(F.LEATHER,box(0,.47,0,.46,.09,.46,fine?soft:{}),box(0,.8,.22,.44,.5,.07,fine?soft:{}))
  for(const x of two)for(const z of two)b.add(F.WOOD,bar([x*.18,.44,z*.18],[x*.22,0,z*.22],.04,.04,{caps:false}))
})
export const dine=fine=>build(b=>{
  b.add(F.WHITE,turned(crisp([[.66,.46],[.63,.755],[0,.755]]),fine?36:12))
  b.add(F.DARK_STEEL,turned(crisp([[.3,0],[.3,.03],[.05,.05],[.05,.6]]),fine?20:8))
  for(let i=0;i<4;i++){
    const a=i/4*TAU
    b.put(seat(fine),{x:Math.sin(a)*.98,z:Math.cos(a)*.98,yaw:a})
    if(!fine)continue
    const x=Math.sin(a)*.42,z=Math.cos(a)*.42,side=[Math.cos(a),-Math.sin(a)]
    b.add(F.CERAMIC,turned(crisp([[.07,.757],[.13,.772],[.125,.778],[.06,.765],[0,.765]]),18).moved(x,0,z))
    b.add(F.CLEAR,turned(crisp([[.03,.757],[.006,.765],[.006,.84],[.036,.87],[.034,.94]]),10).moved(x*.72+side[0]*.16,0,z*.72+side[1]*.16))
    for(const e of two)b.add(F.STEEL,box(0,.76,0,.018,.006,.2).turned(1,a).moved(x+side[0]*e*.17,0,z+side[1]*e*.17))
    b.add(F.RED,box(0,.768,0,.07,.016,.18,edge).turned(1,a).moved(x+side[0]*.24,0,z+side[1]*.24))
  }
  b.add(F.BRASS,turned(crisp([[.05,.757],[.05,.775],[.012,.78],[.012,.9]]),fine?14:6))
  b.add(F.LAMP,turned([[.07,.9],[.045,1],[0,1]],fine?16:6))
})
// A flight up to the next storey, 6.4 m long and 4 m high, between two railings. It
// rises towards +z. One walks on a smooth slope, so the steps lie close to it.
export const stairs=fine=>build(b=>{
  const n=22,long=6.4,high=4,step=long/n,at=i=>[(i/n-.5)*long,(i+.1)/n*high]
  for(const i of count(n)){
    const [z,y]=at(i+.5)
    b.add(F.STONE,box(0,y-.03,z,1.4,.06,step+.03,fine?edge:{}))
    b.add(F.GREY,box(0,y-.13,z-step/2+.012,1.36,.15,.02))
    if(fine)b.add(F.BRASS,box(0,y+.001,z-step/2+.012,1.3,.006,.03))
  }
  for(const s of two){
    b.add(F.DARK_STEEL,bar([s*.7,-.06,-long/2],[s*.7,high-.06,long/2],.05,.26))
    b.add(F.WOOD,rod([s*.7,.95,-long/2],[s*.7,high+.95,long/2],.03,fine?10:5))
    for(const i of count(fine?12:6)){const [z,y]=at((i+.5)/(fine?12:6)*n);b.add(F.DARK_STEEL,rod([s*.7,y-.05,z],[s*.7,y+.93,z],.013,fine?6:3))}
    if(fine)for(const h of [.35,.62])b.add(F.STEEL,rod([s*.7,h,-long/2],[s*.7,high+h,long/2],.006,4))
  }
})
