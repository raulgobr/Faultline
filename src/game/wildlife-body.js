import {GAITS,MEASURES,gaitOf,strideOf} from './wildlife-pose.js'
import {blocked,wrap,yawOf} from './wildlife-land.js'
import {shove} from './wildlife-duel.js'

// How one animal carries itself: it turns, walks and runs over the ground, keeps
// clear of trunks and of the others, and moves its head, ears and tail. What it
// wants is set by wildlife-mind.js: `want` metres per second, `aim` a heading,
// `mood` one of the lines below.
//   mood      head down  alert  lying, each from 0 to 1
const MOODS={graze:[1,0,0],look:[0,1,0],go:[0,.25,0],rest:[0,.35,1],doze:[.35,0,1],drink:[1,0,0],run:[0,.2,0],sniff:[.55,.0,0],howl:[0,1,0],roar:[0,.55,0],spar:[.62,0,0],rise:[0,.1,0]}
// How far the head is thrown back, or bent so that the antlers point ahead.
const NOD={howl:1.05,roar:.62,spar:-.58}
const ROOTS=new Set(['boar','bear'])
const toward=(a,b,step)=>a<b?Math.min(b,a+step):Math.max(b,a-step)
const clamp=(v,a,b)=>v<a?a:v>b?b:v
const THICK=[.36,.42,.24,.34,.16,.13,.48,.27]     // half the width that needs to pass, by kind

export class Bodies{
  constructor(arena,land,rng){
    Object.assign(this,{arena,land,rng,time:0,turn:0})
    // The trunk that stands most in the way of the one that is asking.
    this.ask={x:0,z:0,dx:0,dz:0,wide:0,far:0,fast:0,push:0,px:0,pz:0,log:false}
    this.each=i=>this.trunk(i)
    this.lying=o=>this.stone(o)
  }
  trunk(i){
    const {forest}=this.arena,{x,z,state}=forest.trees,q=this.ask
    if(state[i]>=4)return
    const dx=x[i]-q.x,dz=z[i]-q.z
    if(state[i]===3){if(dx*dx+dz*dz<16)q.log=true;return}
    this.avoid(dx,dz,(forest.trunkOf?.(i)??.3)+q.wide)
  }
  // Something round with this radius, seen from the one that is asking.
  avoid(dx,dz,r){
    const q=this.ask,d2=dx*dx+dz*dz
    if(d2<r*r){
      const d=Math.sqrt(d2)||.01
      q.px-=dx/d*(r-d);q.pz-=dz/d*(r-d)
    }
    const along=dx*q.dx+dz*q.dz
    if(along<=0||along>q.far)return
    const side=dx*q.dz-dz*q.dx
    if(Math.abs(side)<r+.35)q.push+=(side>=0?-1:1)*(1-along/q.far)*(1.2-Math.abs(side)/(r+.35))
  }
  // Boulders, bales and fallen trunks of country-cover-solid.js. A trunk lies
  // across the way: in flight they leap it, at a walk they go around its nearer end.
  stone(o){
    const q=this.ask,cx=o.p.x-q.x,cz=o.p.z-q.z
    if(o.kind!=='log')return this.avoid(cx,cz,o.wide*.7+q.wide)
    const {x,y,z,w}=o.q,ux=1-2*(y*y+z*z),uz=2*(x*z-w*y),across=q.dx*uz-q.dz*ux
    if(Math.abs(across)<.1)return
    const ahead=(cx*uz-cz*ux)/across,along=(cx*q.dz-cz*q.dx)/across,half=o.s.x*.5+q.wide
    if(ahead<-.2||ahead>q.far||Math.abs(along)>half)return
    if(q.fast){if(ahead<q.fast*.3+.4)q.log=true;return}
    const way=along<0?-1:1
    q.push+=((ux*q.dz-uz*q.dx)*way>=0?1:-1)*(1.15-ahead/q.far)
  }
  step(a,g,dt){
    if(a.dead)return
    const m=MEASURES[a.kind],run=a.speed>m.trot*1.5
    if(a.duel){
      shove(a,this,m,dt)
      this.stand(a,m,dt);this.manner(a,m,dt)
      return
    }
    this.steer(a,g,m,dt)
    const off=wrap(a.aim-a.yaw),rate=run?2.3:a.speed>m.walk*1.6?2.0:1.35,can=a.lie>.3?0:1
    const turn=clamp(off*3,-rate,rate)*can
    a.yaw=wrap(a.yaw+turn*dt)
    a.bend=toward(a.bend,clamp(turn*.16,-.3,.3),dt*1.2)
    // It gets up before it goes, and brakes in curves that are too tight.
    const want=(a.lie>.15?0:a.want)*(Math.abs(off)>1.1&&!run?.35:1)
    // In the air it only flies on.
    if(!a.hover)a.speed=toward(a.speed,want,dt*(want>a.speed?a.want>m.trot*1.5?7.5:1.7:want<.1&&a.speed<2?2.4:5.5))
    if(a.speed>.02)this.move(a,m,dt)
    a.shuffle=toward(a.shuffle,a.speed<.25&&Math.abs(turn)>.18?1:0,dt*4)
    if(a.shuffle>0&&a.speed<.25)a.phase+=dt*.85      // small steps on the spot
    this.stand(a,m,dt)
    this.manner(a,m,dt)
  }
  // Now and then it looks where it is going: trunks, water, cliffs, the others.
  steer(a,g,m,dt){
    if((a.tick=(a.tick+1)%6)&&!(a.speed>4&&a.tick%2))return
    if(a.want<.05&&a.speed<.05){a.push=0;return}
    const dx=-Math.sin(a.yaw),dz=-Math.cos(a.yaw),{land,ask:q,arena}=this,far=2.2+a.speed*.75
    let aim=a.goal
    // Room between each other.
    let sx=0,sz=0
    for(const b of g.members)if(b!==a&&!b.dead){
      const ox=a.x-b.x,oz=a.z-b.z,d2=ox*ox+oz*oz,room=g.nature.near*(a.speed>4?.8:1)
      if(d2<room*room&&d2>1e-4){const d=Math.sqrt(d2);sx+=ox/d*(1-d/room);sz+=oz/d*(1-d/room)}
    }
    if(sx||sz)aim=yawOf(-Math.sin(aim)+sx*.9,-Math.cos(aim)+sz*.9)
    if(blocked(land.cost(a.x+dx*far,a.z+dz*far,a.speed>4))){
      const left=land.cost(a.x-Math.sin(a.yaw+.8)*far,a.z-Math.cos(a.yaw+.8)*far,true),right=land.cost(a.x-Math.sin(a.yaw-.8)*far,a.z-Math.cos(a.yaw-.8)*far,true)
      aim=a.yaw+(left<right?1.2:right<left?-1.2:a.hand*2.4)
    }
    const {forest,cover}=arena
    if(forest?.near||cover?.stones){
      q.x=a.x;q.z=a.z;q.dx=dx;q.dz=dz;q.wide=THICK[a.kind]*a.size;q.far=far+1.5;q.fast=a.speed>4?a.speed:0;q.push=q.px=q.pz=0;q.log=false
      forest?.near?.(a.x,a.z,far+2,this.each)
      cover?.stones?.each(a.x,a.z,far+2,this.lying)
      if(q.push)aim=a.yaw+clamp(q.push,-1,1)*(a.speed>4?.75:1.1)+clamp(wrap(aim-a.yaw),-.2,.2)
      if((q.px||q.pz)&&!blocked(land.cost(a.x+q.px,a.z+q.pz,true))){a.x+=q.px;a.z+=q.pz}
      if(q.log&&a.speed>4)this.leap(a,m)
    }
    a.aim=aim
  }
  leap(a,m){if(a.hover<=0&&!a.vy)a.vy=2.6+m.leap*3.4}
  move(a,m,dt){
    const s=a.speed*dt,x=a.x-Math.sin(a.yaw)*s,z=a.z-Math.cos(a.yaw)*s
    a.phase+=s/(strideOf(m,a.speed)*a.size)
    // Water and cliffs are a wall for the feet, whatever the mind wants.
    if(blocked(this.land.cost(x,z,true))){
      if(!blocked(this.land.cost(a.x,a.z,true))){a.speed*=.8;a.goal=a.aim=a.yaw+a.hand*2.2;return}
    }
    a.x=x;a.z=z
  }
  // The body follows the slope, the legs do the rest.
  stand(a,m,dt){
    if(a.vy||a.hover>0){a.hover+=a.vy*dt;a.vy-=9.8*dt;if(a.hover<=0)a.hover=a.vy=0}
    if(a.speed<.02&&a.settled>0){a.settled--;return}
    a.settled=a.speed<.02?90:0
    const {height}=this.land,c=Math.cos(a.yaw),s=Math.sin(a.yaw),l=m.tall*.42*a.size,w=l*.5,k=a.speed<.02?1:Math.min(1,dt*9)
    const front=height(a.x-s*l,a.z-c*l),back=height(a.x+s*l,a.z+c*l),right=height(a.x+c*w,a.z-s*w),left=height(a.x-c*w,a.z+s*w)
    const y=(front+back+right+left)*.25
    a.y=Math.abs(y-a.y)>1.5?y:a.y+(y-a.y)*Math.min(1,dt*16)
    if(k===1)a.y=y
    // In a leap the nose goes up and comes down first, of a fox that dives on a mouse most.
    const arc=a.hover>0?a.vy*(a.mood==='dive'?.27:.045):0
    a.tilt+=(Math.atan2(front-back,2*l)*.88+arc-a.tilt)*(arc?Math.min(1,dt*12):k)
    a.lean+=(Math.atan2(right-left,2*w)*.42-a.lean)*k
  }
  manner(a,m,dt){
    const [down,alert,lie]=MOODS[a.mood]??MOODS.go,t=this.time+a.seed*50,{rng}=this
    a.down=toward(a.down,a.speed>m.walk*1.5?0:down,dt*(a.fear>0?2.6:.95))
    a.alert=toward(a.alert,alert,dt*(a.fear>0?3.5:1.1))
    a.lie=toward(a.lie,lie,dt*(a.fear>0?1.9:.42))
    a.breath+=dt*(1.5+a.speed*.55)
    // It looks at what worries it, as far as a neck can turn.
    const stare=a.fear>0||a.mood==='look'?clamp(wrap(yawOf(a.lookX-a.x,a.lookZ-a.z)-a.yaw),-1.45,1.45):0
    a.look+=(stare*(1-a.down)-a.look)*Math.min(1,dt*(a.fear>0?5:2))
    a.nod=toward(a.nod,NOD[a.mood]??0,dt*1.3)
    if(a.mood==='spar')a.look+=Math.sin(t*5.1)*dt*1.5
    a.rise=toward(a.rise,a.mood==='rise'&&a.speed<.1?1:0,dt*(a.fear>0?2.4:1.15))
    // Ears listen here and there, or lie back in flight.
    a.ears=toward(a.ears,a.speed>m.trot*1.5?1:0,dt*4)
    if(t>a.earAt){a.earAt=t+.5+rng()*(a.fear>0?1.2:4);a.earTo=rng()<.5?0:rng()*1.7;a.earFrom=rng()<.6?0:rng()*1.5}
    a.earL=toward(a.earL,a.fear>0?.1:a.earTo,dt*7);a.earR=toward(a.earR,a.fear>0?.1:a.earFrom,dt*7)
    if(t>a.wagAt){a.wagAt=t+1.5+rng()*7;a.wagging=.7}
    if(a.wagging>0)a.wagging-=dt
    a.wag=a.wagging>0?Math.sin(a.wagging*26)*.5*Math.min(1,a.wagging*3):a.wag*.9
    a.tail=toward(a.tail,a.speed>m.trot*1.5?m.cloven?1.1:m.name==='fox'?.55:.8:0,dt*3)
    a.chew=a.mood==='graze'&&a.down>.8||a.mood==='rest'?Math.max(0,Math.sin(t*(m.tall<.5?16:8)))*.13:a.mood==='howl'||a.mood==='roar'?toward(a.chew,.3,dt):toward(a.chew,0,dt)
    // Snouts plough through the leaves.
    if(a.mood==='graze'&&ROOTS.has(m.name)&&a.down>.7){a.look+=Math.sin(t*1.9)*dt*.9;a.nod+=Math.sin(t*5.3)*dt*.55}
    if(t>a.blinkAt)a.blinkAt=t+1.6+rng()*5
    const shut=a.blinkAt-t<.16?1:0
    a.blink=toward(a.blink,a.mood==='doze'?.75:shut,dt*12)
  }
}
export const gallops=a=>{const g=gaitOf(MEASURES[a.kind],a.speed);return g===GAITS.gallop||g===GAITS.bound}
