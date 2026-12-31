// Windows of the masonry fronts, always the left one of a bay. The right one
// is the same model a little further on, see Site.facade in close-bays.js.
import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,merge,unit,vertex} from '../../src/game/automotive-mesh.js'
import {FACE,brick,flat,moulding,wrapped} from './masonry-relief.mjs'
import * as kit from './kit.mjs'

const frame=(x0,x1,y0,y1,t,z0,z1,bevel=.008,foot=t,head=t)=>kit.border(
  [[x0,y0],[x1,y0],[x1,y1],[x0,y1]],[[x0+t,y0+foot],[x1-t,y0+foot],[x1-t,y1-head],[x0+t,y1-head]],{z0,z1,bevel})
const pane=(x0,x1,y0,y1,z)=>flat([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],[0,0,1])

// A sash that slides up behind the other one. gap: how far it is pushed up.
export function sash({x0=-1.98,x1=-.62,y0=-1.31,y1=1.46,rail=.02,lights=1,rows=1,gap=0,back=.2}={}){
  const parts=[],wood=[],glass=[],put=(finish,...m)=>parts.push([finish,merge(...m)])
  const z=FACE-back                               // the plane of the glass in the far view
  // Casing with a bead, and the wooden sill that throws the rain off.
  wood.push(frame(x0,x1,y0,y1,.05,z-.05,z+.075,.012),frame(x0+.05,x1-.05,y0+.045,y1-.05,.014,z-.05,z+.058,.006))
  wood.push(moulding([[-back-.02,y0+.004],[-back+.125,y0+.004],[-back+.125,y0+.03],[-back+.02,y0+.062],[-back-.02,y0+.066]],x0+.002,x1-.002))
  const a0=x0+.064,a1=x1-.064,b0=y0+.06,b1=y1-.064,stile=.046
  const bars=(u0,u1,v0,v1,at)=>{
    for(let i=1;i<lights;i++){
      const x=u0+(u1-u0)*i/lights
      wood.push(brick(x-.012,x+.012,v0,v1,at-.012,at+.016,.007))
    }
    for(let i=1;i<rows;i++){
      const y=v0+(v1-v0)*i/rows
      wood.push(brick(u0,u1,y-.012,y+.012,at-.012,at+.014,.007))
    }
  }
  // The upper sash runs in front.
  wood.push(frame(a0,a1,rail-.024,b1,stile,z+.002,z+.042,.01,.044,stile))
  glass.push(pane(a0+stile-.004,a1-stile+.004,rail+.016,b1-stile+.004,z+.016))
  bars(a0+stile,a1-stile,rail+.02,b1-stile,z+.02)
  // The lower one behind it, and what is open below when it is up.
  const low=b0+gap,top=rail+.024+gap
  wood.push(frame(a0,a1,low,top,stile,z-.042,z-.003,.01,.075,.044))
  glass.push(pane(a0+stile-.004,a1-stile+.004,low+.071,Math.min(top,rail+gap)-.016,z-.028))
  bars(a0+stile,a1-stile,low+.075,top-.044,z-.024)
  if(gap)put(F.OPENING,pane(a0,a1,b0,low+.002,z-.044))
  // Two lifts to pull it by, and the catch on the meeting rail.
  const brass=[]
  for(const s of [-1,1])brass.push(...kit.grabHandle({w:.09,r:.006,stand:.02,feet:false,n:5,finish:F.BRASS,at:[(a0+a1)/2+s*.3,low+.036,z-.003]}))
  brass.push(...kit.place([[F.BRASS,brick(-.03,.03,0,.018,-.012,.02,.004)]],{at:[(a0+a1)/2,top,z-.02]}))
  put(F.FRAME,...wood.map(wrapped))
  put(F.PANE,...glass)
  parts.push(...brass)
  return parts
}

// A trough on two iron arms, full of leaves and blossoms. x: its middle.
export function flowerBox({x=0,y=0,z=0,seed=7}={}){
  let n=seed
  const dice=()=>(n=n*48271%2147483647)/2147483647,between=(a,b)=>a+(b-a)*dice()
  const trough=brick(x-.52,x+.52,y+.02,y+.2,z,z+.2,.012),band=brick(x-.535,x+.535,y+.175,y+.212,z-.008,z+.212,.008)
  const arms=[-.38,.38].map(d=>kit.tubeMesh([[x+d,y-.16,z-.12],[x+d,y-.02,z+.1],[x+d,y+.015,z+.2]],.009,{n:5}))
  const leaf=(size,[a,b,c],turn,tilt)=>{
    const card=new Mesh(),half=size*.5,p=(u,v,w)=>vertex([u,v,w],unit(0,.45,1),u/size+.5,v/size)
    card.quad(p(0,0,0),p(half*.8,size*.5,size*.1),p(0,size,0),p(-half*.8,size*.5,size*.1))
    return card.turned(0,tilt).turned(1,turn).moved(a,b,c)
  }
  const green=[],red=[],white=[]
  // Four plants, each a dome of leaves, and some that hang over the edge.
  for(let i=0;i<360;i++){
    const hangs=i%4===0,plant=x-.39+.26*(i%16>>2),around=between(-1.7,1.7),up=between(-.1,1.45),r=.17
    const at=hangs?[x+between(-.5,.5),y+between(.03,.24),z+between(.205,.25)]:
      [plant+r*Math.sin(around)*Math.cos(up),y+.2+r*1.05*Math.sin(up),z+.1+r*.75*Math.cos(around)*Math.cos(up)]
    green.push(leaf(between(.055,.095),at,hangs?between(-.7,.7):around+between(-.5,.5),hangs?between(1.8,2.8):between(-.3,.9)-up*.5))
  }
  for(let i=0;i<46;i++){
    const plant=x-.39+.26*(i%4),around=between(-1.5,1.5),up=between(.25,1.4),r=.205
    const at=[plant+r*Math.sin(around)*Math.cos(up),y+.2+r*1.1*Math.sin(up),z+.1+r*.8*Math.cos(around)*Math.cos(up)],to=i%4%2?white:red
    for(let k=0;k<5;k++)to.push(leaf(.034,[0,0,0],0,0).turned(2,k*1.257).turned(0,-up*.6).turned(1,around).moved(...at))
  }
  return [[F.TERRACOTTA,merge(trough,band)],[F.SOIL,brick(x-.5,x+.5,y+.15,y+.185,z+.01,z+.19)],[F.DARK_STEEL,merge(...arms)],
    [F.LEAF,merge(...green)],[F.RED,merge(...red)],[F.CREAM,merge(...white)]]
}
