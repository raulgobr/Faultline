import {open,spot} from './rooms.mjs'

// Furniture from close by: a camera in front of one piece in the storey that is
// open, `away` metres off and `aside` radians round from its front. Pieces go by
// the name of their close-up or of their shape.
const facing=(name,{nth=0,away=2.1,aside=.45,high=1.5,low=0,fov=62}={})=>[{eval:`(()=>{
  const {inside,indoors}=run.arena,s=[...indoors.storeys].find(s=>s.b===inside.tower&&s.f===inside.floor)
  const list=s.parts.filter(a=>a.rich==='${name}'||a.shape==='${name}'),a=list[${nth}%(list.length||1)]
  if(!a)return 'none in this storey'
  const {p,q}=a,yaw=2*Math.atan2(q.y,q.w)+${aside},y=s.b.base+s.f*4
  run.spots['${name}']={eye:[p.x+Math.sin(yaw)*${away},y+${high},p.z+Math.cos(yaw)*${away}],target:[p.x,Math.max(y+.3,p.y+${low}),p.z]}
  return list.length+' of them'
})()`},spot('near-'+name,name,fov)]
export const furniture=[
  {tick:2},{eval:open(21,3)},
  spot('near-office','office'),...facing('workset',{high:1.45,away:1.7,aside:2.7}),...facing('officeChair',{away:1.7}),...facing('shelfFiles5'),...facing('plantFig'),...facing('plantPalm'),
  {eval:open(26,2)},
  spot('near-flat','flat'),...facing('sofa',{away:2.4}),...facing('bedding',{away:2.4}),...facing('kitchenBase4',{away:2,low:.3}),...facing('kitchenBase3',{away:2,low:.3}),...facing('fridge'),
  ...facing('shelfBooks7'),...facing('wardrobe4',{away:2.4}),...facing('toilet',{away:1.6}),...facing('basin',{away:1.3}),...facing('bathtub',{away:1.9}),
  {eval:open(21,0)},
  spot('near-shop','shop'),spot('near-shop1','shop1'),...facing('till',{aside:2.7,away:1.5}),...facing('counterShop',{away:2.2}),...facing('counterBar',{away:2.4}),...facing('espresso',{away:1.4}),
  ...facing('clothesRail',{away:2}),...facing('crate',{away:1.2,high:1.3}),...facing('shelfGrocery6'),...facing('shelfGrocery4'),...facing('shelfRecords2'),...facing('shelfFolded5'),...facing('shelfBottles2')
]
