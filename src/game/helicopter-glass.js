import {vec} from './common.js'
import {displayed} from './motion.js'
import {HELI} from './helicopter-shapes.js'

// Close by, the windows of a helicopter are clear and show the crew behind
// them. From afar the same panes are dark mirrors, see fleet-helicopter.js.
const PANE=37,TINT=0x51636a,NEAR=66
const [middle,size]=HELI.heliGlass,place=vec(),wide=vec(...size)
function panes(fx,u,view){
  if(u.kind!=='helicopter'||!(u.hp>0)||u.parts!==u.full)return
  const {p,q}=displayed(u,view)
  if(p.distanceToSquared(view.eye)>NEAR*NEAR)return
  place.set(middle[0],middle[1]-u.s.y*.5,middle[2]).applyQuaternion(q).add(p)
  fx.alpha.add('heliGlass+',place,wide,q,TINT,PANE,0,.9)
}
function draw(fx,arena,view){
  if(fx.software)return
  const {hangar,response}=arena,mine=response?.player?.craft?.obj
  for(const u of response?.units??[])panes(fx,u,view)
  if(mine)panes(fx,mine,view)
  for(const u of hangar?.falling??[])if(u!==mine)panes(fx,u,view)
  for(const {entry} of hangar?.stands??[]){
    const u=entry?.obj
    if(u&&u!==mine&&!u.failing)panes(fx,u,view)
  }
}
export const glassEffects={draw}
