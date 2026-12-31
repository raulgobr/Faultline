import {ID,MAT as M,part,seeded,vec} from './common.js'
import {TURNS} from './roof-looks.js'

// What people have put on a roof over the years, one model each. Nothing here
// carries a load: it goes with the bay below it. Sizes are width, height, depth
// of the model and the ground it needs, in metres. `afar`: from the next street
// on it is a plain box or gone, the others fade out at the edge of the town.
const things={
  skylight:{s:[3.2,.9,2],y:.45,wide:3.9,deep:2.4},
  chimney:{s:[1.55,1.75,.72],y:.875,wide:2.4,deep:1.4,mat:M.BRICK,afar:'box'},
  solarRow:{s:[6.3,.8,1.7],y:.45,wide:7,deep:2.3,afar:'box'},
  roofDeck:{s:[6.2,2.8,4.4],y:1.4,wide:6.8,deep:5},
  coolingTower:{s:[3.2,3.3,3.2],y:1.65,wide:4,deep:6,afar:'box'},
  ductRun:{s:[5.2,.6,.8],y:.6,wide:6.8,deep:1.6,afar:'box'},
  roofVents:{s:[3,1,1.2],y:.5,wide:3.6,deep:1.6,afar:'gone'},
  roofDishes:{s:[2.6,1.6,1.4],y:.8,wide:3.2,deep:2,afar:'gone'},
  roofPath:{s:[1.2,.07,5.2],y:.035,wide:1.4,deep:5.4,afar:'gone'},
  roofDrain:{s:[1,.16,1],y:.08,wide:1.4,deep:1.4,afar:'gone'},
  // These two look over the edge.
  windowCrane:{s:[2.2,2.4,3.4],y:1.2,wide:7.6,deep:3.4,edge:2.35},
  hoarding:{s:[9.8,7,2.6],y:3.5,wide:10.4,deep:3.8,edge:1.6}
}
const paint={coolingTower:0xa9b3b2,roofDeck:0x8a6b4c,hoarding:0x2d6f86,ductRun:0x9aa1a3}
const posters=[0x2d6f86,0xb04a32,0xd0a13a,0x3d5f45,0x5a4a78]

// Whoever comes first gets the place. Pipes, masts and tanks were there before.
class Ground{
  constructor(b){
    this.b=b
    this.taken=b.crown.filter(a=>a.p.y-a.s.y/2<b.top+2.4&&Math.min(a.s.x,a.s.z)<b.w*.9&&!(a.look??'').startsWith('rim')&&a.look!=='hidden').map(a=>{
      const turned=Math.abs(a.q.y)>.5&&Math.abs(a.q.y)<.9,tilted=Math.abs(a.q.x)+Math.abs(a.q.z)>.01,long=a.s.y/2
      return [a.p.x-b.x,a.p.z-b.z,tilted?Math.min(long,3):(turned?a.s.z:a.s.x)/2,tilted?Math.min(long,3):(turned?a.s.x:a.s.z)/2]
    })
  }
  free(x,z,w,d,edge){
    const {b,taken}=this,gap=edge?.3:.75
    if(Math.abs(x)+w>b.w/2-(edge?.1:gap)||Math.abs(z)+d>b.d/2-(edge?.1:gap))return false
    return taken.every(([u,v,p,q])=>Math.abs(x-u)>=w+p+.12||Math.abs(z-v)>=d+q+.12)
  }
}
export function furnishRoof(b,brick,tint){
  const rand=seeded(40961+b.index*7919),ground=new Ground(b),out=[]
  const put=(name,color=paint[name]??0xb9bbb6)=>{
    const {s,y,wide,deep,edge,mat=M.METAL,afar}=things[name]
    for(let k=0;k<26;k++){
      const turn=Math.floor(rand()*4),w=(turn%2?deep:wide)/2,d=(turn%2?wide:deep)/2
      let x=(rand()*2-1)*(b.w/2-w-.8),z=(rand()*2-1)*(b.d/2-d-.8)
      if(edge){
        if(turn%2)x=(turn===1?1:-1)*(b.w/2-edge);else z=(turn?-1:1)*(b.d/2-edge)
      }
      if(!ground.free(x,z,edge?(turn%2?1:w):w,edge?(turn%2?d:1):d,edge))continue
      ground.taken.push([x,z,edge&&turn%2?1.6:w,edge&&!(turn%2)?1.6:d])
      const a=Object.assign(part(b.x+x,b.top+y,b.z+z,...s,color,mat,turn?TURNS[turn]:ID,name),{cosmetic:true,...afar&&{afar}})
      out.push(a)
      return a
    }
    return null
  }
  const chance=p=>rand()<p,times=(n,name)=>{for(let i=0;i<n;i++)put(name)}
  if(brick){
    put('chimney',tint)
    if(chance(.55))put('chimney',tint)
    if(chance(.4))put('roofDeck')
    times(1+Math.floor(rand()*2),'skylight')
    if(chance(.22))times(2,'solarRow')
  }else{
    if(b.levels>11||chance(.35))put('coolingTower')
    if(b.levels>13&&chance(.7))put('windowCrane')
    if(chance(.35))times(3,'solarRow')
    times(1+Math.floor(rand()*2),'ductRun')
    if(chance(.3))put('roofDeck')
  }
  if(b.levels<17&&b.levels>4&&chance(.3)){
    const a=put('hoarding',posters[Math.floor(rand()*posters.length)])
    if(a)out.push(poster(a,b.index))
  }
  put('roofVents');put('roofDishes')
  times(3,'roofPath');times(2,'roofDrain')
  if(chance(.5))put('roofVents')
  return out
}
// The words on a poster, in front of its board.
function poster(a,index){
  const at=vec(0,1.3,.46).applyQuaternion(a.q).add(a.p)
  return Object.assign(part(at.x,at.y,at.z,8.2,1.9,.02,0xf3ecdc,M.SIGN,a.q,'box',index%12),{cosmetic:true})
}
