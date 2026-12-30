import {limit,finite,random} from './audio-space.js'
import {LOW,MID,rand,white,pole,ring,burst,hiss,hum,shock,wander,finish} from './audio-paint.js'
import {floorPlan} from './floor-plan.js'

// Inside a building: the sound of the rooms, steps on stone, carpet and
// stairs, and the sliding doors at the entrance.

const step=(t,rate)=>Math.floor(t*rate)
export const interiors={
  // A hard sole on stone: the heel, then the ball of the foot, and grit.
  stepStone:{count:6,seconds:.24,rate:MID,paint(out,rate){
    const foot=(t,level,hz)=>{
      const at=step(t,rate)
      burst(out,at,rate,6200,.0016,level*.7)
      ring(out,at,rate,hz*rand(.94,1.06),.0045,level*.55)
      ring(out,at,rate,hz*2.3*rand(.94,1.06),.0025,level*.3)
      burst(out,at,rate,460,.011,level*.6)
      ring(out,at,rate,rand(105,140),.014,level*.5)
    }
    foot(0,1,rand(980,1350))
    foot(rand(.055,.085),rand(.3,.5),rand(1300,1750))
    hiss(out,step(.03,rate),step(.12,rate),rate,1900,5200,.16,u=>Math.exp(-(((u-.33)/.23)**2)))
    finish(out,rate)
  }},
  // Carpet takes the click. What is left is weight and brushing.
  stepSoft:{count:4,seconds:.26,rate:MID,paint(out,rate){
    ring(out,0,rate,rand(74,92),.02,.8)
    burst(out,0,rate,300,.016,.9)
    burst(out,step(rand(.06,.09),rate),rate,360,.014,.4)
    hiss(out,0,out.length,rate,420,1700,.34,u=>Math.exp(-u*14)+.7*Math.exp(-(((u-.35)/.135)**2)))
    finish(out,rate)
  }},
  // Two heavy panes on rollers. A small motor starts, pulls them along their
  // rail and brakes before the end.
  glassDoor:{count:2,seconds:.95,rate:LOW,late:true,paint(out,rate){
    const run=.72,n=step(run,rate),rough=wander(38,rate),pace=u=>limit(u/.2,0,1)*limit((1.04-u)/.3,0,1)
    hum(out,0,n,rate,u=>205+225*pace(u),u=>.055*pace(u),[[1,1],[1.5,.35],[3.02,.4],[6.01,.2]])
    hiss(out,0,n,rate,420,2600,1,u=>pace(u)*(.2+.09*rough(32)))
    hiss(out,0,n,rate,20,190,.7,pace)
    // The rollers cross the joints of the rail.
    for(let t=.05;t<run;t+=rand(.075,.13)){
      const at=step(t,rate),level=pace(t/run)
      burst(out,at,rate,1500,.0035,.16*level)
      ring(out,at,rate,rand(300,380),.01,.12*level)
    }
    // The latch lets go, and rubber meets rubber.
    ring(out,0,rate,1850,.004,.2);burst(out,0,rate,3400,.002,.3)
    ring(out,n,rate,88,.028,.42);burst(out,n,rate,420,.016,.4)
    ring(out,n,rate,rand(520,600),.014,.09)
    finish(out,rate,.95,.03)
  }}
}

// The reply of rooms and corridors: dense at once and short. Both ears get
// their own reflections. Seconds until it has fallen by sixty decibels.
export const ROOM=.75
export function room(left,right,rate){
  const block=64,fall=Math.exp(-6.9*block/rate/ROOM)
  for(const [side,out] of [left,right].entries()){
    let a=0,b=0,c=0,level=1
    for(let at=0;at<out.length;at+=block,level*=fall){
      // Every reflection takes some of the highs, and there are more of them.
      const t=at/rate,k=pole(900+6800*Math.exp(-t/.13),rate),dense=.12+t*14,amp=level*Math.min(1,.2+t/.002)/Math.sqrt(k/(2-k))
      for(let i=at,end=Math.min(out.length,at+block);i<end;i++){
        const x=white()
        a+=((x<dense&&x>-dense?x:0)-a)*k;b+=(a-b)*k;c+=(b-c)*.02
        out[i]=(b-c)*amp
      }
    }
    // Walls and ceiling answer one by one before the rest closes in.
    for(const [t,part] of [[.0061,.9],[.0098,-.8],[.0143,.7],[.0192,-.55],[.0271,.45]])shock(out,step(t*(side?1.13:1),rate),rate,.0004,part*3)
  }
}

const indoors={at:'ear',sources:1,fade:.06,send:.55}
export const doors={
  // `size` is the weight of the step, 1 for a walk.
  stepStone:{...indoors,gate:.12,most:2,loud:size=>.1*size,play(s){s.take('stepStone',{level:.15*s.size,rate:random(.93,1.07)})}},
  stepStair:{...indoors,gate:.12,most:2,send:1.1,loud:size=>.1*size,play(s){s.take('stepStone',{level:.16*s.size,rate:random(.82,.94)})}},
  stepSoft:{...indoors,gate:.12,most:2,send:.2,loud:size=>.08*size,play(s){s.take('stepSoft',{level:.13*s.size,rate:random(.92,1.08)})}},
  // `size` is 1 when it opens and less when it closes, which takes longer.
  glassDoor:{gate:.3,sources:1,most:3,fade:.3,send:.35,loud:()=>.24,play(s){s.take('glassDoor',{level:.34,rate:s.size<1?.74:random(1.1,1.18)})}}
}

// Rooms with a carpet. Everywhere else the floor is stone, tiles or concrete.
const CARPET={office:true,meeting:true,flat:true,corridor:true}
// What a room is used for, or null between two of them. The well of the stairs
// is no room of any storey.
export function use({tower,floor},x,z){
  const plan=floorPlan(tower),{core}=plan
  if(core&&Math.abs(x-core.x)<=core.w*.5&&Math.abs(z-core.z)<=core.d*.5)return 'stairs'
  for(const r of plan.rooms(floor))if(x>=r.x0&&x<=r.x1&&z>=r.z0&&z<=r.z1)return r.use
  return null
}
// How much of a sound the surfaces around the listener give back.
export function hardness(inside,p){
  const what=use(inside,p.x,p.z)
  return what==='stairs'?1.4:CARPET[what]?.34:what==='lobby'?1.1:.8
}
export const surface=(inside,p)=>{
  const what=use(inside,p.x,p.z)
  return what==='stairs'?'stepStair':CARPET[what]?'stepSoft':'stepStone'
}

// Puts one foot in front of the other. People take longer steps when they are
// fast, and more of them.
export class Steps{
  constructor(){this.reset()}
  reset(){this.phase=.7;this.time=null}
  step(ear,arena,player,t){
    const dt=limit(t-(this.time??t),0,.25)
    this.time=t
    const v=player?.velocity
    if(!arena?.inside?.tower||!v||player.craft||player.vanished||player.flying||!player.grounded){this.phase=.7;return}
    const pace=Math.hypot(finite(v.x),finite(v.z))
    if(pace<.5){this.phase=.7;return}
    this.phase+=dt*Math.min(4.7,1.35+.33*pace)
    if(this.phase<1)return
    this.phase%=1
    ear.play(surface(arena.inside,player.eye),null,limit(.55+.075*pace,.6,1.5)*random(.82,1.1))
  }
}
