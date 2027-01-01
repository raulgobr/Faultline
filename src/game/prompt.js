import {board,alight,nearest} from './pilot.js'

// What the key E does here, and the one line under the crosshair that says so. main.js
// asks in every picture, so each run makes its few answers once, and the vehicle in reach
// comes from nearest() in pilot.js, which looks four times a second. The order counts: in
// front of a door of a car E gets in, and the right mouse button still grabs the car.
//   {text,act}  `text` is '' where nobody has to be told any more
const REACH=175           // metres, like grab() in arena-tools.js
const REMIND=5            // seconds that the way out is shown after getting in

// What is worth a word. Everything else can be grabbed as well, walls too.
const words={
  desk:'Grab desk',chair:'Grab chair',crate:'Grab crate',container:'Grab container',barrel:'Grab barrel',log:'Grab log',hay:'Grab hay bale',
  van:'Grab van',camper:'Grab camper',bus:'Grab bus',tractor:'Grab tractor',combine:'Grab harvester',tanker:'Grab tanker',
  lorry:'Grab truck',logger:'Grab truck',tipper:'Grab truck',straw:'Grab truck',armytruck:'Grab truck'
}
const wordFor=obj=>Object.hasOwn(words,obj.kind)?words[obj.kind]:obj.vehicle?'Grab car':''

const answers=new WeakMap()
function answersOf(arena,player){
  let own=answers.get(player)
  if(own?.arena===arena)return own
  const grab=()=>arena.grab(player.eye,player.dir)
  answers.set(player,own={arena,
    toss:{text:'Throw',act:grab},
    leave:{text:'',act:()=>alight(arena,player)},
    enter:{text:'Get in',act:()=>board(arena,player)},
    take:{text:'',act:grab}
  })
  return own
}

// Null, or what E does now. Whoever knows already what is under the crosshair passes that
// on: {obj} or null.
export function promptOf(arena,player,hit){
  if(player.vanished)return null
  const own=answersOf(arena,player)
  if(arena.held)return own.toss
  if(player.craft){
    own.leave.text=arena.time-player.craft.boarded<REMIND?'Get out':''
    return own.leave
  }
  const offer=arena.missions?.offer
  if(offer)return offer
  if(nearest(arena,player))return own.enter
  if(hit===undefined)hit=arena.physics.ray(player.eye,player.dir,REACH,null,true)
  own.take.text=hit?.obj?wordFor(hit.obj):''
  return own.take.text?own.take:null
}
