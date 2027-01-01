import {vec} from './common.js'
import {Air} from './wildfire-air.js'
import {Crews} from './wildfire-crews.js'

// The answer of the city: the fire watch above Pinewood sees the smoke, the crews drive
// as close as the roads go, and the flying boat fetches water, see waterbomber.js. With
// the cabin of the watch gone nobody reports a fire in the wood, and nobody comes. This
// file also says what the player reads about it.
const NEWS=60               // seconds between two notices
const GATHERS=2.6           // seconds without another village in danger until the news are told
const LARGE=14              // squares from which on it is a forest fire
const HECTARE=160,PAY=6,MOST=60 // points, seconds between two payments, hectares that are paid
const WANTED=5              // what a hectare adds to the report, a house is 125
const SAVED=4000            // points for a village
const OWN=12                // squares that the player has to put out or clear for them
const LINE=180              // metres from the flames to a pylon from which on the card tells of it
const ARROWS='→↘↓↙←↖↑↗'
const at=vec()

const middle=({land:{left,right,top,bottom}})=>at.set((left+right)*.5,20,(top+bottom)*.5).clone()
// "Pinewood", "Goldfield and the quarry", "Pinewood, Highmoor and Goldfield".
const and=new Intl.ListFormat('en-GB')
const namesOf=list=>and.format(list.map(({name})=>name==='Greyrock Quarry'?'the quarry':name))
const sentence=text=>text[0].toUpperCase()+text.slice(1)

export class Watch{
  constructor(fire){
    this.fire=fire
    this.newsAt=-Infinity
    this.known=false          // that there is a forest fire
    this.fresh=false          // and that the news have not told of it yet
    this.threatened=new Set() // villages that they have not named yet
    this.payAt=PAY
    this.paid=0
    this.owed=0
    this.air=new Air(fire)
    this.crews=new Crews(fire)
    this.landings=[]          // where water has just come down, for the picture
  }
  // Once somebody has seen the smoke.
  look(seconds){
    const {front,plumes,arena}=this.fire
    if(!this.known&&front.count>=LARGE&&plumes.list[0]){
      this.known=true
      this.fresh=arena.time-this.newsAt>NEWS
      if(this.fresh)this.newsAt=arena.time
    }else if(this.known&&!front.count)this.known=this.fresh=false
    if(this.fresh||this.threatened.size)this.warn()
    if((this.payAt-=seconds)<=0){this.payAt=PAY;this.pay()}
    const seen=!this.blind
    this.air.look(seconds,this.known&&seen)
    this.crews.look(seconds,seen)
  }
  // Whether somebody has taken out the watch. A country without one is looked after.
  get blind(){
    this.cabin??=this.fire.arena.structures?.list?.find(s=>s.def.role==='firewatch')?.ids.get('cabin')
    return !!this.cabin&&!this.cabin.standing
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
  // Where the wind blows, as an arrow.
  wind(){
    const {x,z}=this.fire.arena.weather?.wind??{x:1,z:0}
    return ARROWS[(Math.round(Math.atan2(z,x)/(Math.PI/4))+8)%8]
  }
  tell(p,text,sub,tone){this.fire.arena.emit('notice',p,1,null,{text,sub,tone})}
  alarm(v){
    this.newsAt=this.fire.arena.time
    this.threatened.add(v)
  }
  // Where a reactor explodes the woods catch fire all around, and one village after the
  // other comes into danger. One message tells it all, as soon as no other one joins them.
  warn(){
    const {arena,plumes}=this.fire,{fresh}=this
    if(arena.time-this.newsAt<GATHERS||arena.reactor?.blinds)return
    const list=[...this.threatened].filter(v=>v.danger),n=list.length
    this.fresh=false
    this.threatened.clear()
    if(n>2)this.tell(middle(list[0]),`Fire heads for ${n} places`,sentence(namesOf(list)),'warn')
    else if(n)this.tell(middle(list[0]),'Fire heads for '+namesOf(list),'Houses burn next if nobody puts it out','warn')
    else if(fresh&&plumes.list[0]&&!this.blind)this.tell(plumes.list[0].p.clone(),'Forest fire reported','Fire engines and a flying boat leave for it','warn')
  }
  // Paid once for each village, and never to whoever has burnt the woods himself.
  clear(v,own){
    if(v.lost>2||own<OWN||v.thanked||this.paid)return
    v.thanked=true
    this.fire.arena.award(middle(v),SAVED,'rescue')
  }
  // What the fire is about to do: to a village, or to the power line in the wood.
  card(){
    const {fire}=this,{town,front}=fire,v=town.threat,away=fire.country?.line?.away??Infinity
    if(!front.count||!fire.player?.eye||!v&&away>LINE)return null
    const wind='wind '+this.wind()
    if(v&&v.away<away)return {id:'wildfire',title:v.name+' in danger',text:Math.round(v.away)+' m to the houses · '+wind,bar:1-Math.min(1,v.away/140),tone:'bad'}
    return {id:'wildfire',title:'Forest fire',text:Math.round(away)+' m to the power line · '+wind,bar:1-Math.min(1,away/LINE),tone:'warn'}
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
