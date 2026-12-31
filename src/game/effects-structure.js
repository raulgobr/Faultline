import {UP,clamp,rand,vec} from './common.js'
import {FIRE,SMOKE,signed} from './effects-kinds.js'
import {dust} from './effects-dust.js'
import {onLand} from './world.js'
import {isTimber} from './timber.js'

// Steel and concrete structures that break, and what escapes from them: steam from a
// boiler, burning gas, coal dust, the water of a tower. See steelwork.js for `burst`.

// Seconds that it lasts, and seconds between two puffs.
const KINDS={steam:[7,.05],gas:[9,.045],dust:[3.2,.09],water:[3,.05]}
const MOST=10            // openings at a time
const FAR=260            // metres from which none of them is drawn
const at=vec(),flow=vec()

function broken(fx,p,size,dir,obj){
  if(obj?.brittle){
    // Boards fly off by themselves, see timber.js. There are no stones in them.
    if(!isTimber(obj))fx.spray('stone',p,6+size*5,size*.35,3+size*.8,dir)
    dust(fx,p,clamp(size,1.4,6.5),dir,.85)
  }else{
    fx.spray('spark',p,6+size*4,.25+size*.06,9+size,dir)
    if(size>2)dust(fx,p,clamp(size*.45,1,3),dir,.6)
  }
  if(obj?.burst&&KINDS[obj.burst])open(fx,p,size,dir,obj)
}
function open(fx,p,size,dir,obj){
  const vents=fx.vents??=[]
  if(vents.length>=MOST)vents.shift()
  const [life]=KINDS[obj.burst],out=dir&&dir.lengthSq()>.01?dir.clone().negate():UP.clone()
  // It comes out of the hole, on the side of the hit, and rises.
  vents.push({kind:obj.burst,p:p.clone(),dir:out.addScaledVector(UP,obj.burst==='water'?.1:.7).normalize(),size:clamp(size*.32,.6,2.4),life,age:0,next:0})
}
// Rust and grit trickle down where a structure works.
function groans(fx,p,size,dir){
  fx.spray('stone',p,3+size*1.5,size*.5,2.4,null)
  if(size>3)dust(fx,p,clamp(size*.35,.8,2.6),dir,.4)
}

// `size` of a puff is what it grows to, `swell` only says how fast it gets there.
const puffs={
  steam(fx,v,fade){
    flow.copy(v.dir).multiplyScalar(rand(9,15)*fade)
    flow.x+=signed()*1.6;flow.z+=signed()*1.6
    const s=fx.puff(at,flow,v.size*rand(3,5.2),rand(2.2,3.8),0xeef1f2,SMOKE,.78*fade,.5)
    if(s)s.swell=2.6
  },
  gas(fx,v,fade){
    flow.copy(v.dir).multiplyScalar(rand(11,16)*fade)
    flow.x+=signed();flow.z+=signed()
    fx.puff(at,flow,v.size*rand(1.7,2.8),rand(.4,.75),0xffa04a,FIRE,.9,rand(1.6,1.9),rand(1.4,2.2))
    if(Math.random()<.16){
      const s=fx.puff(at.addScaledVector(v.dir,4),flow.multiplyScalar(.4),v.size*rand(3,4.4),rand(2.4,4),0x35302c,SMOKE,.7,.6)
      if(s)s.swell=1.4
    }
  },
  dust(fx,v,fade){
    flow.set(signed()*4,rand(-1,2.5),signed()*4).addScaledVector(v.dir,3)
    fx.puff(at,flow,v.size*rand(3.6,6),rand(3,5.5),0x4a443e,SMOKE,.78*fade,.4)
  },
  water(fx,v,fade){
    flow.copy(v.dir).multiplyScalar(rand(3,6))
    fx.spray('water',at,14*fade,.6*v.size,7,v.dir)
    fx.puff(at,flow,v.size*rand(2,3.2),rand(.8,1.4),0xc7d6dc,SMOKE,.5*fade,-1)
  }
}
function step(fx,dt){
  const {vents}=fx
  if(!vents?.length)return
  let n=0
  for(const v of vents){
    v.age+=dt
    if(v.age>v.life)continue
    vents[n++]=v
    if((v.next-=dt)>0||v.p.distanceToSquared(fx.eye)>FAR*FAR)continue
    v.next=KINDS[v.kind][1]*(1.9-fx.quality*.45)
    at.copy(v.p)
    puffs[v.kind](fx,v,clamp((v.life-v.age)/v.life*1.6,.15,1))
    // Water that runs down lands under the hole.
    if(v.kind==='water'&&v.age>.4&&!v.landed&&onLand(v.p.x,v.p.z)){
      v.landed=true
      fx.splash(at.setY(fx.street(at)+.1),v.size*2.2)
    }
  }
  vents.length=n
}

// The shell of a tank flies apart. Its fire comes with petrolBlast.
const PLATES={colors:[0x4a4c4e,0x2c2d2e,0x7d8084],scale:1.6}
function ruptured(fx,p,radius){
  fx.spray('stone',p,12+radius*2,radius*.3,15+radius*.5,UP,PLATES)
  fx.spray('spark',p,30,radius*.25,19,UP)
}

export const structureEffects={cues:{steelBreak:broken,steelGroan:groans,tankRupture:ruptured},step}
