import {bridges,crossingState,darkBlocks,giant} from './map-layers.js'
import {collectMarks} from './hud-marks.js'
import {heartsOf} from './map-hearts.js'
import {WIDE,inView} from './map-view.js'
import {arrow,blaze,circle,closed,color,goal,heart,rect,symbol,unit,van,walker} from './map-marks.js'

// The legend explains what is in the picture at this moment, and nothing else. What the
// name of a district and its lamps mean stands beside the map.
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
  goal:({arena,view})=>some(collectMarks(arena),view),
  heart:({arena,view})=>some(heartsOf(arena),view,a=>!a.heart.dead),
  van:({arena,view})=>some(arena.repairs?.vans,view),
  ride:({places,view})=>some(places,view,a=>a.ride),
  petrol:({places,view})=>some(places,view,a=>a.kind==='petrol'),
  police:({arena,view})=>units(arena,view,kind=>!army.has(kind)&&!helpers.has(kind)),
  army:({arena,view})=>units(arena,view,kind=>army.has(kind))||some(arena.landings,view),
  rescue:({arena,view})=>units(arena,view,kind=>helpers.has(kind)),
  fire:({arena,view})=>some(arena.fx?.fires,view)||arena.wildfire?.revision>0&&some(arena.wildfire.plumes?.list,view),
  bridge:({arena,view})=>bridges(arena).some(b=>b.deck&&crossingState(b)==='Closed'&&b.deck.some(u=>u.cells?.[0]&&inView(view,u.cells[0].p.x,u.cells[0].p.z,RIM))),
  dark:({arena,view})=>view.r<=WIDE&&some(darkBlocks(arena.power),view),
  reactor:({arena,view})=>arena.reactor?.state!=null&&arena.reactor.state!=='running'&&(some([arena.reactor],view)||circled(arena.reactor,view)),
  walker:({arena})=>!!giant(arena)
}
export const inLegend=(name,map)=>!!shown[name]?.(map)

const here={x:0,y:0,z:0}
const samples={
  you:c=>arrow(c,1),
  goal:c=>goal(c,0,0,7,'info'),
  heart:c=>heart(c,{id:'fuel',share:.3},0,0,6.4),
  van:c=>van(c,'power',0,0,7.6),
  ride:c=>symbol(c,{kind:'ride',ride:{kind:'tank'}},0,0,7),
  petrol:c=>symbol(c,{kind:'petrol'},0,0,7.6),
  police:c=>unit(c,{kind:'patrol',p:here},1),
  army:c=>unit(c,{kind:'tank',p:here},1),
  rescue:c=>unit(c,{kind:'engine',p:here},1),
  fire:c=>blaze(c,0,0,2.9),
  bridge:c=>closed(c,0,0,7.2),
  dark(c){rect(c,0,0,15,15,'#5d7584');rect(c,0,0,12.4,12.4,'#0a141d')},
  reactor(c){circle(c,0,0,7.6,'#ff3b2b44',color.enemy,1.5);symbol(c,{kind:'reactor'},0,0,4.6)},
  walker:c=>walker(c,0,0,.76)
}
// One entry of the legend, on a canvas of 20 by 20 units.
export function legend(c,name){
  c.save()
  const size=(c.canvas?.width||40)/20
  c.scale(size,size);c.translate(10,10)
  samples[name]?.(c)
  c.restore()
}
