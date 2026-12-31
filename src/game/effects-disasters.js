import {MAT as M,TAU,quat,seeded,vec} from './common.js'
import {axisAt,radiusAt} from './tornado-wind.js'

// What a disaster looks like beside the things that it moves. The body of the
// tornado is drawn by src/render/twister.js, which reads `fx.funnel`. Here are
// the boards, sheets and branches that whirl round it: a function of time, so
// they need no bodies and leave nothing behind.
const PIECES=150
const TOP=62                       // metres up to which they climb
const KIND=8                       // numbers for each piece
const random=seeded(40127)
const pieces=new Float32Array(PIECES*KIND)
for(let i=0;i<pieces.length;i++)pieces[i]=random()
const colors=[0x5b4a3a,0x7d6a52,0x8d8a82,0x43464a,0x6b2f26,0x39482f,0xa09a8a,0x2c2f33]
const at=vec(),size=vec(),turn=quat(),spin=vec(),foot={p:vec(),lean:null,r:0,time:0,power:0,wet:0}

export const disasterEffects={
  cues:{},
  draw(fx,arena,view){
    const storm=arena.disasters?.run?.funnel
    fx.funnel=null
    if(!storm)return
    // Between two steps of the simulation the funnel has moved on a little.
    const late=((view.alpha??1)-1)/60
    foot.p.copy(storm.p).addScaledVector(storm.v,late)
    foot.time=storm.time+late
    foot.lean=storm.lean
    foot.r=storm.r
    foot.power=storm.power
    foot.wet=storm.wet
    fx.funnel=foot
    if(foot.power>.15&&foot.p.distanceToSquared(fx.eye)<700**2)whirl(fx)
  }
}

function whirl(fx){
  const {time,power,wet}=foot,count=Math.floor(PIECES*power*(.45+.275*fx.quality)*(1-.6*wet))
  for(let i=0;i<count;i++){
    const k=i*KIND,climb=(pieces[k]+time*(.045+.06*pieces[k+1]))%1,y=TOP*climb**1.4*(.35+.65*pieces[k+2])+.4
    axisAt(foot,y,at)
    const ring=radiusAt(foot,y)*(1.02+.75*pieces[k+3]*(1-.5*climb)),pace=(17+13*pieces[k+4])/ring
    const angle=pieces[k+5]*TAU-time*pace
    at.x+=Math.cos(angle)*ring
    at.z+=Math.sin(angle)*ring
    if(!fx.eye||at.distanceToSquared(fx.eye)<4)continue
    // They fade in and out by size where the climb begins and ends.
    const grow=Math.min(1,climb*9,(1-climb)*7),wide=(.14+.62*pieces[k+6]**3)*grow
    size.set(wide*(1+1.6*pieces[k+7]),.03+.05*pieces[k+1],wide)
    spin.set(pieces[k+2]-.5,pieces[k+3]-.5,pieces[k+4]-.5).normalize()
    turn.setFromAxisAngle(spin,time*(3+7*pieces[k+7])+i)
    fx.opaque.add(i%5===4?'rock':'box',at,size,turn,colors[i%colors.length],i%3?M.WALL:M.WOOD)
  }
}
