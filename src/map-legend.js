import {bridges,crossingState,darkBlocks,giant,twister} from './map-layers.js'
import {collectMarks} from './hud-marks.js'
import {heartsOf} from './map-hearts.js'
import {inView} from './map-view.js'

// The legend explains what is in the picture at this moment, and nothing else.
const RIM=12                     // metres around the picture that still count
const army=new Set(['tank','apc','truck','helicopter','fighter']),helpers=new Set(['engine','ambulance'])
const some=(list,view,which=null)=>{
  for(const a of list??[])if(a&&(!which||which(a))&&inView(view,(a.p??a).x,(a.p??a).z,RIM))return true
  return false
}
// The circle around the reactor is wide: it is there where the reactor itself is not.
const circled=({rings},view)=>!!rings?.some(({p,r})=>inView(view,p.x,p.z,r))
const units=(arena,view,which)=>some(arena.response?.units,view,u=>u.hp>0&&!u.aboard&&which(u.kind))
const shown={
  you:()=>true,
  ride:({places,view})=>some(places,view,a=>a.ride),
  petrol:({places,view})=>some(places,view,a=>a.kind==='petrol'),
  army:({arena,view})=>units(arena,view,kind=>army.has(kind)),
  ambulance:({arena,view})=>units(arena,view,kind=>kind==='ambulance'),
  crew:({arena,view})=>units(arena,view,kind=>kind==='engine'),
  police:({arena,view})=>units(arena,view,kind=>!army.has(kind)&&!helpers.has(kind)),
  boat:({arena,view})=>some(arena.landings,view),
  fire:({arena,view})=>some(arena.fx?.fires,view),
  bridge:({arena,view})=>bridges(arena).some(b=>b.deck&&crossingState(b)==='Closed'&&b.deck.some(u=>u.cells?.[0]&&inView(view,u.cells[0].p.x,u.cells[0].p.z,RIM))),
  plane:({arena,view})=>some(arena.airtraffic?.planes,view),
  goal:({arena,view})=>some(collectMarks(arena),view),
  heart:({arena,view})=>some(heartsOf(arena),view,a=>!a.heart.dead),
  walker:({arena})=>!!giant(arena),
  tornado:({arena})=>!!twister(arena),
  flood:({arena})=>!!arena.flood?.active,
  dark:({arena,view})=>some(darkBlocks(arena.power),view),
  burnt:({arena,view})=>arena.wildfire?.revision>0&&some(arena.wildfire.plumes?.list,view),
  reactor:({arena,view})=>arena.reactor?.state!=null&&arena.reactor.state!=='running'&&(some([arena.reactor],view)||circled(arena.reactor,view))
}
export const inLegend=(name,map)=>!!shown[name]?.(map)
