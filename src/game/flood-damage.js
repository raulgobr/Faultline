import {H,vec,clamp} from './common.js'
import {breakTile} from './block.js'
import {blame} from './score.js'

// What the front breaks: panes and panels of the ground floors that face it, the
// light steel in its way, and every fire that is low enough. A sound house loses
// nothing that carries it, one that was close to falling may go.
const SHOWN=210,BROKEN=125   // metres from the viewer for spray and for damage
const LATE=5              // seconds after which nobody has seen it happen
const SPARE=.86           // share of its strength that the ground floor keeps
const WEAK=.7             // below this share the water does not ask
const PAUSE=9             // steps between two houses that are opened
const SHARE=.34           // of the bays along the front
const at=vec(),out=vec(),flow=vec(),none=[]

export class Breach{
  constructor(flood){
    this.flood=flood
    this.arena=flood.arena
    this.done=new Set()
    this.next=this.rest=0
  }
  begin(){
    this.done.clear()
    this.next=this.rest=0
  }
  end(){this.done.clear()}
  dispose(){this.done.clear()}

  step(){
    const {arena}=this,{towers}=arena.city,{length}=towers
    this.rest--
    for(let i=0;i<4&&length;i++){
      this.next=(this.next+1)%length
      this.meet(towers[this.next])
    }
    if(this.next%16<4)this.quench()
    if(this.next%8<4)this.steel()
  }
  // The middle of the side that looks towards the sea, a little in front of it.
  front(b){
    const {dx,dz}=this.flood.field
    out.set(-dx,0,-dz)
    return at.set(b.x-dx*(b.w*.5+2.5),0,b.z-dz*(b.d*.5+2.5))
  }
  meet(b){
    const {flood,arena,done}=this
    if(!b.rows.length||done.has(b))return
    const p=this.front(b),late=flood.time-flood.field.arrival(p.x,p.z)
    if(late<.25||this.rest>0&&late<LATE-1)return
    done.add(b)
    const eye=arena.viewer??flood.origin,d=Math.hypot(b.x-eye.x,b.z-eye.z)
    if(late>LATE||d>SHOWN)return
    const gain=flood.field.strength(p.x,p.z)
    if(gain<.4)return
    const wide=flood.field.dx?b.d:b.w
    arena.emit('floodHit',vec(p.x+out.x*.4,1.5,p.z+out.z*.4),wide*.5*clamp(gain,.5,1.1),out.clone(),b)
    if(d>BROKEN)return
    this.rest=PAUSE
    blame(arena,true,()=>this.open(b,p,gain))
  }
  open(b,p,gain){
    const row=b.rows[0],{dx,dz}=this.flood.field,line=[]
    if(!row?.tiles)return
    for(let k=0;k<row.tiles.length;k++){
      const i=Math.floor(k/b.nz),j=k%b.nz,tile=row.tiles[k]
      if(tile?.alive&&!(tile.strength>1)&&(dx?i===(dx>0?0:b.nx-1):j===(dz>0?0:b.nz-1)))line.push(tile)
    }
    const weak=row.load<row.capacity*WEAK,floor=row.capacity*SPARE
    let most=Math.ceil(line.length*SHARE*Math.min(1,gain))
    const lost=[]
    while(most-->0&&line.length){
      const [tile]=line.splice(Math.floor(this.arena.random()*line.length),1)
      if(!weak&&(b.failure||row.load-tile.strength<floor))break
      if(breakTile(row,tile))lost.push(tile)
    }
    this.arena.emit('facadeBurst',vec(p.x-out.x*2,H*.5,p.z-out.z*2),(dx?b.d:b.w)*.5,out.clone())
    if(lost.length)this.arena.wound(b,lost,vec(p.x,H*.45,p.z),'cut')
  }

  // Flames below the surface. Burning floors only while somebody is close.
  quench(){
    const {arena,flood}=this
    for(const f of arena.fx?.fires??none)if(!f.submerged&&f.p&&flood.levelAt(f.p.x,f.p.z)>f.p.y)f.submerged=true
    const blaze=arena.blaze
    if(!blaze?.fires?.length||!blaze.close)return
    for(let i=blaze.fires.length-1;i>=0;i--){
      const fire=blaze.fires[i],{b}=fire
      if(b?.rows.length&&fire.count&&fire.top!==undefined&&fire.top<1&&flood.levelAt(b.x,b.z)>1)blaze.close(fire)
    }
  }
  // Light steel bends, heavy steel only shows marks.
  steel(){
    const {structures,viewer}=this.arena
    if(!structures?.list?.length||!viewer)return
    const s=structures.list[this.count=((this.count??0)+1)%structures.list.length],{flood}=this
    if(Math.hypot(s.p.x-viewer.x,s.p.z-viewer.z)>BROKEN)return
    const late=flood.time-flood.field.arrival(s.p.x,s.p.z)
    if(late<0||late>LATE||this.done.has(s))return
    this.done.add(s)
    flood.flowAt(s.p.x,s.p.z,flow)
    blame(this.arena,true,()=>{
      for(const m of s.members)if(m.standing&&m.p.y<6&&m.mass<4)structures.strike(m,60,m.p,flow.clone().normalize())
    })
  }
}
