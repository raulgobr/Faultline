import {vec} from '../common.js'
import {hue} from '../effects-lights.js'
import {billboard} from '../effects-draw.js'
import {CORE} from '../effects-kinds.js'
import {darkness} from '../effects-night.js'

// The farms at night: a lamp over every gate, the dairy lit from end to end, red lights on
// what is tall, and glasshouses that glow through their panes. They hang on the line along
// Harvest Road: cut the current, and the farms are dark. By day none of this runs.
const REACH=520                       // metres
const SODIUM=[1,.58,.24],BEACON=0xff3020,WARM=0xffd9a0
// Structure, its place from the middle of that in metres, colour, strength, size and tint
// of the lamp itself. Whatever stands closest to a lamp carries it.
const LAMPS=[
  ['Red barn',[0,5.3,15.6],hue.LAMP,34,.5,WARM],['Red barn',[0,3.4,5],hue.LAMP,26],['Red barn',[0,3.4,-8],hue.LAMP,20],
  ['Machine shed',[0,4.4,3.4],hue.WHITE,24,.34,WARM],
  ['Dairy',[-22,4.3,0],hue.WHITE,26,.34,WARM],['Dairy',[0,4.3,0],hue.WHITE,26,.34,WARM],['Dairy',[22,4.3,0],hue.WHITE,26,.34,WARM],
  ['Milking parlour',[0,3.5,6.9],hue.LAMP,20,.4,WARM],
  ['Grain store',[-5.5,6.4,13.2],hue.WHITE,36,.5,WARM],['Grain store',[5.5,6.4,13.2],hue.WHITE,36,.5,WARM],['Grain store',[5.5,29,0],hue.RED,9,.8,BEACON],
  ['Weigh house',[0,2.9,2.8],hue.LAMP,14,.34,WARM],
  ['Farm shop',[-4,3.2,6.3],hue.LAMP,18,.34,WARM],['Farm shop',[4,3.2,6.3],hue.LAMP,18,.34,WARM],
  ['Mill',[2,3.5,5],hue.LAMP,16,.34,WARM],
  ['Greenhouse',[0,2.9,-9],SODIUM,30],['Greenhouse',[0,2.9,9],SODIUM,30]
]
export function lampsOf(structures){
  const list=[]
  for(const [name,at,color,strength,size=0,tint=0] of LAMPS)for(const s of structures){
    if(!s.name.startsWith(name))continue
    const p=vec(...at).applyQuaternion(s.q).add(s.p)
    let m=s.members[0]
    for(const a of s.members)if(a.p.distanceToSquared(p)<m.p.distanceToSquared(p))m=a
    list.push({p,m,color,strength,size,tint})
  }
  return list
}
export function drawLamps(fx,lamps,power,view){
  const dark=darkness(view.look)
  if(!(dark>0))return
  for(let i=0;i<lamps.length;i++){
    const l=lamps[i],d=l.p.distanceToSquared(view.eye)
    if(d>REACH*REACH||!l.m.standing||power&&!power.lit(l.p.x,l.p.z))continue
    fx.lit.add(l.p,l.strength*dark,l.color,0)
    if(l.size)billboard(fx.glow,l.p,l.size+Math.sqrt(d)*.006,l.tint,CORE,.7*dark)
  }
}
