// Deco towers: fluted piers that run up past the floors, zigzag spandrels of
// terracotta between them, and steel windows set far back.
import {FINISH as F} from '../../src/game/finishes.js'
import {FACE,brick,flat,inside,merge,moulding,relief,wrapped} from './masonry-relief.mjs'
import * as kit from './kit.mjs'

const box={p:[0,0,0],s:[5.2,4,.36]}
const X=[-2.16,-.44,.44,2.16],LOW=-1.08,HIGH=1.2,DEEP=.3
const holes=[[X[0],X[1],LOW,HIGH,FACE-DEEP-.06,true],[X[2],X[3],LOW,HIGH,FACE-DEEP-.06,true]]
// Half piers left and right, so that they meet those of the next bay, and a
// fluted one in the middle. Each steps back twice towards the window.
const flutes=[-.3,-.18,-.06,.06,.18,.3]
const piers=[
  [-2.6,-2.24,-2,2,FACE+.1],[-2.6,-2.33,-2,2,FACE+.2],[2.24,2.6,-2,2,FACE+.1],[2.33,2.6,-2,2,FACE+.2],
  [-.38,.38,-2,2,FACE+.1],[-.29,.29,-2,2,FACE+.22],
  ...flutes.slice(1,5).map(x=>[x-.03,x+.03,-2,2,FACE+.185]),
  ...[-2.52,-2.42,2.42,2.52].map(x=>[x-.025,x+.025,-2,2,FACE+.17])
]
// Chevrons that point up, one over the other, between two mouldings.
function spandrel(x0,x1){
  const mid=(x0+x1)/2,half=(x1-x0)/2-.05,list=[]
  const ridge=(y,h,z,n=4)=>{
    const w=half*2/n
    for(let i=0;i<n;i++){
      const a=mid-half+i*w,m=a+w/2,b=a+w
      list.push(wrapped(kit.plate([[a,y],[m,y+h],[b,y],[b,y+.075],[m,y+h+.075],[a,y+.075]],{z0:FACE-.02,z1:FACE+z,bevel:.012,crease:.3})))
    }
  }
  ridge(-1.96,.13,.05);ridge(-1.8,.13,.075);ridge(-1.64,.13,.1)
  // A fan stands in the middle, its rays stepping out.
  for(let i=-3;i<=3;i++){
    const t=i*.22,c=Math.cos(t),s=Math.sin(t),l=.5-.05*Math.abs(i)
    list.push(wrapped(kit.plate([[mid-.022*c,-1.97-.022*-s],[mid+.022*c,-1.97-.022*s],[mid+s*l+.045*c,-1.97+c*l-.045*s],[mid+s*l-.045*c,-1.97+c*l+.045*s]],{z0:FACE,z1:FACE+.13-.012*Math.abs(i),bevel:.01})))
  }
  list.push(moulding([[-.03,LOW-.19],[.05,LOW-.19],[.07,LOW-.15],[.13,LOW-.13],[.13,LOW-.07],[.1,LOW-.045],[-.3,LOW+.014]],x0-.03,x1+.03,{steps:2}))
  // Under the ceiling a stepped head and the lower half of the next panel.
  list.push(moulding([[-.03,HIGH],[.035,HIGH],[.035,HIGH+.07],[.07,HIGH+.08],[.07,HIGH+.15],[.105,HIGH+.16],[.105,HIGH+.23],[-.03,HIGH+.25]],x0-.03,x1+.03,{steps:2}))
  for(let i=0;i<9;i++)list.push(brick(x0+.06+i*(x1-x0-.12)/9+.02,x0+.06+(i+1)*(x1-x0-.12)/9-.02,1.53,1.93,FACE-.01,FACE+(i%2?.03:.06),.01))
  return list
}
const windows=[[X[0],X[1]],[X[2],X[3]]]
const wall=()=>[[F.OWN,merge(relief({fields:[...piers,...holes]}),inside(),...windows.flatMap(([a,b])=>spandrel(a,b)))]]

// Crown of a tier: the piers end in stepped blades before a parapet.
function crest(){
  const parts=[moulding([[-.02,1.42],[.06,1.42],[.06,1.52],[.12,1.54],[.12,1.62],[.18,1.64],[.18,1.74],[-.02,1.78]],-2.6,2.6,{steps:6})]
  for(const x of [-2.6,0,2.6])for(const [w,y,z] of [[.36,2.2,.27],[.25,2.42,.31],[.13,2.66,.35]])parts.push(brick(x-w,x+w,1.2,y,FACE-.1,FACE+z,.02))
  for(const x of [-1.3,1.3])for(let i=-2;i<=2;i++)parts.push(brick(x+i*.3-.09,x+i*.3+.09,1.5,2.24-.09*Math.abs(i),FACE-.02,FACE+.24-.02*Math.abs(i),.016))
  return [[F.OWN,merge(...parts)]]
}
// Steel windows of eight lights with a hopper that tips open at the foot.
function sash(tip=0){
  const [x0,x1]=X,z=FACE-DEEP,steel=[],glass=[],parts=[],t=.045
  const cols=4,rows=[LOW+t,-.52,.03,.58,HIGH-t],w=(x1-x0-2*t)/cols
  const pane=(a,b,c,d,at)=>flat([a,c,at],[b,c,at],[b,d,at],[a,d,at],[0,0,1])
  steel.push(wrapped(kit.border([[x0,LOW],[x1,LOW],[x1,HIGH],[x0,HIGH]],[[x0+t,LOW+t],[x1-t,LOW+t],[x1-t,HIGH-t],[x0+t,HIGH-t]],{z0:z-.04,z1:z+.055,bevel:.01})))
  for(let i=1;i<cols;i++)steel.push(brick(x0+t+i*w-(i===2?.026:.014),x0+t+i*w+(i===2?.026:.014),LOW+t,HIGH-t,z-.02,z+(i===2?.05:.034),.008))
  for(const y of rows.slice(1,-1))steel.push(brick(x0+t,x1-t,y-.014,y+.014,z-.02,z+.03,.007))
  const a=x0+t+w,b=a+2*w,low=rows[0],high=rows[1]
  glass.push(pane(x0+t,x1-t,rows[1],HIGH-t,z+.004),pane(x0+t,a,low,high,z+.004),pane(b,x1-t,low,high,z+.004))
  const c=Math.cos(tip),s=Math.sin(tip),lean=mesh=>mesh.map(v=>{
    const d=v[1]-low,up=v[2]-z,n=v[4],m=v[5]
    v[1]=low+d*c+up*s;v[2]=z-d*s+up*c;v[4]=n*c+m*s;v[5]=m*c-n*s
  })
  steel.push(lean(wrapped(kit.border([[a+.012,low+.004],[b-.012,low+.004],[b-.012,high-.012],[a+.012,high-.012]],
    [[a+.044,low+.036],[b-.044,low+.036],[b-.044,high-.044],[a+.044,high-.044]],{z0:z-.024,z1:z+.04,bevel:.007}))))
  glass.push(lean(pane(a+.04,b-.04,low+.032,high-.04,z+.004)))
  if(tip)parts.push([F.OPENING,pane(a,b,low,high,z-.2)])
  parts.push([F.BRASS,merge(brick((a+b)/2-.05,(a+b)/2+.05,high-.038,high-.02,z+.03,z+.056,.005))])
  return [[F.FRAME,merge(...steel)],[F.PANE,merge(...glass)],...parts]
}
// The band that marks every fifth storey: a stepped ledge with a row of beads.
function belt(){
  const ledge=moulding([[-.02,1.6],[.08,1.6],[.08,1.68],[.2,1.7],[.2,1.76],[.36,1.785],[.36,1.84],[.5,1.86],[.52,1.88],[.52,1.96],[.48,2],[-.02,2.01]],-2.6,2.6,{steps:6})
  return [[F.OWN,merge(ledge,...Array.from({length:26},(_,i)=>brick(-2.55+i*.2,-2.45+i*.2,1.795,1.85,FACE+.3,FACE+.42,.012)))]]
}
export function* decoFronts(){
  const around=[wall()[0][1]]
  yield {name:'decoWall',box,parts:wall(),shade:{reach:.5}}
  yield {name:'decoCrest',box,parts:crest(),shade:{reach:.4},against:around}
  yield {name:'decoBelt',box,parts:belt(),shade:{reach:.3},against:around}
  yield {name:'decoSash',box,parts:sash(),shade:{reach:.28},against:around}
  yield {name:'decoSashTipped',box,parts:sash(.3),shade:{reach:.28},against:around}
}
