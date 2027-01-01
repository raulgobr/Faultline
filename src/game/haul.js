import {SHARE} from './pay.js'

// What the player earns while he is hunted is the haul. It is his only once he has shaken
// off the last star. When his armor breaks, or when he walks out of the hunt in any other
// way, half of it is gone. The highest star of the hunt sets the factor for all of it. So
// every new star asks the same question: run now, or stay for more?
export const STEP=.25     // that each star after the first adds to the factor
const KEPT=.5             // of the haul after a defeat
// Prices are fractions. The small rest keeps a sum of them from ending just below a whole.
const whole=points=>Math.floor(points+1e-6)
export const pointsText=n=>n.toLocaleString('en-US')+(n===1?' point':' points')
const factorText=k=>'×'+k.toFixed(2)

export class Haul{
  constructor(arena,player){
    this.name='haul'
    this.arena=arena
    this.player=player
    this.seen=0             // damage in the score that has been looked at
    this.open=0             // damage of this hunt, which is not safe yet
    this.sure=0             // damage that is safe, with the factor in it
    this.top=0              // the highest star of this hunt, 0 without one
    this.best=0             // and of the whole run
    this.last=null          // {kind:'safe'|'half',points,at}, how the last hunt ended
  }
  get hunted(){return this.top>0}
  get factor(){return 1+STEP*Math.max(0,this.top-1)}
  get points(){return whole(this.open*SHARE)}
  get worth(){return whole(this.open*SHARE*this.factor)}
  get safe(){return whole(this.sure*SHARE)}
  // Stars that the sandbox or a mission holds never fade, so nobody is asked to run from
  // them. Time attack counts everything.
  get level(){
    const {response,score}=this.arena
    return !response||response.fixed>=0||score.mode==='rush'?0:response.level
  }

  // Whatever has been earned since the last look.
  collect(level=0){
    const {total}=this.arena.score,earned=total-this.seen
    this.seen=total
    this.top=Math.max(this.top,level)
    this.best=Math.max(this.best,level)
    if(this.top)this.open+=earned
    else this.sure+=earned
  }
  step(){
    const {level}=this
    this.collect(level)
    if(level||!this.top)return
    if(this.arena.response.fixed>=0)return this.giveUp('The hunt is called off')
    const {factor}=this,points=this.end(1,'safe')
    if(points)this.tell('Haul safe',`${pointsText(points)} at ${factorText(factor)}`,'good')
  }
  // Ends the hunt with this share of the haul. Returns the points that were made safe, or
  // those that were lost. Whole points, so that the number under the stars, the banner and
  // the career agree.
  end(share,kind){
    const {worth}=this,kept=whole(worth*share),points=kind==='safe'?kept:worth-kept
    this.sure+=kept/SHARE
    this.open=this.top=0
    if(points)this.last={kind,points,at:this.arena.time}
    return points
  }
  halve(){
    this.collect()
    return this.end(KEPT,'half')
  }
  tell(text,sub,tone){this.arena.emit('notice',this.player.eye.clone(),1,null,{text,sub,tone})}
  lost(points){return 'Half the haul is lost: '+pointsText(points)}

  event(kind){
    if(kind!=='disabled')return
    const points=this.halve()
    // A mission says itself that it has failed.
    if(points||!this.arena.missions?.run)this.tell('You were stopped',points?this.lost(points):'You are back with full armor','bad')
  }
  // Something else ends the hunt than an escape, a mission for instance.
  giveUp(text){
    const points=this.halve()
    if(points)this.tell(text,this.lost(points),'warn')
  }
  // The run is over, or the page closes. Nobody would see a banner. Time attack has a
  // result page of its own.
  leave(){
    this.halve()
    const {arena,safe,best}=this,{counts,mode}=arena.score,buildings=counts?.tower??0
    if(mode!=='rush'&&(safe||buildings))arena.career?.note?.({points:safe,stars:best,buildings,...arena.districts&&{districts:arena.districts.down}})
  }
}

export function createHaul(arena,player){
  return new Haul(arena,player)
}
