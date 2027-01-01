import {vec,part,MAT as M} from '../common.js'
import {updateUnit} from '../fleet.js'
import {blame} from '../score.js'
import {LOADED} from './quarry-plan.js'

// Two haul trucks stand ready with explosives for the next blasts. They are vehicles like
// any other: whoever takes one can drive it out of the quarry and to wherever it helps
// most. One hit, or one hard crash, and it goes up. That is more than any charge and less
// than the whole store. The quarry gets new ones as long as its road is open.
//   .list    {u,from,mine}: the trucks that still carry their load
// The event `loadBlast` tells of one that went up, with {u,from,far,mine}: metres from
// where it stood, and whether the player has driven it.
const BLAST=18,HOLE=15           // metres of the blast, and of the one that digs the hole
const HIT=.012,WORN=.5           // share of its points that one blow costs, and that it has to have left
const CRASH=1.1                  // of a crumple, see pilot-car.js: about 35 km/h
const EVERY=1,PLACE=3            // seconds between two looks for new ones, metres from their places
const SUNK=.4                    // of the stones that stay in the tray, for the boxes to stand on
const RED=0xa83226,BAND=0xe3ddca,ORANGE=0xd8643a
const FLOOR=.24                  // metres, of the yard that they stand on
const DOWN=vec(0,-1),STILL=vec()

// In the frame of the truck, its middle is 2.7 m above the road.
function boxes(){
  const near=[],far=[part(0,.95,1.6,4.3,1,4.9,0x6a4a33,M.WOOD)]
  for(const x of [-1.45,0,1.45])for(const z of [0,1.62,3.24]){
    far.push(part(x,1.98,z,1.3,1,1.48,RED,M.WOOD))
    near.push(part(x,2.02,z,1.33,.2,1.51,BAND,M.PLAIN))
  }
  for(const x of [-2.4,2.4])for(const z of [-.9,4.3])near.push(part(x,2.6,z,.06,2,.06,0xd8d4c8,M.METAL),part(x,3.35,z+.36,.03,.46,.68,ORANGE,M.PLAIN))
  return {near,far}
}

export class Loads{
  constructor(arena,player){
    Object.assign(this,{arena,player,list:[],known:new WeakSet(),look:0})
  }
  step(dt){
    if((this.look-=dt)<=0){
      this.look=EVERY
      this.gather()
    }
    for(let i=this.list.length-1;i>=0;i--)this.watch(this.list[i])
  }
  gather(){
    for(const {kind,obj:u} of this.arena.garage??[]){
      if(kind!=='dumper'||!u?.body||u.quarry||this.known.has(u))continue
      this.known.add(u)
      if(LOADED.some(a=>Math.hypot(u.p.x-a.x,u.p.z-a.z)<PLACE))this.fill(u)
    }
  }
  fill(u){
    const {near,far}=boxes(),[{a}]=u.cargo.children,{y}=a.s
    a.s.y=y*SUNK
    u.cargo.shift.y=-(1-SUNK)*y*.5
    u.full=[...u.full,...far,...near]
    u.distant=[...u.distant,...far]
    u.parts=u.full
    updateUnit(u,0,this.arena.time,DOWN)
    u.body.setTranslation(u.p.setY(FLOOR+u.s.y*.5),false)
    this.list.push({u,from:u.p.clone(),share:1,due:false,bumped:false,mine:false,rest:2})
  }
  // A crash is told before it costs anything, so a small one is known when that comes.
  event(kind,size,obj){
    if(kind!=='crumple')return
    const l=this.list.find(l=>l.u===obj)
    if(!l)return
    if(size>=CRASH)l.due=true
    else l.bumped=true
  }
  watch(l){
    const {u}=l,{craft}=this.player??{},driven=craft?.obj===u,ruined=u.wrecked||u.hp<=0
    if(driven&&!l.mine)this.take(l)
    // Towed away, or at the bottom of the sea.
    if(u.submerged||!u.body&&!ruined)return this.drop(l)
    // Left alone it would sink down to its belly, and jump when somebody gets in. It can
    // only be laid to sleep in the step after it was put in its place.
    if(!ruined&&l.rest&&!--l.rest){
      u.body.setLinvel(STILL,false)
      u.body.sleep()
    }
    const share=ruined?0:driven?craft.hp/craft.maxHp:u.hp/u.maxHp
    if(l.due||share<WORN||!l.bumped&&l.share-share>HIT)return this.blow(l,driven?craft:null)
    l.share=share
    l.bumped=false
  }
  take(l){
    l.mine=true
    this.arena.emit('notice',l.u.p.clone(),1,null,{text:'Explosives on board',sub:'One hit or one hard crash sets them off',tone:'warn'})
  }
  drop(l){this.list.splice(this.list.indexOf(l),1)}
  blow(l,craft){
    const {arena}=this,{u,from,mine}=l,p=u.p.clone(),ground=vec(p.x,arena.streetHeight?.(p)??0,p.z)
    this.drop(l)
    // Whoever sits in it is out of it by then, see pilot.js.
    craft?.strike(Infinity,p)
    blame(arena,!mine&&!!u.unpaid,()=>{
      const bowl=arena.craters?.hit(ground,HOLE)
      arena.blast(p,BLAST)
      if(bowl)arena.excavate(bowl,ground)
    })
    arena.emit('loadBlast',p,BLAST,null,{u,from,far:Math.hypot(p.x-from.x,p.z-from.z),mine})
  }
}
