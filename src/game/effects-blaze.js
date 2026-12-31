import {vec,quat,rand,pick,TAU} from './common.js'
import {FIRE,SOOT,GLASS,signed} from './effects-kinds.js'
import {lobe} from './effects-fire.js'
import {hue} from './effects-lights.js'
import {SHARD} from './effects-shards.js'
import {BURN,FEEBLE} from './blaze-fire.js'
import {windowOf} from './blaze-crews.js'

// Burning buildings. The glow of the rooms and the soot are in the facade
// shader. Here are the flames that lick out of the windows, the smoke, the
// sparks and the light that falls on the street. Close by every window has its
// flames. From far away a few large ones stand for all of them.
const CLOSE=75,NEAR=170,FAR=330,SIGHT=1100
const FLAMES=[26,80,150]     // in one picture, by detail
const PUFFS=[3,9,16]         // from the windows, per second, for the whole city
const COLUMN=[1.5,3,4.6]     // large clouds above the fire, per second
const WINDOW=.95             // metres above its floor where a flame starts
const at=vec(),flow=vec(),out=vec(),size=vec(),state=quat()
const chance=n=>{const v=Math.sin(n*12.9898)*43758.5453;return v-Math.floor(v)}
const burns=s=>s===BURN||s===FEEBLE

// A window that burns, drawn by lot. The upper ones have it more often: smoke
// and sparks come from the top of a fire.
function anyWindow(fire,tries=5){
  let best=-1
  for(let i=0;i<tries;i++){
    const n=fire.live[Math.floor(Math.random()*fire.count)]
    if(!burns(fire.stage[n])||n<=best)continue
    const tile=fire.tile(n)
    if(tile?.alive&&tile.wall)best=n
  }
  return best
}
// Away from the wall behind `at`, which windowOf() has put in front of it.
const outward=tile=>out.set(at.x-tile.p.x,0,at.z-tile.p.z).normalize()

// Black smoke that rolls out of a window and up along the wall.
function smoke(fx,fire){
  const n=anyWindow(fire)
  if(n<0)return
  const tile=fire.tile(n),feeble=fire.stage[n]===FEEBLE
  // Clouds thin out where they touch a wall, so they start clear of it.
  windowOf(fire.b,tile,at,feeble?1.4:2.5).y+=rand(1,3.4)
  outward(tile)
  flow.set(out.x*rand(1.6,3.8)+signed(),rand(4,8),out.z*rand(1.6,3.8)+signed())
  const s=lobe(fx,at,flow,feeble?rand(1.6,2.6):rand(4.4,7.4),feeble?rand(4,6):rand(7,12),.2,feeble?.1:rand(.1,.42),feeble?3:rand(6,9),pick(SOOT))
  s.swell=1.7
  s.opacity=feeble?.45:.8
}
// The column over the city. It starts where the fire burns highest, leans with
// the wind and takes in the smoke of all windows below.
function column(fx,arena,fire,heavy){
  const tile=fire.top<0?null:fire.tile(fire.top)
  if(!tile?.alive)return
  const wind=arena.weather?.wind,big=rand(7,11)+7*heavy
  windowOf(fire.b,tile,at,big*.42)
  outward(tile)
  const side=signed()*(3+7*heavy)
  at.set(at.x-out.z*side,at.y+rand(3,9),at.z+out.x*side)
  flow.set((wind?.x??0)*.5+out.x*2+signed()*1.5,rand(7,10),(wind?.z??0)*.5+out.z*2+signed()*1.5)
  const s=lobe(fx,at,flow,big,rand(16,24),.15,.1,rand(9,13)+4*heavy,pick(SOOT))
  s.swell=.8
  s.opacity=.55+.35*heavy
}
function sparks(fx,fire){
  const n=anyWindow(fire,2)
  if(n<0||fx.software)return
  windowOf(fire.b,fire.tile(n),at,.8).y+=1
  fx.shards.burst(SHARD.EMBER,at,1+Math.round(fx.quality*Math.random()*2),
    {spread:1.8,speed:3.4,up:1.9,size:[.012,.034],life:[2,6],colors:[0xffa137,0xff7a1c],time:fx.time})
}
// A tongue that tears off the flames in one window.
function lick(fx,fire){
  const n=anyWindow(fire,1)
  if(n<0)return
  const tile=fire.tile(n)
  windowOf(fire.b,tile,at,.7).y+=rand(1,2.4)
  outward(tile)
  flow.set(out.x*rand(.6,2)+signed()*.6,rand(5,8),out.z*rand(.6,2)+signed()*.6)
  fx.puff(at,flow,rand(1.3,2.3)*(fire.stage[n]===FEEBLE?.4:1),rand(.5,.9),0xff872a,FIRE,.8,rand(1.5,1.9),rand(1.5,2.3))
}
// What burns goes on burning while it falls.
function trail(fx,s,dt){
  s.flames=(s.flames??0)-dt
  if(s.flames>0||!s.velocity)return
  s.flames=.05+.05*(2-fx.quality)
  at.set(s.p.x+signed()*s.s.x*.5,s.p.y+signed()*s.s.y*.45,s.p.z+signed()*s.s.z*.5)
  flow.copy(s.velocity).multiplyScalar(.45)
  fx.puff(at,flow,rand(2.6,4.6),rand(.5,.9),0xff7a22,FIRE,.85,rand(1.1,1.5),1.2)
  if(Math.random()<.6)lobe(fx,at,flow,rand(4,6),rand(4,7),.3,.5,4,pick(SOOT)).swell=2
}

function step(fx,dt,arena){
  const fires=arena.blaze?.fires
  if(!fires?.length)return
  const share=dt/Math.max(1,fires.length*.6)
  for(let i=0;i<fires.length;i++){
    const fire=fires[i]
    for(let k=0;k<arena.falling.length;k++)if(arena.falling[k].tower===fire.b)trail(fx,arena.falling[k],dt)
    if(!fire.count)continue
    const distance=Math.sqrt(fire.eye.distanceToSquared(fx.eye))
    if(distance>SIGHT)continue
    const heavy=Math.min(1,fire.count/40)
    if(fire.count>3&&Math.random()<COLUMN[fx.quality]*share*(.35+.65*heavy))column(fx,arena,fire,heavy)
    if(distance>FAR)continue
    if(Math.random()<PUFFS[fx.quality]*share*(.18+.82*heavy))smoke(fx,fire)
    if(Math.random()<dt*(1.5+5*heavy))sparks(fx,fire)
    if(distance<NEAR&&Math.random()<dt*(2+12*heavy)*(1+fx.quality)/3)lick(fx,fire)
  }
}

// One upright flame. The shader moves its tongues.
function flame(fx,p,wide,height,seed,time){
  fx.alpha.add('billboard',p,size.set(wide,height,1),state.set((time*.13+seed)%1,seed,1.5,2),0xff872a,FIRE,0,.95)
}
// Two tongues in every window close by, one in those farther off, and one large
// one for every few windows of a distant fire.
function flames(fx,fire,eye,distance,most){
  const {b,N}=fire,time=fx.time,skip=distance<NEAR?1:distance<FAR?2:4,twice=distance<CLOSE
  const grow=1+(skip-1)*.42
  let drawn=0
  for(let k=0;k<fire.count&&drawn+1<most;k++){
    const n=fire.live[k],glow=fire.glow(n)
    if(glow<.2||!burns(fire.stage[n]))continue
    const f=n/N|0,tile=fire.tile(n)
    if(!tile?.alive||!tile.wall||skip>1&&(f+tile.i+tile.j)%skip)continue
    windowOf(b,tile,at,.35)
    outward(tile)
    // Whoever stands behind the house sees none of this wall.
    if((eye.x-at.x)*out.x+(eye.z-at.z)*out.z<-2)continue
    const seed=chance(n+b.index*7)
    for(let half=twice?-1:0;half<=(twice?1:0);half+=2){
      const own=half>0?chance(n*3+b.index):seed
      const beat=1+.13*Math.sin(time*(5+own*3)+own*40)+.08*Math.sin(time*15+own*90)
      const height=(4.2+3.6*own)*(.35+.65*glow)*beat*grow,wide=(twice?1.75:2.5)*(1+.45*seed)*(.6+.4*glow)*grow
      size.set(at.x-out.z*half*1.25,tile.p.y-2+WINDOW+height*.5,at.z+out.x*half*1.25)
      flame(fx,flow.copy(size),wide,height,own,time)
      drawn++
      if(!twice)break
    }
  }
  return drawn
}
// Two or three lamps in front of the walls stand for the light of all flames.
function shine(fx,fire){
  const {b}=fire,time=fx.time
  let lamps=0
  for(let k=0;k<fire.count&&lamps<3;k+=Math.max(1,Math.ceil(fire.count/7))){
    const n=fire.live[k],tile=fire.tile(n)
    if(!tile?.alive||!tile.wall||fire.stage[n]!==BURN)continue
    const beat=1+.13*Math.sin(time*9+k)+.09*Math.sin(time*23+n)
    windowOf(b,tile,at,3.2)
    fx.lit.add(at,(30+12*Math.sqrt(fire.count))*fire.glow(n)*beat,hue.FLAME)
    lamps++
  }
}
function draw(fx,arena,view){
  const fires=arena.blaze?.fires
  if(!fires?.length)return
  let left=fx.software?0:FLAMES[fx.quality]
  for(let i=0;i<fires.length;i++){
    const fire=fires[i]
    if(!fire.count||!fire.b)continue
    const distance=Math.sqrt(fire.eye.distanceToSquared(view.eye))
    if(distance>SIGHT)continue
    left-=flames(fx,fire,view.eye,distance,Math.min(left,distance<NEAR?120:34))
    shine(fx,fire)
  }
}

const cues={
  // The panes of a room burst, and the fire breathes out.
  blazeRoar(fx,p,r,dir){
    if(p.distanceToSquared(fx.eye)>240**2)return
    if(p.distanceToSquared(fx.eye)<110**2&&!fx.software)fx.shards.burst(SHARD.GLASS,p,10+fx.quality*14,
      {spread:1.6,speed:6.5,normal:dir,up:.1,size:[.03,.17],life:[2,5],colors:GLASS,time:fx.time,craters:fx.craters})
    for(let i=0;i<3+fx.quality*2;i++){
      flow.set(dir.x*rand(3,8)+signed()*1.6,rand(1.5,5),dir.z*rand(3,8)+signed()*1.6)
      lobe(fx,at.set(p.x+signed()*.9,p.y+rand(-.6,.9),p.z+signed()*.9),flow,rand(1.3,2.4),rand(1.6,3.2),rand(.3,.55),rand(1,1.2),rand(3,5),pick(SOOT),rand(0,.12)).swell=4
    }
    fx.flash(p,34,.35)
  },
  // A floor drops: sparks and smoke are pressed out on all sides.
  floorCave(fx,p,r,dir,b){
    if(!b||p.distanceToSquared(fx.eye)>330**2)return
    const count=5+fx.quality*4
    for(let i=0;i<count;i++){
      const a=TAU*(i+rand(0,.6))/count,x=Math.cos(a),z=Math.sin(a)
      const reach=Math.min(b.w*.5/Math.max(.01,Math.abs(x)),b.d*.5/Math.max(.01,Math.abs(z)))+.6
      flow.set(x*rand(4,9),rand(0,2.5),z*rand(4,9))
      lobe(fx,at.set(b.x+x*reach,p.y+rand(-1,1),b.z+z*reach),flow,rand(1.8,3.1),rand(4,7),rand(.1,.3),rand(.5,.9),rand(2,4),pick(SOOT)).swell=3
      if(!fx.software)fx.shards.burst(SHARD.EMBER,at,5+fx.quality*6,
        {spread:1.5,speed:9,normal:flow,up:.5,size:[.012,.04],life:[1.5,4.5],colors:[0xffa137,0xffc76a],time:fx.time})
    }
  }
}
// The storey goes. A moment later the building is on its way.
cues.steelBreak=(fx,p,r,dir,b)=>{if(b?.kind==='tower')cues.floorCave(fx,p,r,dir,b)}
export const blazeEffects={cues,step,draw}
