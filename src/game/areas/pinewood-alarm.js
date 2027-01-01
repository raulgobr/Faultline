import {vec} from '../common.js'
import {PINEWOOD} from '../world.js'
import {TOWER} from './pinewood-plan.js'

// The eyes and the voice of the town. The rangers sound the siren when the forest
// burns within ALARM metres of it or a house in it, for as long as the horn is on
// its mast. From the cabin of the fire watch one sees where smoke rises, near and
// far: whoever stands up there gets a mark for every column, and whoever is near
// the town one for those around it, as long as the tower stands.
const ALARM=400,CALM=520          // metres from the edge of the town
const EVERY=8.4                   // seconds that one howl of the siren lasts
const LOOK=.7,NEAR=700            // metres from the tower at which its news are still of use
const REPORTS=1500,MOST=8,SAME=70 // metres around the tower, marks, metres between two columns
const HOUR=['north','north-east','east','south-east','south','south-west','west','north-west']
const at=vec()
const outside=(x,z)=>Math.hypot(Math.max(PINEWOOD.left-x,0,x-PINEWOOD.right),Math.max(PINEWOOD.top-z,0,z-PINEWOOD.bottom))
export const bearing=(x,z)=>HOUR[(Math.round(Math.atan2(x,-z)/(Math.PI/4))+8)%8]

export class Alarm{
  constructor(arena,player){
    this.arena=arena
    this.player=player
    const find=role=>arena.structures?.list.find(s=>s.def.role===role)
    this.horn=find('siren')?.ids.get('horn')
    this.tower=find('firewatch')
    this.cabin=this.tower?.ids.get('cabin')
    this.top=this.cabin?this.cabin.p.clone():vec(TOWER.x,TOWER.y+TOWER.deck,TOWER.z)
    this.columns=[]            // {p,far,home}: where smoke rises, seen from the tower
    this.look=0
    this.howl=0
    this.on=false
    this.told=false
  }
  // Somebody is up in the cabin or on the walk around it.
  get manned(){
    const eye=this.player?.eye
    return !!eye&&this.cabin?.standing&&Math.abs(eye.y-this.top.y)<3.4&&Math.hypot(eye.x-this.top.x,eye.z-this.top.z)<5.4
  }
  get near(){
    const eye=this.player?.eye
    return !!eye&&Math.hypot(eye.x-this.top.x,eye.z-this.top.z)<NEAR
  }
  // Every column of smoke in the country, merged where two are one.
  survey(){
    const {arena,columns}=this
    let n=0
    const add=(x,y,z,home)=>{
      for(let i=0;i<n;i++)if((columns[i].p.x-x)**2+(columns[i].p.z-z)**2<SAME*SAME){columns[i].home||=home;return}
      if(n>=MOST)return
      const c=columns[n]??={p:vec(),far:0,home:false}
      c.p.set(x,y,z)
      c.far=Math.hypot(x-this.top.x,z-this.top.z)
      c.home=home
      n++
    }
    for(const b of arena.wildfire?.plumes?.list??[])add(b.p.x,b.p.y+(b.tall??20),b.p.z,false)
    for(const f of arena.timber?.list??[])if(f.heat>.3)add(f.p.x,f.p.y+9,f.p.z,outside(f.p.x,f.p.z)===0)
    for(const f of arena.blaze?.fires??[])if(f.b)add(f.b.x,(f.b.top??20)+8,f.b.z,false)
    columns.length=n
  }
  // How near the closest fire is that the town has to fear, or Infinity.
  threat(){
    let least=Infinity,who=null
    for(const c of this.columns){
      const d=c.home?0:outside(c.p.x,c.p.z)
      if(d<least&&(c.home||d<CALM)){least=d;who=c}
    }
    this.nearest=who
    return least
  }
  step(dt){
    if((this.look-=dt)<=0){
      this.look=LOOK
      const {arena}=this
      if(arena.wildfire?.burning||arena.timber?.list.length||arena.blaze?.fires?.length||this.columns.length)this.survey()
      const d=this.columns.length?this.threat():Infinity
      this.on=!!this.horn?.standing&&d<(this.on?CALM:ALARM)
      // Once for each fire, and only to somebody who is around.
      if(!this.on)this.told=false
      else if(!this.told&&this.near){this.told=true;this.report(d)}
    }
    if(!this.on){this.howl=0;return}
    if((this.howl-=dt)>0)return
    this.howl=EVERY
    this.arena.emit('townSiren',this.horn.p.clone(),1,null,this.horn)
  }
  report(d){
    const {arena,nearest}=this
    const x=nearest.p.x-(PINEWOOD.left+PINEWOOD.right)/2,z=nearest.p.z-(PINEWOOD.top+PINEWOOD.bottom)/2
    arena.emit('notice',this.horn.p.clone(),1,null,{text:'Pinewood sounds the siren',tone:'warn',
      sub:d?`Fire watch: smoke ${Math.max(10,Math.round(d/10)*10)} m to the ${bearing(x,z)}`:'A house in the town is on fire'})
  }
  marks(add){
    const {columns}=this
    if(!columns.length||!this.cabin?.standing)return
    const all=this.manned
    if(!all&&!this.near)return
    for(const c of columns)if(all||c.far<REPORTS&&!c.home)add(at.copy(c.p),'Smoke','warn')
  }
  // Whoever kicks the camp fire, or blows it up, spreads its embers.
  scattered(o){
    if(o.spread)return
    o.spread=o.out=true
    this.arena.emit('ignite',o.p.clone(),3)
  }
}
