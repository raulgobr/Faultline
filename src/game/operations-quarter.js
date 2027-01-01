import {vec} from './common.js'
import {areaAt} from './world.js'
import {GONE,MISSING} from './missions-targets.js'

// The operation of the Lantern Quarter, in the form of missions-list.js.
const HOME='oldtown',STARS=4
const WON=.99             // the most that a goal shows before it is reached
const HALL={name:'Market hall',at:vec(603,8,-27)}

// Stars count as shaken off only for somebody who stays in the lanes all the while. Who
// leaves them, or wakes up on the plaza without armor, needs four stars again. `top` is
// the most that he had in there.
function slip({response},player){
  let hot=false
  return {
    text:`Get ${STARS} stars in the Lantern Quarter`,progress:0,keep:false,failed:'',top:0,
    look(){
      const {level}=response,inside=areaAt(player.eye.x,player.eye.z)?.id===HOME
      if(!inside||!hot&&level<STARS){
        hot=false
        this.progress=inside?Math.min(1,level/STARS)*.5:0
        this.text=inside?`Get ${STARS} stars in the lanes  ${Math.min(level,STARS)} / ${STARS}`:'Go back to the lanes of the Lantern Quarter'
        return
      }
      this.top=hot?Math.max(this.top,level):level
      hot=true
      this.progress=level?Math.min(WON,1-level/this.top*.5):1
      this.text=`Stay in the lanes until they give up  ${level} ${level===1?'star':'stars'} left`
    },
    marks(add){if(areaAt(player.eye.x,player.eye.z)?.id!==HOME)add(HALL.at,HALL.name,'info')}
  }
}

export const QUARTER=[
  {id:'lanterns',district:HOME,title:'Lantern night',brief:'Shake off four stars without leaving the lanes',
    // In a fallen district nobody looks for anybody, so there is nobody to shake off.
    find:({response,districts})=>!response?MISSING:districts?.of(HOME)?.down?GONE:{target:HALL},
    goals:(_,arena,player)=>[slip(arena,player)],
    medal:({goals:[{top}]})=>Math.min(3,Math.max(1,top-STARS+1)),
    silver:'Silver: shake off five stars',gold:'Gold: shake off six stars',reward:2500}
]
