import {clamp,pick,quat,rand,vec,TAU,MAT} from './common.js'
import {FIRE,GLOW,SMOKE,signed} from './effects-kinds.js'
import {hue} from './effects-lights.js'
import {SHARD} from './effects-shards.js'
import {lighting} from './looks.js'
import {CELL} from './terrain.js'
import {WOOD} from './wildfire-land.js'
import {Columns} from './wildfire-smoke.js'
import {pour,trail} from './effects-tanker.js'

// How a forest fire looks. The columns that the whole city sees are in
// wildfire-smoke.js, the black ground in the material of the country. Here are the
// running front of flames, the burning crowns, sparks, ash that rains down, the
// embers of the night after, and the light on all of it.
const FLAMES=[45,170,330]   // in one picture, by detail
const COVER=[1.2,2.6,4.2]   // screens full of them
const LINE=[20,70,150]      // squares whose ground shines, which joins the flames to one line
const CLOSE=75,NEAR=190,MIDDLE=520,SIGHT=2300
const GLOWS=[30,90,170],GLOWING=150  // embers in one picture, metres from which they show
const PUFFS=[2,6,11]        // low smoke at the front, per second
const LOW=230
const BRIGHT=5              // plumes with a lamp of their own
const ASHES=[0,50,120],FLAKES=26     // flakes around the player, metres of the room they fall in
const FALLS=.75             // m/s
const PALE=[0x8d867c,0x9b948a,0x7c756c],DARK=[0x3d3732,0x4a433d,0x57504a]
const at=vec(),flow=vec(),size=vec(),state=quat(),turn=quat(),delta=vec()
const chance=n=>{const v=Math.sin(n*12.9898+4.1)*43758.5453;return v-Math.floor(v)}

const picture={ash:0,cover:0,near:new Float32Array(600),order:[]}

// One upright flame on its foot at p. The shader moves its tongues.
function flame(fx,p,wide,high,seed,time){
  p.y+=high*.47
  fx.alpha.add('billboard',p,size.set(wide,high,1),state.set((time*.13+seed)%1,seed,1.5,2),0xff872a,FIRE,0,.96)
}
// A whole square in flames, a low bed of many tongues that lies on its slope. The
// beds of neighbours overlap, so a front has no gaps.
function bed(fx,land,k,x,z,wide,high,seed,alpha){
  const {heights,wide:row}=land,here=heights[k]
  const east=((heights[k+1]??here)-(heights[k-1]??here))/(2*CELL),south=((heights[k+row]??here)-(heights[k-row]??here))/(2*CELL)
  fx.alpha.add('billboard',at.set(x,here-.2,z),size.set(wide/1.12,high/.56,1),state.set(clamp(east,-1.2,1.2),seed,1.5,3),0xff872a,FIRE,clamp(south,-1.2,1.2),alpha)
}
// Share of the screen that something covers, or -1 outside of the picture.
function share(camera,eye,x,y,z,wide,high){
  delta.set(x-eye.x,y-eye.y,z-eye.z)
  const depth=delta.dot(camera.forward),r=Math.max(wide,high)
  if(depth<-r||Math.abs(delta.dot(camera.right))>camera.tanX*Math.max(depth,0)+r||
    Math.abs(delta.dot(camera.up))>camera.tanY*Math.max(depth,0)+r)return -1
  const d=Math.max(depth,r*.6)
  return Math.min(1,wide*high/(4*camera.tanX*camera.tanY*d*d))
}
// How fresh a fire is on its square, 1 to FAINT. The front stands high for a third of
// its time. What burns behind it is low and lets one see the ground.
const FAINT=.18
const fresh=(front,n)=>clamp(1.5-1.9*front.age[n]/front.span[n],FAINT,1)
// The squares in flames from the nearest to the farthest. Close by each has
// several tongues, from far away one wide flame stands for the whole square.
function flames(fx,fire,camera,eye){
  const {front,land,arena}=fire,time=fx.time,list=picture.order
  list.length=0
  for(let n=0;n<front.count;n++){
    const k=front.k[n],d=(land.x(k)-eye.x)**2+(land.z(k)-eye.z)**2+(land.heights[k]-eye.y)**2
    if(d<SIGHT*SIGHT&&front.power[n]>.08){picture.near[n]=d;list.push(n)}
  }
  list.sort((a,b)=>picture.near[a]-picture.near[b])
  let left=FLAMES[fx.quality]
  picture.cover=COVER[fx.quality]
  for(let i=0;i<list.length&&left>0&&picture.cover>0;i++){
    const n=list[i],k=front.k[n],d=Math.sqrt(picture.near[n]),x=land.x(k),z=land.z(k),y=land.heights[k]
    const young=fresh(front,n),power=front.power[n]*(.3+.7*young),high=front.high[n],kind=land.kind(k)
    if(share(camera,eye,x,y+high*.5,z,CELL*1.4,high+CELL)<0)continue
    // Far away every second or third one is left out and the others grow.
    const crowd=list.length-i>left?Math.ceil((list.length-i)/left):1
    if(crowd>1&&k%crowd)continue
    if(d>NEAR){
      left-=farLine(fx,land,x,z,k,high*power,front.crown[n]&&young>.5,crowd,d,time,young)
      picture.cover-=Math.max(0,share(camera,eye,x,y+2,z,17*crowd,5))*.5
      if(d<MIDDLE&&arena.forest?.near)left-=torches(fx,fire,camera,eye,x,z,power,1)
      continue
    }
    bed(fx,land,k,x,z,CELL*1.5,Math.max(.9,Math.min(high,kind===WOOD?4.6:3.4)*power),chance(k),.28+.42*young)
    picture.cover-=Math.max(0,share(camera,eye,x,y+2,z,CELL*1.5,4))*.5
    left--
    const tongues=Math.ceil((d<CLOSE?kind===WOOD?6:5:3)*young)
    for(let t=0;t<tongues;t++){
      const seed=chance(k*7+t),other=chance(k*13+t*5),beat=1+.14*Math.sin(time*(3.1+seed*3)+seed*40)+.07*Math.sin(time*11+seed*90)
      // One or two crowns stand high above the burning floor of the wood.
      const crown=front.crown[n]&&young>.5&&t<1+(k&1),floor=Math.min(high,kind===WOOD?4.8:3.8)
      const tall=Math.max(.7,(crown?high*(.72+.5*other):floor*(.45+.8*other*other))*power*beat)
      // As wide as it is high at most, or it lies on the ground like a cushion.
      const wide=crown?Math.min(tall,3.6+3*seed):Math.min(tall*1.05,(2+1.9*seed)*(d<CLOSE?1:1.5))
      at.set(x+(seed-.5)*CELL*1.1,y,z+(other-.5)*CELL*1.1)
      at.y=land.heightAt(at.x,at.z)
      const part=share(camera,eye,at.x,at.y+tall*.5,at.z,wide,tall)
      if(part<0)continue
      picture.cover-=part*.5
      flame(fx,at,wide,tall,seed,time)
      left--
    }
    if(d<NEAR&&arena.forest?.near)left-=torches(fx,fire,camera,eye,x,z,power,3)
  }
}
// From afar a front is one low line without a gap, and here and there a tree goes up
// high above it.
function farLine(fx,land,x,z,k,high,crown,crowd,d,time,young){
  const grow=1+.55*(crowd-1)+.5*Math.min(1,d/1300),seed=chance(k*7),other=chance(k*3)
  bed(fx,land,k,x,z,CELL*1.6*grow,Math.max(1.2,Math.min(high,4.4+2*other))*grow,chance(k),.3+.5*young)
  if(!crown||chance(k*31)>.3)return 1
  flame(fx,at.set(x+(other-.5)*7,land.heightAt(x,z),z+(seed-.5)*7),(3.4+2.6*seed)*grow,high*(.85+.6*other)*(1+.12*Math.sin(time*(2.6+seed)+other*9)),other,time)
  return 2
}
// The ground under the flames shines.
function line(fx,fire,camera,eye,night){
  const {front,land}=fire,list=picture.order,most=Math.min(list.length,LINE[fx.quality]),step=Math.max(1,Math.floor(list.length/most))
  for(let i=0;i<list.length;i+=step){
    const n=list[i],k=front.k[n]
    if(n>=front.count||share(camera,eye,land.x(k),land.heights[k],land.z(k),CELL,CELL)<0)continue
    // From close by the flames themselves are enough.
    const r=11*(1+.25*(step-1)),far=clamp((Math.sqrt(picture.near[n])-60)/340,.12,1)
    fx.glow.add('billboard',at.set(land.x(k),land.heights[k]+2.4,land.z(k)),size.set(r*2,r,1),state.set(0,.5,1,1),
      0xff7a2e,GLOW,0,(.09+.25*night)*far*front.power[n]*fresh(front,n)*(1+.15*Math.sin(fx.time*9+k)))
  }
}
// Trees that stand in it burn from their foot to above the top.
function torches(fx,fire,camera,eye,x,z,power,most){
  const {forest}=fire.arena,{trees}=forest
  let count=0
  forest.near(x,z,CELL*.6,i=>{
    if(count>=most||!trees||trees.state[i]>1)return
    const seed=chance(i),size=trees.size?.[i]>3?trees.size[i]:14,wide=size*(.3+.12*seed),tall=size*(.95+.4*seed)*(.35+.65*power)
    const part=share(camera,eye,trees.x[i],trees.y[i]+size*.12+tall*.5,trees.z[i],wide,tall)
    if(part<0)return
    picture.cover-=part*.5
    flame(fx,at.set(trees.x[i],trees.y[i]+size*.12,trees.z[i]),wide,tall,seed,fx.time)
    count++
  })
  return count
}
// What glows on the black ground, for minutes. It breathes with the wind.
function embers(fx,fire,camera,eye){
  const {front,land}=fire,time=fx.time
  let left=GLOWS[fx.quality]
  for(let i=0;i<front.glowing&&left>0;i++){
    const k=front.ember[i],x=land.x(k),z=land.z(k),d=(x-eye.x)**2+(z-eye.z)**2
    if(d>GLOWING*GLOWING||share(camera,eye,x,land.heights[k],z,CELL,CELL)<0)continue
    const spots=d<45*45?5:d<90*90?3:1,heat=Math.min(1,front.left[i]/60)
    for(let t=0;t<spots&&left>0;t++){
      const seed=chance(k*3+t),other=chance(k*5+t*11),breath=.55+.45*Math.sin(time*(.7+seed)+other*40)
      at.set(x+(seed-.5)*CELL,0,z+(other-.5)*CELL)
      at.y=land.heightAt(at.x,at.z)+.12
      const r=(.35+.9*other*other)*(spots===1?2.2:1)
      fx.glow.add('billboard',at,size.set(r,r*.6,1),state.set(0,seed,1,1),0xff5312,GLOW,0,heat*breath*.85)
      left--
    }
  }
}
// Burning twigs on their way ahead of the front, see spark() of wildfire.js.
function brands(fx,fire,eye){
  for(const b of fire.brands){
    const t=b.age/b.time
    at.lerpVectors(b.from,b.to,t).y+=Math.sin(t*Math.PI)*(9+b.time*2)
    const d=at.distanceTo(eye),r=.5+d*.004
    if(d>700)continue
    fx.glow.add('billboard',at,size.set(r,r,1),state.set(0,.5,1,1),0xff8b32,GLOW,0,.95*(.7+.3*Math.sin(fx.time*23+b.time*9)))
  }
}
// The light of the fire on the wood, the smoke and the faces around it.
function shine(fx,fire,eye,night){
  const {front,land,plumes}=fire,time=fx.time
  for(let i=0;i<Math.min(BRIGHT,plumes.list.length);i++){
    const b=plumes.list[i],beat=1+.1*Math.sin(time*7+i*2)+.06*Math.sin(time*17+i)
    fx.lit.add(at.copy(b.p).setY(b.p.y+4+b.tall*.7),(70+95*Math.sqrt(b.strength))*(.6+.4*Math.min(1,b.tall/12))*beat,hue.FLAME)
  }
  // The squares right beside the player have lamps of their own.
  const list=picture.order
  for(let i=0,lamps=0;i<list.length&&lamps<4;i+=2){
    const n=list[i]
    if(n>=front.count||picture.near[n]>90*90)break
    const k=front.k[n]
    fx.lit.add(at.set(land.x(k),land.heights[k]+2+front.high[n]*.3,land.z(k)),(18+5*front.high[n])*front.power[n]*(1+.16*Math.sin(time*11+k)),hue.FLAME)
    lamps++
  }
  if(night<=0)return
  // Red clouds over the hills: whoever is far away sees the light in the smoke.
  for(let i=0;i<Math.min(3,plumes.list.length);i++){
    const b=plumes.list[i],d=Math.hypot(b.p.x-eye.x,b.p.z-eye.z),show=clamp((d-260)/400,0,1)*Math.min(1,b.strength/30)*night
    if(show<.02)continue
    fx.glow.add('billboard',at.copy(b.p).setY(b.p.y+110),size.set(700,460,1),state.set(0,.5,1,1),0xff8c4c,GLOW,0,.05*show*(1+.12*Math.sin(time*3.1+i)))
  }
}
// Ash comes down like snow: flakes in a room that goes along with the player.
// Each one is only worked out from the time, so there is nothing to simulate.
function ashes(fx,fire,eye){
  const count=Math.floor(ASHES[fx.quality]*picture.ash)
  if(!count)return
  const {wind}=fire.front,time=fx.time,wrap=(v,c)=>c+(((v-c)%FLAKES+FLAKES*1.5)%FLAKES)-FLAKES*.5
  for(let i=0;i<count;i++){
    const a=chance(i*3+1),b=chance(i*7+2),c=chance(i*11+3),sway=Math.sin(time*(.8+a)+b*30)*.5
    at.set(wrap(a*FLAKES+wind.x*.5*time+sway,eye.x),wrap(b*FLAKES-FALLS*(.7+.6*c)*time,eye.y+2),wrap(c*FLAKES+wind.z*.5*time-sway,eye.z))
    const r=.012+.03*a*b
    turn.setFromAxisAngle(flow.set(a-.5,b-.5,c-.5).normalize(),time*(1+2*c)+i)
    fx.opaque.add('box',at,size.set(r,r*.12,r*.8),turn,c<.25?0x2e2b28:c<.6?0x8b8782:0xbdb8b0,MAT.PLAIN)
  }
}

function step(fx,dt,arena){
  const fire=arena.wildfire
  if(!fire)return
  const columns=fire.columns??=new Columns(),wind=arena.weather?.wind??fire.front.wind,{plumes,front}=fire
  if(fire.watch.air.busy)trail(fx,dt,fire,wind)
  if(!fire.active&&!columns.list.length)return
  columns.step(dt,fire,wind,fx.software?0:fx.quality)
  settle(fire,fx,dt,wind)
  if(!front.count&&!front.glowing)return
  const near=plumes.nearest(fx.eye,LOW+80)
  if(near&&front.count)atFront(fx,dt,fire,wind)
  if(front.glowing&&Math.random()<dt*(1+2*fx.quality))wisp(fx,fire,wind)
}
// How much ash falls here: under the smoke, down the wind of the nearest fire.
function settle(fire,fx,dt,wind){
  let ash=0
  for(const b of fire.plumes.list){
    const x=fx.eye.x-b.p.x,z=fx.eye.z-b.p.z,d=Math.hypot(x,z),speed=Math.hypot(wind.x,wind.z)||1
    const along=d<1?1:(x*wind.x+z*wind.z)/(d*speed)
    ash=Math.max(ash,Math.min(1,b.strength/14)*clamp(1-(d-b.wide)/(240+260*Math.max(0,along)),0,1)*(.45+.55*Math.max(0,along)))
  }
  picture.ash+=(Math.min(1,ash*1.4)-picture.ash)*Math.min(1,dt*.7)
}
// Smoke that rolls over the ground, tongues that tear off, and sparks.
function atFront(fx,dt,fire,wind){
  const {front,land}=fire
  for(let tries=0;tries<2;tries++){
    const n=Math.floor(Math.random()*front.count),k=front.k[n],x=land.x(k),z=land.z(k),d=Math.hypot(x-fx.eye.x,z-fx.eye.z)
    if(d>LOW||front.power[n]<.15)continue
    const kind=land.kind(k),high=front.high[n]*front.power[n],few=Math.min(1,front.count/12)
    at.set(x+signed()*4,land.heights[k]+high*rand(.35,.8)+.6,z+signed()*4)
    if(Math.random()<dt*PUFFS[fx.quality]*few){
      const big=kind===WOOD?rand(6,11):rand(4,7)
      flow.set(wind.x*rand(.6,1.2)+signed(),rand(2.6,5.4),wind.z*rand(.6,1.2)+signed())
      fx.puff(at,flow,big,rand(5,9),pick(kind===WOOD?DARK:PALE),SMOKE,kind===WOOD?.5:.34,kind===WOOD?rand(.1,.3):.05,rand(1.6,2.6))
    }
    if(Math.random()<dt*7*few*(1+fx.quality)/3){
      flow.set(wind.x*.9+signed(),rand(5,9),wind.z*.9+signed())
      fx.puff(at,flow,rand(1.6,3.2)*(front.crown[n]?1.7:1),rand(.5,.95),0xff872a,FIRE,.8,rand(1.5,1.9),rand(1.4,2.1))
    }
    if(fx.software||!(Math.random()<dt*(front.crown[n]?26:9)*few))continue
    at.y=land.heights[k]+high*rand(.6,1.1)
    fx.shards.burst(SHARD.EMBER,at,1+Math.round(Math.random()*(1+fx.quality)*(front.crown[n]?2:1)),
      {spread:3.4,speed:4.2,up:2.1,size:[.018,.06],life:[2.5,8],colors:[0xffa137,0xff7a1c,0xffc066],time:fx.time,drift:flow.set(wind.x*1.3,1.5,wind.z*1.3)})
  }
}
// Thin smoke from the black ground, long after the flames have gone on.
function wisp(fx,fire,wind){
  const {front,land}=fire
  for(let tries=0;tries<4;tries++){
    const k=front.ember[Math.floor(Math.random()*front.glowing)],x=land.x(k),z=land.z(k)
    if((x-fx.eye.x)**2+(z-fx.eye.z)**2>170*170)continue
    at.set(x+signed()*5,0,z+signed()*5)
    at.y=land.heightAt(at.x,at.z)+.5
    const s=fx.puff(at,flow.set(wind.x*.3,rand(.8,1.6),wind.z*.3),rand(2.2,4.4),rand(5,9),pick(PALE),SMOKE,.3,.02)
    if(s)s.swell=.8
    return
  }
}

function draw(fx,arena,view,camera){
  const fire=arena.wildfire
  picture.order.length=0
  if(!fire?.active)return
  const night=lighting(view.look).night
  if(!fx.software){
    flames(fx,fire,camera,view.eye)
    line(fx,fire,camera,view.eye,night)
    if(fire.brands.length)brands(fx,fire,view.eye)
  }
  if(fire.glowing&&!fx.software)embers(fx,fire,camera,view.eye)
  if(fire.burning)shine(fx,fire,view.eye,night)
  if(picture.ash>.02&&!fx.software)ashes(fx,fire,view.eye)
}
// Far smoke belongs behind every cloud that is nearer.
function behind(fx,arena,view,camera){
  const columns=arena.wildfire?.columns
  if(columns?.list.length)columns.draw(fx,view,camera,lighting(view.look).night)
  if(arena.wildfire?.watch.air.busy)pour(fx,arena.wildfire,view,camera)
}

const cues={
  // A crown goes up like a torch.
  treeBurn(fx,p,high){
    if(p.distanceToSquared(fx.eye)>260*260)return
    fx.flash(at.copy(p).setY(p.y+high*.5),26,.5)
    if(p.distanceToSquared(fx.eye)<130*130)for(let i=0;i<1+fx.quality;i++){
      flow.set(signed()*3,rand(6,12),signed()*3)
      fx.puff(at.set(p.x+signed()*3,p.y+high*rand(.2,.7),p.z+signed()*3),flow,rand(5,8),rand(2.4,4.6),pick(DARK),SMOKE,.5,rand(.5,1),rand(2.4,3.4))
    }
    if(!fx.software)fx.shards.burst(SHARD.EMBER,at.copy(p).setY(p.y+high*.6),8+fx.quality*10,
      {spread:3,speed:7,up:1.4,size:[.02,.07],life:[2.5,7],colors:[0xffa137,0xff7a1c],time:fx.time})
  }
}
export const wildfireEffects={cues,step,draw,behind}
