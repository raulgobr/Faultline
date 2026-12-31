import {FINISH as F} from '../../src/game/finishes.js'
import {bar} from '../../src/game/automotive-mesh.js'
import {Bag,knob,slab,oblong,sweep,steps,bench} from './face-kit.mjs'

// Badges of the invented makes of Breakwater City. They are plain figures cut
// from metal: no letters, and nothing a real car wears.
const circle=(r,n=22)=>steps(0,1,n).slice(0,-1).map(t=>bench(r*Math.sin(t*Math.PI*2),-r*Math.cos(t*Math.PI*2)))
const ring=(r,w,d)=>sweep(circle(r),[[-w/2,-d,-1,0],[-w/2,d*.4,-.8,.6],[0,d,0,1],[w/2,d*.4,.8,.6],[w/2,-d,1,0]],{closed:true})
const beam=(points,w,d)=>sweep(points.map(([x,y])=>bench(x,y)),[[-w/2,-d*.5,-1,0],[-w/2,d*.5,-.7,.7],[0,d,0,1],[w/2,d*.5,.7,.7],[w/2,-d*.5,1,0]],{caps:true})

const figures={
  // Three breakers rolling the same way.
  saloon(r,bag){
    bag.put(F.CHROME,ring(r*.93,r*.15,r*.11))
    for(const [y,w] of [[.36,.5],[.02,.68],[-.32,.5]])bag.put(F.CHROME,beam(
      steps(-1,1,8).map(t=>[t*w*r,r*(y+.13*Math.sin(t*2.6))]),r*.17,r*.09).moved(0,0,r*.02))
  },
  // A solid stud in a six-sided frame, turned against it.
  suv(r,bag){
    const hex=(k,turn)=>steps(0,5,5).map(i=>[r*k*Math.sin(i*Math.PI/3+turn),r*k*Math.cos(i*Math.PI/3+turn)]),w=r*.15,d=r*.12
    bag.put(F.CHROME,sweep(hex(.95,Math.PI/6).map(([x,y])=>bench(x,y)).reverse(),
      [[-w/2,-d,-1,0],[-w/2,d*.5,-.8,.6],[0,d,0,1],[w/2,d*.5,.8,.6],[w/2,-d,1,0]],{closed:true}))
    bag.put(F.CHROME,slab(hex(.5,0),r*.1,r*.1,r*.09).moved(0,0,r*.09))
  },
  // A disc that slides out of its ring.
  hatch(r,bag){
    bag.put(F.CHROME,ring(r*.92,r*.16,r*.12))
    bag.put(F.CHROME,knob([[r*.5,-.002],[r*.5,r*.05],[r*.42,r*.13],[r*.2,r*.17],[0,r*.18]],22).moved(r*.22,r*.2,0))
  },
  // Two full sails over a hull, for a make from a harbour town.
  van(r,bag){
    const k=r*.8,sail=(x,y,w,h)=>[[x,y],...steps(0,Math.PI/2,7).map(t=>[x+w*Math.sin(t),y+h*Math.cos(t)])].map(p=>p.map(v=>v*k))
    for(const [x,w,h] of [[-.06,.86,1.45],[-.24,-.66,1.02]])bag.put(F.CHROME,slab(sail(x,-.52,w,h),r*.1,r*.045,r*.05).moved(0,0,r*.08))
    bag.put(F.CHROME,beam([[-k*.98,-k*.78],[k*.88,-k*.78]],r*.16,r*.12))
  }
}
// On a grille the figure stands on a black pad, on paint it stands alone.
export function emblem(name,r,pad){
  const bag=new Bag()
  if(pad)bag.put(F.GLOSS_BLACK,name==='van'?slab(oblong(r*2.7,r*1.75,r*.5,4),.02,.002,.001):knob([[r*1.12,-.022],[r*1.12,-.001],[r*1.05,.001],[0,.002]],26))
  figures[name](r,bag)
  return bag
}
// Where a car wears its model name: a row of leaning bars of polished metal,
// some short, some wide. No bar meets another, so nothing reads as a letter.
export function strokes(n,h,seed){
  const bag=new Bag(),lean=.24,gap=h*.2
  let x=0
  for(let i=0;i<n;i++){
    const k=(seed*3+i*i+i*seed)%5,wide=[.17,.17,.44,.17,.3][k]*h,high=[1,.62,.62,1,1][k]*h
    x+=wide/2
    bag.put(F.CHROME,beam([[x,0],[x+high*lean,high]],wide,h*.12))
    x+=wide/2+gap
  }
  return {bag,width:x-gap}
}
