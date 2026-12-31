import {inView} from './spawn-sight.js'

// The dead stay where they fell, so that somebody can come for them. Only so
// many, though. Beyond that the farthest goes, and rather one that nobody sees.
export const REMAINS=60
// Seconds after death: from WAITS on a body stays as it is, until its turn
// comes. In view it fades from FADES to GONE, elsewhere it is gone at once.
export const WAITS=10.9,FADES=11.25,GONE=12
// Ticks between two looks, bodies that go in one of them, and how many are
// asked for each whether they can be seen.
const EVERY=12,LEAVE=8,TRIES=3

// How old a body is one tick later.
export const older=(age,dt)=>age>WAITS?age+dt:Math.min(WAITS,age+dt)

export class Remains{
  constructor(crowd){
    this.crowd=crowd
    this.waiting=[]
    this.count=0
  }
  step(tick){
    if(tick%EVERY)return
    const {crowd,waiting}=this
    waiting.length=0
    for(const a of crowd.people)if(a.dead&&a.deathAge===WAITS)waiting.push(a)
    for(let n=Math.min(LEAVE,waiting.length-REMAINS);n>0;n--)this.leave()
    // They take no place from people who walk about.
    const more=waiting.length-this.count
    this.count=waiting.length
    if(more){crowd.maxPeople+=more;crowd.evacuationLimit+=more}
    waiting.length=0
  }
  leave(){
    const {crowd,waiting}=this,{eye}=crowd
    let first=-1,limit=Infinity
    for(let n=0;n<TRIES;n++){
      let far=-1,most=-1
      for(let i=0;i<waiting.length;i++){
        const d=waiting[i].p.distanceToSquared(eye)
        if(d>most&&d<limit){most=d;far=i}
      }
      if(far<0)break
      const a=waiting[far]
      if(!inView(crowd.arena,a.p,a.p.y+.3)){this.send(far,GONE);return}
      if(first<0)first=far
      limit=most
    }
    if(first>=0)this.send(first,FADES)
  }
  send(i,age){
    const {waiting}=this
    waiting[i].deathAge=age
    waiting[i]=waiting[waiting.length-1]
    waiting.pop()
  }
}
