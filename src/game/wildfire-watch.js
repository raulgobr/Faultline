import {vec} from './common.js'
import {Air} from './wildfire-air.js'
import {Crews} from './wildfire-crews.js'

// The answer of the city: the rangers see the smoke, the crews drive as close as
// the roads go, and the flying boat fetches water, see waterbomber.js. This file
// also says what the player reads about it.
const NEWS=60               // seconds between two notices
const LARGE=14              // squares from which on it is a forest fire
const NEAR=620              // metres from which the card shows
const HECTARE=160,PAY=6,MOST=60 // points, seconds between two payments, hectares that are paid
const WANTED=5              // what a hectare adds to the report, a house is 125
const SAVED=4000,WORK=6     // points for a village, squares put out from which on it was saved
const OWN=12                // squares that the player has to put out or clear for the points
const WINDS=['east','south-east','south','south-west','west','north-west','north','north-east']
const ARROWS='→↘↓↙←↖↑↗'
const at=vec()

export class Watch{
  constructor(fire){
    this.fire=fire
    this.newsAt=-Infinity
    this.known=false          // that there is a forest fire
    this.payAt=PAY
    this.paid=0
    this.owed=0
    this.air=new Air(fire)
    this.crews=new Crews(fire)
    this.landings=[]          // where water has just come down, for the picture
  }
  // Once somebody has seen the smoke.
  look(seconds){
    const {fire}=this,{arena,front,plumes}=fire
    if(!this.known&&front.count>=LARGE&&plumes.list[0]){
      this.known=true
      if(arena.time-this.newsAt>NEWS){
        this.newsAt=arena.time
        arena.emit('notice',plumes.list[0].p.clone(),1,null,{text:'Forest fire',sub:'The wind carries it '+this.wind().name,tone:'warn'})
      }
    }else if(this.known&&!front.count)this.known=false
    if((this.payAt-=seconds)<=0){this.payAt=PAY;this.pay()}
    this.air.look(seconds,this.known)
    this.crews.look(seconds)
  }
  get busy(){return this.air.busy||this.crews.posts.length>0}
  step(dt){
    if(this.air.busy)this.air.step(dt)
    if(this.crews.posts.length)this.crews.step()
  }
  landed(p,hit){if(this.landings.length<40)this.landings.push({p:p.clone(),hit})}
  burnt(paid){if(paid)this.owed+=.01}
  // Arson counts like burning houses do, up to a limit.
  pay(){
    const {fire}=this,{arena}=fire,n=Math.min(this.owed,MOST-this.paid)
    this.owed=0
    if(n<=0)return
    this.paid+=n
    const p=fire.plumes.list[0]?.p??fire.player?.eye
    if(!p)return
    arena.award(p,Math.round(HECTARE*n),'fire')
    arena.response?.report?.(WANTED*n)
  }
  wind(){
    const {x,z}=this.fire.arena.weather?.wind??{x:1,z:0},n=(Math.round(Math.atan2(z,x)/(Math.PI/4))+8)%8
    return {name:WINDS[n],arrow:ARROWS[n]}
  }
  alarm(v){
    const {arena}=this.fire
    this.newsAt=arena.time
    arena.emit('notice',at.set((v.land.left+v.land.right)*.5,20,(v.land.top+v.land.bottom)*.5).clone(),1,null,
      {text:v.name+' in danger',sub:'The forest fire is '+Math.round(v.away/10)*10+' m away',tone:'bad'})
  }
  // Paid once for each village, and never to whoever has burnt the woods himself.
  clear(v,helped,own){
    const {arena}=this.fire
    if(v.lost>2||helped+own<WORK)return
    const p=at.set((v.land.left+v.land.right)*.5,20,(v.land.top+v.land.bottom)*.5).clone()
    if(own>=OWN&&!v.thanked&&!this.paid){v.thanked=true;arena.award(p,SAVED,'rescue')}
    arena.emit('notice',p,1,null,{text:v.name+' is saved',sub:v.lost?'Only '+v.lost+' of its houses burnt':'Not one house burnt',tone:'good'})
  }
  card(){
    const {fire}=this,{player,town,plumes,front}=fire,v=town.threat
    if(!front.count||!player?.eye)return null
    const b=plumes.nearest(player.eye)
    if(!b)return null
    const d=Math.hypot(b.p.x-player.eye.x,b.p.z-player.eye.z)-b.wide
    if(!v&&d>NEAR)return null
    const wind=this.wind(),ha=fire.hectares
    return {id:'wildfire',title:v?v.name+' in danger':'Forest fire',
      text:(ha<10?ha.toFixed(1):Math.round(ha))+' ha burnt · wind '+wind.arrow+' '+wind.name+(v?' · '+Math.round(v.away)+' m to go':''),
      bar:v?1-Math.min(1,v.away/140):Math.min(1,front.count/300),tone:v?'bad':'warn'}
  }
  marks(add){
    const {fire}=this
    if(!this.known)return
    const b=fire.plumes.list[0]
    if(b)add(at.copy(b.p).setY(b.p.y+b.tall+6),'Forest fire',fire.town.threat?'bad':'warn')
  }
  dispose(){
    this.air.dispose()
    this.crews.dispose()
  }
}
