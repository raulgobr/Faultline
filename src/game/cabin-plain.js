import {vec,rot,part,ID,link} from './common.js'

// The inside of a car from simple shapes. The canvas renderer draws these,
// because it knows no baked models (cabin-parts.js).
const reverse=rot(0,Math.PI),known=new WeakMap()
export function plainCabin(car,style){
  const list=car.cabin
  // Trucks keep their dark panes there.
  if(!list?.length||style.heavy)return null
  let plain=known.get(list)
  if(!plain)known.set(list,plain=boxes(car.modelId,style,list.some(a=>a.rider)?car.driver:null))
  return plain
}
function boxes(serial,style,driver){
  const {base,seat:{head,x:side,z:shift,dash,width}}=style
  const inside=[]
  const item=(x,y,z,w,h,d,c,shape='box',q=ID)=>inside.push(part(x,y-base,z+shift,w,h,d,c,0,q,shape))
  for(const x of [-side,side]){
    item(x,head-.267,.211,.471,.503,.133,0x2a2b31,'trim',rot(.107))
    item(x,head,.239,.278,.212,.118,0x343338,'trim')
    if(!style.cargo)item(x,head-.062,1.091,.258,.172,.12,0x303136,'trim')
  }
  item(0,head+.09,-.42,.251,.071,.043,0x171b23,'trim')
  item(0,dash,-.87,width,.134,.42,0x26282a)
  item(-side,dash+.004,-.51,.364,.36,.25,0x1b1b1d,'ring',rot(-.39))
  if(driver){
    const {skin,coat}=driver,start=inside.length
    item(-side,head-.49,-.082,.4,.6,.25,coat,'tee',reverse)
    for(const [shape,color] of [['face',skin],['hairCrop',0x302725],['features',0x2b211f]])
      item(-side,head,-.132,.168,.262,.21,color,shape,reverse)
    const limb=(from,to,w,c,shape,cap)=>{
      const a=link(to,from,w,c,0,shape)
      a.s.y+=cap*w
      inside.push(a)
      return a
    }
    for(const s of [-1,1]){
      const shoulder=vec(-side+s*.185,head-.25-base,shift-.086)
      const elbow=vec(-side+s*.235,head-.43-base,shift-.29)
      const hand=vec(-side+s*.156,dash+.087-base,shift-.5)
      limb(shoulder,elbow,.112,coat,'thigh',.706)
      const lower=limb(elbow,hand,.08,coat,'shin',.833)
      inside.push(part(hand.x,hand.y,hand.z-.05,.07,.18,.1,skin,0,lower.q.clone(),s<0?'handRight':'handLeft'))
    }
    for(let i=start;i<inside.length;i++)inside[i].rider=true
  }
  for(const a of inside){a.cabin=15000+serial;a.param=1}
  return inside
}
