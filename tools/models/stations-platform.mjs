import {BAY,BACK,BOX} from '../../src/game/station-shapes.js'
import {BEAM,PLATFORM as P} from '../../src/game/viaduct-route.js'
import {F,Work,angle,beam,bolt,channel,even,flat,iron,pipe,rivets,row,slab,spread} from './stations-kit.mjs'

// The platform of an elevated station, bay by bay: planks on iron joists, a warning
// strip along the edge, and the screen against the wind behind it.
const L=BAY,H=L/2,UP=[0,1,0],BOARDS=17
const NEAR=2.21,FAR=4.6             // the two long girders below

// The planks are a part of their own: they have the grain of the wood material.
export function planks(fine){
  const w=new Work()
  const pitch=L/BOARDS,gap=.011
  even(L,BOARDS).forEach((z,i)=>{
    const lift=fine?((i*7)%5-2)*.0012:0,end=4.965-((i*5)%3)*.006
    const board=slab(2.118,end,P-.048,P+lift,z-pitch/2+gap/2,z+pitch/2-gap/2,fine?'':'xXzZ')
    // Every board has its own stretch of grain.
    w.put(F.OWN,board.map(v=>{v[6]+=i*3.37;v[7]+=i*1.71}))
    if(!fine)return
    const heads=[]
    for(const x of [NEAR+.03,3.42,FAR-.02])for(const s of [-.036,.036])heads.push([x,P+lift,z+s])
    w.put(F.DARK_STEEL,rivets(heads,UP,.0075,5))
  })
  return w.parts
}
function edge(w,fine){
  // The rubbing strip of oak, the nosing that boots have polished, the yellow plates.
  w.put(F.WOOD,slab(1.605,1.665,P-.25,P-.13,-H,H,'xzZ'),slab(1.6,1.606,P-.24,P-.14,-H,H,'XzZyY'))
  w.put(F.STEEL,slab(1.655,1.705,P-.012,P+.004,-H,H,'zZ'),slab(1.655,1.667,P-.11,P-.012,-H,H,'zZY'))
  w.put(F.OWN,beam([1.7,P-.27,-H],[1.7,P-.27,H],channel(.07,.34),{caps:false}))
  if(!fine){w.put(F.YELLOW,slab(1.71,2.108,P-.03,P+.004,-H,H,'yzZ'));return}
  const plates=3,long=L/plates
  for(const z of even(L,plates)){
    w.put(F.YELLOW,slab(1.71,2.108,P-.03,P+.004,z-long/2+.004,z+long/2-.004,'y'))
    const domes=[]
    for(const x of spread(1.756,2.06,5))for(const d of even(long-.03,10))domes.push([x,P+.004,z+d])
    w.put(F.YELLOW,rivets(domes,UP,.0165,6))
    w.put(F.STEEL,rivets([[1.728,P+.003,z-long/2+.03],[1.728,P+.003,z+long/2-.03],[2.09,P+.003,z-long/2+.03],[2.09,P+.003,z+long/2-.03]],UP,.007,6))
  }
  const out=[-1,0,0]
  w.put(F.OWN,row([1.665,P-.3,-H],[1.665,P-.3,H],12,out,.012),row([1.665,P-.39,-H],[1.665,P-.39,H],12,out,.012))
  for(const z of even(L,4))w.put(F.DARK_STEEL,bolt([1.6,P-.19,z],out,.013))
}
function girders(w,fine){
  for(const x of [NEAR,FAR]){
    w.put(F.OWN,beam([x,P-.415,-H],[x,P-.415,H],iron(.19,.47),{caps:false}))
    if(!fine)continue
    for(const z of even(L,3)){
      for(const s of [-1,1])w.put(F.OWN,flat([x+s*.05,P-.635,z],[x+s*.05,P-.195,z],.085,.01,{up:[0,0,1],caps:false}))
      w.put(F.OWN,rivets([[x-.06,P-.65,z-.06],[x+.06,P-.65,z-.06],[x-.06,P-.65,z+.06],[x+.06,P-.65,z+.06]],[0,-1,0],.013))
    }
    w.put(F.OWN,row([x-.007,P-.6,-H],[x-.007,P-.6,H],14,[-1,0,0],.01,5),row([x+.007,P-.6,-H],[x+.007,P-.6,H],14,[1,0,0],.01,5))
  }
  for(const z of even(L,3)){
    w.put(F.OWN,beam([1.735,P-.115,z],[4.98,P-.115,z],fine?channel(.06,.13):[[-.03,-.065],[.03,-.065],[.03,.065],[-.03,.065]],{caps:false}))
    if(!fine)continue
    for(const x of [NEAR,FAR])w.put(F.OWN,slab(x-.05,x+.05,P-.17,P-.06,z+.03,z+.04),rivets([[x-.028,P-.115,z+.04],[x+.028,P-.115,z+.04]],[0,0,1],.012))
  }
  // Flat bars that keep the girders apart, seen from the street.
  const y=P-.6
  for(const s of [-1,1])w.put(F.OWN,flat([NEAR,y+s*.004,-s*H*.94],[FAR,y+s*.004,s*H*.94],fine?.07:.08,.01,{caps:false}))
  if(!fine)return
  w.put(F.OWN,beam([3.405,y-.012,0],[3.405,y+.014,0],Array.from({length:8},(_,i)=>[.13*Math.cos(i*Math.PI/4),.13*Math.sin(i*Math.PI/4)])))
  w.put(F.OWN,rivets([[3.33,y-.013,-.04],[3.33,y-.013,.04],[3.48,y-.013,-.04],[3.48,y-.013,.04]],[0,-1,0],.013))
  // Two pipes for the lamps and the signals run below the planks.
  for(const [x,r,finish] of [[2.9,.021,F.GALVANISED],[2.96,.015,F.DARK_STEEL],[4.1,.034,F.OWN]]){
    w.put(finish,pipe([x,P-.215,-H],[x,P-.215,H],r,8))
    for(const z of even(L,3))w.put(F.DARK_STEEL,slab(x-r-.012,x+r+.012,P-.225,P-.18,z-.014,z+.014))
  }
}
export function deck(fine){
  const w=new Work()
  edge(w,fine)
  girders(w,fine)
  return w.parts
}

// Screens against the wind: matchboards below, a window with six panes above.
const X=BACK-.02
export function screen(fine){
  const w=new Work(),sill=P+1.03,head=P+1.98
  for(const s of [-1,1]){
    const z=s*(H-.034)
    w.put(F.OWN,slab(X-.045,X+.045,P-.02,P+2.06,z-.032,z+.032))
    if(!fine)continue
    w.put(F.OWN,slab(X-.062,X-.045,P,P+2.02,s*(H-.004)-.05*(s>0),s*(H-.004)+.05*(s<0)))
    w.put(F.OWN,rivets([.18,.42,.66,.9,1.14,1.38,1.62,1.86].map(y=>[X-.062,P+y,z+s*.008]),[-1,0,0],.011),
      rivets([.3,.9,1.5].map(y=>[X+.045,P+y,z]),[1,0,0],.012))
    // The foot of the post on its plate, and the stay behind it.
    w.put(F.OWN,slab(X-.09,X+.09,P+.004,P+.016,s>0?H-.13:-H,s>0?H:.13-H))
    w.put(F.DARK_STEEL,bolt([X-.068,P+.016,s*(H-.1)],[0,1,0],.012),bolt([X+.068,P+.016,s*(H-.1)],[0,1,0],.012))
  }
  // Kerb, rail under the window, rail over it with a moulding, all from post to post.
  const rail=(y0,y1,out)=>w.put(F.OWN,slab(X-out,X+out,y0,y1,-H,H,'zZ'))
  rail(P+.01,P+.13,.03);rail(sill-.05,sill,.034);rail(head,head+.05,.036)
  w.put(F.OWN,slab(X-.075,X+.075,head+.05,head+.085,-H,H,'zZ'),slab(X-.05,X+.05,head+.085,head+.11,-H,H,'zZ'))
  if(!fine)w.put(F.CREAM,slab(X-.018,X+.018,P+.13,sill-.05,.066-H,H-.066,'yYzZ'))
  else boards(w,P+.13,sill-.05)
  if(fine){
    w.put(F.OWN,slab(X-.052,X-.03,sill,sill+.02,.066-H,H-.066),slab(X-.044,X-.03,P+.13,P+.155,.066-H,H-.066))
    w.put(F.STEEL,slab(X-.034,X-.03,P+.03,P+.12,.07-H,H-.07),row([X-.034,P+.105,-H+.08],[X-.034,P+.105,H-.08],10,[-1,0,0],.006,5))
  }
  window(w,sill,head,fine)
  // A rail of oak to lean on, on iron brackets.
  if(!fine)return w.parts
  w.put(F.WOOD,pipe([X-.13,P+.93,-H],[X-.13,P+.93,H],.026,10))
  for(const z of even(L,2)){
    w.put(F.DARK_STEEL,pipe([X-.02,P+.86,z],[X-.12,P+.87,z],.01,6),pipe([X-.12,P+.865,z],[X-.13,P+.91,z],.01,6),slab(X-.03,X-.018,P+.82,P+.9,z-.025,z+.025),
      rivets([[X-.03,P+.835,z],[X-.03,P+.885,z]],[-1,0,0],.006,5))
  }
  // Stay on the outside, down to the end of the joist.
  w.put(F.OWN,angle([X+.05,P+1.6,0],[X+.05,P-.1,0],.05,.008,{up:[1,0,0]}))
  w.put(F.OWN,rivets([[X+.055,P+1.5,.012],[X+.055,P+.95,.012],[X+.055,P+.06,.012]],[1,0,0],.011))
  return w.parts
}
// Tongue and groove: each board has a flat face and a groove beside it, on both sides.
function boards(w,y0,y1){
  const n=16,from=.066-H,to=H-.066,wide=(to-from)/n,groove=.011,front=.019,deep=.012
  for(const side of [-1,1])for(let i=0;i<n;i++){
    const a=from+i*wide,b=a+wide-groove*2
    w.put(F.CREAM,slab(side<0?X-front:X,side<0?X:X+front,y0,y1,a,b,'yYzZ'+(side<0?'X':'x')).map(v=>{v[6]+=i*.71}))
    const face=(z0,x0,z1,x1)=>{
      const n0=[side*(z1-z0),0,side*(x0-x1)*side*side],mesh=slab(0,1,0,1,0,1)
      mesh.v=[]
      const l=Math.hypot(n0[0],n0[2]),at=(x,y,z)=>[X+side*x,y,z,n0[0]/l,0,(x0-x1)/l*(z1>z0?1:-1),y,z,y,z]
      mesh.quad(at(x0,y0,z0),at(x1,y0,z1),at(x1,y1,z1),at(x0,y1,z0))
      return mesh
    }
    w.put(F.CREAM,face(b,front,b+groove,deep),face(b+groove,deep,b+groove*2,front))
  }
}
function window(w,sill,head,fine){
  const from=.066-H,to=H-.066,panes=4,t=fine?.02:.024
  // Frame, then the bars between the panes with the putty that holds the glass.
  w.put(F.OWN,slab(X-.026,X+.026,sill,sill+.045,from,to,'zZy'),slab(X-.026,X+.026,head-.045,head,from,to,'zZY'),
    slab(X-.026,X+.026,sill,head,from,from+.04,'zyY'),slab(X-.026,X+.026,sill,head,to-.04,to,'ZyY'))
  for(let i=1;i<panes;i++){
    const z=from+(to-from)*i/panes
    w.put(F.OWN,slab(X-.02,X+.02,sill+.04,head-.04,z-t/2,z+t/2,'yY'))
  }
  const bar=head-.27
  w.put(F.OWN,slab(X-.018,X+.018,bar-t/2,bar+t/2,from+.03,to-.03,'zZ'))
  if(!fine)return
  for(let i=0;i<panes;i++){
    const a=from+(to-from)*i/panes+(i?t/2:.04),b=from+(to-from)*(i+1)/panes-(i<panes-1?t/2:.04)
    for(const [y0,y1] of [[sill+.045,bar-t/2],[bar+t/2,head-.045]])for(const s of [-1,1]){
      const x=X+s*.0125,rim=(p,q,r,u)=>w.put(F.GREY,slab(Math.min(x,x-s*.007),Math.max(x,x-s*.007),p,q,r,u))
      rim(y0,y0+.009,a,b);rim(y1-.009,y1,a,b);rim(y0+.009,y1-.009,a,a+.009);rim(y0+.009,y1-.009,b-.009,b)
    }
  }
}

// Two short legs and a cross between them, from a girder of the line up to the platform.
export function trestle(fine){
  const w=new Work(),{p,s}=BOX.staTrestle,y0=p[1]-s[1]/2,y1=p[1]+s[1]/2
  for(const x of [NEAR,FAR]){
    w.put(F.OWN,beam([x,y0+.02,0],[x,y1,0],iron(.2,.2,.016),{up:[0,0,1],caps:false}),slab(x-.15,x+.15,y0,y0+.022,-.13,.13))
    w.put(F.OWN,slab(x-.13,x+.13,y1-.02,y1,-.12,.12))
    if(!fine)continue
    for(const a of [-.11,.11])for(const z of [-.09,.09])w.put(F.DARK_STEEL,bolt([x+a,y0+.022,z],[0,1,0],.016))
    for(const z of [-1,1])w.put(F.OWN,rivets([.1,.24,.38,.94,1.08,1.2].map(y=>[x+.06*(z<0?1:-1),y0+y,z*.1]),[0,0,z],.012))
  }
  const low=y0+.18,high=y1-.18
  for(const [a,b,z] of [[low,high,-.012],[high,low,.012]])w.put(F.OWN,angle([NEAR+.08,a,z],[FAR-.08,b,z],.075,.01))
  if(!fine)return w.parts
  const mid=(low+high)/2
  w.put(F.OWN,slab(3.405-.15,3.405+.15,mid-.12,mid+.12,-.007,.007),rivets([[-.1,-.05],[.1,.05],[-.1,.05],[.1,-.05]].map(([x,y])=>[3.405+x,mid+y,.007]),[0,0,1],.013),
    rivets([[-.1,-.05],[.1,.05],[-.1,.05],[.1,-.05]].map(([x,y])=>[3.405+x,mid+y,-.007]),[0,0,-1],.013))
  for(const x of [NEAR+.17,FAR-.17])for(const y of [low,high])w.put(F.OWN,slab(x-.12,x+.12,y-.11,y+.11,-.007,.007),
    rivets([[x-.06,y-.05,.007],[x+.06,y-.05,.007],[x-.06,y+.05,.007],[x+.06,y+.05,.007]],[0,0,1],.013))
  return w.parts
}
