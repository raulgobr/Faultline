import {NATURE} from './world.js'
import {CELL,heightAt,terrainGrid} from './terrain.js'
import {growthAt} from './country-cover-field.js'
import {CARPETS} from './country-cover-kinds.js'
import {treadTrails} from './country-cover-trails.js'

// What the plants of the open country suffer: feet and vehicles press them flat,
// blasts lay them outwards and scorch them, a low helicopter blows them aside, and
// where wildfire.js has been they are black until the first green comes again.
const FEET=.66,STRIDE=.2       // metres
const OTHERS=4                 // steps between two looks at everybody else
const FLYING=1.1               // metres over the ground from which nothing is pressed
const WASH=26                  // metres under a rotor that still stir the grass
const SPROUT=100,GREEN=260     // seconds after a fire: the first green, and all of it
const LOOK=.5                  // seconds between two looks at the fire
// How loud it is to run through them, 0 to 1.
const LOUD={meadow:.5,wood:.4,heath:.7,scree:.12,wheat:1,maize:1,sunflower:.9,cabbage:.55,reed:1,stubble:.8,pasture:.15}
const growth={}

export class Wear{
  constructor(arena,player,tread){
    this.arena=arena
    this.player=player
    this.tread=tread
    tread.fresh=(...ends)=>treadTrails(tread,...ends)
    this.downwash=new Float32Array(4)
    this.turn=0
    this.x=this.z=NaN
    this.rustle=0              // what the player hears of it, see audio-country.js
    this.loud=0                // plants that he stands in
    this.way=0                 // metres since the last step
    this.revision=0
    this.looked=-LOOK
    this.since=null            // when the squares of the terrain have burnt out
    this.burnt=(x,z)=>this.burntAt(x,z)
  }

  // --- trodden -----------------------------------------------------------------------
  step(eye,dt){
    const {tread,player,arena}=this
    this.way=0
    tread.follow(eye.x,eye.z)
    const own=player?.craft?.obj
    if(own){
      this.heard(own.p,own.p.y-heightAt(own.p.x,own.p.z)<2.5)
      this.roll(own,own.v??own.beforeV)
    }
    else if(player?.eye)this.walk(player.eye)
    this.rustle+=(this.loud*Math.min(1,this.way/dt/5.5)-this.rustle)*Math.min(1,dt*9)
    if((this.turn=(this.turn+1)%OTHERS)!==0)return
    for(const o of arena.active)if(o!==own&&o.p.z<NATURE.bottom)this.roll(o,o.beforeV)
    for(const u of arena.response?.units??[])if(u!==own&&u.p.z<NATURE.bottom)this.roll(u,u.v)
  }
  walk(eye){
    const dx=eye.x-this.x,dz=eye.z-this.z,low=eye.z<NATURE.bottom&&eye.y-heightAt(eye.x,eye.z)<2.3
    this.heard(eye,low)
    if(dx*dx+dz*dz<STRIDE*STRIDE)return
    this.x=eye.x
    this.z=eye.z
    if(!low)return
    this.tread.press(eye.x,eye.z,FEET,dx||0,dz||0,.82)
  }
  heard(p,low){
    const x=p.x-this.lastX,z=p.z-this.lastZ
    this.lastX=p.x
    this.lastZ=p.z
    this.way=low?Math.min(1,Math.hypot(x,z))||0:0
    if(!low)this.loud=0
    else if(this.way>0){
      const {kind,many}=growthAt(p.x,p.z,growth)
      this.loud=kind<0?0:(LOUD[CARPETS[kind].name]??.3)*Math.min(1,.3+many)
    }
  }
  // A lane as wide as the hull. What lies still has pressed its bed once.
  roll(o,v){
    const {p,s}=o,pace=v?Math.abs(v.x)+Math.abs(v.z):0
    if(o.bedded&&pace<.3)return
    if(p.y-Math.min(s.x,s.y,s.z)*.5-heightAt(p.x,p.z)>FLYING)return
    o.bedded=pace<.3
    this.tread.press(p.x,p.z,Math.max(.6,Math.min(s.x,s.z)*.58),v?.x??0,v?.z??0,.97)
  }
  blast(p,radius){
    if(p.z-radius>NATURE.bottom||p.y-heightAt(p.x,p.z)>radius*.6)return
    this.tread.press(p.x,p.z,Math.min(18,radius*.95),0,0,1)
    this.tread.press(p.x,p.z,Math.min(9,radius*.5),0,0,1,1)
  }

  // --- rotor wind ----------------------------------------------------------------------
  // The strongest one near the eye. The shader knows one at a time.
  wind(eye){
    const {downwash,player,arena}=this,craft=player?.craft
    downwash[3]=0
    if(craft?.flight&&craft.wings!=='jet')this.stir(craft.obj.p,craft.flight.power??1,eye)
    for(const u of arena.response?.units??[])if(u.kind==='helicopter'&&u.hp>0&&u!==craft?.obj)this.stir(u.p,1,eye)
  }
  stir(p,power,eye){
    if(p.z>NATURE.bottom+20||Math.abs(p.x-eye.x)+Math.abs(p.z-eye.z)>150)return
    const high=p.y-heightAt(p.x,p.z),force=(1-high/WASH)*power*power
    if(force<=this.downwash[3])return
    this.downwash[0]=p.x
    this.downwash[1]=p.z
    this.downwash[2]=11+high*.35
    this.downwash[3]=Math.min(1,force*1.25)
  }

  // --- burnt -----------------------------------------------------------------------------
  // True when tiles that have been worked out no longer look as they should.
  stale(){
    const {wildfire,time}=this.arena
    if(!wildfire||time-this.looked<LOOK&&time>=this.looked)return false
    this.looked=time
    if(wildfire.revision!==this.revision){
      this.revision=wildfire.revision
      this.note(wildfire.cells,time)
      return true
    }
    return this.growing&&(this.ticks=(this.ticks??0)+1)%12===0
  }
  note(cells,time){
    this.since??=new Float32Array(cells.length).fill(NaN)
    const {since}=this
    this.growing=false
    for(let k=0;k<cells.length;k++){
      if(cells[k]<250){since[k]=NaN;continue}
      if(since[k]!==since[k])since[k]=time
      this.growing=true
    }
  }
  // 0 whole .. 1 burnt out .. 2 green again, between the points of the terrain.
  burntAt(x,z){
    const cells=this.arena.wildfire?.cells
    if(!cells||!this.since)return 0
    const {wide,deep,left,top}=terrainGrid(),u=(x-left)/CELL,v=(z-top)/CELL,i=Math.floor(u),j=Math.floor(v)
    if(i<0||j<0||i>=wide-1||j>=deep-1)return 0
    const a=u-i,b=v-j,k=j*wide+i
    const c=(cells[k]*(1-a)+cells[k+1]*a)*(1-b)+(cells[k+wide]*(1-a)+cells[k+wide+1]*a)*b
    if(c<250)return c/255
    const age=this.arena.time-this.since[Math.round(v)*wide+Math.round(u)]
    return age>SPROUT?1+Math.min(1,(age-SPROUT)/(GREEN-SPROUT)):1
  }
}
