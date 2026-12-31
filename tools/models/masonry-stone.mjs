// Offices of limestone: banded ashlar, stepped piers, moulded window surrounds.
import {FINISH as F} from '../../src/game/finishes.js'
import {FACE,brick,flat,inside,merge,moulding,relief,wrapped} from './masonry-relief.mjs'
import {quoins} from './masonry-brick.mjs'
import * as kit from './kit.mjs'

const box={p:[0,0,0],s:[5.2,4,.36]}
const X=[-2.07,-.53,.53,2.07],LOW=-1.2,HIGH=1.12,DEEP=.28
const holes=[[X[0],X[1],LOW,HIGH,FACE-DEEP-.06,true],[X[2],X[3],LOW,HIGH,FACE-DEEP-.06,true]]
const lines=[X.map((x,i)=>x+(i%2?.2:-.2)),[]]
// The pier between two windows steps out to the rib that the far view shows.
const pier=(low,high)=>[[-.27,.27,low,high,FACE+.05],[-.17,.17,low,high,FACE+.13],[-.075,.075,low,high,FACE+.285]]
// Joints between the courses are cut into the stone. Those within a course
// are drawn, at the same places as from afar.
const joints=[-1.2,-.4,.4,1.2,1.995].map(y=>[-2.6,2.6,y-.011,y+.011,FACE-.016])

// A frame around three sides. The sill closes it below.
function surround(x0,x1){
  const low=LOW-.02,ring=(grow,z0,z1,t)=>{
    const a=x0-grow,b=x1+grow,top=HIGH+grow
    return kit.plate([[a,low],[a+t,low],[a+t,top-t],[b-t,top-t],[b-t,low],[b,low],[b,top],[a,top]],{z0,z1,bevel:.012})
  }
  return [ring(.15,FACE-.01,FACE+.035,.09),ring(.062,FACE-.02,FACE+.058,.064)].map(wrapped)
}
const sill=(x0,x1)=>merge(
  moulding([[-.03,LOW-.2],[.045,LOW-.2],[.055,LOW-.165],[.1,LOW-.13],[.14,LOW-.12],[.14,LOW-.05],[.125,LOW-.035],[-.28,LOW+.012]],x0-.19,x1+.19,{steps:3}),
  ...[x0-.06,x1-.06].map(x=>brick(x,x+.12,LOW-.36,LOW-.18,FACE-.01,FACE+.085,.012)))
// A flat arch of five stones, the middle one proud.
function arch(x0,x1){
  const mid=(x0+x1)/2,wide=x1-x0+.02,y0=HIGH+.152,y1=HIGH+.4
  return [-2,-1,0,1,2].map(i=>{
    const a=mid+(i-.5)*wide/5,b=mid+(i+.5)*wide/5,lean=x=>x+(x-mid)*.2,k=i?0:1
    return wrapped(kit.plate([[a+.006,y0-k*.1],[b-.006,y0-k*.1],[lean(b)-.006,y1+k*.05],[lean(a)+.006,y1+k*.05]],{z0:FACE-.01,z1:FACE+(k?.1:.022),bevel:.01}))
  })
}
const windows=[[X[0],X[1]],[X[2],X[3]]]
function wall(){
  const face=relief({fields:[...joints,...pier(-2,2),...holes],lines})
  return [[F.OWN,merge(face,inside(),...windows.flatMap(([a,b])=>[...surround(a,b),sill(a,b),...arch(a,b)]))]]
}
// A belt with dentils divides the shaft every five storeys.
function belt(){
  const band=moulding([[-.02,1.5],[.05,1.5],[.05,1.56],[.09,1.575],[.09,1.62],[.15,1.65],[.2,1.7],[.24,1.715],[.24,1.785],[.21,1.81],[.09,1.835],[-.02,1.87]],-2.6,2.6,{steps:6})
  const teeth=Array.from({length:26},(_,i)=>brick(-2.55+i*.2,-2.45+i*.2,1.575,1.665,FACE+.02,FACE+.155,.008))
  return [[F.OWN,merge(band,...teeth)]]
}
// What crowns the top storey: brackets under a heavy moulding.
function cornice(){
  const crown=moulding([[-.02,1.3],[.05,1.3],[.05,1.36],[.09,1.39],[.09,1.5],[.13,1.53],[.2,1.56],[.55,1.58],[.55,1.615],[.6,1.63],[.63,1.69],[.7,1.76],[.74,1.86],[.74,1.94],[.7,1.955],[.1,2.02],[-.02,2.02]],-2.6,2.6,{steps:6})
  const brackets=Array.from({length:8},(_,i)=>{
    const x=-2.6+.325+i*.65
    return merge(moulding([[.05,1.36],[.17,1.37],[.24,1.41],[.3,1.5],[.5,1.545],[.5,1.59],[.05,1.59]],x-.075,x+.075),
      moulding([[.05,1.33],[.12,1.335],[.12,1.365],[.05,1.37]],x-.095,x+.095))
  })
  const teeth=Array.from({length:26},(_,i)=>brick(-2.55+i*.2,-2.45+i*.2,1.44,1.525,FACE+.05,FACE+.16,.008))
  return [[F.OWN,merge(crown,...brackets,...teeth)]]
}
// Steel sashes: a tall pair under a transom light. swing: how far one stands open.
function sash({swing=0}={}){
  const [x0,x1]=X,z=FACE-DEEP,steel=[],glass=[],parts=[],t=.045,rail=.46
  const frame=(a,b,c,d,w,z0,z1,bevel=.008)=>wrapped(kit.border([[a,c],[b,c],[b,d],[a,d]],[[a+w,c+w],[b-w,c+w],[b-w,d-w],[a+w,d-w]],{z0,z1,bevel}))
  const pane=(a,b,c,d,depth)=>flat([a,c,depth],[b,c,depth],[b,d,depth],[a,d,depth],[0,0,1])
  steel.push(frame(x0,x1,LOW,HIGH,t,z-.04,z+.05),brick(x0+t,x1-t,rail-.03,rail+.03,z-.03,z+.062,.01),
    brick(x0,x1,LOW,LOW+.035,z,z+.13,.012))
  const mid=(x0+x1)/2
  steel.push(brick(mid-.026,mid+.026,LOW+t,HIGH-t,z-.03,z+.045,.01))
  for(const [a,b,k] of [[x0+t,mid-.026,0],[mid+.026,x1-t,1]]){
    steel.push(frame(a+.004,b-.004,rail+.034,HIGH-t-.004,.028,z-.02,z+.026,.006))
    glass.push(pane(a+.026,b-.026,rail+.056,HIGH-t-.026,z+.004))
    if(swing&&k)continue
    steel.push(frame(a+.004,b-.004,LOW+.039,rail-.034,.032,z-.02,z+.03,.006))
    glass.push(pane(a+.03,b-.03,LOW+.065,rail-.06,z+.004))
  }
  if(swing){
    // The right leaf stands out at its foot, held by two stays.
    const a=mid+.03,b=x1-t-.004,low=LOW+.039,high=rail-.034,tall=high-low,lean=mesh=>mesh.map(v=>{
      const d=high-v[1],c=Math.cos(swing),s=Math.sin(swing),up=v[2]-z,n=v[4],m=v[5]
      v[1]=high-d*c+up*s;v[2]=z+d*s+up*c;v[4]=n*c+m*s;v[5]=m*c-n*s
    })
    steel.push(lean(frame(a,b,low,high,.032,z-.02,z+.03,.006)))
    glass.push(lean(pane(a+.026,b-.026,low+.026,high-.026,z+.004)))
    parts.push([F.OPENING,pane(a,b,low,high,z-.035)])
    for(const x of [a+.02,b-.02])parts.push([F.STEEL,wrapped(kit.bar([x,low+.02,z],[x,low+.02+tall*(1-Math.cos(swing)),z+tall*Math.sin(swing)*.97],.006,5))])
  }
  // A catch on each leaf, by the bar in the middle.
  parts.push([F.BRASS,merge(...[-1,1].flatMap(s=>[brick(mid+s*.055-.012,mid+s*.055+.012,-.5,-.42,z+.02,z+.036,.004),brick(mid+s*.055-.008,mid+s*.055+.008,-.56,-.45,z+.036,z+.05,.004)]))])
  return [[F.FRAME,merge(...steel)],[F.PANE,merge(...glass)],...parts]
}
export function* stoneFronts(){
  const around=[wall()[0][1]]
  yield {name:'stoneWall',box,parts:wall(),shade:{reach:.5}}
  yield {name:'stoneBelt',box,parts:belt(),shade:{reach:.3},against:around}
  yield {name:'stoneCornice',box,parts:cornice(),shade:{reach:.5},against:around}
  yield {name:'stoneQuoins',box,parts:quoins(),shade:{reach:.12}}
  yield {name:'stoneSash',box,parts:sash(),shade:{reach:.28},against:around}
  yield {name:'stoneSashOpen',box,parts:sash({swing:.32}),shade:{reach:.28},against:around}
}
