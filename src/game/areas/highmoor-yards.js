import {MAT as M,TAU,part,rot,seeded,vec} from '../common.js'
import {put,quarter} from './highmoor-square.js'
import {moor} from './highmoor-models.js'
import {reachOf} from './highmoor-chalets.js'

// The yards between the chalets: kitchen gardens, hay, hives, washing, wood that is
// being split, and bushes along the walls. What one can run into is loose and breaks,
// the beds and bushes belong to the ground.
const LETTUCE=0x86a848,HAY=0xc2a860,HIVE=0x4f7fa8
const PATCHES=[[-88,-1535.4],[-64,-1535.8],[-18,-1535.4],[-80,-1524.4],[-30,-1524.2],[-6,-1524.2],[-90,-1490.6],[-58,-1491.4],[-10,-1491.6],
  [-86,-1419.4],[-58,-1419.6],[-33,-1420.4],[-62,-1408.6],[-9,-1409.4],[30,-1380.2],[0,-1380.6],[214,-1380],[240,-1380.4],[-96,-1375.6]]
// Kind, place and turn of everything loose.
const THINGS=[['hay',-98,-1535.6,.2],['hay',-40,-1536.4,0],['hay',-95,-1420.6,.25],['hay',190,-1380.4,0],['hay',264,-1391,1.2],
  ['hive',-52,-1525.4,0],['hive',-14.6,-1409.2,TAU/2],['hive',230,-1380.6,.1],
  ['chop',-70,-1523.4,.4],['chop',-27,-1490.4,1.1],['chop',-71,-1407.6,2],['chop',12,-1379.4,.7],
  ['cans',-97.4,-1486,quarter],['cans',-54.4,-1403.6,0],
  ['snowman',-31.4,-1468.4,.3],['snowman',196.6,-1441.4,-.5],
  ['line',-45,-1524.2,quarter],['line',-74,-1491.2,quarter],['line',-47.6,-1408.8,quarter],['line',19,-1380,quarter]]
const KINDS={
  hay:{size:[3.6,1.96,.9],mass:.16,parts:()=>[moor('moorHay',HAY)]},
  hive:{size:[2.2,1.2,.7],mass:.07,parts:()=>[moor('moorHive',HIVE)]},
  chop:{size:[.66,.5,.66],mass:.09,parts:()=>[moor('moorChop',0x9a7448,M.WOOD)]},
  cans:{size:[1.5,.9,.6],mass:.05,parts:()=>[moor('moorCans',0xffffff)]},
  snowman:{size:[.9,1.9,.9],mass:.12,parts:()=>[moor('moorSnowman',0xffffff)]},
  line:{size:[1.3,2.1,3.8],mass:.04,parts:()=>[part(0,1.05,0,1.3,2.1,3.8,0xe8e4d8,M.PLAIN,undefined,'hillLine')]}
}
// Two bushes at the back corners of a chalet and one beside its front, never before
// the door. `homes` are the rows of highmoor.js.
function bushes(kit,homes){
  const rng=seeded(6151)
  for(const [form,x,z,face] of homes){
    const {side,back,front}=reachOf(form),turn=rot(0,face*quarter)
    for(const [u,v] of [[-side+.5,-back+.9],[side-.6,-back+1.1],[side-.4,front-2.4]]){
      const at=vec(u+(rng()-.5)*.7,0,v+(rng()-.5)*.8).applyQuaternion(turn),k=.75+rng()*.5
      kit.fixed(moor('moorBush',0xffffff,M.PLAIN,{at:vec(x+at.x,.2,z+at.z),q:rot(0,rng()*TAU),sx:k,sy:k*(.85+rng()*.4),sz:k}))
    }
  }
}
export function yards(kit,homes){
  for(const [i,[x,z]] of PATCHES.entries())kit.fixed(moor('moorPatch',LETTUCE,M.PLAIN,{at:vec(x,.2,z),q:rot(0,i%2?0:TAU/2)}))
  for(const [kind,x,z,turn] of THINGS){
    const {size,mass,parts}=KINDS[kind]
    put(kit,kind,x,z,vec(...size),parts(),mass,turn)
  }
  bushes(kit,homes)
}
