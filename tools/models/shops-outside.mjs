import {readFileSync} from 'node:fs'
import {ShapeUtils,Vector2} from 'three'
import {Mesh,vertex} from '../../src/game/automotive-mesh.js'
import {tubeMesh} from './kit-core.mjs'
import {F,INK,Kit,SPECIAL,TOP,X0,X1,bx,crate,edged,egg,framed,quad,run,special,turned} from './shops-tools.mjs'

// What a shop shows above and beside its windows: the wall around the opening,
// awnings, boards with raised letters, lamps and the casing of a hanging sign.
const W=5.2,H=4,THICK=.36
export const CLOTH=12                 // canvas in the colour of the part, or cream

// The wall with the opening for the front. Its texture coordinate says which
// spot of the flat panel it shows, so bricks and paint run on. The panel has a
// strip of the next window at its left edge, and at a corner of the building
// (`end`) the window stops sooner: both borrow the wall beside the column.
export function wall(x1){
  const m=new Mesh(),u=x=>.5+x/W
  const patch=(a,b,y0,y1,shift=0)=>{
    m.add(quad([a,y0,0],[b,y0,0],[b,y1,0],[a,y1,0],[0,0,1],[[u(a+shift),y0/H],[u(b+shift),y0/H],[u(b+shift),y1/H],[u(a+shift),y1/H]]))
    m.add(quad([b,y0,-THICK],[a,y0,-THICK],[a,y1,-THICK],[b,y1,-THICK],[0,0,-1],[[1-u(b),y0/H],[1-u(a),y0/H],[1-u(a),y1/H],[1-u(b),y1/H]]))
  }
  patch(-W/2,-2.4,0,H,.12);patch(-2.4,X0,0,H)
  patch(X0,x1,TOP,H)
  if(x1<W/2)patch(x1,W/2,0,H,-4.3)
  const side=(a,b,n)=>m.add(quad(a[0],a[1],b[1],b[0],n))
  side([[X0,0,0],[X0,0,-THICK]],[[X0,TOP,0],[X0,TOP,-THICK]],[1,0,0])
  side([[x1,0,-THICK],[x1,0,0]],[[x1,TOP,-THICK],[x1,TOP,0]],[-1,0,0])
  m.add(quad([X0,TOP,-THICK],[x1,TOP,-THICK],[x1,TOP,0],[X0,TOP,0],[0,-1,0]))
  return [[F.OWN,m]]
}

// Striped canvas on folding arms. It sags between them, and its edge hangs in
// tongues that the wind has bent a little.
export function awning(){
  const kit=new Kit(),n=16,x0=-2.48,wide=4.96/n,rows=5,top=[3.55,.14],low=[3.2,1.56]
  const sag=(x,t)=>.035*Math.sin(Math.PI*t)*(.55+.45*Math.abs(Math.sin((x+.8)*1.9)))
  const at=(x,t,d=0)=>[x,top[0]+(low[0]-top[0])*t-sag(x,t)-d,top[1]+(low[1]-top[1])*t]
  const cloth=(tone,a,b,c,d,nn)=>kit.special(CLOTH,tone,quad(a,b,c,d,nn))
  for(let i=0;i<n;i++){
    const a=x0+i*wide,b=a+wide,tone=i%2
    for(let k=0;k<rows;k++){
      const t=k/rows,s=(k+1)/rows
      cloth(tone,at(a,s),at(b,s),at(b,t),at(a,t),[0,.97,.235])
      cloth(tone+2,at(a,t,.006),at(b,t,.006),at(b,s,.006),at(a,s,.006),[0,-.97,-.235])
    }
    // Tongue of the valance, five points around its lower edge.
    const bend=.03*Math.sin(i*2.1)+.012,z=low[1]+.012,y=low[0]+.03,yb=2.93
    const arc=[[a,yb+.06],[a+wide*.16,yb+.016],[a+wide*.5,yb],[b-wide*.16,yb+.016],[b,yb+.06]]
    const point=([x,v])=>[x,v,z+bend*((y-v)/.27)**2]
    for(let k=0;k<4;k++){
      const p=arc[k],q=arc[k+1]
      // Plain, because the name is printed on it.
      cloth(0,point(p),point(q),point([q[0],y]),point([p[0],y]),[0,.05,1])
      cloth(2,point(q),point(p),point([p[0],y]),point([q[0],y]),[0,0,-1])
    }
    // Binding along the edge.
    for(let k=0;k<4;k++){const p=point(arc[k]),q=point(arc[k+1]);kit.own(INK.CREAM,quad([p[0],p[1]-.004,p[2]+.004],[q[0],q[1]-.004,q[2]+.004],[q[0],q[1]+.014,q[2]+.004],[p[0],p[1]+.014,p[2]+.004],[0,0,1]))}
  }
  // Roller in its cassette, front bar, arms with elbows, brackets on the wall.
  kit.add(F.TINT,run(x0,-x0,[[0,3.47],[0,3.68],[.12,3.68],[.2,3.63],[.2,3.53],[.15,3.47]]))
  kit.add(F.ALUMINIUM,bx(x0-.01,-x0+.01,3.175,3.225,1.535,1.575,.012))
  for(const s of [-1,1])kit.add(F.GALVANISED,bx(s*2.49-.012,s*2.49+.012,3.46,3.69,-.0,.21,.006))
  for(const x of [-1.75,1.75]){
    const s=Math.sign(x)
    kit.add(F.ALUMINIUM,tubeMesh([[x,3.44,.1],[x-s*.62,3.3,.84]],.021,{n:7}),tubeMesh([[x-s*.62,3.3,.84],[x,3.16,1.53]],.018,{n:7}))
    kit.add(F.DARK_STEEL,egg(x-s*.62,3.3,.84,.036,.036,.036,8,5),bx(x-.05,x+.05,3.38,3.5,0,.12,.008),bx(x-.03,x+.03,3.13,3.19,1.49,1.56,.006))
    for(const dx of [-.032,.032])kit.add(F.STEEL,turned(0,0,[[.009,0],[.009,.008],[0,.008]],6).turned(0,Math.PI/2).moved(x+dx,3.41,.12))
  }
  // A housing with a tube of light under the roller.
  kit.add(F.ALUMINIUM,run(-2.18,2.18,[[.02,3.3],[.02,3.38],[.1,3.38],[.12,3.33],[.12,3.3]]))
  kit.special(SPECIAL.LIGHT,0,crate(-2.16,2.16,3.285,3.3,.035,.105,'fdlr'))
  return kit.parts
}

// Board with a cornice, dentils and three lamps on swan necks.
export function fascia(x1=X1){
  const kit=new Kit(),a=X0-.12,b=x1+(x1<X1?.12:-.02),y0=3.2,y1=3.74,z=.1,mid=(a+b)/2
  kit.add(F.TINT,bx(a,b,y0,y1,0,z,.004),framed(a,b,y0,y1,[[0,z+.001],[0,z+.03],[.03,z+.034],[.042,z+.026],[.05,z+.004],[.058,z+.001]],false))
  kit.add(F.TINT,run(a-.03,b+.03,[[0,y1],[0,y1+.11],[.26,y1+.11],[.27,y1+.085],[.23,y1+.072],[.2,y1+.05],[.165,y1+.03],[.155,y1]]))
  kit.add(F.GALVANISED,quad([a-.03,y1+.112,.262],[b+.03,y1+.112,.262],[b+.03,y1+.125,0],[a-.03,y1+.125,0],[0,1,.05]))
  for(let x=a+.03;x<b-.03;x+=.12)kit.add(F.TINT,crate(x,x+.055,y1-.002,y1+.028,z+.03,.2,'fdlr'))
  kit.add(F.TINT,run(a,b,[[0,y0-.05],[0,y0],[z+.045,y0],[z+.05,y0-.014],[z+.03,y0-.03],[z,y0-.05]]))
  kit.own(INK.GOLD,framed(a+.085,b-.085,y0+.085,y1-.085,[[0,z+.0025],[.009,z+.0025]],false))
  for(const s of [-1,0,1]){
    const x=mid+s*(b-a)*.32,neck=[[x,y1+.02,.2],[x,y1+.2,.24],[x,y1+.25,.4],[x,y1+.2,.58],[x,y1+.08,.63]]
    kit.add(F.BRASS,turned(0,0,edged([[.045,0],[.04,.02],[0,.022]]),10).turned(0,Math.PI/2).moved(x,y1+.03,.2),tubeMesh(neck,.0125,{n:7}))
    const shade=turned(0,0,[[.115,-.09],[.105,-.05],[.05,.02],[.022,.05],[0,.055]],14),inner=turned(0,0,[[.112,-.09],[.1,-.05],[.046,.014],[0,.03]],14,{inward:true})
    const place=q=>q.turned(0,.42).moved(x,y1+.05,.64)
    kit.own(INK.BLACK,place(shade));kit.own(INK.CREAM,place(inner),1.2)
    kit.special(SPECIAL.LIGHT,0,place(egg(0,-.045,0,.032,.036,.032,8,5)))
  }
  return kit.parts
}

const glyphs=JSON.parse(readFileSync(new URL('./shops-glyphs.json',import.meta.url),'utf8'))
const signedArea=l=>l.reduce((s,[x,y],i)=>{const [p,q]=l[(i+1)%l.length];return s+x*q-p*y},0)/2
const within=([x,y],l)=>{let c=false;for(let i=0,j=l.length-1;i<l.length;j=i++){const [a,b]=l[i],[p,q]=l[j];if(b>y!==q>y&&x<(p-a)*(y-b)/(q-b)+a)c=!c}return c}
// One letter with a face, a bevel and sides. Loops inside another are holes.
function letter(kit,loops,x,y,k,z0,z1,face){
  const list=loops.map(l=>l.map(([a,b])=>[x+a*k,y+b*k]))
  list.forEach((l,i)=>{
    const depth=list.filter((o,j)=>j!==i&&within(l[0],o)).length
    if(signedArea(l)<0!==depth%2>0)l.reverse()
  })
  const outer=list.filter(l=>signedArea(l)>0),holes=list.filter(l=>signedArea(l)<0),front=new Mesh(),sides=new Mesh()
  for(const o of outer){
    const own=holes.filter(h=>within(h[0],o)),flat=[o,...own].flat(),v=l=>l.map(p=>new Vector2(...p))
    for(const tri of ShapeUtils.triangulateShape(v(o),own.map(v)))front.tri(...tri.map(i=>vertex([...flat[i],z1],[0,0,1])))
  }
  for(const l of list)l.forEach((p,i)=>{
    const q=l[(i+1)%l.length],d=Math.hypot(q[0]-p[0],q[1]-p[1])||1
    sides.add(quad([...p,z0],[...q,z0],[...q,z1],[...p,z1],[(q[1]-p[1])/d,(p[0]-q[0])/d,0]))
  })
  face(front);kit.add(F.BRASS,sides)
}
// The name of a business in raised letters, on spacers, with lit faces.
export function name(text,high=.27,z=.13){
  const kit=new Kit(),k=high/1000,gap=70*k,long=[...text].reduce((s,c)=>s+glyphs[c].w*k+gap,-gap)
  let x=-long/2
  for(const c of text){
    const g=glyphs[c]
    letter(kit,g.loops,x,-high/2,k,z,z+.045,m=>kit.special(SPECIAL.LIGHT,5,m))
    for(const dx of [.25,.75])kit.add(F.STEEL,crate(x+g.w*k*dx-.006,x+g.w*k*dx+.006,-.006,.006,z-.03,z,'udlr'))
    x+=g.w*k+gap
  }
  return kit.parts
}

// The lit box that hangs over the pavement: casing, wall plate, stays, a field
// in the colour of the part and a mark. The printed names are their own parts.
export function blade(disc){
  const kit=new Kit(),z0=-.6,z1=.6
  for(const s of [-1,1]){
    kit.add(F.DARK_STEEL,framed(z0-.04,z1+.04,-.72,.74,[[0,0],[0,.03],[.012,.036],[.05,.036],[.058,.028],[.06,.02]],false).turned(1,s*Math.PI/2).moved(s*.055,0,0))
  }
  kit.add(F.DARK_STEEL,bx(-.062,.062,.7,.745,z0-.04,z1+.04,.008),bx(-.062,.062,-.725,-.68,z0-.04,z1+.04,.008),bx(-.062,.062,-.7,.72,z1+.0,z1+.042,.008),bx(-.062,.062,-.7,.72,z0-.042,z0,.008))
  for(const y of [.52,-.5]){
    kit.add(F.DARK_STEEL,bx(-.09,.09,y-.09,y+.09,-.65,-.634,.004))
    for(const dx of [-.055,.055])for(const dy of [-.055,.055])kit.add(F.STEEL,turned(0,0,edged([[.013,0],[.013,.01],[0,.012]]),6).turned(0,Math.PI/2)
      .moved(dx+Math.sign(dx)*.018,y+dy,-.634))
  }
  for(const s of [-1,1]){
    const face=(x,m)=>kit.special(SPECIAL.LIGHT,x,m.turned(1,s*Math.PI/2).moved(0,0,.0))
    face(6,quad([-.6,-.62,.0775],[.6,-.62,.0775],[.6,.7,.0775],[-.6,.7,.0775],[0,0,1]))
    face(5,disc?turned(0,0,[[.28,.081],[0,.081]],20).turned(0,Math.PI/2).moved(0,.223,0):quad([-.28,-.057,.081],[.28,-.057,.081],[.28,.503,.081],[-.28,.503,.081],[0,0,1]))
  }
  // Stay rods from the top of the wall to the outer corner, with turnbuckles.
  for(const s of [-1,1])kit.add(F.STEEL,tubeMesh([[s*.3,1.05,-.64],[s*.05,.735,.42]],.007,{n:5}),egg(s*.175,.893,-.11,.016,.05,.016,6,5),bx(s*.3-.03,s*.3+.03,1.0,1.1,-.65,-.63,.004))
  return kit.parts
}
