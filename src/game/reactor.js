import {clamp,vec} from './common.js'
import {FLIGHT} from './disasters.js'
import {Cooling,NEED} from './reactor-cooling.js'
import {Escape} from './reactor-escape.js'
import {Front} from './reactor-front.js'
import {Rest,bare} from './reactor-things.js'
import {WIDE,Zone} from './reactor-zone.js'

// The cores of the power station at Dynamo Flats, `arena.reactor`:
//
//   .state      'running', 'alarm', 'critical', 'blast' or 'after'
//   .heat       0 to 1. At 1 the core is lost
//   .left       seconds of the countdown
//   .p          the core that goes up
//   .front      metres that the shock wave has travelled
//   .radiation  0 to 1, how much of it there is where the player is
//   .closed(p)  whether nobody is sent to this place any more
//
// It heats up while too little of its cooling is left (reactor-cooling.js), and cools
// down again if enough comes back. A dome that is broken open, or hit by something very
// heavy, goes at once. Then there are 25 seconds to get away (reactor-escape.js), the
// blast that runs out over land and water (reactor-front.js), and ground that nobody
// goes back to (reactor-zone.js).
//
// It is one of the two ends of a run, see ending.js, and has no button. Cut the power of
// the city, destroy the two diesel engines, and the core goes up. Each step names the next.
// Events: reactorAlarm, reactorCritical, reactorBlast at the core with size 1, and
// reactorFront when the shock wave passes the player, with its force from 0 to 1.
export const COUNTDOWN=25
export const SPEED=170              // m/s of the shock wave
export const REACH=720              // metres that it does harm
export const SAFE=400               // metres that the notices tell people to run
const LOOK=.25                      // seconds between two looks at the machines
const MELTS=75,CALMS=55             // seconds from cold to lost without any cooling, and back
const DRY=20                        // and while no pump turns at all
const LEAST=.3                      // of that pace when only a little is missing
const WARM=.12                      // heat at which the sirens start
const HEAVY=10                      // metres of a blast that breaks into a dome
const RIPE=16                       // seconds that a bomb or a rock is on its way
const SURE=13                       // a blast as large as this needs no such witness
const SETTLES=15                    // seconds in which the last ruins come to rest
const BLINDS=1000                   // metres of the shock wave in which nobody can think of anything else, six seconds
const POINTS=25000
const NAMED=600,ABOVE=9             // metres from which the engines have a name, and how high it stands
// What keeps the core cool in a dark city, by the number of engines that run.
const STEPS=[['Nothing cools the core any more','It blows up in less than a minute','bad'],
  ['One diesel engine keeps the core cool','Destroy it and the core blows up','warn'],
  ['The reactor runs on two diesel engines','Destroy both and the core blows up','warn']]
const SPARE=['Both diesel engines are gone','Without the power of the city the core blows up','warn']
const heavy={bombDrop:true,meteor:true,planeCrash:true}
const spot=vec()

export function createReactor(arena,player){
  if(!arena.structures?.list||!arena.city?.areas?.some(a=>a.id==='power'))return null
  const reactor=new Reactor(arena,player)
  if(!reactor.cooling.domes.length)return null
  return arena.reactor=reactor
}

export class Reactor{
  constructor(arena,player){
    this.name='reactor'
    this.arena=arena
    this.player=player
    this.state='running'
    this.heat=this.left=this.front=this.radiation=0
    this.cooling=new Cooling(arena)
    this.p=this.cooling.domes[0]?.p.clone().setY(8)??vec()
    this.wait=0
    this.heavy=-1
    this.told=0
    this.news=null
    this.unpaid=false
    this.escape=this.wave=this.zone=this.rest=this.surge=null
  }
  // Metres from the core within which nobody should be.
  get reach(){return SAFE}
  get armed(){return this.state==='running'||this.state==='alarm'}
  // Whether it goes up, or has just done so, and nobody is to blame: it is a disaster like
  // any other then, see `upsets` in disasters.js.
  get upsets(){return this.unpaid&&!this.armed&&((this.zone?.age??0)<FLIGHT||this.arena.score?.total===0)}
  // The first seconds of the explosion. They need no words, see hud-news.js.
  get blinds(){return this.state==='blast'&&this.front<BLINDS}
  distance(p){return Math.hypot(p.x-this.p.x,p.z-this.p.z)}
  tell(text,sub,tone){this.arena.emit('notice',this.p.clone(),1,null,{text,sub,tone})}
  closed(p){
    if(!p)return false
    if(this.state==='critical'||this.state==='blast')return this.distance(p)<SAFE
    return this.zone?.holds(p)??false
  }

  step(dt){
    if(this.surge&&!this.surge.step(dt))this.surge=null
    if(this.armed)this.watch(dt)
    else if(this.state==='critical')this.count(dt)
    else if(this.state==='blast')this.run(dt)
    else{
      this.zone.step(dt)
      if(!this.rest)return
      if(this.zone.age<SETTLES)this.rest.step()
      else{
        bare(this.arena,this.p)
        this.rest=null
      }
    }
  }

  // --- while it can still be saved ----------------------------------------------
  watch(dt){
    if((this.wait-=dt)>0)return
    const {cooling}=this,past=LOOK-this.wait
    this.wait=LOOK
    for(let i=0;i<cooling.domes.length;i++)if(cooling.domes[i].open())return this.lose(cooling.domes[i],cooling.blameless(cooling.domes[i]))
    const have=cooling.look()
    this.hint()
    if(have<NEED){
      const lack=(NEED-have)/NEED
      this.heat=Math.min(1,this.heat+past/(cooling.dry?DRY:MELTS)*(LEAST+(1-LEAST)*lack))
    }else if(this.heat)this.heat=Math.max(0,this.heat-past/CALMS*(.4+.6*(have-NEED)/(1-NEED)))
    if(this.heat>=1)return this.lose(null,cooling.blameless(null))
    if(this.state==='running'){
      if(this.heat>=WARM)this.warn()
    }else if(!this.heat)this.calm()
    else this.call(have)
  }
  // One step further to the end of the core, or one back.
  hint(){
    const {current,engines,diesels}=this.cooling,news=!current?STEPS[engines]:engines?null:SPARE
    if(!diesels.length||news===this.news)return
    this.news=news
    if(news)this.tell(...news)
  }
  warn(){
    this.state='alarm'
    this.told=0
    this.arena.emit('reactorAlarm',this.p.clone(),1)
    // Whoever has stopped the last pump knows it already.
    if(!this.cooling.dry)this.tell('Reactor overheats','If the fire engines fail, it blows up','bad')
    this.escape??=new Escape(this)
  }
  calm(){
    this.state='running'
    this.tell('Reactor under control','It is cool again','good')
  }
  // The station calls every engine that is free, and its own people run.
  call(have){
    const {response,time}=this.arena
    if(response&&time>=this.told){
      this.told=time+3
      if(this.cooling.help)this.escape.call()
      this.escape.empty(this.heat)
    }
    this.falling=have>=NEED
  }
  event(kind,p,size,dir,obj){
    if(!this.armed){
      this.zone?.event(kind,p,size)
      return
    }
    if(heavy[kind])this.heavy=this.arena.time+RIPE
    else if(kind==='blast'?size>=5:kind==='chargeBlow'){
      const {domes}=this.cooling
      let near=null,gap=70
      for(let i=0;i<domes.length;i++){
        const d=domes[i].gap(p)
        if(d<gap){gap=d;near=domes[i]}
      }
      if(!near)return
      this.cooling.scare()
      const strong=kind==='chargeBlow'||size>=SURE||size>=HEAVY&&this.arena.time<this.heavy
      if(strong&&gap<(kind==='chargeBlow'?3:size*.62))this.lose(near)
    }
  }

  // --- the countdown --------------------------------------------------------------
  // `unpaid` as in blame() of score.js. Whoever hits a dome hard enough answers for it at
  // once, everything else is found out later and has to be looked up.
  lose(dome,unpaid=this.arena.unpaid){
    const {arena}=this
    if(!this.armed)return
    const {domes}=this.cooling
    dome??=domes.find(d=>!d.broken)??domes[0]
    this.p.copy(dome.p).setY(Math.min(12,dome.height*.4))
    this.state='critical'
    this.left=COUNTDOWN
    this.heat=1
    this.unpaid=!!unpaid
    this.escape??=new Escape(this)
    this.escape.begin()
    this.wave=new Front(this)
    this.said=COUNTDOWN
    arena.emit('reactorCritical',this.p.clone(),1)
    this.tell('MELTDOWN IN 25 SECONDS',`Get ${SAFE} meters away from the reactor`,'bad')
  }
  count(dt){
    this.left=Math.max(0,this.left-dt)
    this.escape.step(dt)
    // The list of what will be hit is made now, a piece at a time.
    this.wave.prepare()
    if(this.said>10&&this.left<=10){
      this.said=10
      const {eye}=this.player??{},d=eye?this.distance(eye):SAFE
      if(d<SAFE)this.tell('10 SECONDS LEFT',`Run, still ${Math.ceil((SAFE-d)/10)*10} meters to safety`,'bad')
      else this.tell('10 seconds to the blast','You are far enough away','warn')
    }
    if(!this.left)this.blow()
  }

  // --- the blast --------------------------------------------------------------------
  blow(){
    const {arena}=this
    this.state='blast'
    this.front=0
    this.escape.end()
    arena.emit('reactorBlast',this.p.clone(),1)
    if(!this.unpaid){
      arena.award(this.p.clone(),POINTS,'reactor')
      arena.score.destroy({kind:'reactor'})
      // A run ends with it, see ending.js.
      if(arena.score.mode==='sandbox')this.stars()
    }
    // All of its lines are gone, and nobody is left to mend them.
    arena.power?.cut(this.p.x,this.p.z,Infinity,Infinity)
    this.wave.begin()
    this.surge=this.wave.surge
    this.surge.begin()
    this.rest=new Rest(arena)
  }
  // Whoever has done this has the whole army after them.
  stars(){
    const {response}=this.arena
    if(!response||response.fixed>=0||response.hidden)return
    if(response.level<6)response.fix(6)
    response.report(4500)
  }
  run(dt){
    this.front+=SPEED*dt
    this.rest.step()
    if(this.wave.step(dt))return
    this.front=Math.max(this.front,REACH)
    this.state='after'
    this.zone=new Zone(this)
    this.wave.dispose()
    this.wave=null
  }

  // --- what the player sees of it -------------------------------------------------
  hud(){
    const {state,heat,cooling}=this
    if(state==='alarm'){
      const crews=cooling.crews?` · ${cooling.crews} ${cooling.crews>1?'crews':'crew'} at work`:''
      return {id:'reactor',title:'REACTOR ALARM',text:`${cooling.fault()}. Cooling ${Math.round(cooling.share*100)}%${crews}`,
        bar:heat,tone:this.falling?'warn':'bad'}
    }
    if(state==='critical'){
      const {eye}=this.player??{},d=eye?SAFE-this.distance(eye):0
      return {id:'reactor',title:'MELTDOWN',text:d>0?`${Math.ceil(d/10)*10} m to the edge of the blast`:'You are far enough away',
        bar:this.left/COUNTDOWN,timer:this.left,tone:'bad'}
    }
    return this.zone?.hud()??null
  }
  marks(add){
    const {state,p,cooling}=this
    if(this.armed&&!cooling.current)this.engines(add)
    if(state==='alarm')add(spot.copy(cooling.domes[0].p).setY(cooling.domes[0].height+6),'Reactor '+Math.round(this.heat*100)+'%','bad')
    else if(state==='critical'){
      add(spot.copy(p).setY(p.y+30),'Meltdown '+Math.ceil(this.left)+' s','bad')
      this.escape.marks(add)
    }
    this.zone?.marks(add)
  }
  // What is left to destroy, for whoever stands near it in the dark city.
  engines(add){
    const {cooling,player}=this
    if(!player?.eye||this.distance(player.eye)>NAMED)return
    for(const m of cooling.diesels)if(m.works())add(spot.copy(m.s.p).setY(m.s.p.y+ABOVE),'Diesel engine keeps the core cool','warn')
  }
  // For the map, see drawDangers() in map-layers.js.
  get rings(){
    const {state,p}=this
    if(state==='critical')return [{p,r:SAFE,tone:'bad'},{p,r:SAFE*.5,tone:'bad'}]
    return state==='after'?[{p,r:WIDE,tone:'warn'}]:null
  }
  draw(scene,view,cast){this.zone?.draw(scene,view,cast)}
  dispose(){
    this.escape?.end()
    this.wave?.dispose()
    this.zone?.dispose()
    this.escape=this.wave=this.zone=this.rest=this.surge=null
    if(this.arena?.reactor===this)this.arena.reactor=null
    this.arena=this.player=null
    this.cooling.domes.length=this.cooling.towers.length=this.cooling.pumps.length=this.cooling.diesels.length=0
    this.cooling.arena=null
  }
}
export const share=(p,q,reach)=>clamp(1-Math.hypot(p.x-q.x,p.z-q.z)/reach,0,1)
