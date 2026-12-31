import {FINISH as F} from '../../src/game/finishes.js'
import {bar,block} from '../../src/game/automotive-mesh.js'
import {Bag,Field,dense,aim,knob,oblong,loft,wrap,merge,sweep,steps,mix} from './face-kit.mjs'
import {emblem,strokes} from './face-badge.mjs'
import {plateHolder,sensor,towLid} from './face-front.mjs'

// The tail below and between the lamps: plate with its lamps, badge and model
// name, reflectors, sensors, camera, diffuser and exhausts.
const places={
  saloon:{badge:.892,size:.034,name:[.652,.33,.032],reflector:[.66,.86,.4,.426],sensors:[[.27,.5],[.78,.5]],lid:[.5,.47],handle:F.CHROME},
  suv:{badge:.965,size:.042,name:[.715,.33,.036],reflector:[.72,.92,.5,.526],sensors:[[.27,.55],[.84,.565]],lid:[.52,.52],handle:F.GLOSS_BLACK},
  hatch:{badge:.88,size:.038,name:[.652,.33,.032],reflector:[.58,.76,.4,.426],sensors:[[.25,.48],[.7,.49]],lid:[.44,.455],handle:F.GLOSS_BLACK},
  van:{badge:1.03,size:.055,name:[.93,.28,.036],reflector:[.72,.9,.43,.46],sensors:[[.3,.44],[.62,.44]],lid:[.46,.44],handle:F.PLASTIC}
}
// A pipe with a rolled edge, dark and sooty inside.
function pipe(bag,x,y,z,r,{finish=F.CHROME,long=.2}={}){
  const put=(f,m)=>bag.put(f,m.moved(x,y,z))
  put(finish,knob([[r,-long],[r,-.006],[r*1.05,-.001],[r*1.03,.003],[r*.95,.0035],[r*.86,-.012]],20))
  put(F.DARK_STEEL,knob([[r*.86,-.012],[r*.85,-.075]],16))
  put(F.GAP,knob([[r*.85,-.075],[r*.84,-.14],[0,-.14]],12))
}
// The flat, wide outlet of the bigger car.
function duct(bag,x,y,z,w,h){
  const loop=(m,at,r=.018)=>oblong(w-m*2,h-m*2,r,4,x,y).reverse().map(([a,b])=>[a,b,z+at])
  bag.put(F.CHROME,loft([loop(0,-.16),loop(0,-.004),loop(-.0014,.001),loop(.0008,.0045),loop(.0045,.0035),loop(.0055,-.014)]))
  bag.put(F.DARK_STEEL,loft([loop(.0055,-.014),loop(.0065,-.08)]))
  bag.put(F.GAP,loft([loop(.0065,-.08),loop(.0065,-.13),loop(h*.499,-.13,.0001)]))
  bag.put(F.DARK_STEEL,merge(sweep([[x-w*.4,y,z-.05],[x+w*.4,y,z-.05]].map(p=>[...p,0,0,1,0,0,0,0]),bar(.006,.02))))
}
const exhausts={
  saloon(bag,z){for(const x of [.412,.492])pipe(bag,x,.285,z+(x-.412)*-.12,.0305)},
  suv(bag,z){duct(bag,.52,.325,z,.135,.062)},
  hatch(bag,z){pipe(bag,.42,.268,z,.036)},
  van(){}
}
// Fins in the lower edge of the bumper, and what sits between them.
function diffuser(f,bag,name){
  const [lo,hi]=[f.flat(.5,0)[1],f.flat(.5,1)[1]],xs=name==='van'?[]:name==='suv'?[-.32,-.16,0,.16,.32]:[-.24,-.12,0,.12,.24]
  bag.put(F.PLASTIC,f.rings(f.poly,[[.0005,-.006],[.0035,-.004],[.0035,.0005],[-.018,.004]]))
  // They end where the bumper curls under, or they would hang down like hooks.
  const low=mix(lo,hi,name==='suv'?.17:.34)
  for(const x of xs)bag.put(F.PLASTIC,sweep(steps(low,hi-.012,4).map(y=>f.on([x,y],-.02)),bar(.008,name==='suv'?.03:.021),{caps:true}))
  if(name==='suv')bag.put(F.ALUMINIUM,sweep(steps(-.36,.36,12).map(x=>f.on([x,mix(lo,hi,.24)],.0)),
    [[-.026,-.016,-1,0],[-.02,.0065,-.4,.9],[.02,.0065,.4,.9],[.026,-.016,1,0]],{caps:true}))
  if(name==='hatch'){
    // The rear fog lamp sits in the middle, as on small sporty cars.
    bag.put(F.GLOSS_BLACK,f.boss(oblong(.17,.062,.014,4,0,mix(lo,hi,.62)),-.02,.004,.003,0))
    bag.put(F.RED_LENS,f.boss(oblong(.15,.044,.01,4,0,mix(lo,hi,.62)),.002,.0075,.002,.003))
  }
}
// The strip above the plate holds the lamps that light it, the release for
// the boot and a small camera.
function handle(body,bag,f,finish){
  const y=body.spec.plates[1]+.0775+.019,path=steps(-.215,.215,10).map(x=>f.on([x,y],0))
  bag.put(finish,sweep(path,[[-.0125,-.004,-1,0],[-.0125,.007,-.8,.6],[-.004,.015,-.2,.98],[.009,.017,.5,.86],[.0125,.012,1,0],[.0125,-.004,1,0]],{caps:true}))
  for(const x of [-.085,.085]){
    const p=f.on([x,y-.0125],.006)
    bag.put(F.BLACK,aim(block([0,0,-.003],[.044,.016,.006],.001),p,[0,-1,.12],[0,0,1]))
    bag.put(F.LAMP,aim(block([0,0,.0004],[.034,.009,.002],.0004),p,[0,-1,.12],[0,0,1]))
  }
  const c=f.on([.165,y-.008],.0165)
  bag.put(F.BLACK,aim(knob([[.0115,-.012],[.0115,.001],[.009,.003]],12),c,[c[3],c[4]-.35,c[5]]))
  bag.put(F.WINDOW,aim(knob([[.009,.0025],[0,.0062]],12),c,[c[3],c[4]-.35,c[5]]))
}
export function rear(body,name){
  const {spec,skin}=body,at=places[name],whole=new Bag(),half=new Bag(),f=new Field(body,'plate',3)
  const y=spec.plates[1],z=skin.on(skin.length,y)[2]
  plateHolder(body,whole,y,1,{z:z-.012,foot:-.0215,m0:.013})
  if(name!=='van')handle(body,whole,f,at.handle)
  diffuser(new Field(body,'valance',3),whole,name)
  if(spec.exhaust!==false)exhausts[name](half,skin.point(skin.length,4)[2]-.022)
  // The badge of a van sits on its right-hand door, beside the gap.
  const spot=name==='van'?.4:0,p=f.on([spot,at.badge],.001)
  whole.add(emblem(name,at.size,false),m=>aim(m,p,[p[3],p[4],p[5]]))
  const [h,x0,size]=at.name
  for(const [side,n,seed] of [[1,name==='van'?6:5,2],[-1,4,3]]){
    const {bag,width}=strokes(n+2,size,seed),from=side>0?x0:-x0-width
    whole.add(bag,m=>wrap(m,(x,v)=>f.on([from+x,h+v],.0015)))
  }
  const [x1,x2,y1,y2]=at.reflector
  const long=d=>oblong(x2-x1+d,y2-y1+d,.008,3,(x1+x2)/2,(y1+y2)/2)
  half.put(F.GAP,f.rings(dense(long(.007),.035),[[.0004],[.0016,.001],[.0016,.004]]))
  half.put(F.RED_LENS,f.boss(dense(long(0),.035),-.001,.0042,.0016,.0008))
  for(const q of at.sensors)sensor(half,f.on(q))
  towLid(whole,f,at.lid)
  return {whole,half}
}
