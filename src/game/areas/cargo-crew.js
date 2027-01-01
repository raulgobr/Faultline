import {ATTITUDES as A} from '../crowd-attitude.js'
import {HAUL} from '../crowd-haul.js'
import {MOOD} from '../crowd-mood.js'
import {Gang} from '../ramp-crew.js'
import {HALL,HALLS,HANGARS,STATION} from './cargo-plan.js'

// The people who work in Cargo City: mechanics around the airliner on its jacks, painters,
// packers and sorters in the halls, a groom with the horses, the fire brigade beside its
// tenders. They are gangs like those of the apron (ramp-crew.js): each has a round of
// places. They are there while the player is near, and run like everybody else when it
// gets loud. A gang that has run does not come back to its work for some minutes.
const {WORKING,TREATING,TALKING}=MOOD
const SEEN=95,GONE=125           // metres to the player at which they come and go
const CREWS=2                    // gangs at a time
const FRIGHT=240                 // seconds until somebody works there again
const WHOLE=.85                  // share of the building that has to stand
// x, z, what they look at [x,height,z], how long, what the hands do, what they carry there
const at=(x,z,look,seconds,hands=0,haul=0,act=WORKING)=>({x,z,look,act,seconds,hands,haul})
const talk=(x,z,u,w)=>[at(x,z,[x+u,1.6,z+w],1e3,0,0,TALKING)],pair=(x,z)=>[talk(x,z,1.15,.35),talk(x+1.15,z+.35,-1.15,-.35)]
const middle=h=>({x:h.x0+h.bays*HALL.bay/2,z:(HALL.z0+HALL.z1)/2})
const [one,mail,two]=HALLS.map(middle),[open,paint]=HANGARS

// Everything in metres from the middle of the place.
export const SHOPS=[
  {name:'HANGAR 3',...open,rounds:[
    [at(21,-7.2,[17.5,2.1,-10],10,A.REACH),at(21.4,-12.6,[17.5,2.3,-10],8,A.REACH)],
    [at(9,2.4,[7.4,.9,1.6],9,0,0,TREATING),at(10.4,6.4,[7.4,4,1.6],6,A.HIPS)],
    [at(-41,-9.4,[-42.6,1,-8],7,A.REACH),at(-9,-6,[-5,2.6,-8],9,A.REACH,HAUL.BRIEF)],
    [at(-3.4,-31.6,[0,3,-27],12,A.READ),at(4,-31.4,[0,3.4,-27],8,A.CROSSED)],
    [at(9.2,33,[4,10,28],13,A.HIPS),at(10.6,23,[4.6,4,27],9,A.READ)],
    ...pair(-21,-12)]},
  {name:'HANGAR 4',...paint,rounds:[
    [at(-6.8,2,[-3,2.6,5],12,A.REACH),at(-7.2,11.4,[-3,2.6,10],10,A.REACH)],
    [at(7,3.6,[3,2.6,6],11,A.REACH),at(41,-9.4,[42.6,1.1,-8],6,A.REACH,HAUL.BRIEF)],
    [at(.6,-17.4,[0,3,-12],15,A.READ),at(-3.4,-16,[0,3,-12],9,A.CROSSED)]]},
  {name:'FREIGHT 1',...one,rounds:[
    [at(-20,11.7,[-20,1.3,9],6,A.REACH),at(-35,11.8,[-35,1.3,9],7,A.READ,HAUL.BRIEF)],
    [at(47.4,7.4,[50,1,4],10,A.TYPE),at(44,9.8,[50,1,11],6,A.READ)],
    [at(-6,-14.6,[-6,1.2,-10],8,A.READ),at(9,-14.8,[9,1.4,-10],7,A.REACH,HAUL.BRIEF)]]},
  {name:'AIR MAIL',...mail,rounds:[
    [at(-24.4,10.6,[-26.3,.9,9.3],6,A.REACH),at(-20.7,10.6,[-18.8,.9,9.3],5,A.REACH,HAUL.BRIEF)],
    [at(-9.4,-5.8,[-11.3,.9,-4.3],6,A.REACH),at(-5.7,-5.8,[-3.8,.9,-4.3],5,A.REACH,HAUL.BRIEF)],
    [at(20.6,10.6,[18.7,.9,9.3],7,A.REACH),at(24.3,10.6,[26.2,.9,9.3],5,A.REACH,HAUL.BRIEF)],
    [at(8,12.4,[8,3,2.5],12,A.READ),at(-14,12.8,[-14,3,2.5],10,A.HIPS)]]},
  {name:'FREIGHT 2',...two,rounds:[
    [at(-25.8,8.3,[-25.8,1.7,11],8,A.REACH),at(-27.6,-1.2,[-30.6,1,-.6],6,A.REACH,HAUL.BRIEF)],
    [at(3,6.5,[3,1,3.6],10,A.TYPE),at(-2.6,1.4,[-5,1.2,-.6],7,A.READ)],
    [at(16,-1.4,[16,1.2,-6],13,A.REACH),at(11,2.7,[11,1.6,5.4],8,A.REACH),at(22,-1.4,[20,1,-6],11,A.HIPS)],
    [at(29.4,2.5,[29.7,.9,4.4],9,A.READ),at(33,2.4,[33,.9,4.4],7,A.REACH)]]},
  {name:'Freight apron',x:-543,z:743,rounds:[
    [at(-5.2,-7.8,[-5.4,1,-10],9,A.REACH),at(2.8,-7.5,[3.1,1.5,-10],8,A.READ)],
    [at(4.2,7.8,[4,1.5,10],10,A.READ),at(-4.4,7.4,[-4.6,1,10],8,A.REACH)],
    ...pair(-1.6,0)]},
  {name:'Airfield Fire Rescue',...STATION,trade:'worker',rounds:[
    [at(-4,20.4,[-7,1.9,18],12,A.HIPS),at(-4.4,15,[-7,1.4,16],9,A.REACH)],
    ...pair(3.6,24)]}
]

export class Shift{
  constructor(arena){
    this.arena=arena
    const ramp={arena,grounded:false}
    this.gangs=SHOPS.map(shop=>Object.assign(new Gang(ramp,{ramp,stand:{x:shop.x,z:shop.z,yaw:0}}),{shop,
      house:arena.structures?.list.find(s=>s.name===shop.name)??null,away:0,d:0}))
    this.near=[]
  }
  // Every half second.
  look(now){
    const {arena,gangs,near}=this,eye=arena.viewer
    if(!eye||!arena.crowd)return
    near.length=0
    for(const g of gangs){
      g.d=Math.hypot(eye.x-g.p.x,eye.z-g.p.z)
      if(g.people.length)this.keep(g,now)
      else if(g.d<SEEN&&now>=g.away)near.push(g)
    }
    if(!near.length||gangs.filter(g=>g.people.length).length>=CREWS)return
    const g=near.reduce((a,b)=>b.d<a.d?b:a)
    if(!this.stands(g))g.away=Infinity
    else for(const round of g.shop.rounds)g.hire(round,round[0],g.shop.trade)
  }
  // Who has run belongs to the city.
  keep(g,now){
    if(g.people.some(a=>a.unit!==g||a.dead))g.away=now+FRIGHT
    if(g.d>GONE)g.dismiss()
  }
  stands({house}){return !house||house.members.filter(m=>m.standing).length>=house.members.length*WHOLE}
  dispose(){for(const g of this.gangs)g.dismiss()}
}
