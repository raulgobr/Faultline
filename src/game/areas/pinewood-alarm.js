import {vec} from '../common.js'
import {PINEWOOD} from '../world.js'
import {TOWER} from './pinewood-plan.js'

// The eyes and the voice of the town. The rangers sound the siren when the forest
// burns within ALARM metres of it or a house in it, for as long as the horn is on
// its mast. From the cabin of the fire watch one sees where smoke rises, near and
// far: whoever stands up there gets a mark for every column. Without the cabin nobody
// reports a fire in the wood any more, see wildfire-watch.js.
const ALARM=400,CALM=520          // metres from the edge of the town
const EVERY=8.4                   // seconds that one howl of the siren lasts
const LOOK=.7
const MOST=8,SAME=70              // marks, metres between two columns
const at=vec()
const outside=(x,z)=>Math.hypot(Math.max(PINEWOOD.left-x,0,x-PINEWOOD.right),Math.max(PINEWOOD.top-z,0,z-PINEWOOD.bottom))

export class Alarm{
  constructor(arena,player){
    this.arena=arena
    this.player=player
    const find=role=>arena.structures?.list.find(s=>s.def.role===role)
    this.horn=find('siren')?.ids.get('horn')
    this.tower=find('firewatch')
    this.cabin=this.tower?.ids.get('cabin')
    this.top=this.cabin?this.cabin.p.clone():vec(TOWER.x,TOWER.y+TOWER.deck,TOWER.z)
    this.columns=[]            // {p,home}: where smoke rises, seen from the tower
    this.look=0
    this.howl=0
    this.on=false
    this.watched=!!this.cabin  // somebody looks out for fires
  }
  // Somebody is up in the cabin or on the walk around it.
  get manned(){
    const eye=this.player?.eye
    return !!eye&&this.cabin?.standing&&Math.abs(eye.y-this.top.y)<3.4&&Math.hypot(eye.x-this.top.x,eye.z-this.top.z)<5.4
  }
  // Every column of smoke in the country, merged where two are one.
  survey(){
    const {arena,columns}=this
    let n=0
    const add=(x,y,z,home)=>{
      for(let i=0;i<n;i++)if((columns[i].p.x-x)**2+(columns[i].p.z-z)**2<SAME*SAME){columns[i].home||=home;return}
      if(n>=MOST)return
      const c=columns[n]??={p:vec(),home:false}
      c.p.set(x,y,z)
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
    let least=Infinity
    for(const c of this.columns){
      const d=c.home?0:outside(c.p.x,c.p.z)
      if(d<CALM)least=Math.min(least,d)
    }
    return least
  }
  step(dt){
    if((this.look-=dt)<=0){
      this.look=LOOK
      const {arena}=this
      if(arena.wildfire?.burning||arena.timber?.list.length||arena.blaze?.fires?.length||this.columns.length)this.survey()
      const d=this.columns.length?this.threat():Infinity
      this.on=!!this.horn?.standing&&d<(this.on?CALM:ALARM)
      if(this.watched&&!this.cabin.standing)this.lose()
    }
    if(!this.on){this.howl=0;return}
    if((this.howl-=dt)>0)return
    this.howl=EVERY
    this.arena.emit('townSiren',this.horn.p.clone(),1,null,this.horn)
  }
  lose(){
    this.watched=false
    this.arena.emit('notice',this.top.clone(),1,null,{text:'The fire watch is gone',sub:'No fire engine and no flying boat comes to a forest fire now',tone:'good'})
  }
  marks(add){
    if(this.columns.length&&this.manned)for(const c of this.columns)add(at.copy(c.p),'Smoke','warn')
  }
  // Whoever kicks the camp fire, or blows it up, spreads its embers.
  scattered(o){
    if(o.spread)return
    o.spread=o.out=true
    this.arena.emit('ignite',o.p.clone(),3)
  }
}
