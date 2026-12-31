import {FINISH as F} from '../../src/game/finishes.js'
import {Work,angleL,beamH,channelU,flat,span,add,mid,norm,polar} from './industry-work.mjs'

// The yards and the furnaces: a tank wagon without its barrel, an arm that fills
// lorries, the meters beside it, a heater with its burners, a length of lattice mast.
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1]
const bend=(cx,cy,r,from,to,n)=>span(from,to,n).map(a=>[cx+Math.cos(a)*r,cy+Math.sin(a)*r])

function bogie(w,x,close){
  const n=close?28:14,y=.85
  for(const d of [-.95,.95]){
    w.tube(F.DARK_STEEL,[x+d,y,-.8],[x+d,y,.8],.075,{n:close?12:6})
    for(const s of [-1,1]){
      const at={at:[x+d,y,s*.72],axis:[0,0,s],n}
      w.turn(F.STEEL,[[.42,.065],[.425,-.05],[.455,-.06],[.455,-.085],[.36,-.085]],at)
      w.turn(F.RUSTY,[[.42,.065],[.35,.065],[.34,.03],[.15,.02],[.12,.1],[0,.1]],at)
      w.box(F.RUSTY,[x+d,y,s*.96],[.3,.3,.2]);w.turn(F.GREY,[[.1,0],[.1,.05],[.07,.07],[0,.07]],{at:[x+d,y,s*1.06],axis:[0,0,s],n:close?14:7})
      if(close)w.bolts(F.STEEL,[x+d,y,s*1.11],[0,0,s],.075,3,.014)
      w.box(F.RUSTY,[x+d-Math.sign(d)*.47,y,s*.72],[.05,.34,.1])
    }
  }
  for(const s of [-1,1]){
    // The cast side frame: a bar that dips between its wheels, and a nest of springs.
    const z=s*.98,line=[[-1.2,.98],[-.72,1.08],[-.45,.74],[.45,.74],[.72,1.08],[1.2,.98]]
    for(let i=1;i<line.length;i++)w.bar(F.RUSTY,flat(.13,.15),[x+line[i-1][0],line[i-1][1],z],[x+line[i][0],line[i][1],z],{caps:true})
    w.bar(F.RUSTY,flat(.13,.13),[x-.72,1.08,z],[x+.72,1.08,z])
    for(const d of [-.24,0,.24]){
      if(!close){w.tube(F.DARK_STEEL,[x+d,.82,z],[x+d,1.0,z],.075,{n:7});continue}
      w.pipe(F.DARK_STEEL,Array.from({length:37},(_,i)=>[x+d+Math.cos(i*.785)*.075,.82+i*.005,z+Math.sin(i*.785)*.075]),.017,{n:5,bend:.001,steps:1})
    }
  }
  w.box(F.RUSTY,[x,1.03,0],[.5,.16,2.05])
}
export function wagon(close){
  const w=new Work(),n=close?40:22,r=1.4,y=2.65
  for(const x of [-4,4])bogie(w,x,close)
  for(const s of [-1,1])w.bar(F.BLACK,channelU(.12,.3,.02),[-6.1,1.2,s*.42],[6.1,1.2,s*.42],{up:[0,s,0]})
  for(const s of [-1,1]){
    // Heads of the barrel, the end sill, the coupler, hose, hand brake and grab irons.
    const e=s*6.1
    w.turn(F.OWN,span(0,1,close?9:5).map(t=>[r*Math.cos(t*Math.PI/2),Math.sin(t*Math.PI/2)*.72]),{at:[s*5.2,y,0],axis:[s,0,0],n,smooth:true})
    w.box(F.BLACK,[e,1.2,0],[.14,.34,2.5]);w.box(F.YELLOW,[e+s*.072,1.2,0],[.004,.1,2.44],{skip:s>0?'-x':'+x'})
    w.box(F.DARK_STEEL,[e+s*.24,1.1,0],[.4,.17,.15]);w.box(F.DARK_STEEL,[e+s*.5,1.1,.03],[.2,.27,.24]);w.box(F.DARK_STEEL,[e+s*.62,1.1,-.09],[.13,.25,.09])
    w.pipe(F.RUBBER,[[e+s*.05,1.05,.42],[e+s*.24,1.05,.42],[e+s*.34,.62,.36],[e+s*.5,.6,.3]],.028,{n:close?8:5,bend:.14});w.turn(F.STEEL,[[.034,0],[.045,.02],[.045,.07],[0,.07]],{at:[e+s*.47,.605,.305],axis:[s,0,-.3],n:7})
    for(const t of [-1,1])w.pipe(F.YELLOW,[[e+s*.06,1.05,t*1.12],[e+s*.16,1.05,t*1.12],[e+s*.16,1.62,t*1.12],[e+s*.02,1.62,t*1.12]],.016,{n:close?7:4,bend:.05})
    w.box(F.BLACK,[s*3.4,1.42,0],[.7,.22,1.7]);for(const t of [-1,1])w.box(F.BLACK,[s*3.4,1.62,t*.78],[.62,.42,.05],{y:norm([0,1,t*.6]),z:norm([0,-t*.6,1])})
    w.turn(F.STEEL,[[r+.004,-.05],[r+.02,-.05],[r+.02,.05],[r+.004,.05]],{at:[s*3.4,y,0],axis:X,n})
    // Placards: a white square on its corner with a mark in it.
    w.box(F.STEEL,[s*4.7,1.72,1.16],[.34,.34,.012],{x:[.707,.707,0],y:[-.707,.707,0]});w.box(F.RED,[s*4.7,1.72,1.168],[.28,.28,.006],{x:[.707,.707,0],y:[-.707,.707,0]});w.box(F.WHITE,[s*4.7,1.72,1.1725],[.16,.09,.003])
  }
  w.wheel(F.YELLOW,[-6.28,2.1,-.7],X,.27,{n:close?24:12,spokes:5});w.tube(F.DARK_STEEL,[-6.2,1.2,-.7],[-6.2,2.12,-.7],.024,{n:5})
  // The dome with its lid, valves in a housing, a platform and the ladders to it.
  const top=y+r
  w.turn(F.OWN,[[.5,-.12],[.5,.3],[.6,.3],[.6,.36]],{at:[0,top,0],n:close?28:14});w.turn(F.GREY,[[.6,.365],[.6,.41],[.42,.46],[0,.48]],{at:[0,top,0],n:close?28:14})
  for(const d of [-1.05,1.05]){w.turn(F.OWN,[[.2,-.05],[.2,.24],[.23,.24],[.23,.28],[0,.3]],{at:[d,top,0],n:close?18:9})}
  w.box(F.GALVANISED,[0,top+.06,.88],[3.2,.035,.62]);w.box(F.GALVANISED,[0,top+.06,-.88],[3.2,.035,.62])
  for(const s of [-1,1]){
    for(const h of [.55,1.0])w.pipe(F.YELLOW,[[-1.6,top+.08,s*1.17],[-1.6,top+h,s*1.17],[1.6,top+h,s*1.17],[1.6,top+.08,s*1.17]],.019,{n:close?7:4,bend:.1})
    for(const x of [-.55,.55])w.tube(F.YELLOW,[x,top+.08,s*1.17],[x,top+1,s*1.17],.017,{n:close?6:4})
    for(const x of [-1.4,0,1.4])w.bar(F.BLACK,flat(.05,.05),[x,top+.04,s*1.15],[x,top-.55,s*1.12])
    // Ladder: it bows round the barrel.
    const foot=[1.2,.6,s*1.5],mid1=[1.2,2.65,s*1.62],head=[1.2,top+.1,s*1.2]
    for(const t of [-.2,.2])w.pipe(F.YELLOW,[[foot[0]+t,foot[1],foot[2]],[mid1[0]+t,mid1[1],mid1[2]],[head[0]+t,head[1],head[2]]],.022,{n:close?7:4,bend:.6,steps:4})
    for(let i=0;i<11;i++){const t=i/10,z=t<.55?1.5+.1*t/.55:1.6-.36*((t-.55)/.45)**1.6;w.tube(F.GALVANISED,[1.0,.68+t*3.3,s*z],[1.4,.68+t*3.3,s*z],.014,{n:close?6:3})}
  }
  // The outlet below with its valve.
  w.tube(F.GREY,[0,1.3,0],[0,.75,0],.13,{n:close?16:8});w.flanges(F.GREY,[0,.95,0],Y,.13,{n:close?18:9,bolts:close?F.STEEL:null});w.pipe(F.GREY,[[0,.78,0],[0,.62,0],[0,.62,.55]],.09,{n:close?12:7,bend:.14});w.turn(F.BRASS,[[.09,0],[.12,.01],[.12,.09],[0,.1]],{at:[0,.62,.52],axis:Z,n:close?14:8});w.wheel(F.RED,[.38,1.0,.75],Z,.14,{n:close?16:9});w.tube(F.STEEL,[.38,1.0,.1],[.38,1.0,.75],.016,{n:5})
  if(!close)return w.parts()
  w.bolts(F.STEEL,[0,top+.41,0],Y,.55,12,.024);for(let i=0;i<6;i++)w.box(F.STEEL,add([0,top+.36,0],polar(i*1.047+.3,.63)),[.05,.14,.05],{x:polar(i*1.047+1.87,1),z:polar(i*1.047+.3,1)})
  for(const d of [-1.05,1.05]){w.bolts(F.STEEL,[d,top+.28,0],Y,.2,6,.016);w.tube(F.BRASS,[d,top+.3,0],[d,top+.42,0],.035,{n:8,caps:'b'})}
  for(const s of [-1,1]){
    w.box(F.STEEL,[-2.4,y-.35,s*1.375],[.42,.3,.006],{y:norm([0,1,s*.26]),z:norm([0,-.26,s])});for(let i=-7;i<8;i++)w.box(F.GAP,[i*.2,top+.079,s*.88],[.05,.001,.56])
    for(const x of [-5.6,-2.2,2.2,5.6])w.box(F.WHITE,[x,1.2,s*.548],[.2,.06,.003])
  }
  for(let x=-5.8;x<6;x+=.5)for(const s of [-1,1])w.bolt(F.BLACK,[x,1.31,s*.54],[0,0,s],.016,.01)
  w.tube(F.STEEL,[-5.9,1.02,.3],[5.9,1.02,.3],.025,{n:6});w.turn(F.BLACK,[[0,-.5],[.16,-.46],[.18,0],[.16,.46],[0,.5]],{at:[1.6,1.0,.05],axis:X,n:14,smooth:true})
  return w.parts()
}

// An arm hangs from the gangway over the lane: swivels, a spring that balances it, a
// pipe that goes down into the lorry. It stands at its foot and reaches along +z.
export function arm(close){
  const w=new Work(),n=close?16:8,joint=(at,axis,r=.15)=>w.turn(F.GREY,[[.1,-.13],[r,-.12],[r,-.02],[r+.015,-.015],[r+.015,.015],[r,.02],[r,.12],[.1,.13]],{at,axis,n})
  w.pipe(F.OWN,[[0,-.6,0],[0,1.35,0]],.1,{n});w.flanges(F.GREY,[0,.35,0],Y,.1,{n,bolts:close?F.STEEL:null})
  w.turn(F.GREY,[[.1,.6],[.16,.66],[.16,.84],[.1,.9]],{n,smooth:true});w.tube(F.STEEL,[0,.75,0],[-.34,.75,0],.018,{n:5});w.wheel(F.RED,[-.34,.75,0],X,.15,{n:close?18:10,spokes:4})
  joint([0,1.42,0],Y);w.pipe(F.OWN,[[0,1.5,0],[0,1.7,0],[.2,1.7,0]],.1,{n,bend:.18});joint([.28,1.7,0],X)
  // Out over the lane, slightly rising, and back down.
  const a=[.38,1.7,0],b=[.38,1.95,2.15];w.tube(F.OWN,a,b,.085,{n});w.turn(F.OWN,[[0,-.1],[.1,-.08],[.1,.08],[0,.1]],{at:a,axis:X,n})
  w.tube(F.TINT,[.62,1.72,-.75],[.62,1.8,.45],.12,{n:close?18:9,caps:'ab'});w.tube(F.STEEL,[.62,1.8,.45],[.5,1.9,1.35],.026,{n:6});w.box(F.GREY,[.5,1.72,-.1],[.2,.09,.5]);w.box(F.YELLOW,[.46,1.91,1.38],[.2,.12,.1])
  joint(b,X);w.pipe(F.ALUMINIUM,[[.55,1.95,2.15],[.62,1.95,2.15],[.62,1.8,2.15],[.62,.35,2.15]],.075,{n,bend:.12});w.turn(F.RUBBER,[[.075,.42],[.17,.36],[.24,.28],[.25,.24],[.075,.24]],{at:[.62,0,2.15],n});w.turn(F.BRASS,[[.08,.1],[.095,.1],[.095,.24],[.08,.24]],{at:[.62,0,2.15],n})
  w.pipe(F.YELLOW,[[.62,.8,2.1],[.62,.8,1.75],[.62,1.05,1.7]],.018,{n:close?7:4,bend:.06})
  if(!close)return w.parts()
  for(const p of [[0,1.42,0]])w.bolts(F.STEEL,add(p,[0,.12,0]),Y,.128,8,.014);w.bolts(F.STEEL,[.41,1.7,0],X,.128,8,.014)
  for(const t of [-.55,-.2,.2])w.turn(F.STEEL,[[.122,-.012],[.13,0],[.122,.012]],{at:[.62,1.767+t*.066,t],axis:[0,.066,1],n:18})
  // Its earthing cable and a hose for vapour.
  w.pipe(F.GREEN,[[.1,.2,.05],[.14,-.1,.3],[.3,.1,.9],[.42,.6,1.3],[.4,1.75,1.5]],.01,{n:5,bend:.4,steps:5});w.pipe(F.RUBBER,[[-.18,-.5,0],[-.18,1.25,0],[-.1,2.1,.5],[.16,2.0,1.6],[.5,1.0,2.1]],.045,{n:10,bend:.45,steps:5})
  return w.parts()
}
// Meters under the gangway: strainer, meter with its dial, control valve, and the box
// at which a driver signs on. It stands on the ground and is read from +z.
export function meters(close){
  const w=new Work(),n=close?18:9,y=.75
  w.plinth(F.CONCRETE,[0,0,0],[2.9,.1,1.0],.03);for(const x of [-1.05,.1,1.15])w.box(F.GREY,[x,.35,-.1],[.09,.5,.12])
  w.pipe(F.OWN,[[-1.35,0,-.1],[-1.35,y,-.1],[1.35,y,-.1],[1.35,3.3,-.1]],.1,{n,bend:.2});for(const x of [-.98,-.42,.3,.82])w.flanges(F.GREY,[x,y,-.1],X,.1,{n,bolts:close?F.STEEL:null})
  w.turn(F.GREY,[[.17,-.22],[.17,.26],[.22,.26],[.22,.32],[0,.32]],{at:[-.7,y,-.1],n});w.tube(F.GREY,[-.7,y-.2,-.1],[-.55,y-.42,-.1],.075,{n,caps:'b'})
  w.turn(F.TINT,[[.19,-.16],[.24,-.1],[.24,.1],[.19,.16]],{at:[-.05,y,-.1],axis:X,n});w.box(F.TINT,[-.05,y+.32,-.1],[.24,.3,.24]);w.turn(F.WHITE,[[.09,0],[0,0]],{at:[-.05,y+.34,.022],axis:Z,n});w.turn(F.BLACK,[[.12,0],[.12,.03],[.09,.03]],{at:[-.05,y+.34,.0],axis:Z,n})
  w.turn(F.TINT,[[.1,-.16],[.15,-.08],[.15,.08],[.1,.16]],{at:[.56,y,-.1],axis:X,n,smooth:true});w.tube(F.STEEL,[.56,y+.1,-.1],[.56,y+.42,-.1],.03,{n:6});w.turn(F.TINT,[[.06,.4],[.2,.46],[.21,.52],[.2,.56],[.1,.63],[0,.64]],{at:[.56,y,-.1],n})
  // The cabinet: screen, keys, card slot, a red mushroom that stops everything.
  w.box(F.GALVANISED,[-1.05,.8,.35],[.1,1.4,.1]);w.box(F.CREAM,[-1.05,1.5,.38],[.52,.62,.24]);w.box(F.GREY,[-1.05,1.83,.4],[.6,.03,.36]);w.box(F.SCREEN,[-1.05,1.64,.502],[.34,.16,.004])
  for(let i=0;i<12;i++)w.box(F.DARK_STEEL,[-1.17+(i%3)*.07,1.5-(i>>2)*.055,.504],[.045,.035,.012]);w.box(F.BLACK,[-.92,1.45,.503],[.12,.02,.006]);w.box(F.YELLOW,[-1.05,1.08,.42],[.16,.16,.08]);w.turn(F.RED,[[.03,0],[.03,.03],[.052,.035],[.045,.065],[0,.07]],{at:[-1.05,1.08,.46],axis:Z,n})
  if(!close)return w.parts()
  w.bolts(F.STEEL,[-.7,y+.32,-.1],Y,.19,8,.015);w.bolts(F.STEEL,[-.21,y,-.1],[-1,0,0],.205,8,.013);w.pipe(F.STEEL,[[.56,y+.6,.02],[.3,y+.75,.0],[.3,y+.1,.0]],.008,{n:5,bend:.08});w.box(F.RED,[-.04,y+.36,.0265],[.09,.006,.002],{x:[.8,.6,0],y:[-.6,.8,0]})
  for(let i=0;i<10;i++){const a=i/10*4.7-.8;w.box(F.BLACK,[-.05+Math.sin(a)*.075,y+.34+Math.cos(a)*.075,.0235],[.005,.016,.001],{x:[Math.cos(a),-Math.sin(a),0],y:[Math.sin(a),Math.cos(a),0]})}
  w.pipe(F.BLACK,[[-1.05,1.2,.3],[-1.05,.3,.28],[-1.2,.08,.1]],.02,{n:7,bend:.1});for(const [x,h] of [[-1.28,1.24],[-.82,1.24],[-1.28,1.76],[-.82,1.76]])w.bolt(F.STEEL,[x,h,.5],Z,.01,.005)
  return w.parts()
}

// A furnace: casing in panels between its columns, legs in concrete, burners below,
// peepholes, doors that open when it explodes, two gangways. 11 by 7 by 11 m, 2.4 m up.
export function heater(close){
  const w=new Work(),W=11,D=7,H=11,y0=2.4,cols=[-2,-1,0,1,2].map(i=>i*2.585),bolts=close?F.STEEL:null
  w.box(F.OWN,[0,y0+H/2,0],[W,H,D],{skip:'+y-y'});w.box(F.DARK_STEEL,[0,y0,0],[W,.03,D],{skip:'+y'})
  for(const s of [-1,1]){
    for(const x of cols){
      w.bar(F.GREY,beamH(.26,.26,.022,.016),[x,y0-.05,s*(D/2+.13)],[x,y0+H,s*(D/2+.13)],{up:Z})
      w.turn(F.CONCRETE,[[.27,.08],[.27,y0-.25],[.2,y0-.05]],{at:[x,0,s*(D/2+.0)],n:close?14:8});w.plinth(F.CONCRETE,[x,0,s*D/2],[.95,.12,.95],.03)
      if(close){w.box(F.GREY,[x,y0-.03,s*(D/2+.05)],[.5,.04,.5]);for(const d of [-.19,.19])w.bolt(F.STEEL,[x+d,y0-.05,s*(D/2+.22)],[0,-1,0],.026)}
    }
    for(const y of [y0+.12,y0+2.75,y0+5.5,y0+8.25,y0+H-.12])w.bar(F.GREY,channelU(.12,.18,.014),[-W/2,y,s*D/2],[W/2,y,s*D/2],{up:[0,s,0]})
    // Seams and rivets of the panels, a peephole in each, a door for the blast above.
    for(let i=0;i<4;i++){
      const x=(cols[i]+cols[i+1])/2,z=s*(D/2+.004),q={z:[0,0,s],x:[s,0,0]}
      w.box(F.DARK_STEEL,[x,y0+1.4,z+s*.03],[.42,.42,.06],q);w.turn(F.GREY,[[.15,.06],[.15,.1],[0,.11]],{at:[x,y0+1.4,z],axis:[0,0,s],n:close?18:9});w.box(F.STEEL,[x+.14*s,y0+1.4,z+s*.12],[.2,.03,.02],q)
      w.box(F.GREY,[x,y0+9.6,z+s*.04],[1.0,.8,.08],q);w.box(F.STEEL,[x,y0+10.02,z+s*.09],[.9,.05,.05],q)
      if(!close)continue
      w.box(F.GAP,[x,y0+4.12,z],[.02,2.6,.006],q);for(let k=0;k<9;k++)for(const d of [-.06,.06])w.bolt(F.OWN,[x+d,y0+3+k*.28,z],[0,0,s],.018,.012)
      for(const [u,v] of [[-.17,-.17],[.17,-.17],[-.17,.17],[.17,.17]])w.bolt(F.STEEL,[x+u,y0+1.4+v,z+s*.06],[0,0,s],.02,.016)
      w.tube(F.STEEL,[x+.7,y0+3.4,z],[x+.7,y0+3.4,z+s*.2],.022,{n:7});w.turn(F.GREY,[[.05,0],[.05,.07],[0,.09]],{at:[x+.7,y0+3.4,z+s*.2],axis:[0,0,s],n:12})
    }
    // The gangway with its brackets and railing.
    const g=y0+H*.6,z1=s*(D/2+1.35)
    w.box(F.GALVANISED,[0,g,s*(D/2+.75)],[W+.4,.05,1.2]);w.box(F.GREY,[0,g-.08,z1],[W+.4,.2,.03]);if(close)for(let k=0;k<8;k++)w.box(F.GAP,[0,g+.0255,s*(D/2+.24+k*.145)],[W+.3,.001,.035])
    for(const x of cols){w.bar(F.GREY,flat(.09,.12),[x,g-.1,s*(D/2+.2)],[x,g-.1,z1]);w.bar(F.GREY,close?angleL(.08,.08,.01):flat(.07,.07),[x,g-1.2,s*(D/2+.24)],[x,g-.15,s*(D/2+1.2)])}
    for(const h of [.55,1.1])w.tube(F.YELLOW,[-W/2-.2,g+h,z1],[W/2+.2,g+h,z1],.024,{n:close?7:4});for(let i=0;i<=8;i++)w.tube(F.YELLOW,[-W/2-.2+(W+.4)*i/8,g,z1],[-W/2-.2+(W+.4)*i/8,g+1.1,z1],.024,{n:close?6:4})
    // Fuel for the burners: a header along the side and a branch to each of them.
    w.tube(F.RED,[-W/2,1.5,s*2.9],[W/2,1.5,s*2.9],.06,{n:close?10:5,caps:'ab'});w.tube(F.ALUMINIUM,[-W/2,1.25,s*2.9],[W/2,1.25,s*2.9],.045,{n:close?10:5,caps:'ab'})
    for(let i=-2;i<2;i++){
      const x=(i+.5)*2.585,z=s*1.75
      w.turn(F.DARK_STEEL,[[.42,1.92],[.42,2.38],[.42,2.38]],{at:[x,0,z],n:close?20:10});w.turn(F.GREY,[[.15,1.55],[.15,1.95]],{at:[x,0,z],n:close?16:8});w.pipe(F.RED,[[x+.2,1.5,s*2.9],[x+.2,1.5,s*2.3],[x+.05,1.5,z],[x+.05,1.7,z]],.032,{n:close?8:4,bend:.12});w.pipe(F.ALUMINIUM,[[x-.2,1.25,s*2.9],[x-.2,1.25,s*2.2],[x-.05,1.25,z],[x-.05,1.7,z]],.025,{n:close?8:4,bend:.12})
      if(close){w.wheel(F.RED,[x+.2,1.68,s*2.62],Y,.08,{n:14});w.tube(F.BRASS,[x+.2,1.5,s*2.62],[x+.2,1.68,s*2.62],.012,{n:5});w.flanges(F.GREY,[x+.2,1.5,s*2.5],Z,.032,{n:10})}
    }
  }
  // Ends: columns too, and the headers of the tubes that go in and out.
  for(const s of [-1,1]){
    for(const z of [-2.3,0,2.3])w.bar(F.GREY,beamH(.2,.2,.02,.014),[s*(W/2+.1),y0,z],[s*(W/2+.1),y0+H,z],{up:X})
    for(let i=0;i<7;i++){const y=y0+1.5+i*1.35;w.pipe(F.RUSTY,[[s*W/2,y,1.1],[s*(W/2+.42),y,1.1],[s*(W/2+.42),y+.67,1.1],[s*W/2,y+.67,1.1]],.085,{n:close?12:6,bend:.3,steps:close?5:3})}
  }
  w.box(F.OWN,[0,y0+H+1.25,0],[W*.72,2.5,D*.62]);w.turn(F.GREY,[[5.8,0],[2.7,.6]],{at:[0,y0+H-.05,0],n:4});w.box(F.GREY,[0,y0+H+.05,0],[W+.3,.1,D+.3])
  for(let i=0;i<9;i++)w.box(F.GREY,[-3.6+i*.9,y0+H+1.25,0],[.08,2.5,D*.62+.16],{skip:'-y'});w.box(F.WHITE,[-4.1,y0+2.2,D/2+.16],[.7,.45,.02])
  return w.parts()
}

// One storey of a square lattice mast, one metre each way, for any size: corner angles
// and crossed braces with a plate where they meet.
export function lattice(close){
  const w=new Work(),t=.026
  for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    const k=.5-t
    w.box(F.OWN,[x*(.5-t*.12),0,z*(.5-t/2)],[t*.24,1,t],{skip:'-y+y'});w.box(F.OWN,[x*(.5-t/2),0,z*(.5-t*.12)],[t,1,t*.24],{skip:'-y+y'})
    if(close)for(const y of [-.48,.48])w.box(F.OWN,[x*(k+t*.4),y,z*(k+t*.4)],[t*1.1,.03,t*1.1])
  }
  for(let k=0;k<4;k++){
    const a=k*Math.PI/2,o=[Math.sin(a),0,Math.cos(a)],x=[Math.cos(a),0,-Math.sin(a)],put=(u,y,d=.488)=>add(add([0,y,0],o,d),x,u)
    for(const s of [-1,1]){
      for(const [y0,y1] of [[-.5,0],[0,.5]])w.bar(F.OWN,flat(.014,.005),put(-s*.48,y0+.012),put(s*.48,y1-.012),{up:o})
      w.box(F.OWN,put(0,s*.494),[.98,.014,.012],{x,z:o})
    }
    w.box(F.OWN,put(0,0),[.98,.012,.012],{x,z:o})
    if(close)for(const y of [-.25,.25]){w.box(F.OWN,put(0,y,.494),[.05,.022,.003],{x,z:o});for(const u of [-.015,.015])w.bolt(F.STEEL,put(u,y,.4955),o,.0035,.002)}
  }
  return w.parts()
}

// The loading racks: a post with the beam that carries two roofs, one bay of the roof
// eight metres long, and one of the gangway under it.
export function portal(close){
  const w=new Work(),b=close?F.STEEL:null
  w.plinth(F.CONCRETE,[0,0,0],[1,.5,1],.05);w.box(F.TINT,[0,.515,0],[.62,.03,.62]);w.bar(F.TINT,beamH(.34,.36,.026,.016),[0,.5,0],[0,6.35,0],{up:Z})
  w.bar(F.TINT,beamH(.24,.34,.022,.014),[0,6.5,-5.6],[0,6.5,5.6],{caps:true})
  for(const s of [-1,1]){
    w.bar(F.TINT,beamH(.14,.14,.016,.012),[0,4.5,s*.12],[0,6.33,s*3.1]);w.box(F.TINT,[0,6.3,s*3.0],[.2,.03,.7])
    w.plate(F.TINT,[[0,4.25,s*.16],[0,4.95,s*.16],[0,4.7,s*.62]],.016);w.box(F.TINT,[0,3.3,s*.45],[.2,.2,.6])
    if(close)for(const x of [-.23,.23]){w.tube(F.STEEL,[x,.5,s*.23],[x,.64,s*.23],.02,{n:6});w.bolt(F.STEEL,[x,.53,s*.23],Y,.04,.034)}
    if(close)for(const y of [4.4,4.6,4.8])w.bolt(F.STEEL,[.008,y,s*.26],X,.022)
    for(const y of [2.2,4.2,6.1])w.box(F.TINT,[0,y,0],[.32,.016,.3])
  }
  w.pipe(F.GALVANISED,[[.1,6.3,5.7],[.1,5.9,5.2],[.1,5.9,.3],[.24,5.6,.1],[.24,.3,.1],[.24,.1,.35]],.05,{n:close?10:5,bend:.2})
  w.box(F.RED,[-.2,1.45,.24],[.22,.62,.2]);w.box(F.WHITE,[-.2,1.62,.342],[.16,.1,.003]);w.box(F.GREY,[0,1.5,-.26],[.3,.4,.14]);if(close){w.pipe(F.GREY,[[0,1.7,-.26],[0,6.2,-.26]],.018,{n:6});w.box(F.STEEL,[.09,1.5,-.335],[.03,.09,.02])}
  return w.parts()
}
export function canopy(close){
  const w=new Work(),L=8,W=6.2
  // Trapezoidal sheet: its ribs run across the lanes.
  const ribs=close?32:12,q=L/ribs,line=[]
  for(let i=0;i<ribs;i++){const x=-L/2+i*q;line.push([x,0],[x+q*.36,0],[x+q*.5,.06],[x+q*.86,.06])}
  line.push([L/2,0])
  for(let i=1;i<line.length;i++){
    const [a,b]=[line[i-1],line[i]],n=norm([a[1]-b[1],b[0]-a[0],0]),up=t=>[[a[0],a[1]+t,-W],[b[0],b[1]+t,-W],[b[0],b[1]+t,W],[a[0],a[1]+t,W]]
    w.face(F.OWN,up(.012),n);w.face(F.OWN,up(0),n.map(v=>-v))
  }
  for(const z of [-5.4,-3.6,-1.8,0,1.8,3.6,5.4])w.bar(F.GALVANISED,channelU(.07,.16,.01),[-L/2,-.085,z],[L/2,-.085,z],{up:Z})
  for(const s of [-1,1]){
    // Gutter, a teal edge with its white line, and light fittings.
    w.box(F.TINT,[0,-.13,s*6.27],[L,.66,.06]);w.box(F.WHITE,[0,-.36,s*6.302],[L,.07,.004]);w.pipe(F.GALVANISED,[[-L/2,.06,s*6.16],[L/2,.06,s*6.16]],.09,{n:close?10:6})
    w.box(F.WHITE,[0,-.17,s*3.2],[2.7,.09,.56],{skip:'-y'});for(const x of [-1.1,1.1])w.box(F.GALVANISED,[x,-.1,s*3.2],[.03,.1,.6])
    if(close)for(const x of [-3.7,-1.2,1.2,3.7])w.bolt(F.STEEL,[x,-.0,s*6.3],[0,0,s],.016,.008)
  }
  w.tube(F.RED,[-L/2,-.24,.9],[L/2,-.24,.9],.045,{n:close?9:5});for(let x=-3;x<4;x+=2)for(const s of [-1,1]){w.tube(F.RED,[x,-.24,.9],[x,-.24,.9+s*2],.02,{n:close?6:4});w.turn(F.BRASS,[[.015,0],[.015,.05],[.045,.06],[0,.062]],{at:[x,-.25,.9+s*2],axis:[0,-1,0],n:close?10:5})}
  if(close)for(let i=0;i<ribs;i+=2)for(const z of [-5.4,-1.8,1.8,5.4])w.bolt(F.STEEL,[-L/2+(i+.18)*q,.012,z],Y,.012,.008)
  return w.parts()
}
export function walk(close){
  const w=new Work(),L=7.5
  w.box(F.GALVANISED,[0,-.02,0],[L,.035,1.5]);for(const s of [-1,1])w.bar(F.TINT,channelU(.08,.22,.012),[-L/2,-.1,s*.76],[L/2,-.1,s*.76],{up:[0,-s,0],caps:true})
  const k=close?20:0;for(let i=0;i<k;i++){w.box(F.GAP,[0,-.0015,-.71+i*.0747],[L-.1,.001,.045],{skip:'-y'});w.box(F.GAP,[0,-.0385,-.71+i*.0747],[L-.1,.001,.045],{skip:'+y'})}
  if(close)for(let x=-L/2+.3;x<L/2;x+=.6)w.box(F.GALVANISED,[x,-.02,0],[.03,.04,1.5])
  for(let x=-3;x<4;x+=1.5)w.bar(F.TINT,angleL(.08,.08,.01),[x,-.2,-.72],[x,-.2,.72])
  // Product lines hang below it.
  for(const [z,r,f] of [[-.5,.1,F.ALUMINIUM],[-.15,.085,F.GREEN],[.2,.1,F.ALUMINIUM],[.52,.06,F.RED]]){w.tube(f,[-4,-.42,z],[4,-.42,z],r,{n:close?14:7});if(close)for(const x of [-2.6,2.6])w.flanges(F.GREY,[x,-.42,z],X,r,{n:14,bolts:F.STEEL,studs:6})}
  for(const x of [-2.2,2.2]){w.box(F.TINT,[x,-.56,0],[.08,.06,1.5]);for(const s of [-1,1])w.tube(F.STEEL,[x,-.56,s*.72],[x,-.15,s*.72],.012,{n:4})}
  for(const s of [-1,1]){
    w.box(F.YELLOW,[0,.07,s*.75],[L,.13,.008])
    for(const h of [.58,1.08])for(const [a,b] of s>0?[[-L/2,-1.5],[-.5,L/2]]:[[-L/2,-1.5],[-.5,L/2]])w.tube(F.YELLOW,[a,h,s*.75],[b,h,s*.75],.022,{n:close?7:4})
    for(const x of [-L/2,-2.6,-1.5,-.5,.8,2.2,L/2])w.tube(F.YELLOW,[x,0,s*.75],[x,1.08,s*.75],.021,{n:close?6:4,caps:'b'})
    // Chains close the gaps at the arms.
    for(const h of [.6,1.02])w.pipe(F.GALVANISED,[[-1.5,h,s*.75],[-1.15,h-.09,s*.75],[-.85,h-.09,s*.75],[-.5,h,s*.75]],.008,{n:4,bend:.2})
  }
  return w.parts()
}
// The tip of the flare: a windshield, a ring for steam, three pilots beside it.
export function tip(close){
  const w=new Work(),n=close?24:14
  w.turn(F.RUSTY,[[.48,0],[.48,1.5],[.72,1.7],[.72,2.6],[.68,2.6],[.68,1.8],[.4,1.6]],{n});w.turn(F.DARK_STEEL,[[.48,.3],[.6,.32],[.6,.42],[.48,.44]],{n})
  w.turn(F.STEEL,Array.from({length:7},(_,i)=>{const b=i/6*Math.PI*2;return [.95+Math.sin(b)*.06,2.2-Math.cos(b)*.06]}),{n,smooth:true})
  for(let i=0;i<12;i++){const a=i/12*6.2832;w.tube(F.STEEL,polar(a,.95,2.2),polar(a,.84,2.62),.026,{n:5})}
  for(let i=0;i<3;i++){const a=i*2.094+.4;w.pipe(F.GREY,[polar(a,.55,-1),polar(a,1.05,-.6),polar(a,1.05,2.4),polar(a,.86,2.72)],.035,{n:6,bend:.2});w.turn(F.RUSTY,[[.035,0],[.1,.06],[.1,.3],[.08,.3]],{at:polar(a,.9,2.66),axis:norm(add(polar(a,-.5),Y)),n:9})}
  return w.parts()
}
