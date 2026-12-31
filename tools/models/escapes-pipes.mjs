// Pipes, leads, meters, lamps and flags on a wall, whose face is at z=.18.
import {BAY_BOX,F,WALL,model,plus,unit,vertex,Mesh} from './escapes-kit.mjs'
import {steps} from '../../src/game/automotive-mesh.js'
import * as kit from './kit.mjs'

const X=0,Z=WALL+.105,R=.052
// One storey of a cast iron downpipe with its sockets, ears and nails.
function run(k,from,to,sockets){
  k.lathe(F.TINT,X,0,Z,[[R,from],[R,to]],14)
  for(const y of sockets){
    k.lathe(F.TINT,X,y,Z,[[R,-.1],[R+.014,-.09],[R+.014,.04],[R+.022,.045],[R+.022,.075],[R+.006,.082]],16)
    k.box(F.TINT,X,y-.03,WALL+.022,.24,.055,.03,.006)
    for(const s of [-1,1]){
      k.box(F.TINT,X+s*(R+.012),y-.03,WALL+.06,.018,.045,.08,.004)
      k.bolts(F.RUSTY,[[X+s*.098,y-.03,WALL+.036]],[0,0,1],.014)
    }
  }
}
const middle=k=>{
  run(k,-2,2,[-1.9,.1])
  // A thin lead runs beside it in clips.
  k.tube(F.BLACK,[[X+.1,-2,WALL+.012],[X+.1,-.4,WALL+.012],[X+.112,.2,WALL+.012],[X+.1,.9,WALL+.012],[X+.1,2,WALL+.012]],.008,{n:6})
  for(const y of [-1.5,-.7,.5,1.4])k.box(F.GREY,X+.1,y,WALL+.012,.034,.014,.022,.003)
}
// The hopper under the roof takes the gutter's water through the wall.
function head(k){
  run(k,-2,.92,[-1.9,.1])
  const shell=[[-.075,.9],[.075,.9],[.2,1.22],[.2,1.5],[-.2,1.5],[-.2,1.22]]
  k.add(kit.place([[F.TINT,kit.plate(shell,{z0:0,z1:.25,bevel:.014})]],{at:[X,0,WALL+.01]}))
  k.box(F.TINT,X,1.51,WALL+.135,.45,.05,.29,.012)
  k.box(F.TINT,X,1.23,WALL+.135,.42,.02,.27,.006)
  k.crate(F.GAP,X,1.537,WALL+.135,.35,.004,.2)
  k.add(kit.place([[F.TINT,kit.disc(.055,0,.014,18)]],{at:[X,1.36,WALL+.26]}))
  k.tube(F.TINT,[[X,1.5,WALL+.13],[X,1.72,WALL+.13],[X,1.8,WALL-.05]],.055,{n:12,turn:.09})
}
// At the street it ends in a shoe above the pavement, with a rodding eye.
function foot(k){
  run(k,-1.74,2,[-1.1,.7])
  k.tube(F.TINT,[[X,-1.7,Z],[X,-1.82,Z],[X,-1.89,Z+.17]],R+.004,{n:14,turn:.07})
  k.box(F.TINT,X,-.75,Z+R,.075,.15,.02,.006)
  k.bolts(F.RUSTY,[[X,-.7,Z+R+.01],[X,-.8,Z+R+.01]],[0,0,1],.012)
  for(let i=0;i<3;i++)k.crate(F.YELLOW,X,-1.2+i*.2,Z+R+.018,.06,.1,.002)
}
// Conduits to a row of meters, and boxes with their covers.
function meters(k){
  const y=-.62
  k.box(F.WOOD_TINT,0,y,WALL+.012,1.02,.86,.024,.004)
  for(let i=0;i<3;i++){
    const x=-.33+i*.33
    k.box(F.GREY,x,y-.12,WALL+.075,.24,.36,.1,.012)
    k.add(kit.place([[F.GALVANISED,kit.turn([[.095,0],[.095,.03],[.088,.036],[.088,.05]],22)],[F.CLEAR,kit.dome(.088,.055,22,5,.05)],
      [F.WHITE,kit.disc(.08,0,.045,20)],[F.BLACK,kit.box(.075,.022,.003,[0,.028,.047],0)],[F.STEEL,kit.disc(.03,.046,.05,14)]],{at:[x,y-.02,WALL+.125]}))
    k.box(F.WHITE,x,y-.25,WALL+.127,.1,.045,.003,.001)
    k.tube(F.GALVANISED,[[x,y+.06,WALL+.07],[x,y+.33+i*.05,WALL+.07],[.62,y+.33+i*.05,WALL+.03+i*.0],[.62+i*.05,2,WALL+.03]],.0135,{n:8,turn:.07})
    k.bolts(F.STEEL,[[x-.1,y-.27,WALL+.125],[x+.1,y-.27,WALL+.125]],[0,0,1],.007)
  }
  for(const h of [.4,1.1,1.8])k.box(F.GALVANISED,.67,h,WALL+.03,.17,.02,.036,.004)
}
// Small things that gather on a wall: a dish, a junction box, leads, a vent.
function dish(k){
  const at=[0,0,WALL]
  k.box(F.GALVANISED,0,0,WALL+.008,.16,.2,.014,.004)
  k.bolts(F.RUSTY,[[-.055,.07,WALL+.014],[.055,.07,WALL+.014],[-.055,-.07,WALL+.014],[.055,-.07,WALL+.014]],[0,0,1],.012)
  k.tube(F.GALVANISED,[at,[0,0,WALL+.22],[0,.2,WALL+.26]],.021,{n:9,turn:.06})
  const parts=[[F.TINT,kit.turn(steps(0,1,7).map(t=>[.33*t,.075*t*t]),30,{inward:true})],[F.GREY,kit.turn(steps(0,1,7).map(t=>[.333*t,.075*t*t-.006]),30)],
    [F.TINT,kit.tubeMesh(kit.arc(.333,0,Math.PI*2,30,[0,0,.075]).slice(0,-1),.007,{n:5,closed:true})],
    [F.GREY,kit.tubeMesh([[0,-.3,.05],[0,-.2,.24],[0,-.04,.34]],.011,{n:6})],[F.WHITE,kit.box(.07,.07,.12,[0,-.015,.35],.018)],[F.GREY,kit.turn([[.034,.28],[.034,.3],[0,.3]],12)]]
  k.add(kit.place(parts,{at:[0,.27,WALL+.3],out:unit(.42,.5,.8)}))
  k.tube(F.BLACK,[[0,.2,WALL+.24],[.06,.02,WALL+.1],[.1,-.3,WALL+.012],[.1,-1.1,WALL+.012],[.34,-1.5,WALL+.012],[.34,-2.3,WALL+.012]],.006,{n:5,turn:.1})
  for(const y of [-.5,-.95])k.box(F.GREY,.1,y,WALL+.01,.03,.012,.02,.002)
}
// Bars that belly out in front of a window, centred on it.
function guard(k){
  const y0=-1.24,y1=-.12,w=1.34,z=WALL
  for(const [y,o] of [[y0,.075],[y1,.075]])k.tube(F.TINT,[[-w/2,y,z-.02],[-w/2,y,z+o],[w/2,y,z+o],[w/2,y,z-.02]],.011,{n:7,turn:.03})
  const shape=[[0,0],[.12,.09],[.34,.155],[.6,.1],[.82,.02],[1.12,0]]
  for(let i=0;i<=11;i++)k.tube(F.TINT,shape.map(([h,o])=>[-w/2+.02+(w-.04)*i/11,y0+h,z+.075+o]),.0085,{n:6})
  for(let i=0;i<5;i++)k.ring(F.TINT,[-.485+i*.2425,y1-.09,z+.085],[0,0,1],.055,.0065,14,4)
  k.beam(F.TINT,[-w/2,y0+.34,z+.232],[w/2,y0+.34,z+.232],.01,.026)
  for(const s of [-1,1])for(const y of [y0,y1])k.box(F.TINT,s*w/2,y,z+.006,.06,.08,.012,.003)
  k.bolts(F.RUSTY,[-1,1].flatMap(s=>[y0,y1].map(y=>[s*w/2,y-.022,z+.012])),[0,0,1],.009)
}
// A pole that leans out from the wall with a flag of one colour and two stripes.
function flag(k){
  const foot=[0,-.9,WALL+.02],dir=unit(0,.72,.7),long=3.5,top=plus(foot,dir,long)
  k.add(kit.place([[F.BRASS,kit.plate(kit.rect(.26,.42,.04,4),{z1:.02,bevel:.006})]],{at:[0,-.9,WALL]}))
  k.bolts(F.DARK_STEEL,[[-.09,-.75],[.09,-.75],[-.09,-1.05],[.09,-1.05]].map(([x,y])=>[x,y,WALL+.02]),[0,0,1],.014)
  k.tube(F.BRASS,[foot,plus(foot,dir,.34)],t=>.05-.012*t,{n:14})
  k.tube(F.WHITE,[plus(foot,dir,.2),top],t=>.033-.014*t,{n:12})
  k.add(kit.place([[F.BRASS,kit.spin([[0,-.05],[.022,-.04],[.02,0],[.045,.03],[.052,.07],[.036,.11],[0,.125]],14)]],{at:top}))
  // The cloth hangs from the pole in deep folds, its lower corner blown aside.
  const m=new Mesh(),band=new Mesh(),n=20,rows=k.fine?14:5,w=1.75
  const point=(u,v)=>{
    const base=plus(foot,dir,long-.12-w*u),drop=2.1*v
    return [base[0]+(.05+.17*v)*Math.sin(u*13+v*1.6)+.2*v*v,base[1]-drop*(1-.06*Math.sin(u*9)),base[2]-.14*v*u+.05*v*Math.cos(u*13)]
  }
  for(const s of [1,-1])for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
    const q=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([a,b])=>{
      const u=a/n,v=b/rows,p=point(u,v),d=point(u+.01,v),e=point(u,v+.01),x=d.map((c,o)=>c-p[o]),y=e.map((c,o)=>c-p[o])
      const c=unit(x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]).map(t=>t*s)
      return vertex(plus(p,c,.004),c,u,v)
    })
    // Two narrow stripes along the free end, the field in one colour.
    ;(i>=n*.8&&i<n*.86||i>=n*.9&&i<n*.95?band:m).quad(...q)
  }
  k.put(F.TINT,m)
  k.put(F.CREAM,band)
  for(const t of [.14,.7,1.3,1.85])k.ring(F.BRASS,plus(foot,dir,long-t),dir,.036,.007,12,4)
  k.tube(F.ROPE,[plus(foot,dir,long-.1),plus(foot,dir,1.5),[.07,-.62,WALL+.16],[.02,-.72,WALL+.1]],.006,{n:5})
}
// A lamp that lights the wall above and below it, and a dome camera's cousin.
function washer(k){
  k.add(kit.wallLamp({kind:'updown',size:1.6,lit:true,finish:F.DARK_STEEL,at:[0,0,WALL]}))
}
function lantern(k){
  k.add(kit.wallLamp({kind:'lantern',size:1.8,lit:true,finish:F.BLACK,at:[0,0,WALL]}))
}
function camera(k){
  k.add(kit.camera({kind:'bullet',tilt:.35,at:[0,0,WALL],scale:1.4}))
  k.tube(F.GALVANISED,[[0,.02,WALL+.02],[-.12,.02,WALL+.016],[-.12,1.1,WALL+.016]],.011,{n:7,turn:.05})
}

export function* pipes(){
  const tall=[[0,0,Z],[.12,4,.12]],bay=BAY_BOX,cloth=[[0,.35,1.5],[.25,2.2,1.9]]
  yield model('downpipe',...tall,middle,{reach:.12})
  yield model('downpipeHead',...tall,head,{reach:.15})
  yield model('downpipeFoot',...tall,foot,{reach:.15})
  yield model('wallMeters',...bay,meters,{reach:.12})
  yield model('wallDish',...bay,dish,{reach:.15})
  yield model('windowGuard',...bay,guard,{reach:.12})
  yield model('wallFlag',...cloth,flag,{fine:false,reach:.3})
  yield model('wallFlag+',...cloth,flag,{reach:.3})
  yield model('wallWasher',...bay,washer,{reach:.1})
  yield model('wallLantern',...bay,lantern,{reach:.1})
  yield model('wallCamera',...bay,camera,{reach:.1})
}
