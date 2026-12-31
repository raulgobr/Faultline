import {clamp,TAU} from './common.js'

// How one person moves for as long as they live: age, posture, the way they
// step and swing their arms. Everything follows from the numbers that their
// style already has, so somebody behind a window, in a car and on the street
// moves alike, and no random stream is touched.
export const GREY=0x867c6f

function dice(style){
  let h=Math.imul(style.size*0x7fffff|0,0x1b873593)^Math.imul(style.width*0x7fffff|0,0x2545f491)
  return ()=>{
    h=Math.imul(h^h>>>15,0x2c1b3c6d)
    h=Math.imul(h^h>>>13,0x297a2d39)
    h^=h>>>16
    return (h>>>0)/4294967296
  }
}
// One shape for everybody, all of it fractions, keeps the drawing code fast.
export class Manner{
  constructor(style){
    const roll=dice(style),between=(a,b)=>a+(b-a)*roll()
    // Grey hair is the one sign of age that a style carries.
    this.age=style.hair===GREY?between(60,82):between(21,57)
    const old=this.old=clamp((this.age-54)/26,0,1),long=style.long?1:0
    // Share of the usual walking pace, and of the usual run.
    this.pace=1-.2*old
    this.haste=1-.24*old
    // Long steps at a slow beat, or short quick ones.
    this.reach=between(.95,1.05)*(1-.09*old)
    this.brisk=1/(Math.sqrt(style.size)*this.reach)
    this.stoop=between(-.03,.085)+.17*old
    this.chin=between(-.07,.08)
    this.swing=between(.5,1.45)*(1-.35*old)
    this.left=between(.78,1.16)
    this.right=between(.78,1.16)*(style.bag?.62:1)
    this.elbow=between(.13,.33)
    // Breathing, looking about, and weight that goes from leg to leg.
    this.idle=1
    // Toes point out, and feet land close to the line that is walked.
    this.splay=between(.05,.2)*(1-.35*long)
    this.track=between(.036,.062)+.022*old
    this.base=between(.078,.122)-.012*long
    this.sway=between(.7,1.2)*(1+.3*long)
    this.bob=between(.8,1.15)*(1-.25*old)
    // How boldly the heel comes down, and how far the foot is lifted.
    this.heel=between(.8,1.1)*(1-.4*old)
    this.lift=between(.85,1.1)*(1-.3*old)
    this.hand=roll()<.88?-1:1
    this.beat=between(.86,1.16)
    this.seed=TAU*roll()
    this.habit=roll()
    // How far the arms hang from the body, and how much the hands turn in.
    this.out=between(.05,.105)
    this.fold=between(.05,.09)
  }
}
export const manner=style=>style.manner??=new Manner(style)
// Somebody who stands exactly like the rest pose of the models: upright and
// quite still, with the weight on both feet.
export const NEUTRAL=Object.assign(new Manner({size:1,width:.4}),{age:35,old:0,pace:1,haste:1,reach:1,brisk:1,stoop:0,chin:0,swing:1,left:1,right:1,
  elbow:.17,out:.15,fold:.03,idle:0,splay:.11,track:.05,base:.09,sway:1,bob:1,heel:1,lift:1,hand:-1,beat:1,seed:0,habit:0})
