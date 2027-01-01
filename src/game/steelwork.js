import {vec} from './common.js'
import {buildStructure,measure} from './steelwork-model.js'
import {blade,blast,pull,shot,strike,struck,tell} from './steelwork-damage.js'
import {advanceWrecks,dropped,giveWay} from './steelwork-fall.js'
import {advanceFires} from './steelwork-fire.js'
import {press,ram,shake,under,undermine} from './steelwork-contact.js'
import {SteelView} from './steelwork-view.js'

// Cranes, chimneys, tanks, masts, tracks: everything in the city that is neither a
// building of bays nor a single prop. A structure is made of members that carry each
// other. In an area:
//   kit.structure({name:'Stack 1',category:'structure',x,z,yaw,members:[
//     {id:'foot',parts:[part(...)],hulls:[{p,s,q}],mass:300},
//     {id:'shaft',parts:[...],on:['foot']}]})
// or later in the game: arena.structures.add(def). See steelwork-parts.js for builders
// of lattices, shells, stairs and pipes that return the parts and hulls of a member.
//
// A structure: name, category, x, y, z (y is the height of its ground, 0), yaw, members.
// `drops`: one bay of a row. It falls straight down and slides past the bays beside it.
// Cranes, tanks (tank or tankfarm), trains, aircraft and bosses have rows of their own in
// the statistics, every other category counts as a structure.
// A member, in the frame of the structure with y=0 at the ground:
//   id      a name of its own
//   parts   part(...) as everywhere. With `fine:true` it is gone beyond 150 m
//   hulls   solid boxes [{p,s,q}], by default one box around the parts
//   on      ids of the members that carry it. Without any it stands on the ground
//   needs   how many of them have to be left, 1 by default
//   mass    tonnes, hp: strength (a bolt does 100). Both follow from the parts
//   joint   how well it holds on to the others in a fall. 0 comes off, 1, 2 welded
//   brittle breaks in pieces. Follows from the material
//   crumbles goes to rubble when it breaks: rows of columns and walls below a floor.
//           A number: so many metres stay at the top of what was cut, and do not prop it up
//   whole   is never cut in two. inside: parts that show only once it has come off
//   fuel    metres of the blast when it breaks. It burns first
//   burst   'steam','gas','dust' or 'water' escapes when it breaks
//
//   arena.structures.list                      what there is, with members and ids
//   .add(def)                                  returns the structure
//   .blast(p,radius,strength=1,source)         an explosion (arena.blast calls it)
//   .strike(member,amount,p,dir)               true if the member gave way
//   .shot(hit,'cut'|'round'|'shell'|'heavy'|'light',dir,share)   a hit of physics.ray
//   .fell(structure,dir)                       it falls in that direction
//   .near(p,r)                                 structures within r metres
//   .drop(def,{p,q,v,w})                       comes in as one falling piece, with its
//                                              middle at p, and is not in the list
//   .shake(structure,power)                    an earthquake, power 0 to 1
//   .dismount(member), .discard(piece)         takes it out of the world
// A member has standing, hp, maxHp, mass, structure, p (its middle in the world) and,
// once it has come loose, `wreck`: the piece that it falls with, {p,q,body,members}.
// Events: steelBreak(p,size,dir,member), steelGroan(p,size,dir,piece),
// tankRupture(p,radius,dir,member).

class Structures{
  constructor(arena){
    this.name='structures'
    this.arena=arena
    this.list=[]
    this.wrecks=new Set()     // pieces that fall or have fallen
    this.fuses=[]             // members about to go up
    this.torches=[]           // members that leak and burn
    this.view=new SteelView(this.list)
  }
  add(def){
    const s=buildStructure(def),{physics}=this.arena
    for(const m of s.members)physics.mountBridge(m)
    this.list.push(s)
    return s
  }
  // Takes a member out of the world. Its place in the structure stays.
  dismount(m){
    this.arena.physics.remove(m)
    m.standing=false
    m.fallen=true
    m.structure.revision++
  }
  discard(w){
    this.wrecks.delete(w)
    for(const m of w.members)m.wreck=null
    this.arena.remove(w)
  }
  // The last of a small piece goes into the rubble of the city.
  scrap(w,p){
    const {arena}=this
    this.discard(w)
    for(const a of w.parts.slice(0,4)){
      if(a.s.length()<.5)continue
      const at=a.p.clone().applyQuaternion(w.q).add(w.p)
      arena.addRubble({kind:'rubble',active:true,rubble:true,crushed:true,p:at,q:w.q.clone().multiply(a.q),s:a.s.clone(),
        parts:[{...a,p:vec(),q:a.q.clone().identity()}],originTower:w.structure,breakUntil:arena.time+.3},arena.scatter(3))
    }
  }
  blast(p,radius,strength,source,hit){blast(this,p,radius,strength,source,hit)}
  pull(p,radius){pull(this,p,radius)}
  strike(m,amount,p,dir){return strike(this,m,amount,p,dir)}
  shot(hit,type,dir,share){return shot(this,hit,type,dir,share)}
  blade(hit,energy,dir){return blade(this,hit,energy,dir)}
  struck(...contact){struck(this,...contact)}
  under(block){under(this,block)}
  press(m,unit){press(this,m,unit)}
  ram(...blow){ram(this,...blow)}
  shake(s,power){shake(this,s,power)}
  near(p,r){return this.list.filter(s=>Math.hypot(s.p.x-p.x,s.p.z-p.z)<r+s.radius)}
  drop(def,pose){return dropped(this,buildStructure(def),pose)}
  // The members on the ground are cut on the side that it is to fall to.
  fell(s,dir){
    const way=vec(dir.x,0,dir.z).normalize()
    for(const m of s.members)if(m.standing&&!m.on.length)m.footed=false
    giveWay(this,s,{way})
    tell(this,s)
  }
  step(dt){
    if(this.wrecks.size)advanceWrecks(this,dt)
    if(this.fuses.length||this.torches.length)advanceFires(this)
  }
  event(kind,p,size){
    if(kind==='excavate')undermine(this,p,size)
  }
  place(scene){this.view.place(scene)}
  cast(shadows,reach){this.view.cast(shadows,reach)}
  measure(s){measure(s)}
  dispose(){
    this.list.length=this.fuses.length=this.torches.length=0
    this.wrecks.clear()
    this.arena=null
  }
}

export function createStructures(arena){
  const structures=new Structures(arena)
  for(const def of arena.city?.structures??[])structures.add(def)
  if(structures.list.length)arena.physics.sync()
  return structures
}
