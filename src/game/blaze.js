import {seeded,vec} from './common.js'
import {Fire,BURN,SMOULDER,FEEBLE,OUT,COLD,BAYS,LEVELS,MOST} from './blaze-fire.js'
import {burnBay,burnTime,rekindle} from './blaze-spread.js'
import {inspect} from './blaze-steel.js'
import {drown,hose,report,withdraw,windowOf} from './blaze-crews.js'
import {blameless,blasted,firstBay,hear,nextBay} from './blaze-causes.js'
import {Soot} from './blaze-soot.js'
import {above} from './terrain-contact.js'

// Fire that climbs from floor to floor until the frame of the building gives
// way. blaze-spread.js knows how it goes from bay to bay, blaze-steel.js what
// it does to the frame, blaze-crews.js what the city sees of it and
// blaze-causes.js what starts it. Without a fire nothing here costs time.
export const HOUSES=8     // that burn at the same time
const SLICES=15           // every bay has its turn four times a second
const PUBLISH=7           // steps between two versions of the soot
const REST=25             // seconds that a dead fire is kept, should it be lit again
const SOUND=.55           // seconds between two windows that burst, for ears and eyes
const JUMP=12             // metres of street that a fire can cross
const MANY=6              // bays that one cause can light
const SPARKS=.034         // chance per second right next to it
const TALL=9              // storeys that make a tower of a house
const APART=9             // seconds between two warnings that one will fall
const HEARD=60            // metres to the house within which the player is warned
const at=vec()

export class Blaze{
  constructor(arena){
    this.name='blaze'
    this.arena=arena
    this.fires=[]
    this.spare=[]
    this.alight=0         // bays that smoulder or burn, in the whole city
    this.turn=0
    this.rng=seeded(88547)
    this.soot=null        // made for the first fire
    this.dry=[]           // hydrants that are gone
    this.bolt=null
    this.outside=this.inside=this.damp=1
    this.quiet=0
    this.warnAt=0         // when the player may be warned again
  }
  full(){return this.alight>=MOST}
  of(b){return this.fires.find(fire=>fire.b===b)??null}

  // Sets the bay of a building that is nearest to p on fire. At a heat of 1 it
  // takes hold for certain, at 2 or more it lights as many bays at once. Most
  // small flames find nothing and die.
  ignite(b,p,heat=1){
    if(!b?.rows?.length||this.full())return null
    const n=firstBay(b,p)
    if(n<0||n>=BAYS*LEVELS)return null
    let fire=this.of(b)
    const unpaid=blameless(this,p)
    if(!fire){
      if(this.fires.length>=HOUSES)return null
      fire=this.open(b,unpaid,null)
      fire.cause=this.arena.deed?.cause
    }else if(!unpaid&&fire.unpaid){
      // Now it is the player's fire as well.
      fire.unpaid=false
      fire.chain=null
      fire.cause=this.arena.deed?.cause
    }
    if(heat>=2)fire.fuelled=true
    if(fire.stage[n]!==COLD)return fire
    const holds=heat>=1||this.rng()<.1+.7*heat
    fire.kindle(n,!holds?FEEBLE:heat>=.8?BURN:SMOULDER,!holds?18+22*this.rng():heat>=.8?burnTime(b,n/fire.N|0,n%fire.N):6)
    this.alight++
    for(let more=Math.min(MANY,heat|0);more>1&&!this.full();more--){
      const m=nextBay(fire,n)
      if(m<0)break
      fire.kindle(m,SMOULDER,1+5*this.rng())
      this.alight++
    }
    return fire
  }
  open(b,unpaid,chain){
    this.soot??=new Soot()
    this.soot.claim(b)
    const fire=(this.spare.pop()??new Fire()).begin(b,unpaid,chain,this.rng)
    // What has burnt before does not burn again.
    for(const row of b.rows)for(const tile of row.tiles)
      if(this.soot.burnt(b,row.f,tile)>.5)fire.stage[row.f*fire.N+tile.i*b.nz+tile.j]=OUT
    for(const o of this.arena.city.towers)
      if(o!==b&&Math.abs(o.x-b.x)<(o.w+b.w)*.5+JUMP&&Math.abs(o.z-b.z)<(o.d+b.d)*.5+JUMP)fire.near.push(o)
    this.fires.push(fire)
    return fire
  }
  close(fire){
    withdraw(this,fire)
    this.soot.cool(fire.b)
    this.alight-=fire.count
    this.fires.splice(this.fires.indexOf(fire),1)
    fire.b=fire.chain=null
    fire.count=fire.near.length=0
    this.spare.push(fire)
  }

  step(dt){
    const {fires}=this
    if(!fires.length)return
    const rain=this.arena.weather?.rain??0
    this.outside=1-.62*rain
    this.inside=1-.35*rain
    this.damp=1+.3*rain
    this.quiet-=dt
    this.turn=(this.turn+1)%SLICES
    for(let i=fires.length-1;i>=0;i--){
      const fire=fires[i]
      for(let at=this.turn;at<fire.count;at+=SLICES)burnBay(this,fire,at,dt*SLICES)
      hose(this,fire)
      fire.age+=dt
      if((fire.next-=dt)>0)continue
      fire.next+=1
      this.look(fire,1)
    }
    if(this.turn%PUBLISH===0)this.soot.publish()
  }
  // The slow part, once a second for each building.
  look(fire,seconds){
    const {b}=fire,{flood}=this.arena
    if(flood?.active)drown(this,fire,flood.levelAt(b.x,b.z))
    fire.idle=fire.count?0:fire.idle+seconds
    if(!b.rows.length||fire.idle>REST){this.close(fire);return}
    fire.most=Math.max(fire.most,fire.count)
    if(b.rows.length<fire.height){
      fire.height=b.rows.length
      fire.fallen=true
    }else if(fire.fallen&&!b.failure&&!b.front){
      fire.fallen=false
      rekindle(this,fire)
    }
    if(!fire.count){withdraw(this,fire);return}
    this.watch(fire)
    report(this,fire,seconds)
    this.jump(fire)
    inspect(this,fire,seconds)
    this.warn(fire)
  }
  // Everybody sees that it burns. That its frame gives way in a moment nobody sees. There is
  // a mark on it, and whoever stands close by is told as well.
  warn(fire){
    const {arena}=this,{b}=fire,eye=arena.viewer
    if(!fire.doomed||fire.warned||arena.time<this.warnAt)return
    if(eye&&Math.hypot(eye.x-b.x,eye.z-b.z)-Math.min(b.w,b.d)*.5>HEARD)return
    fire.warned=true
    this.warnAt=arena.time+APART
    arena.emit('notice',fire.eye.clone(),1,null,
      {text:(b.levels>=TALL?'Tower':'House')+' about to fall',sub:'Its frame is burnt out. Keep your distance',tone:'bad'})
  }
  // The highest window that burns, where everybody looks.
  watch(fire){
    let top=-1
    for(let i=0;i<fire.count;i++){
      const n=fire.live[i]
      if(n>top&&fire.stage[n]===BURN&&fire.tile(n)?.wall)top=n
    }
    fire.top=top
    if(top>=0)fire.eye.copy(fire.tile(top).p)
  }
  // Across a narrow gap the heat sets the next house on fire.
  jump(fire){
    if(!fire.near.length)return
    const n=fire.live[Math.floor(this.rng()*fire.count)],tile=fire.tile(n)
    if(!tile?.alive||!tile.wall||fire.stage[n]!==BURN)return
    const wind=this.arena.weather?.wind,p=windowOf(fire.b,tile,at,0)
    for(const b of fire.near){
      if(!b.rows.length||p.y>b.top+2||this.of(b))continue
      const x=Math.max(0,Math.abs(p.x-b.x)-b.w*.5),z=Math.max(0,Math.abs(p.z-b.z)-b.d*.5),d=Math.hypot(x,z)
      if(d>JUMP)continue
      const along=wind?((b.x-p.x)*wind.x+(b.z-p.z)*wind.z)/Math.max(1,Math.hypot(b.x-p.x,b.z-p.z))*.06:0
      if(this.rng()>SPARKS*(1-d/(JUMP+2))*this.outside*fire.pace*Math.max(.3,1+along))continue
      if(this.fires.length>=HOUSES||this.full())return
      fire.chain??=this.arena.score?.beginChain(fire.unpaid,fire.cause)
      const next=this.open(b,fire.unpaid,fire.chain),bay=firstBay(b,p)
      next.kindle(bay,SMOULDER,8)
      this.alight++
      return
    }
  }
  // A room bursts into flames and throws its panes into the street.
  burst(fire,tile){
    if(!tile.wall||this.quiet>0)return
    this.quiet=SOUND
    const p=windowOf(fire.b,tile,vec(),.2)
    this.arena.emit('blazeRoar',p,4+Math.min(8,fire.count*.12),p.clone().sub(tile.p).setY(0).normalize(),fire.b)
  }

  event(kind,p,size,dir,obj){hear(this,kind,p,size,dir,obj)}
  blasted(p,radius,hit,source,shot){blasted(this,p,radius,hit,source,shot)}
  // Fire engines stay as long as there is something to put out near them.
  holds(p){
    for(const fire of this.fires)for(const f of fire.posts)
      if(above(f.p)<=28&&(f.p.x-p.x)**2+(f.p.z-p.z)**2<60*60)return true
    return false
  }
  // Whoever is close should run, and whoever is not should look there.
  marks(add){
    for(const {b,doomed} of this.fires)if(doomed)add(at.set(b.x,b.top+5,b.z),'About to fall','bad')
  }
  dispose(){
    for(const fire of this.fires)withdraw(this,fire)
    this.fires.length=this.spare.length=this.dry.length=0
    this.alight=0
    this.soot=this.bolt=null
  }
}
export function createBlaze(arena){return new Blaze(arena)}
