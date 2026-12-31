import {vec} from './common.js'

// What is seen of the elevated railway beside its cars: sparks below locked
// wheels, dust and glass where cars come down, steel that tears.
const spot=vec(),back=vec()
const UP=vec(0,1,0)

const cues={
  // size 2 is an emergency stop, 1 the last metres to a platform.
  trainBrake(fx,p,size){
    if(size>1)fx.spray('spark',spot.copy(p).setY(p.y-1.8),16,.5,5,UP)
  },
  trainDerail(fx,p,size,dir){
    spot.copy(p).setY(p.y-1.7)
    fx.spray('spark',spot,34,1.7,12,UP)
    fx.dust(spot,Math.min(4,1.4+size*.35),UP,1)
    fx.flash(spot,2.4,.16)
  },
  trackBreak(fx,p,size){
    fx.spray('spark',p,26,size,9,UP)
    fx.spray('stone',p,12,size,6,UP)
    fx.dust(p,Math.min(5,size),UP,.9)
  },
  trainScrape(fx,p,speed,dir){
    back.copy(dir).multiplyScalar(-1/speed).setY(.35).normalize()
    fx.spray('spark',p,Math.min(12,2+speed*.7),.8,3+speed*.8,back)
    if(speed>6)fx.dust(p,Math.min(2.6,.5+speed*.14),UP,.5)
  }
}

// An emergency stop throws sparks from every bogie until the train stands.
const EVERY=.05,FAR=150**2
let due=0
function step(fx,dt,arena){
  const line=arena.train
  if(!line||(due-=dt)>0)return
  due=EVERY
  for(const rake of line.rakes){
    if(rake.brake<2||rake.v<2.5)continue
    for(const car of rake.cars){
      if(fx.eye&&fx.eye.distanceToSquared(car.p)>FAR)continue
      const end=fx.rng?.()<.5?-4.9:4.9
      spot.set(fx.rng?.()<.5?-.75:.75,-1.86,end).applyQuaternion(car.q).add(car.p)
      back.set(0,.3,1).applyQuaternion(car.q).normalize()
      fx.spray('spark',spot,3,.12,2+rake.v*.45,back)
    }
  }
}
export const trainEffects={cues,step}
