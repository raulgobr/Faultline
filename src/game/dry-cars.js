import {DEAD} from './districts.js'

// The heart of the fuel line is gone, and nobody in the city gets any more. So some of the
// cars at the kerb around the player have run dry and stand there with their hazard lights
// on. The lights are those of a driver in trouble, see driver-alarm.js.
const EVERY=3             // one in so many of the parked cars
const MOST=5,NEAR=75      // at once, and metres from the player
const LOOK=1.3            // seconds between two looks for them

export class DryCars{
  constructor(arena,player){
    Object.assign(this,{arena,player,revision:-1,dry:false,next:0,list:[]})
  }
  step(t){
    const {arena,list}=this,{districts,trafficGrid}=arena,alarm=trafficGrid?.alarm
    if(districts&&districts.revision!==this.revision){
      this.revision=districts.revision
      this.dry=districts.list.some(d=>d.lines.some(l=>l.id==='fuel'&&l.state===DEAD))
    }
    if(!this.dry||!alarm)return
    if(t>=this.next){
      this.next=t+LOOK
      this.look(alarm)
    }
    for(const {car,nerve} of list)if(!car.active&&!car.removed)alarm.blink(car,nerve)
  }
  look(alarm){
    const {arena,player,list}=this,eye=player?.eye
    for(let i=list.length-1;i>=0;i--){
      const {car,nerve}=list[i]
      if(!this.stands(car,eye,NEAR*1.3)){alarm.steady(car,nerve);list.splice(i,1)}
    }
    for(const car of arena.cars){
      if(list.length>=MOST)return
      if(this.stands(car,eye,NEAR)&&!list.some(a=>a.car===car))list.push({car,nerve:{mode:'dry',lamps:null}})
    }
  }
  stands(car,eye,reach){
    return !!eye&&!car.speed&&car.modelId%EVERY===0&&!car.active&&!car.removed&&!car.nerve&&!car.damage&&!car.driven&&
      (car.p.x-eye.x)**2+(car.p.z-eye.z)**2<reach*reach
  }
  dispose(){
    this.list.length=0
    this.arena=this.player=null
  }
}
