import {vec} from './common.js'

// What keeps the cores of Dynamo Flats cool, and what a blow does to the domes over
// them. The cooling towers and the pumps lie in one circuit, so the weaker of the two
// counts. The pumps run on the current of the grid and, once that is gone, on two diesel
// engines. Without either nothing moves the water, and the cores are lost in seconds.
export const NEED=.6           // share of the cooling that the cores cannot do without
const WORKS=.7                 // share of its members with which a machine still works
const CREW=.12,CREWS=3         // what a fire engine at the core adds, and how many count
const STAFF=.06                // what the people of the station add with hoses and valves
const NEAR=150                 // metres from the core within which an engine helps
const SCARED=9                 // seconds that a blast nearby keeps all of them away
const OPEN=.01                 // share of its mass that a dome may lose: one hole is enough
const CRACKED=.08              // the same for a house of bays
const roles=new Map([['cooling','towers'],['pump','pumps'],['diesel','diesels'],['gas','diesels']])

// A machine is counted again only when something of it has gone.
class Machine{
  constructor(s){
    this.s=s
    this.all=s.members.length
    this.revision=-1
    this.runs=true
  }
  works(){
    const {s}=this
    if(this.revision!==s.revision){
      this.revision=s.revision
      let n=0
      for(const m of s.members)if(m.standing)n++
      this.runs=!s.down&&n>=this.all*WORKS
    }
    // What a flood has reached stands there and is lost all the same, see areas/power-plant.js.
    return this.runs&&!this.s.drowned
  }
}

// The house over one core: a structure, or a building made of bays.
export class Dome{
  constructor(o){
    this.o=o
    this.tower=!!o.rows
    this.p=this.tower?vec(o.x,0,o.z):o.p.clone()
    this.radius=this.tower?Math.hypot(o.w,o.d)*.5:o.radius
    this.height=this.tower?o.top:o.height
    this.whole=this.left()
    this.seen=this.state()
    this.broken=false
  }
  state(){return this.tower?this.o.shapeCache:this.o.revision}
  left(){
    let sum=0
    if(this.tower)for(const row of this.o.rows)sum+=row.tiles.length-row.scar
    else for(const m of this.o.members)if(m.standing)sum+=m.mass
    return sum
  }
  open(){
    const now=this.state()
    if(now!==this.seen){
      this.seen=now
      this.broken||=!!this.o.down||this.left()<this.whole*(1-(this.tower?CRACKED:OPEN))
    }
    return this.broken
  }
  // Metres between a place and its wall.
  gap(p){return Math.max(0,Math.hypot(p.x-this.p.x,p.z-this.p.z)-this.radius,p.y-this.height)}
}

const share=list=>{
  if(!list.length)return 1
  let n=0
  for(let i=0;i<list.length;i++)if(list[i].works())n++
  return n/list.length
}

export class Cooling{
  constructor(arena){
    this.arena=arena
    this.towers=[]
    this.pumps=[]
    this.diesels=[]
    const own=arena.structures.list.filter(s=>s.area==='power'),domes=own.filter(s=>s.def.role==='dome')
    for(const s of own){
      const list=this[roles.get(s.def.role)]
      if(list)list.push(new Machine(s))
    }
    // Without domes the boiler houses are what is left to lose.
    this.domes=(domes.length?domes:arena.plant?.boilers??[]).map(o=>new Dome(o))
    this.quiet=0           // until then nobody dares to come close
    this.crews=0
    this.engines=0         // diesels that still run
    this.look()
  }
  scare(){this.quiet=this.arena.time+SCARED}
  look(){
    const {arena,domes}=this,home=domes[0]?.p
    this.tower=share(this.towers)
    // Running down on the diesels alone is enough for one circuit and a half.
    this.current=!home||(arena.power?.lit(home.x,home.z)??true)
    this.engines=0
    for(const m of this.diesels)if(m.works())this.engines++
    const drive=this.current?1:this.diesels.length?this.engines/this.diesels.length:0
    this.dry=!drive        // not one pump turns
    this.pump=Math.min(share(this.pumps),drive)
    this.own=Math.min(this.tower,this.pump)
    this.crews=0
    if(home&&arena.time>=this.quiet)for(const u of arena.response?.units??[]){
      if(u.kind==='engine'&&u.hp>0&&u.stopped&&Math.hypot(u.p.x-home.x,u.p.z-home.z)<NEAR&&++this.crews===CREWS)break
    }
    this.help=arena.time<this.quiet?0:STAFF+CREW*this.crews
    return this.share=Math.min(1,this.own+this.help)
  }
  // Whether a disaster or the city's own forces have broken what is lost: this dome, or
  // without one every machine that has stopped. The player answers for the rest.
  blameless(dome){
    if(dome)return !!(dome.o.unpaid??dome.o.latest?.chain?.unpaid)
    const lost=[...this.towers,...this.pumps,...this.diesels].filter(m=>!m.works())
    return lost.length>0&&lost.every(m=>m.s.unpaid)
  }
  // What is missing, for the card.
  fault(){
    if(!this.current&&this.pump<NEED)return 'No current for the pumps'
    if(this.pump<this.tower)return 'Pumps are lost'
    return 'Cooling towers are lost'
  }
}
