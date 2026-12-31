// Close-ups of Brightwater Pier: richer twins of the shapes of pier-shapes.js, with a +
// behind their name, and the models of pier-models.js, which stand in for whole lists of
// boxes. For a quick look: PIER=name,name bakes only these, FLAT=1 without occlusion, which
// takes most of the time.
// After every full bake run pier-round.mjs, which keeps the file below its 700 KB.
import {gather} from './pier-tools.mjs'
import {MODELS,boxOf} from '../../src/game/areas/pier-models.js'

// A mistake in one model must not cost the others their turn in the queue.
const load=file=>import('./pier-'+file+'.mjs').catch(e=>{console.error(file,e.stack.split('\n').slice(0,4).join(' | '));return {}})
const [stalls,wheel,coaster,street,rides,stadium]=await Promise.all(['stalls','wheel','coaster','street','rides','stadium'].map(load))
const trestles=Object.fromEntries([1,2,3,5].map(n=>['trestle'+n,()=>coaster.trestle(n)()]))
const list={
  fairStall:stalls.stallBody,...stalls.goods,
  gondola:wheel.tub,gondolaTrim:wheel.tubTrim,wheelBay:wheel.bay,wheelNave:wheel.nave,wheelBulbs:()=>wheel.ringBulbs(40),
  fairBench:street.bench,fairBin:street.bin,fairPost:street.post,wire:street.wire,bulbs:street.bulbString,pennantsA:()=>street.pennants(0)(),pennantsB:()=>street.pennants(1)(),
  ticketHut:()=>street.hut(true)(),beachHut:()=>street.hut(false)(),fairPickets:street.pickets,boardRail:street.railing,fairParasol:street.parasol,fairChair:street.deckchair,boardPlanks:street.planks,
  fairBulb:street.oneBulb,
  coasterCar:coaster.car,coasterSeats:coaster.carSeats,coasterTrack:coaster.track,...trestles,
  coasterPlatform:coaster.platform,coasterPosts:coaster.posts,coasterCanopy:coaster.canopy,
  mare:rides.mare,tack:rides.tack,twistPole:rides.pole,carouselBase:rides.carouselBase,carouselColumn:rides.carouselColumn,carouselRoof:rides.carouselRoof,
  turntable:()=>rides.turntable(6.15,1.3)(),teaFloor:()=>rides.turntable(5.9,.95)(),teaCup:rides.cup,teaPot:rides.pot,swingChair:rides.swing,swingCrown:rides.swingCrown,dropSeats:rides.dropSeats,
  terrace:()=>stadium.terrace(false)(),terraceCorner:()=>stadium.terrace(true)(),seatsA:()=>stadium.seats(false,0)(),seatsB:()=>stadium.seats(false,1)(),
  seatsCornerA:()=>stadium.seats(true,0)(),seatsCornerB:()=>stadium.seats(true,1)()
}
const only=process.env.PIER?.split(',')
// Thin or flat things have no corners that lie in the dark. All others get a faint
// shade only: the finishes read a dark corner as dirt, and a fair is kept clean.
const open=new Set(['wire','bulbs','fairBulb','pennantsA','pennantsB','boardPlanks','wheelBulbs','twistPole'])
export default function*(){
  for(const [name,make] of Object.entries(list))if(!only||only.includes(name)){
    let parts
    try{
      parts=gather(make())
      boxOf(name)
      if(parts.some(([,m])=>m.v.some(v=>!v.slice(0,6).every(Number.isFinite))))throw Error('a corner is not a number')
    }catch(e){console.error('NOT BAKED',name,e.stack.split('\n').slice(0,3).join(' | '));continue}
    yield {name:MODELS[name]?name:name+'+',box:boxOf(name),parts,shade:!process.env.FLAT&&!open.has(name)&&{reach:.35,strength:.42}}
  }
}
