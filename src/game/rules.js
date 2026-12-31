import {gravity,setGravity,weight} from './gravity.js'
import {Folk,Streets} from './rules-town.js'

// The switches of the sandbox. They work at once in the running city, hold for
// the next ones too, and stay in a record of their own in the browser. The rest of
// the game reads them as `arena.rules?.x`, since old tests have no systems:
//   stars          -1 is the ordinary game, 0 to 7 holds that many, see response.js
//   traffic,people share of the ordinary number: 0, 1 or more, see rules-town.js
//   gravity        share of the ordinary one, see gravity.js
//   invulnerable   neither armor nor vehicle of the player takes damage
//   endless        tools neither get hot nor have to recharge
//   disasters      they come by themselves, see disasters.js
//   print          what is changed, in small print for the screen
//   easier         the present mission was made easier: no medal
export const rulesKey='faultline.rules.v1'
export const ordinary={stars:-1,traffic:1,people:1,gravity:1,invulnerable:false,endless:false,disasters:false}
const police=n=>n>1?`Always ${n} stars`:n?'Always 1 star':'No police'
// What can be chosen: [value, name of the button, small print].
export const choicesOf={
  stars:[[-1,'Auto'],[0,'None',police(0)],...[1,2,3,4,5,6,7].map(n=>[n,String(n),police(n)])],
  traffic:[[0,'None','No traffic'],[1,'Normal'],[1.4,'Dense','Dense traffic']],
  people:[[0,'None','Nobody around'],[1,'Normal'],[1.5,'Many','Crowded']],
  gravity:[[1/6,'Moon','Moon gravity'],[1,'Normal'],[2,'Heavy','Heavy gravity']],
  invulnerable:[[false,'Off'],[true,'On','Invulnerable']],
  endless:[[false,'Off'],[true,'On','No cooldown']],
  disasters:[[false,'Off'],[true,'On','Disasters']]
}
const names=Object.keys(ordinary)
// Changes that nobody owes a medal or a record to. All the others help somewhere:
// less traffic opens the roads, more of it is more to hit, and debris that falls
// slower spares what has to stay whole.
const fair={stars:n=>n<0||n>4,people:n=>n>0,disasters:()=>true}
const helps=(name,value)=>value!==ordinary[name]&&!fair[name]?.(value)
// Seconds between two uses without any cooldown, by slot. A held trigger must not
// start a salvo of rocks with every step.
const BREATH=[.16,0,.55,.7,.07,0,0,0,.24,.3,.3,.3]

const allowed=(name,value)=>!!choicesOf[name]?.some(([v])=>v===value)
// A damaged or foreign record must never keep the game from starting.
export function readRules(saved){
  const out={...ordinary}
  if(saved&&typeof saved==='object')for(const name of names)if(allowed(name,saved[name]))out[name]=saved[name]
  return out
}
export class Choices{
  constructor(store){
    this.store=store
    this.revision=0
    let saved=null
    try{saved=JSON.parse(store?.getItem(rulesKey)??'null')}catch{/* the ordinary game */}
    this.values=readRules(saved)
  }
  set(name,value){
    if(!allowed(name,value)||this.values[name]===value)return false
    this.keep({...this.values,[name]:value})
    return true
  }
  reset(){this.keep({...ordinary})}
  keep(values){
    this.values=values
    this.revision++
    try{this.store?.setItem(rulesKey,JSON.stringify(values))}catch{/* private window */}
  }
  get changed(){return names.some(name=>this.values[name]!==ordinary[name])}
}
let ours
function shared(){
  if(ours)return ours
  let store=null
  try{store=globalThis.localStorage}catch{/* cookies are off */}
  return ours=new Choices(store)
}

export class Rules{
  constructor(arena,player,choices){
    Object.assign(this,ordinary,{name:'rules',arena,player,choices})
    this.revision=-1
    this.print=''
    this.easier=this.mission=false
    this.streets=new Streets(arena,player)
    this.folk=new Folk(arena)
  }
  set(name,value){
    if(this.choices.set(name,value))this.adopt()
  }
  reset(){
    this.choices.reset()
    this.adopt()
  }
  // Something else from the sandbox does the work of the player, like a tornado.
  help(){this.easier=true}

  // The city behind the title page was made before the last switch was turned. So
  // each one looks for itself what holds now.
  adopt(){
    const {arena,choices:{values,revision}}=this,{stars,disasters,...rest}=values
    this.revision=revision
    Object.assign(this,rest)
    // A mission has stars of its own, see missions-terms.js.
    if(!this.mission)Object.assign(this,{stars,disasters})
    if(this.invulnerable&&arena.response)arena.response.hp=100
    this.print=names.map(name=>choicesOf[name].find(([v])=>v===values[name])[2]).filter(Boolean).join('  ·  ')
    if(this.lighter(values))this.easier=true
    if(arena.score&&names.some(name=>helps(name,values[name])))arena.score.eased=true
  }
  lighter(values){return names.some(name=>name!=='stars'&&helps(name,values[name]))}

  step(){
    const {arena,choices}=this,running=!!arena.missions?.run
    if(running!==this.mission){
      this.mission=running
      if(running)this.easier=this.lighter(choices.values)
      else this.revision=-1
    }
    if(this.revision!==choices.revision)this.adopt()
    this.pull()
    if(this.endless)this.refresh()
    this.streets.step(this.traffic)
    this.folk.step(this.people)
  }
  // The number is shared by all cities, the solver of each has its own. What
  // sleeps goes on sleeping, whatever it weighs.
  pull(){
    if(weight!==this.gravity)setGravity(this.gravity)
    const world=this.arena.physics?.scene?.gravity
    if(world&&world.y!==-gravity)world.y=-gravity
  }
  refresh(){
    const {arena,player}=this,{cooldowns}=arena,gun=player?.craft?.gun
    arena.heat=arena.overheat=0
    for(let i=0;i<cooldowns.length;i++)if(cooldowns[i]>BREATH[i])cooldowns[i]=BREATH[i]
    if(gun?.wait>BREATH[0])gun.wait=BREATH[0]
  }
  dispose(){setGravity(1)}
}

export function createRules(arena,player,choices=shared()){
  return new Rules(arena,player,choices)
}
