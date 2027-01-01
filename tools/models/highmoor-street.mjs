import {FINISH as F} from '../../src/game/finishes.js'
import {Bag,box,soft,face,prism,rod,pipe,beam,field,turnedOn,disc,hoop,ball,dice,range,sides,TAU} from './hills-tools.mjs'
import {geraniums} from './highmoor-chalet.mjs'
import {smoothed} from './highmoor-roofs.mjs'

// What stands on the square and along the lanes of Highmoor.

// ---- the fountain, with an ibex on its column ----
function ibex(bag,y,fine){
  const n=fine?9:6,m=fine?6:4,own=new Bag()
  const put=(...a)=>own.put(F.PATINA,...a)
  put(ball(0,.72,0,.2,n,m).map(v=>{v[2]*=2.1;v[5]/=2.1}),rod([0,.8,.3],[0,1.16,.5],.1,n,false,.075),ball(0,1.22,.57,.095,n,m).map(v=>{v[2]=.57+(v[2]-.57)*1.7}))
  for(const s of sides){
    put(rod([s*.09,.66,.28],[s*.1,.02,.3],.045,5,false,.028),rod([s*.09,.62,-.3],[s*.1,.34,-.38],.06,5,false,.035),rod([s*.1,.34,-.38],[s*.1,.02,-.32],.035,5,false,.026))
    // The horns go up and far back.
    put(pipe(range(fine?8:4,i=>{const t=i/(fine?7:3)*2.1;return [s*(.05+.05*t),1.24+.52*Math.sin(t),.5-.5*(1-Math.cos(t))]}),.026,fine?6:4))
  }
  put(rod([0,.8,-.42],[0,.68,-.52],.03,4),turnedOn([[.44,-.02],[.44,.04],[0,.05]],n))
  bag.with(own,a=>a.moved(0,y,0))
}
export function fountain(fine){
  const bag=new Bag(),n=8,r=2.42
  for(let k=0;k<n;k++){
    const own=new Bag(),a=r*Math.tan(TAU/16)
    own.put(F.STONE,box(0,.4,r,a*2+.1,.8,.24,'b'),box(0,.84,r,a*2+.24,.14,.42),box(0,.06,r+.16,a*2+.3,.14,.3,'nb'))
    if(fine)own.put(F.STONE,field(0,.42,r+.12,a*2-.3,.5,.035,.05))
    bag.with(own,m=>m.turned(1,k*TAU/8))
  }
  bag.put(F.STONE,turnedOn([[.5,.1],[.5,.5],[.36,.62],[.3,1.5],[.42,1.62],[.5,1.72],[.5,1.84],[0,1.86]],fine?14:8))
  for(let k=0;k<4;k++){
    const a=(k+.5)*TAU/4,x=Math.sin(a),z=Math.cos(a)
    bag.put(F.BRASS,rod([x*.3,1.28,z*.3],[x*.92,1.36,z*.92],.035,fine?7:4,true),ball(x*.33,1.27,z*.33,.09,fine?8:5,fine?5:3))
  }
  ibex(bag,1.86,fine)
  if(fine)geraniums(bag,-.7,.7,.98,r+.12,8,true,.2)
  return bag
}

// ---- a hut of the market ----
// Behind and beside the counter: boards up to the waist, a rail, and a cloth that
// hangs in folds and lets the light through above them.
function stallBack(bag,w,d,fine){
  const z=-d/2+.1,top=2.24,waist=1.06,n=fine?12:1,wide=(w-.1)/n
  for(let i=0;i<n;i++)bag.put(i%3?F.WOOD:F.WOOD_TINT,box(-w/2+.05+(i+.5)*wide,waist/2+.02,z,wide-(fine?.014:0),waist-.04,.035))
  bag.put(F.WOOD_TINT,box(0,waist,z-.01,w,.07,.09),box(0,.2,z-.035,w-.1,.09,.03),box(0,.82,z-.035,w-.1,.09,.03))
  const folds=fine?17:3,x=i=>-w/2+.1+i*(w-.2)/folds,sway=i=>z+(fine?.045*(i%2?1:-1):0)
  for(let i=0;i<folds;i++){
    const quad=[[x(i),waist+.05,sway(i)],[x(i+1),waist+.05,sway(i+1)],[x(i+1),top,z],[x(i),top,z]],f=Math.floor(i*6/folds)%2?F.CREAM:F.TINT
    bag.put(f,face(...quad),face(...quad.slice().reverse()))
  }
  for(const s of sides){
    const m=fine?5:1,deep=(d-1.15)/m
    for(let i=0;i<m;i++)bag.put(i%2?F.WOOD:F.WOOD_TINT,box(s*(w/2-.08),waist/2+.02,z+.06+(i+.5)*deep,.035,waist-.04,deep-(fine?.014:0)))
    bag.put(F.WOOD_TINT,box(s*(w/2-.08),waist,z+(d-1.15)/2,.08,.07,d-1.1),box(s*(w/2-.08),1.15,z,.09,2.3,.09,'b'))
  }
}
export function stall(fine){
  const bag=new Bag(),w=3.4,d=2.4,roll=dice(37)
  bag.put(F.WOOD,box(0,.5,d/2-.35,w-.1,1,.08),box(0,1.03,d/2-.22,w+.1,.06,.62))
  stallBack(bag,w,d,fine)
  for(const s of sides)bag.put(F.WOOD_TINT,box(s*(w/2-.06),1.2,d/2-.14,.1,2.4,.1,'b'))
  // A roof of cloth in stripes over a frame, with a scalloped edge.
  const n=10,half=d/2+.3
  for(let i=0;i<n;i++){
    const a=-w/2-.2+i*(w+.4)/n,b=a+(w+.4)/n,f=i%2?F.CREAM:F.TINT
    bag.put(f,face([a,2.28,half],[b,2.28,half],[b,2.86,0],[a,2.86,0]),face([b,2.28,-half],[a,2.28,-half],[a,2.86,0],[b,2.86,0]),face([a,2.05,half+.004],[b,2.05,half+.004],[b,2.28,half],[a,2.28,half]))
    bag.put(f,face([b,2.27,half],[a,2.27,half],[a,2.84,0],[b,2.84,0]),face([(a+b)/2,1.95,half+.005],[b,2.05,half+.005],[a,2.05,half+.005]))
  }
  bag.put(F.TINT,...sides.map(s=>prism([[-half,2.28],[half,2.28],[0,2.86]],-.01,.01).turned(1,Math.PI/2).moved(s*(w/2+.2),0,0)))
  // Wheels of cheese, loaves, jars and hearts of gingerbread.
  if(!fine){
    bag.put(F.YELLOW,box(-1,1.17,d/2-.2,.9,.2,.4,'b')).put(F.WOOD,box(.1,1.15,d/2-.2,.8,.16,.4,'b')).put(F.RED,box(1.1,1.17,d/2-.2,.7,.2,.4,'b'))
    return bag.put(F.LAMP,...[-1,0,1].map(x=>box(x,1.98,d/2-.02,.1,.12,.1)))
  }
  for(let i=0;i<5;i++)bag.put(i%2?F.YELLOW:F.SAND,turnedOn([[.0,0],[.17,0],[.185,.05],[.17,.11],[0,.11]],14,-1.38+(i%3)*.36,1.06+Math.floor(i/3)*.115,d/2-.28+(i%2)*.1))
  for(let i=0;i<12;i++)bag.put(F.WOOD,ball(-.32+(i%4)*.2,1.12+Math.floor(i/8)*.09,d/2-.36+Math.floor(i/4)%2*.24,.085,7,4,.7))
  for(let i=0;i<9;i++)bag.put([F.RED,F.AMBER_LENS,F.GREEN][i%3],turnedOn([[.055,0],[.06,.02],[.06,.12],[.045,.14]],8,.72+(i%5)*.17,1.06,d/2-.36+Math.floor(i/5)*.2)).put(F.CREAM,turnedOn([[.05,.14],[.052,.165],[0,.17]],8,.72+(i%5)*.17,1.06,d/2-.36+Math.floor(i/5)*.2))
  for(let i=0;i<8;i++)bag.put(i%2?F.WOOD:F.RED,ball(-1.35+i*.385,1.86,d/2-.1,.09,8,5).map(v=>{v[2]=d/2-.1+(v[2]-d/2+.1)*.25})).put(F.BLACK,rod([-1.35+i*.385,1.94,d/2-.1],[-1.35+i*.385,2.2,d/2-.1],.004,3))
  bag.put(F.WOOD,box(0,1.3,-d/2+.3,w-.3,.04,.3),box(0,1.75,-d/2+.3,w-.3,.04,.3))
  for(let i=0;i<16;i++)bag.put([F.GREEN,F.AMBER_LENS,F.CREAM,F.RED][Math.floor(roll()*4)],turnedOn([[.06,0],[.06,.16],[.025,.2],[.025,.27]],7,-1.4+i%8*.4,i<8?1.32:1.77,-d/2+.3))
  bag.put(F.BLACK,rod([-w/2,2.14,d/2+.02],[w/2,2.14,d/2+.02],.006,4))
  return bag.put(F.LAMP,...range(7,i=>ball(-1.5+i*.5,2.06,d/2+.02,.045,7,5)))
}

// ---- iron, wood and stone along the lanes ----
export function lamp(fine){
  const bag=new Bag(),z=.52
  bag.put(F.BLACK,turnedOn([[.2,0],[.2,.1],[.12,.2],[.1,.55],[.055,.7],[.042,3.55],[.07,3.62],[.02,3.86],[0,3.9]],fine?10:5))
  bag.put(F.BLACK,pipe([[0,3.3,0],[0,3.62,.12],[0,3.68,.32],[0,3.58,z]],.02,fine?6:4),box(0,3.5,z,.34,.05,.34),prism([[-.19,3.52],[.19,3.52],[.05,3.74],[-.05,3.74]],z-.19,z+.19),box(0,3.02,z,.24,.05,.24))
  if(fine){
    bag.put(F.BLACK,hoop(0,3.38,.0,.12,.014,14,4).turned(1,Math.PI/2).moved(0,0,.17),pipe([[0,2.7,0],[0,2.95,.2],[0,3.2,.12]],.014,5),...sides.flatMap(a=>sides.map(b=>rod([a*.15,3.5,z+b*.15],[a*.11,3.04,z+b*.11],.012,4))))
    geraniums(bag,-.3,.3,2.35,.1,4,true,.3)
  }
  bag.put(F.CLEAR,...sides.flatMap(s=>[box(s*.13,3.26,z,.006,.44,.24,'tb'),box(0,3.26,z+s*.13,.24,.44,.006,'tb')]))
  return bag.put(F.LAMP,box(0,3.22,z,.1,.24,.1))
}
export function bench(fine){
  const bag=new Bag()
  for(const s of sides)bag.put(F.STONE,box(s*.7,.2,0,.22,.4,.42,'b'))
  if(!fine)return bag.put(F.WOOD,box(0,.44,.0,1.9,.09,.46),box(0,.8,-.27,1.9,.34,.06))
  for(const z of [-.16,0,.16])bag.put(F.WOOD,box(0,.44,z,1.9,.08,.14))
  bag.put(F.WOOD,box(0,.72,-.265,1.9,.13,.05),box(0,.9,-.3,1.9,.13,.05),...sides.map(s=>beam([s*.7,.35,-.2],[s*.7,.96,-.33],.09,.07)))
  return bag
}
// Four pairs of skis lean in a rack, with their poles.
export function rack(fine){
  const bag=new Bag(),w=2.6,paint=[F.RED,F.BLUE,F.YELLOW,F.WHITE,F.GREEN,F.ORANGE]
  bag.put(F.WOOD,...sides.flatMap(s=>[beam([s*(w/2-.05),0,.34],[s*(w/2-.05),1.25,-.02],.08,.08),beam([s*(w/2-.05),0,-.36],[s*(w/2-.05),1.25,.02],.08,.08)]),box(0,1.12,.04,w,.09,.07),box(0,.3,.24,w,.08,.07))
  const ski=(x,f,lean)=>{
    const at=(y,s)=>[x+s*.045,y,.33-(y-.05)*lean]
    if(!fine)return bag.put(f,beam([x,.05,.33],[x,1.82,.33-1.77*lean],.1,.03))
    const line=range(10,i=>.05+i*.178)
    for(let i=0;i<9;i++)bag.put(f,face(at(line[i],-1),at(line[i],1),at(line[i+1],1),at(line[i+1],-1)),face(at(line[i],1),at(line[i],-1),at(line[i+1],-1),at(line[i+1],1)).map(v=>{v[2]-=.014}))
    bag.put(f,pipe([[x,1.64,.33-1.59*lean],[x,1.75,.33-1.7*lean+.03],[x,1.83,.33-1.76*lean+.1]],.042,5)).put(F.BLACK,box(x,.72,.33-.67*lean+.04,.07,.26,.06))
  }
  for(let i=0;i<6;i++)for(const s of sides)ski(-w/2+.3+i*.4+s*.055,paint[(i*5+2)%6],.17)
  if(fine)for(let i=0;i<6;i++)for(const s of sides)bag.put(F.ALUMINIUM,rod([-w/2+.5+i*.4,.03,.36+s*.02],[-w/2+.5+i*.4,1.25,.13+s*.03],.007,4)).put(F.BLACK,rod([-w/2+.5+i*.4,1.1,.16+s*.03],[-w/2+.5+i*.4,1.27,.125+s*.03],.014,5))
  return bag
}
export function sledge(fine){
  const bag=new Bag()
  for(const s of sides)bag.put(F.WOOD,fine?pipe([[s*.2,.06,-.52],[s*.2,.035,-.1],[s*.2,.035,.28],[s*.2,.12,.46],[s*.2,.34,.55],[s*.2,.42,.46]],.018,5):beam([s*.2,.04,-.52],[s*.2,.04,.4],.03,.04),...[-.32,.2].map(z=>box(s*.18,.17,z,.035,.26,.05)))
  bag.put(F.WOOD,...range(fine?5:1,i=>fine?box(0,.31,-.44+i*.19,.44,.025,.13):box(0,.31,-.06,.44,.03,.9)))
  if(fine)bag.put(F.RED,box(0,.335,-.2,.38,.03,.44)).put(F.ROPE,pipe([[-.2,.36,.52],[-.05,.1,.72],[.1,.06,.7],[.2,.36,.52]],.008,4))
  return bag
}
// The signpost of the walkers: yellow arrows with the hours, lines instead of words.
export function post(fine){
  const bag=new Bag(),arrows=[[2.55,1,.1],[2.32,-1,.0],[2.09,1,-.35],[1.86,-1,.4]]
  bag.put(F.WOOD,rod([0,0,0],[0,2.8,0],.055,fine?8:5,true))
  for(const [y,s,turn] of arrows){
    const own=new Bag(),line=s>0?[[.04,-.09],[.78,-.09],[.92,0],[.78,.09],[.04,.09]]:[[-.04,.09],[-.78,.09],[-.92,0],[-.78,-.09],[-.04,-.09]]
    own.put(F.YELLOW,prism(line,-.012,.012))
    if(fine)for(const z of sides)own.put(F.BLACK,...range(3,i=>box(s*(.4-i*.02),.045-i*.04,z*.0135,[.56,.42,.5][i],.018,.001,z>0?'nlrtb':'flrtb')))
    bag.with(own,m=>m.turned(1,turn).moved(0,y,.0))
  }
  return bag.put(F.WHITE,rod([0,1.42,0],[0,1.5,0],.06,6)).put(F.RED,rod([0,1.5,0],[0,1.58,0],.06,6))
}
// A gun that makes snow: a barrel with a fan on three legs.
export function gun(fine){
  const bag=new Bag(),n=fine?18:9,own=new Bag()
  own.put(F.YELLOW,turnedOn([[.52,-.62],[.58,-.6],[.5,-.2],[.46,.5],[.52,.62],[.48,.64]],n)).put(F.DARK_STEEL,turnedOn([[.48,.6],[.4,.1],[0,.1]],n),turnedOn([[0,-.4],[.5,-.4],[.5,-.61]],n)).put(F.ALUMINIUM,turnedOn([[.6,.55],[.63,.58],[.6,.61]],n),turnedOn([[.12,.1],[.1,.5],[0,.58]],8))
  if(fine)own.put(F.BRASS,...range(16,i=>box(Math.sin(i/16*TAU)*.56,.65,Math.cos(i/16*TAU)*.56,.03,.06,.03)),).put(F.BLACK,...range(5,i=>hoop(0,0,0,.1+i*.1,.006,16,3).turned(0,Math.PI/2).moved(0,-.63,0)))
  bag.with(own,m=>m.turned(0,Math.PI/2-.45).moved(0,1.85,0))
  bag.put(F.STEEL,rod([0,.5,0],[0,1.5,-.05],.09,fine?8:5),...sides.map(s=>box(s*.55,1.75,0,.06,.6,.16)),box(0,1.45,0,1.16,.07,.16))
  bag.put(F.BLUE,box(0,.95,-.32,.6,.7,.36)).put(F.BLACK,...range(3,i=>{const a=i/3*TAU+.5;return beam([0,.52,0],[Math.sin(a)*.8,.06,Math.cos(a)*.9],.09,.09)}))
  return bag
}
function wheel(bag,x,y,z,r,fine){
  const own=new Bag().put(F.WOOD,hoop(0,0,0,r-.04,.035,fine?22:10,fine?5:3)).put(F.BLACK,hoop(0,0,0,r,.014,fine?22:10,3)).put(F.WOOD,disc(0,0,-.09,.09,8,.18),...range(fine?10:5,i=>rod([0,0,0],[Math.cos(i/(fine?10:5)*TAU)*(r-.04),Math.sin(i/(fine?10:5)*TAU)*(r-.04),0],.018,4)))
  bag.with(own,m=>m.turned(1,Math.PI/2).moved(x,y,z))
}
// An open carriage for guests, its shafts on the ground. Forward is +z.
export function carriage(fine){
  const bag=new Bag()
  for(const s of sides){wheel(bag,s*.82,.58,-.85,.58,fine);wheel(bag,s*.82,.42,.95,.42,fine)}
  bag.put(F.BLACK,rod([-.8,.58,-.85],[.8,.58,-.85],.035,5),rod([-.8,.42,.95],[.8,.42,.95],.035,5))
  // The body: a tub between two benches, with a folded hood behind.
  bag.put(F.TINT,prism([[-1.45,1.55],[-1.5,.95],[-1.1,.7],[.6,.7],[1.0,.95],[1.05,1.45],[.75,1.42],[.6,1.05],[-.3,.98],[-.6,1.2],[-.75,1.5]].reverse(),-.02,.02).turned(1,-Math.PI/2).moved(.62,0,0),
    prism([[-1.45,1.55],[-1.5,.95],[-1.1,.7],[.6,.7],[1.0,.95],[1.05,1.45],[.75,1.42],[.6,1.05],[-.3,.98],[-.6,1.2],[-.75,1.5]].reverse(),-.02,.02).turned(1,-Math.PI/2).moved(-.62,0,0),box(0,.74,-.2,1.24,.06,1.9),box(0,1.24,-1.45,1.24,.6,.05),box(0,1.2,1.02,1.24,.5,.05))
  bag.put(F.RED,soft(0,1.02,-1.05,1.16,.18,.6,.04,''),box(0,1.36,-1.38,1.16,.5,.12),soft(0,1.02,.72,1.16,.16,.44,.04,''),box(0,1.55,1.3,.95,.12,.4)).put(F.BLACK,box(0,1.3,1.28,1,.36,.42))
  if(fine){
    bag.put(F.BLACK,...range(5,i=>pipe(range(7,k=>{const a=k/6*Math.PI;return [Math.cos(a)*.66,1.62+Math.sin(a)*(.12+i*.025),-1.42-i*.07]}),.03,5)))
    bag.put(F.BRASS,...sides.flatMap(s=>[box(s*.72,1.45,.86,.13,.2,.13),rod([s*.66,1.3,.86],[s*.72,1.36,.86],.012,4)])).put(F.LAMP,...sides.map(s=>box(s*.72,1.45,.93,.08,.12,.02))).put(F.RED,box(.2,1.16,-1.02,.5,.05,.5))
  }else bag.put(F.BLACK,box(0,1.68,-1.55,1.3,.2,.3))
  return bag.put(F.WOOD,...sides.map(s=>beam([s*.34,.55,1.0],[s*.36,.08,2.9],.05,.05)),beam([-.36,.3,2.0],[.36,.3,2.0],.05,.05))
}
export function rail(fine){
  const bag=new Bag(),w=3,n=fine?7:4
  for(const s of sides)bag.put(F.WOOD,rod([s*(w/2-.09),0,-.04],[s*(w/2-.09),1.1,-.04],.065,n,true))
  bag.put(F.WOOD,rod([-w/2,.9,.05],[w/2,.88,.05],.052,n,true,.044),rod([-w/2,.52,.05],[w/2,.5,.05],.046,n,true,.05),rod([-w/2+.1,.2,.05],[w/2-.1,.86,.05],.034,n,true))
  return bag
}
// Stones laid without mortar, with flat ones on top.
export function dry(fine){
  const bag=new Bag(),w=3,h=1,roll=dice(53)
  bag.put(F.STONE,box(0,h/2-.04,0,w,h-.08,.42,'b'))
  if(!fine)return bag.put(F.STONE,box(0,h-.04,0,w,.1,.55),...range(9,i=>box(-w/2+(i%3+.5)*1+(Math.floor(i/3)%2)*.3-.15,.16+Math.floor(i/3)*.28,0,.7,.22,.5,'tb')))
  for(const s of sides){
    const own=new Bag()
    for(let r=0,y=0;r<5;r++){
      const high=.16+roll()*.05
      for(let x=-w/2;x<w/2-.04;){
        let wide=.2+roll()*.42
        if(w/2-x-wide<.16)wide=w/2-x
        own.put(F.STONE,field(x+wide/2,y+high/2,.2,wide-.02,high-.018,.03+roll()*.05,.035))
        x+=wide
      }
      y+=high
    }
    bag.with(own,m=>s>0?m:m.turned(1,Math.PI))
  }
  for(let x=-w/2;x<w/2-.05;){
    const wide=Math.min(w/2-x,.35+roll()*.4)
    bag.put(F.STONE,box(x+wide/2,h-.05+roll()*.03,0,wide-.02,.1,.52+roll()*.08))
    x+=wide
  }
  return bag
}
// A cloth of two colours that the wind has caught, on a white pole.
export function flag(fine){
  const bag=new Bag(),h=9.2,n=fine?10:4,wave=t=>.1*Math.sin(t*5.2)*t
  bag.put(F.WHITE,rod([0,0,0],[0,h-.1,0],.06,fine?8:5,false,.035)).put(F.BRASS,ball(0,h-.05,0,.09,fine?8:5,fine?5:3)).put(F.STONE,box(0,.12,0,.5,.24,.5,'b'))
  for(let i=0;i<n;i++){
    const a=i/n,b=(i+1)/n,x=.05+a*1.55,u=.05+b*1.55,drop=t=>-.12*t*t
    for(const [f,y0,y1] of [[F.TINT,7.9,8.95],[F.WHITE,6.85,7.9]]){
      const p=[[x,y0+drop(a),wave(a)],[u,y0+drop(b),wave(b)],[u,y1+drop(b),wave(b)],[x,y1+drop(a),wave(a)]]
      bag.put(f,face(...p),face(...p.slice().reverse()))
    }
  }
  return bag
}
// Half a line of pennants: from its mast down to the middle of the street, where it
// meets the half of the mast on the other side.
export function pennants(fine){
  const bag=new Bag(),long=9.1,n=22,line=t=>[t*long,-1.25*(2*t-t*t),0]
  bag.put(F.ROPE,pipe(range(fine?15:7,i=>line(i/(fine?14:6))),.012,3))
  for(let i=0;i<n;i++){
    const [x,y]=line((i+.6)/n),f=[F.RED,F.CREAM,F.TINT,F.YELLOW][i%4],blow=.1*Math.sin(i*2.3),a=[x-.15,y,0],b=[x+.15,y-.01,0],c=[x+.02,y-.44,blow]
    bag.put(f,face(a,c,b),face(b,c,a))
  }
  return bag
}
// The machine that smooths the runs: a cab on two broad tracks with a blade.
export function groomer(fine){
  const bag=new Bag()
  for(const s of sides){
    const line=[[-2.4,.45],[-2.2,.08],[2.0,.08],[2.35,.5],[2.1,.92],[-2.1,.92]]
    bag.put(F.BLACK,prism(line.slice(),-.55,.55).turned(1,-Math.PI/2).moved(s*1.35,0,0))
    if(fine)bag.put(F.ALUMINIUM,...range(22,i=>box(s*1.35,.035,-2.0+i*.19,1.16,.09,.04)),...range(20,i=>box(s*1.35,.97,-1.95+i*.2,1.16,.09,.04))).put(F.STEEL,...range(5,i=>disc(0,0,0,.3,14,.03).turned(1,s*Math.PI/2).moved(s*1.91,.48,-1.6+i*.8)))
  }
  bag.put(F.TINT,box(0,1.15,-.9,1.5,.7,2.9),box(0,1.06,-.9,3.6,.1,3.4),prism([[-.1,1.1],[1.9,1.1],[1.75,1.75],[1.1,2.9],[-.1,2.9]],-1.05,1.05).turned(1,-Math.PI/2))
  bag.put(F.WINDOW,...sides.map(s=>prism([[.05,1.8],[1.55,1.8],[1.02,2.78],[.05,2.78]].slice(),-.01,.01).turned(1,-Math.PI/2).moved(s*1.06,0,0)),face([-.95,1.8,1.752],[.95,1.8,1.752],[.95,2.8,1.185],[-.95,2.8,1.185]))
  bag.put(F.BLACK,box(0,1.65,-1.4,1.3,.5,1.4)).put(F.AMBER_LENS,box(0,3.0,.4,.3,.16,.3)).put(F.LAMP,...sides.map(s=>box(s*.7,2.98,1.05,.22,.14,.1)))
  // Blade in front, tiller behind.
  bag.put(F.RED,prism([[-.12,.1],[.1,.12],[.0,.55],[.12,1.05],[-.1,1.05],[-.2,.55]].slice(),-2,2).turned(1,-Math.PI/2).moved(0,0,2.95)).put(F.STEEL,...sides.map(s=>beam([s*.6,.6,2.0],[s*.6,.55,2.85],.12,.14)))
  bag.put(F.DARK_STEEL,box(0,.5,-2.85,3.9,.5,.5),box(0,.25,-3.15,3.9,.08,.35))
  return bag
}
// ---- flowers, tables and what is left of the winter ----
// A bed with a rim of stone, red and white in rows.
export function bed(fine){
  const bag=new Bag(),n=fine?22:12,w=2.5,d=1,roll=dice(61),at=(k,r,y)=>[Math.cos(k/n*TAU)*w*r,y,Math.sin(k/n*TAU)*d*r]
  for(let k=0;k<n;k++){
    bag.put(F.STONE,face(at(k+1,1,0),at(k,1,0),at(k,1,.24),at(k+1,1,.24)),face(at(k+1,1,.24),at(k,1,.24),at(k,.88,.26),at(k+1,.88,.26)),face(at(k,.88,.26),at(k,.88,.14),at(k+1,.88,.14),at(k+1,.88,.26)))
    bag.put(F.SOIL,face(at(k+1,.88,.2),at(k,.88,.2),[0,.24,0]))
  }
  const count=fine?230:84,colors=[F.RED,F.WHITE,F.YELLOW,F.RED]
  // From afar the leaves are one low mound.
  if(!fine)for(let k=0;k<n;k++)bag.put(F.LEAF,face(at(k+1,.84,.22),at(k,.84,.22),at(k,.6,.36),at(k+1,.6,.36)),face(at(k+1,.6,.36),at(k,.6,.36),[0,.42,0]))
  for(let i=0;i<count;i++){
    const r=Math.sqrt((i+.5)/count)*.82,a=i*2.39996,x=Math.cos(a)*r*w,z=Math.sin(a)*r*d,y=(fine?.3:.32)+roll()*.14*(1.3-r),k=(fine?.07:.085)*(.8+roll()*.5),t=roll()*3
    if(fine)bag.put(F.LEAF,face([x-k*1.4,y-.05,z+Math.sin(t)*k],[x+Math.sin(t)*k,y-.05,z+k*1.4],[x+k*1.4,y-.05,z-Math.sin(t)*k],[x-Math.sin(t)*k,y-.05,z-k*1.4]).map(v=>{if(v[4]<0){v[3]*=-1;v[4]*=-1;v[5]*=-1}}))
    bag.put(colors[Math.floor(r*4.6)],...(fine?[face(...range(5,j=>[x+Math.cos(t-j*1.2566)*k*.72,y+.07,z+Math.sin(t-j*1.2566)*k*.72]))]:[box(x,y,z,k*1.5,.09,k*1.5,'b')]))
  }
  return bag
}
// A tub with a clipped ball of box.
export function tub(fine){
  const bag=new Bag().put(F.WOOD,turnedOn([[.27,0],[.36,.5],[.31,.5],[.3,.44],[0,.45]],fine?12:9)).put(F.BLACK,...(fine?[turnedOn([[.292,.1],[.3,.16]],12),turnedOn([[.34,.38],[.352,.44]],12)]:[]))
  bag.put(F.WOOD,rod([0,.4,0],[0,.8,0],.03,5))
  const roll=dice(7),leaf=ball(0,1.06,0,.42,fine?16:11,fine?10:7)
  bag.put(F.LEAF,leaf.map(v=>{const k=1+(Math.sin(v[0]*37)*Math.cos(v[1]*29+v[2]*31))*(fine?.05:.04);v[0]*=k;v[2]*=k}))
  if(fine)for(let i=0;i<150;i++){
    const u=roll()*2-1,a=roll()*TAU,s=Math.sqrt(1-u*u),p=[s*Math.cos(a),u,s*Math.sin(a)],k=.045,q=[p[0]*.43,1.06+p[1]*.43,p[2]*.43],t=[Math.sin(a+i),.4,Math.cos(a+i)]
    const f=face([q[0]-t[0]*k,q[1]-k,q[2]-t[2]*k],[q[0]+t[0]*k,q[1]-k*.2,q[2]+t[2]*k],[q[0]+p[0]*.05,q[1]+k,q[2]+p[2]*.05])
    bag.put(F.LEAF,f.map(v=>{if(v[3]*p[0]+v[4]*p[1]+v[5]*p[2]<0){v[3]*=-1;v[4]*=-1;v[5]*=-1}}))
  }
  return bag
}
// A table with a parasol in the colour of its part and four chairs of wood.
export function table(fine){
  const bag=new Bag(),n=8
  bag.put(F.BLACK,turnedOn([[.3,0],[.3,.03],[.04,.06],[.035,.7]],fine?12:6)).put(F.WOOD,turnedOn([[.44,.7],[.45,.72],[.45,.74],[0,.745]],fine?18:8)).put(F.ALUMINIUM,rod([0,.7,0],[0,2.46,0],.022,fine?7:4))
  for(let k=0;k<n;k++){
    const at=(r,y,j)=>[Math.sin(j/n*TAU)*r,y,Math.cos(j/n*TAU)*r],f=k%2?F.CREAM:F.TINT
    bag.put(f,face(at(1.28,2.06,k),at(1.28,2.06,k+1),at(.02,2.5,k+1),at(.02,2.5,k)),face(at(1.28,2.055,k+1),at(1.28,2.055,k),at(.02,2.49,k),at(.02,2.49,k+1)),face(at(1.28,1.9,k),at(1.28,1.9,k+1),at(1.28,2.06,k+1),at(1.28,2.06,k)))
  }
  for(let k=0;k<4;k++){
    const own=new Bag()
    own.put(F.WOOD,box(0,.45,.78,.42,.035,.42),box(0,.78,.98,.42,.22,.03),...sides.flatMap(s=>[box(s*.18,.45,.98,.04,.9,.04,'b'),box(s*.18,.22,.6,.04,.44,.04,'b')]))
    if(fine)own.put(F.WOOD,...[.62,.92].map(y=>box(0,y,.985,.38,.045,.02)),...range(4,i=>box(-.15+i*.1,.472,.78,.075,.012,.42,'b')))
    bag.with(own,m=>m.turned(1,(k+.5)*TAU/4+.1*k))
  }
  if(fine){
    bag.put(F.WHITE,...[0,1.7,3.6].map(a=>turnedOn([[.03,.745],[.042,.75],[.045,.82],[.038,.82],[.036,.76]],9,Math.sin(a)*.24,0,Math.cos(a)*.24)),turnedOn([[.09,.745],[.11,.76],[0,.758]],12,.1,0,-.16)).put(F.WOOD,ball(.1,.78,-.16,.05,7,4,.6))
  }
  return bag
}
// Snow that a plough has pushed together, with dirt on its foot.
export function heap(fine){
  const bag=new Bag(),roll=dice(61),n=fine?26:18,m=fine?6:4,at=(i,j)=>{
    const a=i/n*TAU,t=j/m,y=.7*Math.sin(t*Math.PI/2)*(1+.18*Math.sin(a*3+1)*(1-t)+.12*Math.sin(a*5)*(1-t)),k=1+.1*Math.sin(a*3)+.07*Math.sin(a*7+2)
    return [Math.cos(a)*2*Math.sqrt(1-t*t*.98)*k*(j===m?0:1),y,Math.sin(a)*Math.sqrt(1-t*t*.98)*k*(j===m?0:1)]
  }
  for(let j=0;j<m;j++)for(let i=0;i<n;i++)bag.put(F.SNOW,j===m-1?face(at(i+1,j),at(i,j),at(i,j+1)):face(at(i+1,j),at(i,j),at(i,j+1),at(i+1,j+1)))
  smoothed(bag)
  // The lumps that roll off the blade keep their edges.
  for(let i=0;i<(fine?34:20);i++){
    const a=roll()*TAU,d=.45+roll()*.75,r=(.07+roll()*.13)*(fine?1:1.1),x=Math.cos(a)*2*d,z=Math.sin(a)*d
    bag.put(F.SNOW,ball(x,Math.max(r*.5,.7*Math.sqrt(Math.max(0,1-d*d))+r*.1),z,r,fine?6:5,3,.8))
  }
  return bag
}

// The pole of the village: a peeled trunk with a spiral of paint, three wreaths
// and the tip of a fir. Painted boards on its sides stand for the trades.
export function pole(fine){
  const bag=new Bag(),h=15,n=fine?12:7,turns=fine?44:20,r=t=>.2-.09*t
  for(let i=0;i<turns;i++){
    const a=i/turns,b=(i+1)/turns,y=a*h,u=b*h
    for(let k=0;k<n;k++){
      const p=(j,t,q)=>{const w=(j/n+t*3)*TAU;return [Math.sin(w)*r(t),q,Math.cos(w)*r(t)]}
      bag.put(k<n/2?F.WHITE:F.BLUE,face(p(k,a,y),p(k+1,a,y),p(k+1,b,u),p(k,b,u)))
    }
  }
  bag.put(F.STONE,turnedOn([[.62,0],[.62,.4],[.5,.5],[.2,.55]],8))
  for(const [y,w] of [[8.2,1],[10.6,.8],[12.7,.6]]){
    bag.put(F.LEAF,hoop(0,0,0,w,.09,fine?20:10,fine?6:4).turned(0,Math.PI/2).moved(0,y,0)).put(F.RED,...range(fine?12:4,i=>{const a=i/(fine?12:4)*TAU;return box(Math.sin(a)*w,y-.02,Math.cos(a)*w,.1,.22,.1)}))
    bag.put(F.ROPE,...range(4,i=>rod([Math.sin(i*TAU/4)*w,y,Math.cos(i*TAU/4)*w],[0,y+.7,0],.012,3)))
  }
  // Boards on arms, in pairs.
  const colors=[F.RED,F.YELLOW,F.GREEN,F.BLUE,F.CREAM,F.RED]
  for(let i=0;i<6;i++){
    const y=3.6+Math.floor(i/2)*1.35,s=i%2?1:-1
    bag.put(F.WOOD,box(s*.62,y+.52,0,1.1,.06,.06)).put(colors[i],prism([[s*.72-.36,y-.4],[s*.72+.36,y-.4],[s*.72+.36,y+.2],[s*.72,y+.44],[s*.72-.36,y+.2]],-.02,.02)).put(F.WHITE,...sides.map(e=>disc(s*.72,y-.05,0,.17,fine?14:7,.024).turned(1,e>0?0:Math.PI).moved(e>0?0:s*1.44,0,0)))
  }
  for(let i=0;i<4;i++)bag.put(F.LEAF,turnedOn([[.62-i*.13,13.9+i*.42],[.1,14.6+i*.42]],fine?11:6))
  return bag
}
