import {PITCH,clamp,vec} from './common.js'
import {cellMiddle,cellsIn,generator} from './power.js'
import {CAUSES,HEARTS,OLD_MAIN,QUARTERS,floorsIn,gridOf,housesOf} from './districts-causes.js'
import {News} from './districts-news.js'

// What cuts the lines of the 18 districts, and what follows from it. By any means: it looks
// at what stands, not at who did it. Everywhere the power is cut once half of the blocks are
// dark, the water with three hydrants or mains that break within three minutes, and a
// district falls with half of its floors. Besides that, and with the things in
// districts-causes.js:
//
//   central    both petrol stations, two of the four bridges, the Needle and the television
//              mast together. Both quay substations are half of its blocks
//   north      its substation, the water tower of Fernhill, the bridge or the dam road
//   fort       radar, radome and mast are the heart of command. Two generators, the fuel point
//   docks      power: two of four gantry cranes. Fuel: two of three portal cranes. Its bridge
//   refinery   the tanks are the heart of fuel. Water: its water tower
//   power      the switchyard is the heart of power. Water: both water tanks
//   oldtown    power: the Lantern Tower. Water: one blast on the main under the market hall
//   pier       power: two of its rides. Roads: the shore road or the east dam road
//   airport    power: both old hangars. Two of four fuel tanks. Two of its bridge and the two
//              dam roads
//   concourse  power: three parts of pier A. Fuel: three of pier B. Command: the high tower
//              of Cargo City
//   cargo      three of six tanks, the high tower, two of the three roads to its neighbors
//   airfield   roads: one deep crater in each strip. The high tower. The field power house
//   meridian   power: the central station. The mast of the Needle. One of the two causeways
//   hills      power: both telegraph lines. The water tower. The television mast
//   pinewood   power: the fire watch or two of its telephone lines. Any of its three roads
//   highmoor   power: the cable car. The pass road
//   goldfield  its water tower. Fuel: two of three grain stores or both biogas tanks. The
//              farm road, which the wave of the dam takes as well, or the station road
//   quarry     its fuel tank. Roads: its road, or the explosives store that brings the rock
//              down on it. Power: the turbines of Stillwater or their line
//
// Each transformer of the switchyard feeds a quarter of the city, see QUARTERS. A dead heart
// takes its line from everybody. After a repair only new damage counts, and one blast on the
// repaired place is enough.
const LOOKS=3                   // rows in one step. With 80 of them each is seen twice a second
const MAINS=3,SOON=180          // breaks within so many seconds
const SMALL=12                  // floors, below that no district falls with its buildings
const EDGE=10                   // metres of its shore beside the lattice that are looked at
const STRONG=7                  // metres of a blast that reaches a pipe or a repaired place
const PATCH=4,SHARE=.6          // metres around that place, and share of the blast

export class Watch{
  constructor(districts){
    this.districts=districts
    this.arena=districts.arena
    this.news=new News(districts)
    this.rows=this.causes()
    this.ways=this.rows.flatMap(row=>row.things.filter(t=>t.dig))
    this.blocks=this.lots()
    this.houses=housesOf(this.arena)
    for(const [d,own] of this.houses){
      const floors=floorsIn(own)
      if(floors>=SMALL)d.floors=floors
    }
    this.dead=new Set()          // hearts
    this.lost=new Set()          // quarters
    this.held=new Map()          // district to the outage that keeps it dark
    this.breaks=new Map()        // district to the times of its broken mains
    this.patches=[]              // repaired places {district,line,p}
    this.looks=this.round()
    this.next=0
  }
  // A row for each way to cut a line, as far as this city has the things for it.
  causes(){
    const {arena,districts}=this
    return CAUSES.flatMap(([id,line,need,...finders])=>{
      const district=districts.of(id),things=district?finders.flatMap(find=>find(arena)):[]
      for(const t of things)t.lost=t.spent=false
      return things.length?[{district,line,need:Math.min(need,things.length),things}]:[]
    })
  }
  // Who owns which block. What lies at the shore outside of the lattice goes along, as far
  // as it is nobody's: half of the quays and their lamps are there.
  lots(){
    const {districts}=this,owner=new Map(),lots=new Map(),p=vec()
    for(const d of districts.list){
      const inner=cellsIn(gridOf(d.id))
      for(const c of inner)owner.set(c,d)
      lots.set(d,{inner,all:inner.slice()})
    }
    for(const d of districts.list){
      const {left,right,top,bottom}=gridOf(d.id)
      for(const c of cellsIn({left:left-1,right:right+1,top:top-1,bottom:bottom+1})){
        cellMiddle(c,p)
        const x=clamp(p.x,left*PITCH-EDGE,right*PITCH+EDGE),z=clamp(p.z,top*PITCH-EDGE,bottom*PITCH+EDGE)
        if(owner.has(c)||districts.at(x,z)!==d)continue
        owner.set(c,d)
        lots.get(d).all.push(c)
      }
    }
    return lots
  }
  round(){
    const {districts,rows,houses}=this,looks=[]
    for(const heart of HEARTS)looks.push(()=>this.beat(heart))
    for(const [i,quarter] of QUARTERS.entries())looks.push(()=>this.feed(i,quarter))
    for(const row of rows)looks.push(()=>this.look(row))
    for(const d of districts.list)if(d.lines.some(l=>l.id==='power')){
      let seen=-1
      looks.push(()=>{
        const {power}=this.arena
        if(!power||power.revision===seen)return
        seen=power.revision
        this.dim(d)
      })
    }
    for(const [d,own] of houses)if(d.floors)looks.push(()=>{if(!d.down)districts.raze(d,d.floors-floorsIn(own))})
    return looks
  }
  step(){
    const {looks}=this
    for(let i=0;i<LOOKS;i++){
      looks[this.next]()
      this.next=(this.next+1)%looks.length
    }
    this.news.step()
  }

  // --- what is looked at --------------------------------------------------------------
  beat({id,dead}){
    if(this.dead.has(id)||!dead(this.arena))return
    this.dead.add(id)
    this.news.dies(id)
    this.kill(id,this.districts.list)
  }
  feed(i,quarter){
    if(!this.arena.plant?.lost?.[i]||this.lost.has(quarter))return
    this.lost.add(quarter)
    // The end of the whole station says enough.
    if(this.dead.has('power'))return
    this.news.dims(quarter)
    this.kill('power',quarter.ids.map(id=>this.districts.of(id)).filter(Boolean))
  }
  kill(line,list){for(const d of list)this.districts.cut(d.id,line,null,true)}
  look(row){
    const {district,line,need,things}=row
    if(!this.works(district,line))return
    let gone=0,left=0,p=null
    for(const t of things){
      if(!t.lost&&t.gone()){
        t.lost=true
        p=t.p
      }
      if(!t.lost)left++
      else if(!t.spent)gone++
    }
    if(p&&(gone>=need||!left))this.districts.cut(district.id,line,p)
  }
  works(district,line){return !district.down&&district.lines.some(l=>l.id===line&&l.state==='on')}
  dim(district){
    if(!this.works(district,'power'))return
    const {cells,outages}=this.arena.power,{inner}=this.blocks.get(district),dark=inner.reduce((n,c)=>n+(cells[c]?0:1),0)
    if(dark*2<inner.length)return
    const last=outages.findLast(o=>inner.some(c=>o.has.has(c)))
    this.districts.cut(district.id,'power',last?.cells.length>inner.length*2?null:last?.p)
  }

  // --- what is heard ------------------------------------------------------------------
  event(kind,p,size,obj){
    if(kind==='lineCut'||kind==='lineBack'){
      if(!this.blocks.has(obj?.district))return
      if(kind==='lineCut')this.off(obj.district,obj.line)
      else this.on(obj.district,obj.line)
    }else if(kind==='districtDown'){
      if(this.blocks.has(obj))this.end(obj)
    }else if(!p)return
    else if(kind==='blast')this.hit(p,size)
    else if(kind==='hydrantBurst')this.leak(p)
    else if(kind==='excavate'){
      for(const way of this.ways)way.dig(p,size)
      this.main(p,size)
    }
  }
  hit(p,size){
    if(size<STRONG)return
    this.main(p,0)
    for(const a of this.patches)if(Math.hypot(a.p.x-p.x,a.p.z-p.z)<PATCH+size*SHARE)this.districts.cut(a.district.id,a.line,a.p)
  }
  leak(p){
    const d=this.districts.at(p.x,p.z)
    if(!d||!this.works(d,'water'))return
    const {time}=this.arena,times=(this.breaks.get(d)??[]).filter(t=>time-t<SOON)
    times.push(time)
    this.breaks.set(d,times)
    if(times.length>=MAINS)this.districts.cut(d.id,'water',p)
  }
  main(p,radius){
    const {id,p:at,reach}=OLD_MAIN,d=this.districts.of(id)
    if(p.y>4||Math.hypot(p.x-at.x,p.z-at.z)>reach+radius*.5||!d||!this.works(d,'water'))return
    this.arena.utilities?.water.burst(at)
    this.districts.cut(id,'water',at)
  }

  // --- what follows --------------------------------------------------------------------
  off(district,{id}){
    if(district.down)return
    this.news.loses(district,id)
    this.patches=this.patches.filter(a=>a.district!==district||a.line!==id)
    if(id==='water')this.drain(district)
    // A few houses have a generator. The end of the station has made it dark everywhere.
    if(id!=='power'||this.arena.plant?.live===false)return
    this.darken(district,this.blocks.get(district).all.filter(c=>!generator(c)))
  }
  on(district,line){
    const {power}=this.arena,p=line.p??this.districts.middle(district)
    this.news.regains(district,line.id)
    this.patches.push({district,line:line.id,p:p.clone()})
    // What lies on the ground by now stays there, and only what goes after it counts.
    for(const row of this.rows)if(row.district===district&&row.line===line.id)for(const t of row.things){
      t.heal?.()
      t.lost=t.spent=t.gone()
    }
    if(line.id==='water'){
      this.breaks.delete(district)
      this.drain(district)
    }
    if(line.id!=='power'||!power)return
    this.held.delete(district)
    power.relight(this.blocks.get(district).all,p)
  }
  // A district that has fallen never comes back: dark, dry, and nobody repairs anything.
  end(district){
    const {all}=this.blocks.get(district),set=this.arena.cargoworks?.generator
    this.news.falls(district)
    this.darken(district,all)
    this.drain(district)
    this.patches=this.patches.filter(a=>a.district!==district)
    // The generator of the high tower lights the blocks around it, those of a neighbor too.
    if(!set)return
    set.cells=set.cells.filter(c=>!all.includes(c))
    if(district.id==='cargo')set.lost=true
  }
  darken(district,cells){
    const {power}=this.arena,old=this.held.get(district)
    if(!power)return
    this.held.set(district,power.hold(cells,district.lines.find(l=>l.id==='power')?.p??this.districts.middle(district)))
    if(old)power.mend(old)
  }
  drain(district){this.arena.utilities?.water.shut(p=>this.districts.at(p.x,p.z)===district)}
  // Whether nothing comes out of the pipes of a district any more.
  dry(district){return district.down||this.dead.has('water')||district.lines.some(l=>l.id==='water'&&l.state!=='on')}
  dispose(){
    this.looks.length=this.rows.length=this.ways.length=this.patches.length=0
    this.arena=this.districts=null
  }
}
