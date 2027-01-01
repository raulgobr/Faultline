import {vec} from './common.js'
import {KINDS,KIND} from './birds-kinds.js'
import {Pool,FLY,POOL} from './birds-pool.js'
import {flyFlock} from './birds-flight.js'
import {SWAY,flockStep,leave,roomToFly} from './birds-flock.js'
import {standFlock} from './birds-ground.js'
import {Places} from './birds-places.js'
import {alarm,flee,hear,raise,smoky,watch} from './birds-fright.js'
import {drawBirds} from './birds-view.js'
import {Fallen,burst,shot} from './birds-fall.js'
import {Company} from './birds-company.js'
import {WATER,groundAt,landAt} from './world.js'

// Flocks over the streets, the water and the hills. A system of systems.js:
// arena.birds. Only the birds around the player exist. They come out of the cells of
// birds-places.js as he gets near and go back into them behind him.
//   scare(p,reach)   for everybody who makes a noise that is no event
//   pool             the birds, see birds-pool.js
const {sin,cos,min,PI}=Math
const LOOK=.25                        // seconds between two looks for new places
// How near its place has to be for a flock to exist, by kind.
const near={pigeon:105,gull:170,crow:150,starling:120,sparrow:60,goose:240,eagle:620,swallow:100,swarm:300}
const REACH=KINDS.map(k=>near[k.name])
const FAR=70                         // metres from which a flock is drawn and moved with less care
const COMES=115,SEEN=90               // metres that a flock comes from, and as far as one sees a pigeon appear
const CROWDED=POOL-70                 // the rest is for those that only pass
const GEESE=[70,150],CLOUD=150
const HIDDEN=75                       // over roofs higher than this nobody would see the starlings
// Rounds and pellets, true for those that spread, and what a blast is to a bird.
const shots={shoot:false,auto:false,rifle:false,shotgun:true},blasts={blast:1,petrolBlast:16,gasBurst:7,chargeBlow:8,planeCrash:22}

export class Birds{
  constructor(arena,player){
    this.name='birds'
    this.arena=arena
    this.player=player
    this.pool=new Pool()
    this.places=new Places(arena)
    this.fallen=new Fallen(this)
    this.company=new Company(this)
    this.tick=0
    this.time=0
    this.next=0
    this.turn=0
    this.geeseAt=18
    this.fresh=true            // the first look fills the streets at once
    this.lastX=this.lastZ=0
    this.cloudAt=0
    this.silentUntil=-1
    this.dead=null
    this.heard='';this.heardAt=-9;this.called=-9
    this.spotted=vec()
    this.sky={wet:false,night:false,dusk:false}
  }
  get eye(){return this.player?.eye??this.arena.viewer}
  scare(p,reach=40){return alarm(this,p.x,p.z,reach,.8)}
  event(kind,p,size,dir){
    if(kind==='birdsRise')return
    if(shots[kind]!==undefined)shot(this,p,dir,shots[kind])
    else if(blasts[kind])burst(this,p,blasts[kind]*(kind==='blast'?size:1))
    hear(this,kind,p,size)
  }
  weather(){
    const {look,weather}=this.arena,sky=this.sky
    sky.wet=look==='storm'||!!weather?.storm||(weather?.rain??0)>.5
    sky.night=look==='night'
    sky.dusk=look==='gold'
  }
  // May this place have its birds now?
  open(place){
    const {arena,sky,dead}=this
    if(arena.time<place.quiet||arena.time<this.silentUntil||sky.wet||!place.stands())return false
    if(dead&&(place.x-dead.x)**2+(place.z-dead.z)**2<dead.r*dead.r)return false
    if(smoky(arena,place))return false
    // At night the pigeons sleep on their ledges and gulls sit under the lamps.
    return !sky.night||place.fits==='perch'||!!place.afloat
  }
  // The birds of a place. They are there as if they had always been, or they come
  // flying if somebody may be looking.
  people(place,come=false){
    const {pool}=this,f=pool.gather()
    if(!f)return null
    f.kind=place.kind
    f.place=place
    place.flock=f
    place.asleep=this.sky.night
    f.x=f.fx=f.cx=place.x;f.y=place.y;f.z=f.fz=f.cz=place.z
    f.spread=place.spread??1.15*Math.cbrt(place.count)
    f.high=place.high??(place.ground?11:7)
    this.places.walls(f,f.x,f.z)
    if(place.sky){
      f.mode='mill';f.wide=place.wide;f.deep=place.deep
      f.follow=place.follow??null
      const from=come?this.origin(f):f
      for(let n=0;n<place.count;n++)this.aloft(f,from.x+(pool.dice()-.5)*f.wide*1.6,f.y+f.high,from.z+(pool.dice()-.5)*f.deep*1.6)
      if(!come)for(let n=0;n<(place.seats?.length??0);n+=2){
        const i=pool.hatch(f,f.x,f.y,f.z)
        if(i>=0)place.spot(pool,f,i)
      }
    }else if(come){
      roomToFly(f)
      const from=this.origin(f)
      // Nobody looks for a spot before they are here.
      f.mode='circle';f.calm=COMES/KINDS[f.kind].cruise+1+pool.dice()*3
      f.lx=from.x;f.ly=f.y+f.high;f.lz=from.z
      for(let n=0;n<place.count;n++)this.aloft(f,from.x+(pool.dice()-.5)*f.spread*3,f.ly+(pool.dice()-.5)*3,from.z+(pool.dice()-.5)*f.spread*3)
    }else{
      roomToFly(f)
      for(let n=0;n<place.count;n++){
        const i=pool.hatch(f,f.x,f.y,f.z)
        if(i<0)break
        place.spot(pool,f,i)
        pool.x[i]=pool.tx[i];pool.y[i]=pool.ty[i];pool.z[i]=pool.tz[i]
        if(!place.ground)pool.yaw[i]=pool.face[i]
      }
    }
    if(!f.count){f.alive=false;place.flock=null}
    return f
  }
  // Where a flock comes from: a way off, and no tower stands in between.
  origin(f){
    const {pool,places}=this
    for(let n=0;n<9;n++){
      const a=pool.dice()*PI*2,dx=cos(a)*COMES,dz=sin(a)*COMES
      if(places.highest(f.x,f.z,7,dx,dz)<f.y+f.high-2)return {x:f.x+dx,z:f.z+dz}
    }
    return f
  }
  aloft(f,x,y,z,vx=0,vz=0){
    const {pool}=this,i=pool.hatch(f,x,y,z)
    if(i<0)return -1
    pool.state[i]=FLY
    pool.since[i]=4
    pool.vx[i]=vx||sin(pool.yaw[i])*-5;pool.vz[i]=vz||cos(pool.yaw[i])*-5
    pool.beat[i]=.8
    return i
  }
  // Whether the place was in the last picture.
  seen(place,eye){return !!this.scene?.visible(place.x-eye.x,place.y-eye.y,place.z-eye.z,(place.r??10)+(place.high??4))}
  // Fills the places around the player, the nearest first, and empties those behind.
  refresh(){
    const {pool,places,eye}=this
    if(!eye)return
    this.weather()
    for(const f of pool.flocks){
      if(!f.alive)continue
      const dx=f.lx-eye.x,dz=f.lz-eye.z,x=f.x-eye.x,z=f.z-eye.z,far=REACH[f.kind]*1.3+(f.mode==='vee'||f.mode==='cloud'?420:40)
      f.far=Math.min(dx*dx+dz*dz,x*x+z*z)>FAR*FAR
      if(f.leaving||f.mode==='vee'||f.mode==='cloud'?dx*dx+dz*dz>far*far||f.leaving&&f.age>45:x*x+z*z>far*far)this.dismiss(f)
      // The light may have changed since they came.
      else if(f.mode==='cloud'&&!this.sky.dusk)leave(pool,f)
      else if(f.place&&!f.leaving&&(this.sky.wet||this.sky.night&&f.place.fits!=='perch'&&!f.place.afloat))flee(this,f,f.x,f.z,20)
      else if(f.place)f.place.asleep=this.sky.night
    }
    if(this.sky.wet||this.arena.time<this.silentUntil){this.fresh=false;return}
    // Somebody who was carried off to another place finds it as if it had always been there.
    if((eye.x-this.lastX)**2+(eye.z-this.lastZ)**2>3600)this.fresh=true
    this.lastX=eye.x;this.lastZ=eye.z
    const i=Math.floor(eye.x/56),j=Math.floor(eye.z/56),r=this.fresh?3:4
    for(let turns=this.fresh?18:1;turns>0&&pool.count<CROWDED;turns--){
      let best=null,least=1e9
      for(let a=i-r;a<=i+r;a++)for(let b=j-r,list=places.at(a,b),n=0;b<=j+r;n++){
        if(n>=list.length){n=-1;if(++b<=j+r)list=places.at(a,b);continue}
        const place=list[n]
        if(place.flock)continue
        const x=place.x-eye.x,z=place.z-eye.z,d=x*x+z*z,reach=REACH[place.kind]
        if(d>reach*reach||d>=least||eye.y-place.y>reach||!this.open(place))continue
        best=place;least=d
      }
      if(!best||!this.people(best,!this.fresh&&(best.sky||least<SEEN*SEEN)&&this.seen(best,eye)))break
    }
    for(let turns=this.fresh?4:1;turns>0&&pool.left>24;turns--){
      const place=this.company.next(eye)
      if(!place||!this.people(place,!this.fresh&&this.seen(place,eye)))break
    }
    this.fresh=false
    this.visitors(eye)
  }
  // Geese on their way south, and the cloud of starlings at dusk.
  visitors(eye){
    const {pool,sky,arena,cloud}=this
    if(sky.night)return
    if(this.time>this.geeseAt&&pool.left>16){
      this.geeseAt=this.time+GEESE[0]+pool.dice()*(GEESE[1]-GEESE[0])
      const f=pool.gather()
      if(f){
        const a=pool.dice()*PI*2,side=(pool.dice()-.5)*180,v=KINDS[KIND.goose].cruise,dx=cos(a),dz=sin(a)
        f.kind=KIND.goose;f.mode='vee'
        f.x=f.lx=eye.x-dx*430-dz*side;f.z=f.lz=eye.z-dz*430+dx*side
        f.high=Math.max(eye.y<60&&landAt(eye.x,eye.z)?70+pool.dice()*25:45,this.places.highest(f.x,f.z,35,dx*950,dz*950)+12)
        f.y=f.ly=Math.max(WATER,groundAt(f.lx,f.lz))+f.high
        f.lvx=dx*v;f.lvz=dz*v
        for(let n=0,many=9+pool.dice()*5|0;n<many;n++){
          const row=(n+1)/2|0,s=n&1?1:-1
          this.aloft(f,f.lx-dx*row*1.6-dz*s*row*1.5,f.ly,f.lz-dz*row*1.6+dx*s*row*1.5,f.lvx,f.lvz)
        }
      }
    }
    if(sky.dusk&&!cloud&&pool.left>90&&arena.time>this.cloudAt)this.gatherCloud(eye)
  }
  // Out over the water or a park, where the sky is open, or well above the roofs.
  gatherCloud(eye){
    const {pool}=this
    let x=0,z=0,roofs=Infinity
    for(let n=0;n<14&&roofs>0;n++){
      const a=pool.dice()*PI*2,d=85+pool.dice()*45,px=eye.x+cos(a)*d,pz=eye.z+sin(a)*d,top=this.places.highest(px,pz,85)
      if(top<roofs){x=px;z=pz;roofs=top}
    }
    const f=roofs<HIDDEN?pool.gather():null
    if(!f){this.cloudAt=this.arena.time+15;return}
    f.kind=KIND.swarm;f.mode='cloud'
    f.x=f.lx=x;f.z=f.lz=z;f.y=Math.max(WATER,groundAt(x,z))
    f.wide=26;f.deep=34
    f.high=Math.max(landAt(x,z)?62:52,roofs+SWAY+22)
    for(let n=min(CLOUD,pool.left-30);n>0;n--)this.aloft(f,x+(pool.dice()-.5)*40,f.y+f.high+(pool.dice()-.5)*12,z+(pool.dice()-.5)*40)
  }
  dismiss(f){this.pool.disperse(f)}
  // The starlings that are out now, if any.
  get cloud(){
    for(const f of this.pool.flocks)if(f.alive&&f.kind===KIND.swarm)return f
    return null
  }
  step(dt){
    const {pool}=this
    this.time+=dt
    this.tick++
    if((this.next-=dt)<=0){this.next=LOOK;this.refresh()}
    // One flock after the other looks who is coming.
    const seen=pool.flocks[this.turn=(this.turn+1)%pool.flocks.length]
    if(seen.alive)watch(this,seen)
    for(const f of pool.flocks){
      if(!f.alive)continue
      flockStep(pool,f,dt)
      if(f.mode!=='rest'||f.flying)flyFlock(pool,f,dt,this.tick,this.time)
      if(f.mode==='mill'&&!f.place?.carry)continue
      const gone=standFlock(pool,f,dt,this.tick)
      // When a few go up the rest follows.
      f.place?.carry?.(pool,f)
      if(gone&&f.mode==='rest')raise(this,f,f.fx,f.fz,.35)
    }
    this.company.aircraft()
    this.fallen.step(dt)
  }
  draw(scene,view,castShadows){
    this.scene=scene
    this.drawn=drawBirds(this.pool,scene,view,castShadows)
    this.fallen.draw(scene)
  }
  dispose(){for(const f of this.pool.flocks)if(f.alive)this.dismiss(f)}
}
export function createBirds(arena,player){return new Birds(arena,player)}
