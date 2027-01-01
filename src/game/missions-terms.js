import {TOOLS,clamp} from './common.js'
import {destination,relocate} from './navigation.js'

// What a mission fixes in the game as long as it runs: the stars, the tools in
// hand, whether vehicles may be used. release() puts everything back.
//   stars   0 to 7, or undefined for the ordinary game from no star on
//   tools   numbers in TOOLS, or undefined for all of them
//   onFoot  true: nobody gets into a vehicle
const BREATH=17           // seconds that a star lasts without a sighting, see response.js

// No star, no search and a whole armor, as after a report that came to nothing.
export function pardon(response){
  if(!response)return
  response.level=response.points=response.minorDamage=response.warning=0
  response.searching=response.hadObservers=false
  response.lostAt=undefined
  response.hp=100
  for(const m of response.missiles??[])m.blind=true
}

export class Terms{
  constructor(arena,player,{stars,tools,onFoot=false}){
    this.arena=arena
    this.player=player
    this.stars=stars
    this.tools=tools
    this.onFoot=onFoot
    this.weapon=player.weapon
    // Nobody saves his haul by turning to something else.
    arena.haul?.giveUp('A mission ends the hunt')
    pardon(arena.response)
    // Goliath from the sandbox goes home. A mission brings its own enemies.
    if(arena.boss)arena.boss.called=false
    if(tools&&!tools.includes(player.weapon))this.equip(tools[0])
    this.last=player.weapon
    // The switches of the sandbox wait until the mission is over.
    const {rules}=arena
    this.before=rules?{stars:rules.stars,disasters:rules.disasters}:null
    if(rules)Object.assign(rules,{stars:stars??-1,disasters:false})
    this.look()
  }
  equip(weapon){
    this.arena.melee=null
    this.player.weapon=weapon
  }
  // Every step: the wheel turns over the tools that are allowed.
  step(){
    const {tools,player}=this
    if(!tools||player.weapon===this.last)return
    const n=TOOLS.length,way=(player.weapon-this.last+n)%n<=n/2?1:n-1
    let to=player.weapon
    for(let i=0;i<n&&!tools.includes(to);i++)to=(to+way)%n
    if(to!==player.weapon)this.equip(to)
    this.last=to
  }
  // Ten times a second. Without the switches of the sandbox the stars are held here.
  look(){
    const {response,rules,time}=this.arena,{stars}=this
    if(rules)rules.stars=stars??-1
    if(rules||stars===undefined||!response)return
    const level=clamp(stars,0,6)
    if(response.level!==level){
      response.level=level
      if(level)this.arena.emit('alert',this.player.eye.clone(),level)
    }
    response.points=level?1:0
    response.since=time
    response.coolAt=time+BREATH
  }
  // A key that is not allowed now, with the words to say so.
  refuse(key){
    if(this.onFoot&&key==='KeyZ')return 'No vehicles in this mission'
    if(!this.tools||!key.startsWith('Digit'))return ''
    const at=(Number(key.slice(5))+9)%10
    return !TOOLS[at]||this.tools.includes(at)?'':'This mission: '+this.tools.map(i=>TOOLS[i].name).join(', ')
  }
  release(){
    const {rules,response}=this.arena
    if(rules&&this.before)Object.assign(rules,this.before)
    // The stars that it held were a condition. Nobody goes on with a factor for the haul
    // that he has not earned.
    if(this.stars>0)response?.fix?.(0)
    if(this.tools)this.player.weapon=this.weapon
  }
}

// Brings the player to the scene: {x,y,z,mode,look}, see destination(). `look` is
// what the player sees first.
export function bring(arena,player,{x,y=24,z,mode='air',look}){
  const spot=destination(arena,x,z,mode,y)
  if(!spot||!relocate(arena,player,spot))return false
  if(look)face(player,look)
  return true
}
export function face(player,{x,y=0,z}){
  const dx=x-player.eye.x,dy=y-player.eye.y,dz=z-player.eye.z
  player.yaw=Math.atan2(-dx,-dz)
  player.pitch=clamp(Math.atan2(dy,Math.hypot(dx,dz)),-1.2,1.2)
  player.orient()
}
