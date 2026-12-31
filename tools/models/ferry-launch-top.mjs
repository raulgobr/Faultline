import {Mesh,bar,sheet,steps,sweep,unit,vertex} from '../../src/game/automotive-mesh.js'
import {bench,rail} from './ferry-deck.mjs'
import {lit,pane} from './ferry-saloon.mjs'
import {both,glow} from './ferry-launch.mjs'
import {Build,F,can,cube,disc,door,ladder,letters,lifeRing,onWall,railing,rod,torus,turned} from './ferry-kit.mjs'

// What stands on the cabin of the sightseeing boat: the sun deck in two halves,
// the wheelhouse and the mast with its bunting.
const TOP=3.44,{PI,sin,max}=Math

function slabOf(b,x,l,fine){
  b.add(F.OWN,cube(x,3.35,0,l,.18,4.3,'-y+y')).add(F.WOOD,cube(x,TOP-.005,0,l,.01,4.3,'-y-x+x-z+z')).add(F.CREAM,cube(x,3.262,0,l,.01,4.3,'+y-x+x-z+z'))
  if(!fine)return
  for(let i=-12;i<=12;i++)b.add(F.GAP,cube(x,TOP+.001,i*.165,l,.004,.012,'-y-x+x-z+z'))
  for(const s of both)b.add(F.WOOD,cube(x,3.44,s*2.1,l,.05,.1,'-y'),cube(x,3.35,s*2.16,l,.05,.03,'-x+x')).add(F.CREAM,cube(x,3.42,s*2.153,l,.02,.012,'-x+x'))
}
export function deckFore(fine){
  const b=new Build(fine),o={high:1,finish:F.WHITE}
  slabOf(b,1.8,5.6,fine)
  for(const s of both)rail(b,[-1,TOP,s*2.04],[4.46,TOP,s*2.04],fine,o)
  rail(b,[4.46,TOP,-2.04],[4.46,TOP,2.04],fine,o)
  // The raft in its canister, and a chest with life jackets.
  const shell=fine?[[0,-.6],[.24,-.6],[.24,-.6],[.29,-.54],[.29,-.03],[.29,-.03],[.31,-.03],[.31,.03],[.29,.03],[.29,.03],[.29,.54],[.24,.6],[.24,.6],[0,.6]]:[[0,-.6],[.29,-.58],[.29,-.58],[.29,.58],[.29,.58],[0,.6]]
  b.add(F.WHITE,turned(shell,[-.1,TOP+.42,-1.5],fine?16:7,'x')).add(F.ORANGE,cube(-.1,TOP+.53,1.55,1.3,.05,.6)).add(F.CREAM,cube(-.1,TOP+.26,1.55,1.24,.5,.54,'-y'))
  if(!fine)return b
  for(const o of [-.36,.36])b.add(F.BLACK,torus([-.1+o,TOP+.42,-1.5],.298,.018,'x',16,3)).add(F.GALVANISED,cube(-.1+o,TOP+.07,-1.5,.07,.14,.66,'-y'),...both.map(s=>rod([-.1+o,TOP+.1,-1.5+s*.31],[-.1+o,TOP+.34,-1.5+s*.27],.02,5)))
  b.add(F.BLUE,cube(-.1,TOP+.44,-1.5-.292,.44,.17,.012,'+z')).add(F.WHITE,letters('RAFT 25',.08,{lift:.004,fine:false}).turned(1,PI).moved(-.1,TOP+.44,-1.8))
  b.add(F.STEEL,...[-.35,.35].map(x=>cube(-.1+x,TOP+.5,1.86,.05,.12,.02)))
  for(const s of both)b.take(lifeRing(),onWall(s>0?'+z':'-z',4.0,TOP+.55,s*2.02))
  b.take(lifeRing(),onWall('+x',4.45,TOP+.55,1.2))
  return b
}
// Benches in rows under an awning of striped canvas.
export function deckAft(fine){
  const b=new Build(fine),o={high:1,finish:F.WHITE},x0=-6.35,x1=-1.15,top=(x,v)=>5.42+.2*(1-v*v)
  slabOf(b,-3.8,5.6,fine)
  for(const s of both)rail(b,[-6.46,TOP,s*2.04],[-1,TOP,s*2.04],fine,o)
  for(const [z0,z1] of [[-2.04,.55],[1.35,2.04]])rail(b,[-6.46,TOP,z0],[-6.46,TOP,z1],fine,o)
  for(const x of [-1.9,-3.35,-4.8])for(const s of both)bench(b,x,TOP,s*1.02,fine)
  const stripes=fine?12:6,wide=(x1-x0)/stripes
  for(let i=0;i<stripes;i++){
    const a=x0+i*wide,c=a+wide,finish=i%2?F.WHITE:F.BLUE
    for(const flip of [false,true])b.add(finish,sheet([a,c],steps(-1,1,fine?10:3),(x,v)=>[x,top(x,v)-(flip?.006:0),v*2.12],{up:true,flip}))
    // The hem hangs down in scallops.
    for(const s of both){
      const m=new Mesh(),at=(p,q,k)=>vertex([a+wide*p,5.42-q,s*2.13],[0,0,k])
      for(const k of [1,-1]){m.quad(at(0,0,k),at(1,0,k),at(1,.13,k),at(0,.13,k));if(fine){m.quad(at(0,.13,k),at(1,.13,k),at(.8,.19,k),at(.2,.19,k))}}
      b.add(finish,m)
    }
  }
  for(const s of both){
    for(const x of [-6.2,-3.75,-1.3])b.add(F.STEEL,rod([x,TOP,s*2.04],[x,5.42,s*2.04],.028,fine?8:4))
    b.add(F.STEEL,rod([x0+.05,5.4,s*2.06],[x1-.05,5.4,s*2.06],.022,fine?6:3))
  }
  if(!fine)return b
  for(const x of [-6.2,-3.75,-1.3])b.add(F.STEEL,sweep(steps(-1,1,8).map(v=>vertex([x,top(x,v)-.03,v*2.06],[0,1,0])),bar(.04,.02)))
  for(const s of both)for(const x of [-5.4,-2.4])b.add(F.STEEL,rod([x-.8,5.4,s*2.05],[x-.8+(x<-4?.45:-.45),5.0,s*2.045],.014,5))
  for(const s of both)b.take(lifeRing(),onWall(s>0?'+z':'-z',-2.6,TOP+.55,s*2.02))
  // A loudspeaker for the guide at either end, and lamps for the evening.
  for(const x of [-5.9,-1.6])b.add(F.GREY,turned([[.05,-.12],[.06,.0],[.16,.14],[.16,.14],[.13,.14]],[x,5.22,0],12,'x'))
  b.add(F.BLACK,rod([-6.2,5.5,0],[-1.3,5.5,0],.01,4)).add(F.LAMP,...[-5.4,-4.5,-3.6,-2.7,-1.9].map(x=>can([x,5.44,0],.045,.08,8)))
  return b
}

const X=2.2,L=2.6,W=2.5,SILL=3.98,HEAD=4.67,ROOF=5
export function wheelhouse(fine){
  const b=new Build(fine),x0=X-L/2,x1=X+L/2,mid=(SILL+HEAD)/2,tall=HEAD-SILL,windows=[]
  b.add(F.TINT,cube(X,(TOP+SILL)/2,0,L,SILL-TOP,W,'-y+y'),cube(X,(HEAD+ROOF)/2,0,L,ROOF-HEAD,W,'-y+y'))
  // A sill all around, and panels that glow at night like those of the cabin.
  for(const s of both){
    b.add(F.WOOD,cube(X,SILL-.04,s*(W/2-.02),L+.07,.08,.12),cube(X+s*(L/2-.02),SILL-.04,0,.12,.08,W+.07))
    if(fine)b.add(F.OWN,glow(L-.1,.5).turned(1,s>0?PI:0).moved(X,TOP+.27,s*(W/2-.04)),glow(W-.1,.5).turned(1,-s*PI/2).moved(X+s*(L/2-.04),TOP+.27,0),glow(L-.1,W/2).turned(0,PI/2).moved(X,ROOF-.045,s*W/4))
  }
  for(let i=-1;i<2;i++)windows.push(['+x',x1,i*W/3,W/3])
  for(const s of both){
    for(const i of [.5,1.5])windows.push([s>0?'+z':'-z',x1-i*.86,s*W/2,.86])
    windows.push(['-x',x0,s*.72,.96])
  }
  for(const [way,px,pz,wide] of windows){
    b.take(pane(wide-.08,tall,{fine,r:.07,n:2,frame:F.TINT,hood:false}),onWall(way,px,mid,pz))
    if(!fine)b.add(F.OWN,onWall(way,px,mid,pz)(lit(wide-.08,tall,mid,3.4,5).moved(0,0,.006)))
  }
  for(const s of both){
    b.add(F.TINT,cube(x0+.42,mid,s*(W/2-.03),.86,tall,.06,'-y+y'),cube(x1-.03,mid,s*(W/2-.03),.06,tall,.06,'-y+y'),cube(x0+.03,mid,s*1.225,.06,tall,.05,'-y+y'))
    b.take(door({fine,color:F.WOOD,wheel:false,w:.68,h:1.32}),onWall(s>0?'+z':'-z',x0+.44,TOP+.75,s*(W/2-.02)))
    b.add(s>0?F.GREEN:F.RED_LENS,can([X+.7,HEAD+.2,s*(W/2+.16)],.06,.16,fine?10:5)).add(F.BLACK,cube(X+.62,HEAD+.18,s*(W/2+.07),.5,.24,.04))
  }
  b.add(F.TINT,cube(x0+.03,mid,0,.06,tall,.5,'-y+y'),cube(X+.12,ROOF+.04,0,L+.6,.08,W+.5)).add(F.GREY,cube(X+.12,ROOF+.085,0,L+.5,.012,W+.4,'-y'))
  // Search light and horns look over the bow.
  const y=ROOF+.42,z=.75,x=x1+.02
  b.add(F.DARK_STEEL,rod([x,ROOF+.08,z],[x,y-.16,z],.035,fine?8:4)).add(F.WHITE,turned([[0,-.18],[.1,-.16],[.17,-.06],[.18,.12],[.18,.12],[.155,.12]],[x,y,z],fine?16:6,'x')).add(F.REFLECTOR,disc([x+.105,y,z],.155,'x',fine?16:6))
  if(!fine)return b
  b.add(F.STEEL,torus([x+.12,y,z],.172,.012,'x',16,4)).add(F.DARK_STEEL,cube(x,y-.18,z,.07,.03,.42),...both.map(s=>cube(x,y-.08,z+s*.2,.06,.22,.025)))
  for(const [pz,l] of [[-.55,.5],[-.8,.38]])b.add(F.BRASS,turned([[.022,-l*.5],[.028,.05],[.05,l*.3],[.105,l*.5],[.11,l*.5]],[x,ROOF+.24,pz],14,'x')).add(F.GAP,disc([x+l*.47,ROOF+.24,pz],.08,'x',12)).add(F.STEEL,cube(x-.1,ROOF+.15,pz,.05,.15,.05))
  for(const pz of [-.83,0,.83])b.add(F.BLACK,cube(x1+.045,HEAD+.03,pz,.08,.07,.1),rod([x1+.075,HEAD,pz],[x1+.05,SILL+.3,pz+.12],.009,4),rod([x1+.055,SILL+.5,pz+.02],[x1+.05,SILL+.07,pz+.2],.012,4))
  b.add(F.BLUE,cube(x1+.012,TOP+.27,0,.024,.24,1.9,'-x')).add(F.WHITE,letters('HARBOR LINE',.15,{lift:.01}).turned(1,PI/2).moved(x1+.024,TOP+.27,0))
  b.add(F.TINT,railing([[x0,ROOF+.08,-1.35],[x0,ROOF+.08,1.35]],{high:.34,step:1.3}),ladder([x0-.1,TOP,0],[x0-.1,ROOF+.3,0],[0,0,1],{wide:.36}))
  // Inside: desk with screens and levers, the wheel, a chair.
  const front=x1-.5,desk=SILL-.02,floor=TOP+.03
  b.add(F.CARPET,cube(X,floor,0,L-.1,.02,W-.1,'-y')).add(F.LAMP,cube(X-.3,ROOF-.07,0,.4,.03,.8,'+y'))
  b.add(F.GREY,cube(front+.23,(floor+desk)/2,0,.5,desk-floor,W-.24,'-y')).add(F.PLASTIC,cube(front+.21,desk+.02,0,.6,.04,W-.2))
  for(const [pz,w] of [[-.78,.46],[.74,.5]]){
    const m=k=>k.turned(2,.32).moved(front+.18,desk+.19,pz)
    b.add(F.PLASTIC,m(cube(.03,0,0,.07,.3,w+.05))).add(F.SCREEN,m(cube(-.012,.012,0,.01,.24,w,'+x')))
  }
  for(let i=0;i<8;i++)b.add([F.RED,F.GREEN,F.WHITE,F.AMBER_LENS][i%4],can([front+.02+(i%2)*.06,desk+.045,-.3+i*.055],.012,.018,6))
  b.add(F.STEEL,rod([front+.04,desk+.03,.36],[front-.02,desk+.19,.36],.011,5)).add(F.RED,can([front-.025,desk+.2,.36],.027,.045,8,'z'))
  b.add(F.WOOD,torus([front-.14,desk-.02,0],.27,.019,'x',18,5),...[0,1,2].map(i=>rod([front-.14,desk-.02-.34*Math.cos(i*PI/3),-.34*sin(i*PI/3)],[front-.14,desk-.02+.34*Math.cos(i*PI/3),.34*sin(i*PI/3)],.011,4))).add(F.BRASS,can([front-.14,desk-.02,0],.05,.06,10,'x'))
  b.add(F.STEEL,can([X-.3,floor+.24,0],.04,.44,8)).add(F.LEATHER,cube(X-.3,floor+.5,0,.44,.1,.46),cube(X-.53,floor+.8,0,.1,.52,.44))
  return b
}

const pennants=['RED','WHITE','BLUE','YELLOW','GREEN','ORANGE']
// Little flags on a line that sags between two points.
function bunting(b,p,q,n,sag){
  const at=t=>p.map((x,k)=>x+(q[k]-x)*t-(k===1?sag*4*t*(1-t):0))
  for(let i=0;i<6;i++)b.add(F.ROPE,rod(at(i/6),at((i+1)/6),.007,3))
  for(let i=0;i<n;i++){
    const a=at((i+.25)/n),c=at((i+.75)/n),tip=at((i+.5)/n),m=new Mesh(),swing=.07*sin(i*2.1)
    for(const k of [1,-1])m.tri(...[a,c,[tip[0],tip[1]-.3,tip[2]+swing]].map(v=>vertex(v,[0,0,k])))
    b.add(F[pennants[i%6]],m)
  }
}
export function mast(fine){
  const b=new Build(fine),x=X,y0=ROOF+.05
  b.add(F.WHITE,rod([x,y0,0],[x-.12,7.1,0],.055,fine?9:4,true,.03),rod([x-.07,6.35,-.8],[x-.07,6.35,.8],.02,fine?6:3))
  b.add(F.WHITE,cube(x+.26,5.72,0,.5,.04,.4),turned([[.11,0],[.13,.03],[.13,.16],[.08,.2]],[x+.32,5.74,0],fine?14:6),cube(x+.32,6.0,0,.09,.1,1.25)).add(F.BLACK,cube(x+.37,6.0,0,.01,.07,1.2))
  bunting(b,[x-.12,7.05,0],[9.18,3.25,0],fine?16:8,.35)
  bunting(b,[x-.12,7.05,0],[-9.2,3.35,0],fine?26:12,-.1)
  if(!fine)return b
  for(const s of both)b.add(F.WHITE,rod([x-.75,y0,s*.5],[x-.04,6.2,s*.02],.025,6)).add(F.STEEL,rod([x-.1,6.95,0],[x-1.25,ROOF+.1,s*1.3],.005,3)).add(F.WHITE,turned([[.07,0],[.08,.03],[.06,.1],[0,.13]],[x-.07,6.37,s*.7],10))
  for(const [y,c] of [[7.14,F.LAMP],[6.6,F.LAMP]])b.add(c,can([x-.02,y,0],.045,.1,8)).add(F.BLACK,can([x-.02,y+.07,0],.06,.03,8),can([x-.02,y-.07,0],.06,.03,8))
  b.add(F.STEEL,rod([x-.12,7.1,0],[x-.12,8.0,0],.007,4),rod([x-1.1,ROOF+.1,-.9],[x-1.15,6.9,-.9],.012,4))
  return b
}
