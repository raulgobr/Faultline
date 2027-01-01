import {vec} from './common.js'
import {Air} from './wildfire-air.js'
import {Crews} from './wildfire-crews.js'

// The answer of the city: the rangers see the smoke, the crews drive as close as
// the roads go, and the flying boat fetches water, see waterbomber.js. This file
// also says what the player reads about it.
const NEWS=60               // seconds between two notices
const GATHERS=2.6           // seconds without another village in danger until the news are told
const LARGE=14              // squares from which on it is a forest fire
const NEAR=620              // metres from which the card shows
const HECTARE=160,PAY=6,MOST=60 // points, seconds between two payments, hectares that are paid
const WANTED=5              // what a hectare adds to the report, a house is 125
const SAVED=4000,WORK=6     // points for a village, squares put out from which on it was saved
const OWN=12                // squares that the player has to put out or clear for the points
const WINDS=['east','southeast','south','southwest','west','northwest','north','northeast']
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
    this.saved=[]
    this.payAt=PAY
    this.paid=0
    this.owed=0
    this.air=new Air(fire)
    this.crews=new Crews(fire)
    this.landings=[]          // where water has just come down, for the picture
  }
  // Once somebody has seen the smoke.
  look(seconds){
    const {front,plumes}=this.fire
    if(!this.known&&front.count>=LARGE&&plumes.list[0]){
      this.known=true
      this.fresh=this.due()
    }else if(this.known&&!front.count)this.known=this.fresh=false
    if(this.fresh||this.threatened.size)this.warn()
    if(this.saved.length)this.praise()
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
  tell(p,text,sub,tone){this.fire.arena.emit('notice',p,1,null,{text,sub,tone})}
  // Whether it is time for news about the woods again. The siren of Pinewood asks as well,
  // since it sounds for the same flames.
  due(){
    const {time}=this.fire.arena
    if(time-this.newsAt<=NEWS)return false
    this.newsAt=time
    return true
  }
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
    else if(fresh&&plumes.list[0])this.tell(plumes.list[0].p.clone(),'Forest fire','The wind drives it '+this.wind().name,'warn')
  }
  // Paid once for each village, and never to whoever has burnt the woods himself.
  clear(v,helped,own){
    const {arena}=this.fire
    if(v.lost>2||helped+own<WORK)return
    if(own>=OWN&&!v.thanked&&!this.paid){v.thanked=true;arena.award(middle(v),SAVED,'rescue')}
    this.saved.push(v)
  }
  // With the last flame all of them are out of danger in the same moment.
  praise(){
    const list=this.saved.splice(0),burnt=list.reduce((sum,v)=>sum+v.lost,0)
    this.tell(middle(list[0]),sentence(namesOf(list))+(list.length>1?' are saved':' is saved'),
      burnt?`Only ${burnt} ${burnt>1?'houses':'house'} burned`:'Not one house burned','good')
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
