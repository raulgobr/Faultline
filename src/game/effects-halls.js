import {clamp,rand,vec} from './common.js'

// Panes that leave a roof or a front of the public halls all at once, see
// areas/meridian-halls-fall.js. They do not burst from one point like a shop window but
// let go all over the surface, and rain down for a second or two.
const FAR=420,MOST=14     // metres from which it is left out, and showers at a time
const SHOWERS=6           // times that a surface lets go
const at=vec(),down=vec(0,-1,0),way=vec()

function rain(fx,p,size,dir,obj){
  if(p.distanceToSquared(fx.eye)>FAR*FAR)return
  const list=fx.panes??=[]
  if(list.length>=MOST)list.shift()
  list.push({p,size,dir,obj,left:SHOWERS,next:0})
}
function step(fx,dt){
  const list=fx.panes
  if(!list?.length)return
  for(let i=list.length;i--;){
    const a=list[i],{s,q,area}=a.obj
    if((a.next-=dt)>0)continue
    a.next=rand(.06,.2)
    way.copy(a.dir??down).multiplyScalar(.5).add(down).normalize()
    for(let n=0;n<2;n++){
      at.set((Math.random()-.5)*s.x*.9,(Math.random()-.5)*s.y*.9,(Math.random()-.5)*s.z*.9).applyQuaternion(q).add(a.p)
      fx.spray('glass',at,clamp(area*.22,4,16)*(a.left/SHOWERS+.3),1.7,rand(2,5),way)
    }
    if(!--a.left)list.splice(i,1)
  }
}
export const hallEffects={cues:{glassRain:rain},step}
