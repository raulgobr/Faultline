// A player without a plan, for soak.mjs. What he does next is up to chance: every
// tool at everything, any vehicle into anything, and all switches of the sandbox.
// A whim is a generator: each `yield` lets one step of the game pass.
import {vec,TOOLS,PITCH} from '../../src/game/common.js'
import {AREAS,CENTRAL,NORTH} from '../../src/game/world.js'
import {destination,relocate} from '../../src/game/navigation.js'
import {MISSIONS} from '../../src/game/missions-list.js'
import {UPGRADES,priceAt} from '../../src/game/upgrades.js'
import {choicesOf} from '../../src/game/rules.js'
import {looks} from '../../src/game/looks.js'
import {DISASTERS} from '../../src/game/disasters.js'

const STEPS=60
const GUNS=[0,0,0,0,1,2,2,3,3,4,8],BLADES=TOOLS.flatMap((t,i)=>t.reach?[i]:[]),CHARGES=9
// [name, share] of what the player does, one after the other,
const WHIMS=[['shoot',30],['ride',26],['charge',8],['grab',8],['slash',6],['travel',5],['hide',4],['chart',3],['stroll',4],['lock',5]]
// and of what is switched on meanwhile, with the seconds between two of them.
const SWITCHES=[['raze',12],['stars',8],['rule',6],['disaster',10],['flood',2],['burn',6],['bomb',8],['steel',5],['plant',3],['mission',5],['giveUp',3],
  ['buy',4],['summon',2],['weather',5],['key',5],['rail',4],['bridge',3]],PAUSE=[.1,1.4]

export class Wild{
  constructor(game,rng){
    Object.assign(this,{game,rng,whim:null,doing:'',done:[],next:0})
  }
  get arena(){return this.game.arena}
  get player(){return this.game.player}
  // Before each step of the game.
  step(){
    if(!this.whim||this.whim.next().done){
      this.game.keys.hold()
      const name=this.share(WHIMS)
      this.note(name)
      this.whim=this[name]()
    }
    if(this.arena.time<this.next)return
    this.next=this.arena.time+this.range(...PAUSE)
    const name=this.share(SWITCHES)
    this.note('+'+name+' '+(this[name]()??''))
  }
  // A new city, or an error: whatever he was about to do is off.
  reset(){
    this.whim=null
    this.next=0
  }
  note(text){
    this.doing=text
    this.done.push(this.arena.time.toFixed(1)+' '+text)
    if(this.done.length>14)this.done.shift()
  }

  range(a,b){return a+this.rng()*(b-a)}
  pick(list){return list[Math.floor(this.rng()*list.length)]}
  chance(p){return this.rng()<p}
  share(list){
    let r=this.rng()*list.reduce((n,[,w])=>n+w,0)
    for(const [name,w] of list)if((r-=w)<0)return name
    return list[0][0]
  }
  *wait(seconds){for(let i=seconds*STEPS;i>0;i--)yield}

  // --- Places and things ---------------------------------------------------
  somewhere(){
    const r=this.pick([CENTRAL,CENTRAL,NORTH,...AREAS]),k=r.land?PITCH:1
    return vec(this.range(r.left,r.right)*k,0,this.range(r.top,r.bottom)*k)
  }
  go(x,z,mode='air',height=this.range(6,70)){
    const place=destination(this.arena,x,z,mode,height)
    return !!place&&relocate(this.arena,this.player,place)
  }
  // Something to aim at: {p,obj}. `p` moves along with it.
  thing(near=false){
    const {arena,player}=this,{eye}=player
    const sorts={
      tower:()=>arena.city.towers.filter(b=>b.rows.length),
      car:()=>arena.cars,person:()=>arena.crowd.people,unit:()=>arena.response.units,boat:()=>arena.boats,
      steel:()=>arena.structures.list.filter(s=>s.members.some(m=>m.standing)),train:()=>arena.train?.trains.flatMap(t=>t.cars)??[],
      prop:()=>arena.city.props,bridge:()=>arena.bridges.flatMap(b=>b.deck),parked:()=>arena.garage.map(a=>a.obj),
      pumps:()=>arena.petrol??[],boss:()=>arena.boss?.alive?[arena.boss]:[],loose:()=>[...arena.active],missile:()=>arena.response.missiles
    }
    const sort=this.share([['tower',10],['car',6],['person',6],['unit',9],['boat',4],['steel',6],['train',4],['prop',4],['bridge',3],['parked',4],['pumps',1],
      ['boss',9],['loose',3],['missile',2]])
    let list=sorts[sort]().filter(o=>o&&(sort==='tower'||sort==='pumps'||o.p))
    if(near){
      const close=list.filter(o=>Math.hypot((o.p??o).x-eye.x,(o.p??o).z-eye.z)<140)
      if(close.length)list=close
    }
    const obj=this.pick(list)
    if(!obj)return null
    if(sort==='tower'){
      const {tiles}=this.pick(obj.rows),tile=this.pick(tiles)
      return {sort,obj,p:tile.p.clone()}
    }
    if(sort==='steel')return {sort,obj,p:this.pick(obj.members.filter(m=>m.standing)).p}
    if(sort==='pumps')return {sort,obj,p:vec(obj.x??obj.p?.x??0,1,obj.z??obj.p?.z??0)}
    return {sort,obj,p:obj.p}
  }
  aim(p,spread=0){
    const {player}=this,d=vec(p.x,p.y,p.z).sub(player.eye),n=d.length()
    if(!(n>.05))return
    player.yaw=Math.atan2(-d.x,-d.z)+this.range(-spread,spread)
    player.pitch=Math.max(-1.546,Math.min(1.546,Math.asin(d.y/n)+this.range(-spread,spread)))
    player.orient()
  }
  tool(i){this.game.press('Digit'+(i+1)%10)}
  random(...keys){return keys.filter(()=>this.chance(.4))}

  // --- What he does --------------------------------------------------------
  *travel(){
    const {x,z}=this.somewhere()
    this.go(x,z,this.pick(['air','air','street','roof']))
    yield* this.wait(this.range(.1,1))
  }
  *shoot(){
    const {player,game:{keys}}=this,a=this.thing(this.chance(.6))
    if(!a)return
    if(!player.craft&&this.chance(.8)){
      const turn=this.range(0,6.3),d=this.range(8,80)
      this.go(a.p.x+Math.cos(turn)*d,a.p.z+Math.sin(turn)*d,this.chance(.8)?'air':'street',Math.max(5,a.p.y+this.range(-3,40)))
    }
    for(let n=this.range(1,5);n>0;n--){
      this.tool(this.pick(GUNS))
      const moves=this.random('KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft')
      for(let i=this.range(4,110);i>0;i--){
        this.aim(a.p,.01)
        keys.hold('Fire',...moves)
        yield
      }
      keys.hold(...moves)
      yield* this.wait(this.range(0,.7))
    }
  }
  *slash(){
    const {arena,player,game:{keys}}=this,a=this.pick([...arena.crowd.people.slice(0,400),...arena.cars,...arena.response.units])
    if(!a||player.craft)return
    this.go(a.p.x+1.5,a.p.z+1.5,'street')
    this.tool(this.pick(BLADES))
    for(let i=this.range(60,300);i>0;i--){
      this.aim(a.p)
      keys.hold('Fire','KeyW',...this.random('ShiftLeft'))
      yield
    }
  }
  *grab(){
    const {player,game:{keys}}=this,a=this.thing(true)
    if(!a||player.craft)return
    if(a.p.distanceTo(player.eye)>120)this.go(a.p.x+12,a.p.z+9,'air',a.p.y+9)
    this.aim(a.p)
    this.game.press('KeyE')
    for(let i=this.range(10,120);i>0;i--){
      keys.lookX=this.range(-30,30)
      keys.lookY=this.range(-12,12)
      keys.hold(...this.random('KeyW','Space','ShiftLeft'))
      yield
    }
    this.game.press('KeyE')
    yield
  }
  *charge(){
    const {arena,player,game:{keys}}=this
    if(player.craft)this.game.press('KeyZ')
    this.tool(CHARGES)
    const b=this.pick(arena.city.towers.filter(b=>b.rows.length))
    for(let n=this.range(1,8);b?.rows.length&&n>0;n--){
      const a=this.chance(.7)?{p:this.pick(this.pick(b.rows.slice(0,3)).tiles).p}:this.thing(true)
      if(!a)continue
      const out=vec(a.p.x-b.x,0,a.p.z-b.z).setLength(this.range(1,6))
      player.eye.set(a.p.x+out.x,Math.max(1.6,a.p.y),a.p.z+out.z)
      player.flying=true
      this.aim(a.p,.05)
      keys.hold('Fire')
      yield
      keys.hold()
      yield* this.wait(.4)
    }
    if(this.chance(.7))this.go(b.x+this.range(-50,50),b.z+60)
    if(this.chance(.15))yield* this.wait(5)
    this.game.press('KeyY')
    if(this.chance(.4))keys.hold('KeyY')
    yield* this.wait(this.range(.5,4))
  }
  *hide(){
    this.game.press('KeyV')
    yield* this.wait(this.range(.3,7))
    if(this.player.vanished)this.game.press('KeyV')
  }
  *chart(){
    const {game}=this
    game.openMap(true)
    yield* this.wait(this.range(.2,3))
    if(this.chance(.6)){
      const {x,z}=this.somewhere(),place=destination(this.arena,x,z,this.pick(['air','street','roof']),60)
      if(place&&relocate(this.arena,this.player,place)){
        game.map.hide()
        game.mapOpen=false
        return
      }
    }
    game.openMap(false)
  }
  *stroll(){
    const {arena,player,game:{keys}}=this,b=this.pick(arena.city.towers.filter(b=>b.rows.length))
    if(player.craft||!b)return
    this.go(b.x,b.z+b.d*.5+4,'street')
    for(let n=this.range(2,9);n>0;n--){
      keys.hold('KeyW',...this.random('ShiftLeft','KeyA','KeyD','Space'))
      for(let i=this.range(10,90);i>0;i--){
        keys.lookX=this.range(-14,14)
        yield
      }
    }
  }
  *lock(){
    const {game:{keys}}=this
    this.tool(this.pick(GUNS))
    this.game.press('KeyX')
    keys.hold('KeyX','Fire',...this.random('KeyW','KeyA','KeyD','Space','ShiftLeft'))
    yield* this.wait(this.range(.5,6))
  }

  // Into some vehicle, through the city with it, and out again or into a wall.
  *ride(){
    const {arena,player,game:{keys}}=this
    if(!player.craft){
      const lists=[arena.garage.filter(a=>/heli|jet/.test(a.kind)),arena.garage,arena.boats.filter(a=>a.afloat),arena.cars,arena.response.units.filter(u=>u.hp>0)]
      const list=this.pick(lists),a=this.pick(list),u=a?.obj??a
      if(!u?.body)return
      this.beside(u)
      yield
      this.beside(u)
      this.game.press('KeyZ')
      if(!player.craft)return
    }
    this.note('ride '+player.craft.name)
    const {craft}=player
    if(craft.wings){
      keys.hold('KeyW','ShiftLeft',...craft.wings==='jet'?[]:['Space'])
      yield* this.wait(craft.wings==='jet'?7:2.5)
      keys.hold('KeyW','ShiftLeft','Space')
      player.pitch=.3
      yield* this.wait(1.5)
    }
    for(let n=this.range(2,9);n>0&&player.craft===craft;n--){
      const a=this.chance(.5)&&this.thing(true)
      const go=this.chance(.8)?['KeyW']:['KeyS'],more=this.random('KeyA','KeyD','ShiftLeft','Fire','Space','KeyE')
      for(let i=this.range(20,160);i>0&&player.craft===craft;i--){
        keys.hold(...go,...more)
        if(a&&a.p)this.aim(a.p,.02)
        else keys.lookX=this.range(-9,9)
        yield
      }
      if(this.chance(.2))this.game.press(this.pick(['KeyF','KeyR','KeyQ','Space','KeyT']))
    }
    if(player.craft!==craft)return
    if(this.chance(.4)){
      // Head first into something.
      const a=this.thing(true)
      this.note('crash into '+a?.sort)
      for(let i=400;a&&i>0&&player.craft===craft;i--){
        this.aim(a.p)
        keys.hold('KeyW','ShiftLeft')
        yield
      }
    }
    if(this.chance(.7)&&player.craft)this.game.press('KeyZ')
  }
  beside(u){
    const {player}=this,side=(u.s?.x??3)*.5+1.1
    if(player.craft)return
    player.vanished=false
    player.eye.set(this.pick([-1,1])*side,.3,0).applyQuaternion(u.q).add(u.p)
    if(u.kind==='boat')player.eye.set(u.p.x,Math.max(4,u.p.y+(u.top??6)),u.p.z)
    player.velocity.set(0,0,0)
    this.aim(u.p)
  }

  // --- The switches --------------------------------------------------------
  stars(){
    const n=this.pick([-1,0,1,2,3,4,5,6,6,7,7])
    this.arena.rules.set('stars',n)
    return n
  }
  rule(){
    const name=this.pick(['traffic','people','gravity','invulnerable','endless','disasters']),[value]=this.pick(choicesOf[name])
    this.arena.rules.set(name,this.chance(.5)?choicesOf[name][name==='traffic'||name==='people'||name==='gravity'?1:0][0]:value)
    return name+' '+this.arena.rules[name]
  }
  disaster(){
    const kind=this.pick(DISASTERS)
    return kind+' '+this.arena.disasters.start(kind)
  }
  // Beside a quake or a tornado that is already there.
  flood(){return this.arena.flood.start()}
  burn(){
    const b=this.pick(this.arena.city.towers.filter(b=>b.rows.length))
    if(b)this.arena.blaze.ignite(b,this.pick(this.pick(b.rows).tiles).p.clone(),this.range(1,6))
  }
  bomb(){
    const a=this.thing(this.chance(.5))
    if(a)this.arena.blast(a.p.clone(),this.range(4,17),vec(this.range(-1,1),-1,this.range(-1,1)).normalize())
    return a?.sort
  }
  // Bites the feet of a house away on one side, so that it falls on what stands there.
  raze(){
    const {arena,player:{eye}}=this,up=arena.city.towers.filter(b=>b.rows.length),close=up.filter(b=>Math.hypot(b.x-eye.x,b.z-eye.z)<130)
    const b=this.pick(close.length&&this.chance(.7)?close:up)
    if(!b)return
    const a=this.range(0,6.3),out=t=>(t.p.x-b.x)*Math.cos(a)+(t.p.z-b.z)*Math.sin(a)
    for(const t of b.rows[0].tiles.filter(t=>t.alive&&out(t)>-3).filter((_,i)=>i%3===0).slice(0,12))arena.blast(t.p.clone(),8.5)
    return b.name??''
  }
  steel(){
    const s=this.pick(this.arena.structures.list)
    if(s)this.arena.structures.fell(s,vec(this.range(-1,1),0,this.range(-1,1)))
    return s?.name
  }
  // The power station: its yard, its halls and its towers.
  plant(){
    const {arena}=this,near=o=>o.x>480&&o.z<-180
    const list=[...arena.structures.list.filter(s=>near(s.p??s)).map(s=>s.p),...arena.city.towers.filter(b=>b.rows.length&&near(b)).map(b=>vec(b.x,4,b.z))]
    for(let i=0;i<4&&list.length;i++)arena.blast(this.pick(list).clone(),16)
  }
  rail(){
    const car=this.pick(this.arena.train?.trains.flatMap(t=>t.cars)??[])
    if(car?.p)this.arena.blast(car.p.clone(),this.range(5,12))
  }
  bridge(){
    const b=this.pick(this.arena.bridges)
    for(let i=0;i<3;i++)this.arena.blast(this.pick(b.deck).p.clone(),15)
    return b.k
  }
  mission(){
    const {id}=this.pick(MISSIONS)
    return id+' '+this.arena.missions.start(id)
  }
  giveUp(){this.arena.missions.giveUp()}
  buy(){
    const {career}=this.game,u=this.pick(UPGRADES),level=career.level(u.id),price=priceAt(u,level)
    career.credit(80000)
    if(this.chance(.2))career.toggle(u.id,this.chance(.5))
    return u.id+' '+(price!==null&&career.buy(u.id,price,level))
  }
  summon(){return this.arena.boss.summon()}
  weather(){return this.game.look=this.pick([...looks.map(l=>l.id),'storm'])}
  key(){
    const key=this.pick(['KeyT','KeyN','KeyH','KeyF','KeyQ','KeyR','Space','KeyZ'])
    this.game.press(key)
    if(key==='KeyQ')this.game.keys.down.add('KeyQ')
    return key
  }
}
