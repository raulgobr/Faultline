import {vec,rot,ID,TAU,MAT as M} from '../common.js'
import {Plot,homestead,PAVEMENT,FLOOR,hedge,boards,pool,trampoline,swings,lounger,dining,hoop,gnome,beds,roundPool} from './hills-plots.js'
import {villa,school} from './hills-villas.js'
import {church,shops,diner,bleachers} from './hills-centre.js'
import {mast,waterTower,barn,silo,wires,pavilion} from './hills-works.js'
import {allotments,ballField,deliveries,driveway,schoolLot} from './hills-lots.js'
import {surface,seat,churchyard,playground,court,field,running,tent,fireplace,caravan,crops,bale,townSign} from './hills-grounds.js'

// Fernhill, the suburb behind Northbank. The dam comes in from the south at
// x=56 and Hill Road runs through the middle to the tunnel in the north. To its
// left the church and the homes with a view of the water, behind them two rows
// of timber houses and the farm; to its right the shops, the school and more
// houses under the water tower.
const asphalt=0x5f6167,SEAT=[0x2f6f8f,0xb8503a,0x6b7f3a]

// What people have behind and beside their houses, in turn.
const yards=[
  p=>{trampoline(p.plot,p.free,p.back)},
  p=>{swings(p.plot,p.free,p.back,0)},
  p=>{beds(p.plot,p.free,p.back-1);if(p.house.hand>0)gnome(p.plot,p.free+p.toHouse*3.6,p.plot.walk+1.4)},
  p=>{dining(p.plot,p.free,p.back,0x2f6f8f)},
  p=>{hoop(p.plot,p.drive,p.house.v-p.house.D/2+1.4,TAU/2)},
  ()=>{}
]
let turn=0
// A timber house with its garden: `free` is the middle of the lawn beside it.
function home(kit,x,z,face,wide,deep,style,{walk=PAVEMENT,tree=true,fence='picket',...more}={}){
  const plot=new Plot(kit,x,z,face,wide,deep,walk),k=turn++
  const house=homestead(plot,{...style,fence:fence&&['picket',null,'hedge',null][k%4],...more})
  const side=-house.hand,near=house.u+side*house.W/2,free=(near+side*(wide/2-.4))/2
  if(k%5===2)driveway(kit,plot,house,k)
  yards[k%yards.length]({plot,house,free,toHouse:-side,drive:house.drive,back:Math.min(deep-3.4,house.v+2.2)})
  // An old tree in the front garden reaches over the street.
  if(tree&&k%5)plot.tree(near+side*Math.min(5.5,wide/2-Math.abs(near)-1.6),walk+1.7,1.12+.34*kit.rng(),['plane','oak','linden'][k%3])
  return {plot,house,free}
}
// Twelve models for all of them: houses of one name share every panel.
const A=(form,color,mirror=0)=>({form,color,mirror})
const styles={
  snow:A('cottage','white'),clay:A('cottage','rust',1),moss:A('bungalow','sage'),peach:A('bungalow','rose',1),
  sky:A('colonial','sky'),linen:A('colonial','cream',1),ivory:A('colonial','white'),corn:A('ranch','butter',1),
  ember:A('ranch','slate'),barn:A('farmhouse','white'),fern:A('farmhouse','sage',1),lake:A('cottage','sky')
}
const style=(name,shed=0)=>({...styles[name],shed})

function shoreHomes(kit){
  // Six villas with pools between their backs and Fern Street.
  const colors=['white','red','ochre','grey','brown','white'],wide=209/6
  for(let i=0;i<6;i++){
    const plot=new Plot(kit,-272.5+(i+.5)*wide,-903.5,0,wide,41),hand=i%2?-1:1
    const v=villa(plot,{color:colors[i],nx:i%3===1?2:3,nz:2,u:hand*-2.4,garage:hand,fence:i%2?'hedge':'picket',back:10+i%3})
    const back=v.v+v.D/2
    pool(plot,hand*-5,back+7.2,8,4)
    if(i%3===1)lounger(plot,hand*4.6,back+7,TAU/2,SEAT[i%3])
    hedge(plot,-wide/2+.5,wide/2-.5,{v:41-PAVEMENT-.4,high:1.7})
    plot.tree(-hand*(wide/2-4),PAVEMENT+2,1.3+.2*kit.rng(),i%2?'oak':'plane')
    plot.tree(hand*(wide/2-3),back+9,.9,'pear')
  }
}
function westRows(kit){
  const wide=209/7,south=['snow','linen','ember','','peach','sky','fern'],north=['corn','moss','ivory','clay','barn','','linen']
  for(let i=0;i<7;i++){
    const x=-272.5+(i+.5)*wide
    if(south[i])home(kit,x,-959.5,0,wide,20.5,style(south[i],i%3?0:0x8a4a3c))
    else brick(kit,x,-959.5,0,wide,'red')
    if(north[i])home(kit,x,-1000.5,2,wide,20.5,style(north[i]))
    else brick(kit,x,-1000.5,2,wide,'ochre')
  }
  back(kit,-272.5,-63.5,-980)
}
// A small brick house of two by two bays.
function brick(kit,x,z,face,wide,color){
  const plot=new Plot(kit,x,z,face,wide,20.5)
  villa(plot,{color,nx:2,nz:2,u:-3,back:8.2,fence:null})
  plot.tree(-wide/2+3.5,PAVEMENT+2,1.25,'linden')
}
// The fence between two rows of gardens, with a gap here and there.
function back(kit,x0,x1,z){
  const plot=new Plot(kit,(x0+x1)/2,z,0,x1-x0,1,0),n=Math.round((x1-x0)/19)
  for(let i=0;i<n;i++)if(i%3===1)boards(plot,-(x1-x0)/2+i*19+1,-(x1-x0)/2+i*19+17,{v:0,color:[0x8d7355,0x7b6a55,0x9a8468][i%3]})
}
function eastRows(kit){
  const near=97/3,far=209/6
  for(let i=0;i<3;i++){
    const x=63.5+(i+.5)*near
    home(kit,x,-1015.5,0,near,20.5,style(['linen','moss','corn'][i]))
    if(i===1)brick(kit,x,-1056.5,2,near,'brown')
    else home(kit,x,-1056.5,2,near,20.5,style(i?'fern':'lake'))
  }
  back(kit,63.5,160.5,-1036)
  for(let i=0;i<6;i++){
    const x=175.5+(i+.5)*far
    if(i===4)brick(kit,x,-1015.5,0,far,'grey')
    else home(kit,x,-1015.5,0,far,20.5,style(['barn','snow','ember','sky','','peach'][i],i%2?0x7b8f86:0))
    if(i%3===1)brick(kit,x,-1056.5,2,far,i===1?'white':'red')
    else home(kit,x,-1056.5,2,far,20.5,style(['clay','','ivory','lake','','corn'][i]))
  }
  back(kit,175.5,384.5,-1036)
  // The last row before the hill has the deepest gardens.
  for(let i=0;i<5;i++){
    const wide=209/5,x=175.5+(i+.5)*wide
    if(i===2){
      brick(kit,x,-1071.5,0,wide,'ochre')
      continue
    }
    const {plot,free}=home(kit,x,-1071.5,0,wide,34,style(['ember','ivory','','snow','fern'][i],i%2?0:0x9c8a72)),[px,pz]=plot.at(free,25)
    if(i%2)pool(plot,free,25,7,3.6)
    else kit.structure({...roundPool(),x:px,y:FLOOR,z:pz,yaw:0})
  }
}
// A lane that ends in a circle, on the lot between the farm and Hill Road.
function close(kit){
  const x=-20,south=-1015.5,end=-1070,r=10.5
  surface(kit,x,(south+end)/2,8,south-end,asphalt,M.ROAD,.27,.05)
  kit.box(x,.244,end,r*2,.05,r*2,asphalt,M.ROAD,ID,'drum')
  for(const s of [-1,1]){
    surface(kit,x+s*4.95,(south-PAVEMENT+end+8)/2,1.9,south-PAVEMENT-end-8,0xb9b4aa,M.CONCRETE,.264,.03)
    kit.box(x+s*4.05,.26,(south-PAVEMENT+end+8)/2,.16,.1,south-PAVEMENT-end-8,0xbeb9b1,M.CONCRETE)
  }
  // An island with a tree in the middle of the circle.
  kit.box(x,.3,end,5.4,.16,5.4,0xbeb9b1,M.CONCRETE,ID,'drum')
  kit.box(x,.335,end,5,.12,5,0x6f8248,M.GRASS,ID,'drum')
  kit.tree(x,end,1.35,'oak')
  const plan=[[1,-24,-1034,style('sky')],[1,-24,-1057,style('clay')],[3,-16,-1034,style('corn')],[3,-16,-1057,style('barn')]]
  for(const [face,at,z,s] of plan)home(kit,at,z,face,22.5,33,s,{walk:1.9,back:6.6,fence:null})
  home(kit,x,end-r+.4,0,30,24,style('moss'),{walk:.6,back:5.4,fence:null,tree:false})
}
// Tall trees along the pavements, a little off the straight line.
function avenue(kit,x0,x1,z,gap,skip=()=>false){
  for(let x=x0,n=0;x<=x1;x+=gap,n++)if(!skip(x))kit.tree(x+kit.rng()*3-1.5,z+kit.rng()-.5,1.1+.4*kit.rng(),['plane','oak','linden','plane'][n%4])
}
function farm(kit){
  kit.structure({...barn(),x:-128,y:FLOOR,z:-1068,yaw:TAU/4})
  kit.structure({...silo(),x:-128,y:FLOOR,z:-1083,yaw:0})
  crops(kit,-160,-1086,34,40,0xa3b552)
  crops(kit,-160,-1040,34,32,0x6f9a4a,1.3)
  // A pond in the pasture, with stones around it.
  kit.box(-82,.25,-1093,19,.05,13,0x7a8a4a,M.GRASS,ID,'drum')
  kit.box(-82,.272,-1093,16,.03,10,0x3f6f73,M.GLASS,ID,'drum')
  for(let i=0;i<11;i++){
    const a=i*.571,r=1+.1*Math.sin(i*2.3)
    kit.box(-82+Math.sin(a)*8.4*r,.3,-1093+Math.cos(a)*5.5*r,.9,.5,.7,[0x8c8a84,0x77766f][i%2],M.WALL,rot(0,i),'rock')
  }
  avenue(kit,-262,-172,-1027,30,x=>x>-190)
  avenue(kit,-70,-44,-1106,13)
  surface(kit,-122,-1050,5,60,0x9a8a6d,M.BARK,.258)
  surface(kit,-112,-1068,16,16,0x9a8a6d,M.BARK,.259)
  for(const [x,z,q] of [[-106,-1086,.3],[-107,-1082,2.1],[-118,-1052,.8],[-101,-1040,.4],[-88,-1046,1.7],[-94,-1034,2.6]])bale(kit,x,z,q)
  const plot=new Plot(kit,-96,-1064,0,1,1,0)
  boards(plot,-10,26,{v:0,color:0xe2ddd0})
  boards(plot,-10,26,{v:-42,color:0xe2ddd0})
}
function centre(kit){
  kit.structure({...church(),x:31,y:FLOOR,z:-924.5,yaw:0})
  surface(kit,31,-907.4,4,3,0xbba88a,M.CONCRETE,.262)
  churchyard(kit,-44,18,-940,-911)
  for(const [x,z,s,n] of [[-45,-912,1.4,'oak'],[-14,-941,1.3,'plane'],[17.5,-938,1.5,'oak'],[42,-937,1.1,'linden'],[21,-910.5,1,'linden']])kit.tree(x,z,s,n)
  // The shops look over their car park at Hill Road.
  kit.structure({...shops(kit),x:112,y:FLOOR,z:-960,yaw:-TAU/4})
  carPark(kit,85,-960,34,46)
  kit.structure({...diner(kit),x:84,y:FLOOR,z:-917,yaw:0})
  surface(kit,84,-911,18,5,0xc7bfae,M.CONCRETE,.262)
  school(kit,176,-926)
  court(kit,160,-962)
  court(kit,182,-962)
  field(kit,314,-957,84,46)
  running(kit,314,-957,124,64)
  surface(kit,176,-909.5,34,5,0xc7bfae,M.CONCRETE,.262)
  surface(kit,206,-952,2.4,26,0xbba88a,M.CONCRETE,.262)
  avenue(kit,140,250,-993,27)
  ballField(kit,213.5,-953)
  schoolLot(kit,232,-914.5)
  deliveries(kit,126,-960,46)
  kit.tree(143,-941,1.4,'oak')
  avenue(kit,136,246,-906,55)
  kit.structure({...bleachers(),x:314,y:FLOOR,z:-919,yaw:TAU/2})
}
function carPark(kit,x,z,w,d){
  surface(kit,x,z,w,d,asphalt,M.ROAD,.258,.04)
  for(const s of [-1,1])for(let i=0;i<=13;i++)kit.box(x+s*(w/2-3),.262,z-d/2+3.5+i*3,5.4,.014,.11,0xd8d5cd,M.MARK)
  for(const s of [-1,1])kit.box(x+s*(w/2+.1),.3,z,.2,.14,d,0xbeb9b1,M.CONCRETE)
  // A planted strip between the two rows, and a hedge toward Hill Road.
  surface(kit,x,z,2.4,d-9,0x6f8248,M.GRASS,.3,.08)
  for(const k of [-1,0,1])kit.tree(x,z+k*13.5,.95+.2*kit.rng(),'pear')
  const edge=new Plot(kit,x-w/2-1.6,z,1,d,1,0)
  hedge(edge,-d/2+1,-6,{v:0,high:.8})
  hedge(edge,6,d/2-1,{v:0,high:.8})
  // Customers. The first row stands with the nose to the shops.
  const kinds=['car','suv','hatch','car','van','cab'],customers=[]
  for(let i=0;i<13;i++)for(const s of [-1,1]){
    if((i*7+(s>0?3:0))%11>(s>0?6:3))continue
    customers.push({p:vec(x+s*(w/2-3),.25,z-d/2+5+i*3),turn:s*(i%5===2?-1:1)*TAU/4,kind:kinds[(i+(s>0?0:4))%6]})
  }
  ;(kit.city.yards??=[]).push({customers})
}
function park(kit){
  playground(kit,-26,-980)
  court(kit,30,-971.5,15,14)
  kit.structure({...pavilion(),x:6,y:FLOOR,z:-984,yaw:0})
  surface(kit,0,-966.5,88,1.8,0xbba88a,M.CONCRETE,.262)
  surface(kit,6,-974,1.8,15,0xbba88a,M.CONCRETE,.262)
  for(const x of [-34,14])seat(kit,x,-968.4,0)
  for(const [x,z,n] of [[-44,-994,'plane'],[-8,-993,'oak'],[20,-992,'linden'],[43,-990,'plane'],[-43,-966,'oak'],[15,-972,'linden']])kit.tree(x,z,1.15+.35*kit.rng(),n)
}
function heights(kit){
  const tank=waterTower(kit)
  kit.structure({...tank,x:88,y:FLOOR,z:-1093,yaw:0})
  kit.structure({...mast(),x:-222,y:FLOOR,z:-1058,yaw:0})
  // The camp lies among the trees beside the water tower.
  for(const [x,z,q,c] of [[118,-1086,.5,0xc8702f],[126,-1096,1.7,0x4f7a5b],[138,-1084,-.6,0x3f6a94],[146,-1098,2.4,0xb9a24a]])tent(kit,x,z,q,c)
  fireplace(kit,131,-1089)
  caravan(kit,150,-1080,.3)
  for(const [x,z] of [[108,-1078],[112,-1104],[124,-1078],[134,-1104],[142,-1077],[155,-1090],[104,-1094],[155,-1105]])kit.tree(x,z,1.05+.5*kit.rng(),x%2?'oak':'plane')
}
function shore(kit){
  townSign(kit,43.6,-872)
  kit.structure({...pavilion(0x7c4030),x:-44.5,y:FLOOR,z:-869,yaw:0})
  for(const x of [-22,3,87,133])seat(kit,x,-858.6,TAU/2)
}
function lines(kit){
  // Poles at the back of the pavement, clear of the lamps at the kerb.
  kit.structure({...wires(7,38),x:-262,y:FLOOR,z:-1019,yaw:0})
  kit.structure({...wires(6,39),x:80,y:FLOOR,z:-1075,yaw:0})
}

export function hills(kit){
  turn=0
  shoreHomes(kit)
  westRows(kit)
  eastRows(kit)
  close(kit)
  allotments(kit,31.2,-1020.6)
  farm(kit)
  centre(kit)
  park(kit)
  heights(kit)
  shore(kit)
  lines(kit)
  for(const [name,x,z,kind] of [['Fernhill church',31,-908,'crowd'],['Fernhill shops',100,-960,'crowd'],['Fernhill school',176,-912,'crowd'],['Playground',-26,-967,'crowd'],
    ['Water tower',88,-1093,'landmark'],['Television mast',-222,-1058,'landmark'],['Farm',-128,-1062,'place'],['Diner',84,-909,'place']])kit.place(name,x,z,kind)
}
