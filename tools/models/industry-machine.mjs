import {FINISH as F} from '../../src/game/finishes.js'
import {Work,angleL,channelU,flat,span,add,mid,norm,polar} from './industry-work.mjs'

// Machines and small gear that a visitor stands beside: pumps, exchangers, the fire
// brigade's monitors and hydrants, drums, pallets, crates, pipes in stock.
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1]
const ring=(r,y,k,n)=>Array.from({length:n+1},(_,i)=>{const b=i/n*Math.PI*2;return [r+Math.sin(b)*k,y-Math.cos(b)*k]})

// A motor, a coupling behind its guard, and the casing with both its flanges.
export function pump(close){
  const w=new Work(),n=close?28:14,y=.74
  w.plinth(F.CONCRETE,[0,0,0],[2.4,.22,.9],.04)
  for(const s of [-1,1])w.bar(F.GREY,channelU(.07,.1,.012),[-1.12,.27,s*.27],[1.02,.27,s*.27],{caps:true,up:[0,s,0]})
  w.box(F.GREY,[0,.325,0],[2.1,.016,.62])
  // Motor: fins all round, a cowl over its fan, the box where the cable ends.
  w.turn(F.TINT,[[.1,-1.0],[.27,-1.0],[.27,-.17],[.2,-.12],[.06,-.12]],{at:[0,y,0],axis:X,n})
  const fins=close?36:14
  for(let i=0;i<fins;i++){
    const a=i/fins*Math.PI*2,o=[0,Math.cos(a),Math.sin(a)]
    if(o[1]>.93||o[1]<-.86)continue
    w.box(F.TINT,add([-.6,y,0],o,.29),[.7,.05,.011],{y:o,z:[0,-o[2],o[1]],skip:'-y'})
  }
  w.turn(F.TINT,[[0,-1.24],[.27,-1.24],[.315,-1.2],[.315,-.97],[.29,-.97]],{at:[0,y,0],axis:X,n})
  for(let k=0;k<(close?5:2);k++)w.turn(F.GAP,[[.24-k*(close?.045:.11),0],[.215-k*(close?.045:.11),0]],{at:[-1.2415,y,0],axis:[-1,0,0],n})
  w.box(F.TINT,[-.55,y+.37,.02],[.3,.17,.24]);w.box(F.GREY,[-.55,y+.462,.02],[.32,.018,.26])
  w.pipe(F.BLACK,[[-.55,y+.36,.14],[-.55,y+.36,.36],[-.55,.3,.36]],.022,{n:close?7:4,bend:.09})
  for(const x of [-.9,-.32])for(const s of [-1,1])w.box(F.TINT,[x,.42,s*.22],[.14,.18,.12])
  // Coupling guard, bearing housing, volute.
  w.turn(F.YELLOW,[[.17,-.13],[.17,.2]],{at:[0,y,0],axis:X,n:close?20:10});w.box(F.YELLOW,[.035,.5,0],[.33,.36,.3],{skip:'+y'})
  w.turn(F.GREY,[[.1,.2],[.12,.2],[.12,.36],[.2,.4]],{at:[0,y,0],axis:X,n:close?18:10})
  w.turn(F.TINT,[[.12,.38],[.33,.4],[.385,.46],[.4,.54],[.385,.62],[.33,.68],[.18,.72]],{at:[0,y,0],axis:X,n,smooth:true})
  w.turn(F.TINT,[[.17,.68],[.17,1.0]],{at:[0,y,0],axis:X,n:close?20:10})
  w.flanges(F.GREY,[1.03,y,0],X,.17,{n:close?22:10,bolts:close?F.STEEL:null,studs:8})
  w.tube(F.TINT,[.54,y+.25,.16],[.54,y+.62,.16],.115,{n:close?16:9,r1:.12});w.flanges(F.GREY,[.54,y+.65,.16],Y,.12,{n:close?20:10,bolts:close?F.STEEL:null,studs:8})
  w.pipe(F.ALUMINIUM,[[.54,y+.7,.16],[.54,y+1.05,.16]],.13,{n:close?16:9,caps:'b'})
  for(const s of [-1,1])w.box(F.TINT,[.54,.4,s*.24],[.2,.16,.1])
  if(!close)return w.parts()
  w.bolts(F.STEEL,[.4,y,0],[-1,0,0],.3,10,.018);w.bolts(F.STEEL,[-1.0,y,0],X,.298,4,.014)
  for(let i=-2;i<3;i++)for(const s of [-1,1])w.box(F.GAP,[.035+i*.055,.52,s*.1505],[.022,.24,.002],{skip:s>0?'-z':'+z'})
  for(const [x,z] of [[-1.05,.38],[-1.05,-.38],[1.05,.38],[1.05,-.38],[0,.38],[0,-.38]]){w.tube(F.STEEL,[x,.22,z],[x,.34,z],.014,{n:5});w.bolt(F.STEEL,[x,.245,z],Y,.026,.024)}
  // Eye bolt, plate, gauge on the outlet, the small line that rinses the seal.
  w.wheel(F.STEEL,[-.75,y+.35,0],X,.045,{n:12,spokes:0,rim:.011});w.box(F.STEEL,[-.8,y+.02,.318],[.16,.1,.004]);w.box(F.BRASS,[.54,y-.12,.405],[.12,.07,.004],{x:X})
  w.tube(F.STEEL,[.54,y+.45,.26],[.54,y+.45,.36],.012,{n:6});w.turn(F.BLACK,[[0,0],[.06,0],[.06,.035],[.052,.035]],{at:[.54,y+.45,.36],axis:Z,n:18});w.turn(F.WHITE,[[.052,.03],[0,.03]],{at:[.54,y+.45,.36],axis:Z,n:18});w.box(F.RED,[.55,y+.46,.392],[.045,.006,.002],{x:[.707,.707,0],y:[-.707,.707,0]})
  w.pipe(F.STEEL,[[.43,y+.42,.16],[.3,y+.42,.16],[.3,y+.13,.05]],.011,{n:6,bend:.05});w.pipe(F.COPPER,[[.7,.36,.3],[.7,.36,.42],[.7,.05,.42],[.9,.05,.6]],.013,{n:6,bend:.05})
  w.box(F.GAP,[0,.3345,.0],[1.9,.001,.5])
  return w.parts()
}

// Two bolted heads, a jacket with bands between them, saddles on concrete.
export function exchanger(close){
  const w=new Work(),n=close?36:18,y=1.45,r=.52,ax={at:[0,y,0],axis:X,n},bolts=close?F.STEEL:null
  for(const s of [-1,1]){
    const x=s*1.35
    w.plinth(F.CONCRETE,[x,0,0],[.55,.72,1.2],.04)
    const arc=span(-Math.PI/2-.95,-Math.PI/2+.95,close?14:7)
    w.skin(F.TINT,arc.map(a=>[-.2,.2].map(d=>[[x+d,y+Math.sin(a)*(r+.02),Math.cos(a)*(r+.02)],[0,Math.sin(a),Math.cos(a)]])),false)
    for(const z of [-.38,0,.38])w.box(F.TINT,[x,(.75+y-Math.sqrt(r*r-z*z))/2,z],[.36,y-Math.sqrt(r*r-z*z)-.75,.022],{skip:'-y+y'})
    w.box(F.TINT,[x,.86,0],[.02,.24,.9]);w.box(F.TINT,[x,.735,0],[.46,.03,1.06])
    if(close)for(const d of [-.17,.17])for(const z of [-.46,.46]){w.tube(F.STEEL,[x+d,.72,z],[x+d,.84,z],.014,{n:5});w.bolt(F.STEEL,[x+d,.75,z],Y,.028,.026)}
  }
  w.turn(F.OWN,[[r,-1.98],[r,1.98]],ax)
  for(const x of span(-1.8,1.8,close?6:3)){
    w.turn(F.STEEL,[[r,x-.022],[r+.01,x-.022],[r+.01,x+.022],[r,x+.022]],ax)
    if(close)w.box(F.STEEL,[x,y+.12,r+.005],[.035,.09,.03])
  }
  // The channel with its cover, and the round head at the other end.
  for(const x of [2.03,-2.03])w.flanges(F.GREY,[x,y,0],X,r,{n,bolts,studs:24,wide:r+.13,thick:.06})
  w.turn(F.TINT,[[r-.02,2.08],[r-.02,2.62]],ax)
  w.turn(F.GREY,[[r-.02,2.6],[r+.12,2.6],[r+.12,2.67],[r+.1,2.67],[r+.1,2.685],[r+.12,2.685],[r+.12,2.76],[0,2.76]],ax)
  if(close){w.bolts(F.STEEL,[2.76,y,0],X,r+.05,24,.026);w.bolts(F.STEEL,[2.6,y,0],[-1,0,0],r+.05,24,.024)}
  w.turn(F.TINT,[[r-.02,2.08],[r-.03,2.2],[r-.1,2.36],[r-.24,2.47],[0,2.52]],{...ax,axis:[-1,0,0],smooth:true})
  // Nozzles: two on the channel, two on the jacket.
  for(const [x,s,k] of [[2.35,1,.13],[2.35,-1,.13],[-1.5,1,.16],[.9,1,.1]]){
    w.tube(F.TINT,[x,y+s*(r-.08),0],[x,y+s*(r+.22),0],k,{n:close?16:8});w.flanges(F.GREY,[x,y+s*(r+.26),0],Y,k,{n:close?18:9,bolts,studs:8})
  }
  w.pipe(F.ALUMINIUM,[[2.35,y+r+.3,0],[2.35,y+r+.62,0],[2.35,y+r+.62,-.9],[2.35,0,-.9]],.14,{n:close?16:8,bend:.24})
  w.pipe(F.OWN,[[-1.5,y+r+.3,0],[-1.5,y+r+.7,0],[-1.5,y+r+.7,.95],[-1.5,0,.95]],.17,{n:close?16:8,bend:.3})
  w.pipe(F.ALUMINIUM,[[2.35,y-r-.3,0],[2.35,.35,0],[3.0,.35,0]],.13,{n:close?16:8,bend:.2})
  if(!close)return w.parts()
  w.box(F.STEEL,[.2,y+.06,r+.03],[.34,.22,.008]);for(const s of [-1,1])w.box(F.STEEL,[.2+s*.12,y+.06,r+.01],[.03,.16,.04])
  w.tube(F.STEEL,[.9,y+r+.32,0],[.9,y+r+.42,0],.03,{n:8});w.wheel(F.RED,[.9,y+r+.5,0],Y,.09,{n:14});w.tube(F.STEEL,[.9,y+r+.4,0],[.9,y+r+.5,0],.012,{n:5})
  for(const x of [2.2,-2.2]){w.tube(F.STEEL,[x,y,r-.06],[x,y,r+.12],.02,{n:7});w.turn(F.GREY,[[.045,0],[.045,.06],[.03,.08],[0,.08]],{at:[x,y,r+.12],axis:Z,n:12})}
  for(const a of [-.5,.5])w.box(F.GREY,[2.64,y+Math.cos(a)*(r+.17),Math.sin(a)*(r+.17)],[.03,.12,.09],{y:[0,Math.cos(a),Math.sin(a)],z:[0,-Math.sin(a),Math.cos(a)]})
  return w.parts()
}

// Water cannon: two loops of pipe with swivels, so that one man can aim it.
export function monitor(close){
  const w=new Work(),n=close?14:8
  w.plinth(F.CONCRETE,[0,0,0],[.9,.14,.9],.03)
  w.tube(F.TINT,[0,.14,0],[0,1.05,0],.095,{n});w.turn(F.TINT,[[.2,.14],[.2,.17],[.095,.17]],{n})
  w.flanges(F.TINT,[0,.55,0],Y,.095,{n,bolts:close?F.STEEL:null})
  // The slide valve below it and two sockets for hoses.
  w.turn(F.TINT,[[.095,.3],[.15,.34],[.15,.46],[.095,.5]],{n,smooth:true});w.tube(F.TINT,[0,.4,0],[0,.4,-.24],.06,{n});w.tube(F.STEEL,[0,.4,-.24],[0,.4,-.36],.014,{n:5});w.wheel(F.RED,[0,.4,-.35],Z,.13,{n:close?18:10,spokes:4})
  for(const s of [-1,1]){w.tube(F.TINT,[s*.08,.78,0],[s*.24,.72,0],.045,{n});w.turn(F.BRASS,[[.045,0],[.062,.01],[.062,.075],[.05,.085],[0,.085]],{at:[s*.23,.724,0],axis:norm([s,-.36,0]),n:close?12:7});if(close)w.pipe(F.STEEL,[[s*.3,.69,.05],[s*.27,.6,.07],[s*.1,.68,.09]],.005,{n:4,bend:.06})}
  w.turn(F.BRASS,[[.11,1.03],[.125,1.05],[.125,1.12],[.11,1.14]],{n})
  for(const s of [-1,1])w.pipe(F.TINT,[[0,1.12,0],[0,1.2,0],[s*.2,1.24,0],[s*.23,1.44,0],[s*.16,1.62,0],[0,1.62,0]],.052,{n,bend:.1})
  w.turn(F.BRASS,[[.062,-.06],[.075,-.05],[.075,.05],[.062,.06]],{at:[0,1.62,0],axis:X,n})
  const d=norm([0,.42,.9]),at=t=>add([0,1.62,0],d,t)
  w.tube(F.TINT,at(0),at(.82),.07,{n,r1:.05});w.tube(F.BRASS,at(.82),at(1.0),.056,{n,r1:.075});w.turn(F.GAP,[[.066,0],[0,0]],{at:at(.998),axis:d,n})
  w.pipe(F.STEEL,[at(-.02),add(at(-.3),[0,-.06,0]),add(at(-.62),[0,-.05,0])],.014,{n:5,bend:.1});w.tube(F.RUBBER,add(at(-.62),[-.2,-.05,0]),add(at(-.62),[.2,-.05,0]),.018,{n:6,caps:'ab'})
  w.wheel(F.GREY,[.34,1.35,0],X,.1,{n:close?16:9});w.tube(F.STEEL,[.2,1.35,0],[.34,1.35,0],.013,{n:5})
  if(!close)return w.parts()
  w.bolts(F.STEEL,[0,.17,0],Y,.155,6,.016);w.turn(F.GREY,[[.052,-.03],[.052,.03]],{at:[0,1.92,.6],axis:X,n:8})
  for(const t of [.2,.5,.8])w.turn(F.GREY,[[.07-t*.018,-.01],[.082-t*.018,0],[.07-t*.018,.01]],{at:at(t*.82),axis:d,n,smooth:true})
  w.box(F.WHITE,[0,.98,.098],[.09,.06,.003]);w.box(F.BRASS,[.21,1.35,0],[.05,.1,.1])
  return w.parts()
}
export function hydrant(close){
  const w=new Work(),n=close?20:10
  w.turn(F.CONCRETE,[[.33,0],[.33,.05],[0,.05]],{n:8})
  w.turn(F.TINT,[[.19,.05],[.19,.085],[.12,.085],[.112,.12],[.112,.2],[.18,.2],[.18,.245],[.112,.245],[.112,.62],[.14,.66],[.14,.84],[.17,.84],[.17,.88]],{n})
  w.turn(F.TINT,[[.17,.88],[.15,.93],[.11,.98],[.05,1.01],[.05,1.03],[0,1.03]],{n,smooth:close})
  w.bolt(F.BRASS,[0,1.03,0],Y,.034,.06)
  for(const [d,k] of [[X,.052],[[-1,0,0],.052],[Z,.075]]){
    w.tube(F.TINT,add([0,.75,0],d,.1),add([0,.75,0],d,.19),k,{n:close?14:8});w.turn(F.BRASS,[[k+.004,0],[k+.02,.012],[k+.02,.07],[k*.8,.085],[0,.085]],{at:add([0,.75,0],d,.185),axis:d,n:close?14:8});w.bolt(F.BRASS,add([0,.75,0],d,.27),d,.022,.035)
    if(close)w.pipe(F.STEEL,[add([0,.72,0],d,.25),add([0,.56,0],d,.22),add([0,.6,0],d,.115)],.005,{n:4,bend:.07})
  }
  if(!close)return w.parts()
  w.bolts(F.STEEL,[0,.085,0],Y,.155,6,.015);w.bolts(F.STEEL,[0,.245,0],Y,.148,8,.013);w.bolts(F.STEEL,[0,.88,0],Y,.155,8,.012)
  for(let i=0;i<8;i++){const a=(i+.5)/8*Math.PI*2;w.box(F.TINT,polar(a,.116,.43),[.012,.34,.012],{x:polar(a+Math.PI/2,1),z:polar(a,1),skip:'-z'})}
  w.box(F.WHITE,[0,.5,.114],[.09,.12,.004])
  return w.parts()
}

// --- what lies about -----------------------------------------------------------------
export function drum(close){
  const w=new Work(),n=close?36:16,r=.288,hoop=(y,k=.012)=>close?[[r,y-.03],[r+k*.7,y-.018],[r+k,y],[r+k*.7,y+.018],[r,y+.03]]:[[r,y-.025],[r+k,y],[r,y+.025]]
  w.turn(F.TINT,[[r,.02],...hoop(.3),...hoop(.59),[r,.86]],{n,smooth:true})
  for(const y of [.012,.868])w.turn(F.TINT,ring(r+.002,y,.011,close?6:4).reverse(),{n,smooth:true})
  w.turn(F.TINT,[[r-.008,.878],[r-.012,.85],[0,.85]],{n})
  w.turn(F.STEEL,[[.036,.85],[.036,.866],[0,.866]],{at:[.17,0,.06],n:close?10:6});w.turn(F.STEEL,[[.018,.85],[.018,.862],[0,.862]],{at:[-.19,0,-.05],n:close?8:5})
  // A label with the sign for what burns.
  const arc=(f,r1,y0,y1,a0,a1,k=6)=>w.turn(f,[[r1,y0],[r1,y1]],{n:k,from:Math.PI/2+a0,to:Math.PI/2+a1})
  arc(F.WHITE,r+.0016,.35,.54,-.42,.42);arc(F.ORANGE,r+.0024,.38,.51,-.36,-.06,3)
  if(!close)return w.parts()
  for(const y of [.5,.475,.45,.425,.4])arc(F.BLACK,r+.0024,y-.004,y+.004,.02,.36-(y*37%1)*.12,4)
  arc(F.BLACK,r+.003,.415,.475,-.25,-.17,2)
  for(let i=0;i<14;i++)w.turn(F.TINT,[[.262-.004,.85],[.262,.853],[.262+.004,.85]],{n:2,from:i/14*6.283,to:i/14*6.283+.3})
  w.box(F.TINT,[0,.44,-r-.001],[.012,.8,.003],{skip:'+z'})
  return w.parts()
}
export function pallet(close){
  const w=new Work(),boards=close?9:5,wide=1.3/boards
  for(let i=0;i<boards;i++)w.box(i%3===1?F.WOOD_TINT:F.WOOD,[0,.129-(i*7%3)*.001,-.65+wide*(i+.5)],[1.3,.022,wide*(close?.8:.85)])
  for(const x of [-.59,0,.59]){
    w.box(F.WOOD,[x,.107,0],[.11,.022,1.3]);w.box(F.WOOD,[x,.011,0],[.1,.022,1.3])
    for(const z of [-.58,0,.58])w.box(F.WOOD,[x,.059,z],[.11,.074,.13])
    if(close)for(let i=0;i<boards;i++)for(const s of [-1,1])w.bolt(F.STEEL,[x+s*.025,.14,-.65+wide*(i+.5)+s*.02],Y,.005,.002)
  }
  return w.parts()
}
// A box of boards, 1.5 m wide and 1.2 m high, on two runners.
export function crate(close){
  const w=new Work(),h=1.2,s=.75,rows=close?6:4,tall=(h-.1)/rows
  w.box(F.GAP,[0,h/2+.04,0],[1.42,h-.12,1.42])
  for(let k=0;k<4;k++){
    const a=k*Math.PI/2,x=[Math.cos(a),0,-Math.sin(a)],z=[Math.sin(a),0,Math.cos(a)],put=(u,y,d)=>add(add([0,y,0],x,u),z,d),q={x,z}
    for(let i=0;i<rows;i++)w.box(i%2?F.WOOD:F.OWN,put(0,.1+tall*(i+.5),s-.032-(i*5%3)*.002),[1.44,tall-(close?.014:.03),.024],{...q,skip:'-z'})
    for(const e of [-1,1])w.box(F.WOOD,put(e*(s-.06),h/2+.04,s-.012),[.12,h-.08,.026],{...q,skip:'-z'})
    for(const y of [.15,h-.06])w.box(F.WOOD,put(0,y,s-.012),[1.26,.11,.026],{...q,skip:'-z'})
    if(k%2===0){
      const d=norm(add(x,Y,.72));w.box(F.WOOD,put(0,h/2+.04,s-.014),[1.45,.1,.022],{x:d,y:norm(add(Y,x,-.72)),z,skip:'-z'})
    }else if(close){
      // Two marks: this way up.
      for(const u of [-.12,.12]){w.box(F.BLACK,put(u,.62,s-.0185),[.035,.22,.002],{...q,skip:'-z'});w.face(F.BLACK,[put(u-.07,.73,s-.0175),put(u+.07,.73,s-.0175),put(u,.86,s-.0175)],z)}
      w.pipe(F.ROPE,[put(-.16,h-.24,s-.02),put(-.14,h-.36,s+.03),put(.14,h-.36,s+.03),put(.16,h-.24,s-.02)],.012,{n:6,bend:.08})
    }
    if(close)for(const e of [-1,1])for(let i=0;i<rows;i++)for(const t of [-.025,.025])w.bolt(F.STEEL,put(e*(s-.06)+t,.1+tall*(i+.5)+t,s+.001),z,.006,.002)
  }
  const lids=close?7:5
  for(let i=0;i<lids;i++)w.box(i%2?F.WOOD:F.OWN,[0,h-.012,-s+1.5/lids*(i+.5)],[1.5,.024,1.5/lids-(close?.012:.02)])
  for(const e of [-1,1]){w.box(F.WOOD,[e*.5,.04,0],[.1,.08,1.46]);w.box(F.STEEL,[e*.42,h/2+.02,0],[.03,h+.003,1.512])}
  return w.parts()
}
// Nine pipes of six metres on timber, open at their ends, strapped twice.
export function stock(close){
  const w=new Work(),r=.228,n=close?26:12
  for(const x of [-2,0,2])for(const z of [0])w.box(F.WOOD,[x,.09,z],[.2,.18,2.4])
  for(const x of [-2,2])for(const s of [-1,1])w.plate(F.WOOD,[[x-.08,.18,s*.94],[x+.08,.18,s*.94],[x+.08,.18,s*1.12],[x-.08,.18,s*1.12]],.002)&&w.box(F.WOOD,[x,.26,s*1.05],[.16,.16,.14])
  for(let k=0;k<3;k++)for(let i=0;i<4-k;i++){
    const y=.18+r+k*.398,z=(i-(3-k)*.5)*.462,x=((i*3+k*5)%4-1.5)*.05,f=k===1?F.OWN:(i+k)%3?F.RUSTY:F.DARK_STEEL
    w.tube(f,[x-3,y,z],[x+3,y,z],r,{n})
    for(const s of [-1,1]){
      const end=[x+s*3,y,z],axis=[s,0,0]
      w.turn(F.STEEL,[[r,0],[r-.018,.006]],{at:end,axis,n})
      if((i+k+s)%4===0){w.turn(F.YELLOW,[[r+.004,-.07],[r+.004,.008],[0,.012]],{at:end,axis,n});continue}
      // Looking in: the wall goes back a metre, then it is dark.
      w.turn(F.RUSTY,[[r-.018,.006],[r-.018,-.9]],{at:end,axis,n});w.turn(F.GAP,[[r-.018,-.9],[0,-.9]],{at:end,axis,n})
    }
    if(close&&(i+k)%2)w.box(F.WHITE,[x+1.2,y+Math.SQRT1_2*r,z+Math.SQRT1_2*r+.001],[.5,.07,.002],{y:norm([0,1,-1]),z:norm([0,1,1]),skip:'-z'})
  }
  // The strap follows the heap over its shoulders.
  for(const x of [-1.3,1.3]){
    const line=[[.18,.94],[.42,.95],[1.25,.48],[1.46,.23],[1.46,-.23],[1.25,-.48],[.42,-.95],[.18,-.94]]
    for(let i=1;i<line.length;i++)w.bar(F.STEEL,flat(.035,.006),[x,...line[i-1]],[x,...line[i]],{up:X.map((v,k)=>k===0?0:norm([0,line[i-1][1]-line[i][1],line[i][0]-line[i-1][0]])[k])})
    w.box(F.STEEL,[x,1.468,0],[.06,.016,.07])
  }
  return w.parts()
}

// --- fences and lights ----------------------------------------------------------------
// Chain link, 9.6 m between its outer posts: every wire is there, bent round its neighbour.
export function netting(close){
  // Far wires are thinner than a pixel: bright ones would glitter, so they are dull.
  const w=new Work(),L=4.8,H=1.98,y0=.07,gap=close?.085:.24,t=close?.0035:.0055
  for(const x of close?[-4.75,-2.4,0,2.4,4.75]:[-4.75,-2.4,0,2.4,4.75]){
    w.tube(F.GALVANISED,[x,0,0],[x,2.12,0],.034,{n:close?10:5});w.turn(F.GALVANISED,[[.04,2.1],[.04,2.13],[.02,2.16],[0,2.165]],{at:[x,0,0],n:close?10:5})
    if(close){w.turn(F.CONCRETE,[[.14,0],[.13,.04],[0,.05]],{at:[x,0,0],n:8});for(const y of [.4,.95,1.5])w.turn(F.STEEL,[[.036,-.012],[.041,-.012],[.041,.012],[.036,.012]],{at:[x,y,0],n:10})}
  }
  w.tube(F.GALVANISED,[-L,2.06,0],[L,2.06,0],.021,{n:close?8:4})
  for(const y of [y0+.02,1.04])w.tube(close?F.STEEL:F.GREY,[-L,y,.012],[L,y,.012],.004,{n:3})
  for(const s of [-1,1])for(let x=-L-H;x<L;x+=gap){
    // One slanting wire, cut off at both ends of the fence.
    let a=[x,y0],b=[x+H-y0,H]
    if(a[0]<-L)a=[-L,y0+(-L-x)];if(b[0]>L)b=[L,y0+(L-x)]
    if(b[1]-a[1]<.02)continue
    const p=[s*a[0],a[1],s*t],q=[s*b[0],b[1],s*t]
    if(close)w.tube(F.GALVANISED,p,q,t,{n:3});else w.bar(F.GREY,flat(t*2,t*2),p,q)
  }
  // Three strands of barbed wire on arms that lean outwards.
  for(const x of [-4.75,-2.4,0,2.4,4.75])w.bar(F.GALVANISED,flat(.03,.03),[x,2.1,0],[x,2.42,.26],{caps:true})
  for(const k of close?[.3,.65,1]:[])for(let i=0;i<4;i++){
    const at=u=>[-4.75+u*2.375,2.1+.32*k-Math.sin((u%1)*Math.PI)*.03,.26*k]
    for(const [u,v] of [[i+.001,i+.5],[i+.5,i+.999]])w.tube(F.STEEL,at(u),at(v),.003,{n:3})
    if(close)for(let u=i+.04;u<i+1;u+=.055){const p=at(u);w.box(F.STEEL,p,[.004,.05,.004]);w.box(F.STEEL,p,[.004,.004,.05])}
  }
  return w.parts()
}
// A mast of one metre (it is stretched to its height), and the bar with four lamps.
export function mast(close){
  const w=new Work(),n=close?16:8
  w.turn(F.OWN,[[.17,0],[.1,1]],{n})
  return w.parts()
}
export function lamps(close){
  const w=new Work(),n=close?20:10
  w.bar(F.GALVANISED,channelU(.08,.14,.012),[-1.32,0,0],[1.32,0,0],{caps:true});w.turn(F.GALVANISED,[[.13,-.5],[.13,.09],[0,.09]],{n:close?14:8})
  for(const x of [-1,-.33,.33,1]){
    // A yoke, the housing with its cooling ribs, a rim round the glass. It looks down.
    for(const s of [-1,1])w.box(F.GALVANISED,[x+s*.262,.13,.2],[.012,.28,.05]);w.box(F.GALVANISED,[x,-.005,.16],[.53,.012,.07])
    const z=norm([0,-.34,1]),y=norm([0,1,.34]),q={y,z}
    w.box(F.OWN,add([x,.17,.2],z,.02),[.48,.4,.13],q);w.box(F.DARK_STEEL,add([x,.17,.2],z,.09),[.52,.44,.03],q);w.box(F.BLACK,add([x,.17,.2],z,-.1),[.2,.2,.14],q)
    for(let i=0;i<(close?9:4);i++)w.box(F.OWN,add([x-.2+i*(close?.05:.133),.17,.2],z,-.08),[.012,.36,.09],{...q,skip:'+z'})
    if(close){for(const u of [-.23,.23])for(const v of [-.19,.19])w.bolt(F.STEEL,add(add(add([x,.17,.2],z,.105),X,u),y,v),z,.012);for(const s of [-1,1])w.bolt(F.STEEL,[x+s*.268,.17,.2],[s,0,0],.03);w.pipe(F.BLACK,[add([x,.17,.2],z,-.16),[x,.02,.0],[x+.05,-.05,-.03]],.011,{n:5,bend:.08})}
  }
  return w.parts()
}
// The foot of a mast: its plate, a door for the fuses, a steel ladder beyond reach.
export function mastFoot(close){
  const w=new Work(),n=close?16:8
  w.plinth(F.CONCRETE,[0,0,0],[.9,.42,.9],.05);w.turn(F.GALVANISED,[[.32,.42],[.32,.45],[.17,.45]],{n:close?20:10})
  for(let i=0;i<4;i++){const a=(i+.5)*Math.PI/2;w.box(F.GALVANISED,polar(a,.23,.54),[.014,.2,.14],{x:polar(a+Math.PI/2,1),z:polar(a,1)});if(close){w.tube(F.STEEL,polar(a+.6,.26,.45),polar(a+.6,.26,.55),.016,{n:6});w.bolt(F.STEEL,polar(a+.6,.26,.45),Y,.032,.03)}}
  w.box(F.GREY,[0,1.15,.155],[.15,.46,.04]);if(close){w.box(F.GAP,[0,1.15,.1755],[.135,.445,.001]);w.box(F.GREY,[0,1.15,.177],[.128,.438,.004]);w.bolt(F.BRASS,[.045,1.15,.179],Z,.01);w.box(F.YELLOW,[0,1.3,.18],[.05,.05,.002])}
  w.pipe(F.BLACK,[[.0,1.0,-.15],[.0,.5,-.24],[.0,.4,-.5],[.0,0,-.52]],.028,{n:close?8:5,bend:.12})
  for(let y=2.6;y<7;y+=.36)for(const s of [-1,1])w.tube(F.GALVANISED,[s*.12,y+(s>0?.18:0),0],[s*.3,y+(s>0?.18:0),0],.011,{n:close?6:3,caps:s>0?'b':'b'})
  return w.parts()
}
