import {vec,part,rot,link,ID,TAU,MAT as M,placed} from '../common.js'
import {inscriptions} from '../labels.js'
import {coaster} from './pier-coaster.js'
import {helterSkelter,teacups} from './pier-attractions.js'
import {CORAL,SUN,TEAL,SKY,ROSE,MINT,CREAM,WHITE,STEEL,BULB,cosmetic,hull,strings,hut,bench,bin,fence,arch,flagpole} from './pier-kit.js'
import {model,withCloseUp} from './pier-models.js'
import {stall} from './pier-stalls.js'

// The park behind the avenue: the wooden coaster, the small rides along a midway
// and the houses at its south side.
const PATH=0xcdb596,LAWN=0x738a4b

// ---- The posts of the small rides. What turns on them is in pier-spinners.js.

function carousel(kit,x,z){
  const base=[part(0,.25,0,13.4,.5,13.4,CREAM,M.CONCRETE,ID,'barrel'),part(0,.52,0,13.7,.08,13.7,CORAL,M.PLAIN,ID,'barrel')]
  const column=[part(0,2.6,0,2.3,4.3,2.3,0xb7c4c4,M.METAL,ID,'barrel')],roof=[]
  for(let i=0;i<12;i++){
    const a=i/12*TAU,q=rot(0,a)
    column.push(part(Math.sin(a)*1.17,2.5,Math.cos(a)*1.17,.09,4.1,.09,SUN,M.METAL,ID,'rod'))
    // Twelve gores of the tent, a valance and the bulbs along it.
    roof.push(...placed([part(0,6.1,3.32,3.62,.09,6.9,i%2?CORAL:CREAM,M.PLAIN,rot(.33)),part(0,4.68,6.5,3.42,.72,.1,i%2?CREAM:SUN,M.PLAIN)],vec(),q))
    for(const t of [-1,0,1])roof.push(cosmetic(part(...rim(a+t*TAU/36,6.6,4.36),.16,.16,.16,BULB,M.GLOW,ID,'ball')))
  }
  roof.push(part(0,7.55,0,2.4,1.1,2.4,TEAL,M.PLAIN,ID,'barrel'),part(0,8.7,0,2.8,1.4,2.8,SUN,M.PLAIN,ID,'cone'),part(0,9.8,0,.07,1.4,.07,WHITE,M.METAL,ID,'rod'),part(.4,10.2,0,.8,.45,.03,CORAL,M.PLAIN))
  withCloseUp(base,[model('carouselBase',CORAL)])
  withCloseUp(column,[model('carouselColumn',TEAL)])
  withCloseUp(roof,[model('carouselRoof',CORAL)])
  const def=kit.structure({name:'Carousel',category:'structure',x,z,yaw:0,members:[
    {id:'base',parts:base,mass:12,on:[],hulls:[hull(0,.28,0,12.4,.56,7),hull(0,.28,0,7,.56,12.4)]},
    {id:'column',parts:column,mass:3,on:['base'],hulls:[hull(0,2.6,0,2.2,4.3,2.2)]},
    {id:'roof',parts:roof,mass:2.6,on:['column'],hulls:[hull(0,5.2,0,12.4,1.1,8),hull(0,5.2,0,8,1.1,12.4),hull(0,7,0,5,2.4,5)]}]})
  return {kind:'carousel',x,z,def,member:'column'}
}
const rim=(a,r,y)=>[Math.sin(a)*r,y,Math.cos(a)*r]
function swings(kit,x,z){
  const mast=[part(0,.3,0,4.6,.6,4.6,CREAM,M.CONCRETE,ID,'barrel')],top=[part(0,14.6,0,.8,1,.8,SUN,M.METAL,ID,'barrel'),part(0,15.6,0,.08,1.6,.08,WHITE,M.METAL,ID,'rod'),part(.5,16.1,0,.95,.5,.03,CORAL,M.PLAIN)]
  for(let i=0;i<6;i++)mast.push(part(0,1.4+i*1.9,0,1.5-i*.09,1.86,1.5-i*.09,i%2?SKY:WHITE,M.PLAIN,ID,'barrel'))
  for(let i=0;i<18;i++){const a=i*.9;mast.push(cosmetic(part(...rim(a,.8-i*.012,.9+i*.6),.17,.17,.17,BULB,M.GLOW,ID,'ball')))}
  const def=kit.structure({name:'Swan Swings',category:'structure',x,z,yaw:0,members:[
    {id:'mast',parts:mast,mass:7,on:[],hulls:[hull(0,6,0,1.4,12,1.4)]},{id:'top',parts:top,mass:.8,on:['mast'],hulls:[hull(0,14.4,0,1,1.2,1)]}]})
  for(let i=0;i<4;i++){const a=(i+.5)/4*TAU;fence(kit,x+Math.sin(a-.5)*12.4,z+Math.cos(a-.5)*12.4,x+Math.sin(a+.4)*12.4,z+Math.cos(a+.4)*12.4,{color:SKY})}
  return {kind:'swings',x,z,def,member:'mast',seed:2}
}
function dropTower(kit,x,z){
  const stage=(from,to,color)=>{
    const parts=[]
    for(let k=0;k<4;k++){const a=(k+.5)/4*TAU,p=[Math.sin(a)*1.55,Math.cos(a)*1.55];parts.push(part(p[0],(from+to)/2,p[1],.3,to-from,.3,color,M.METAL))}
    for(let y=from;y<to-.5;y+=2.6)for(let k=0;k<4;k++){
      const a=(k+.5)/4*TAU,b=(k+1.5)/4*TAU,flip=Math.round(y/2.6)%2
      parts.push(link(vec(Math.sin(a)*1.55,y+(flip?2.6:0),Math.cos(a)*1.55),vec(Math.sin(b)*1.55,y+(flip?0:2.6),Math.cos(b)*1.55),.13,WHITE,M.METAL))
    }
    for(let y=from+1;y<to;y+=2.6)for(let k=0;k<4;k++)parts.push(cosmetic(part(...rim((k+.5)/4*TAU,1.8,y),.2,.2,.2,BULB,M.GLOW,ID,'ball')))
    return parts
  }
  const head=[part(0,42,0,4.2,1.2,4.2,CORAL,M.METAL,ID,'barrel'),part(0,43.2,0,3,1.4,3,SUN,M.METAL,ID,'cone')]
  for(const s of [0,1,2,3])head.push(Object.assign(kit.sign('PLUMMET',...rim(s*TAU/4,2.13,42),3,.85,WHITE,rot(0,s*TAU/4))))
  const base=[part(0,.35,0,7.4,.7,7.4,CREAM,M.CONCRETE,ID,'barrel'),...stage(.7,14,CORAL)]
  const at=(id,parts,y0,y1,mass,on)=>({id,parts,mass,on,hulls:[hull(0,(y0+y1)/2,0,2.5,y1-y0,2.5)]})
  const def=kit.structure({name:'The Plummet',category:'structure',x,z,yaw:0,members:[at('foot',base,0,14,9,[]),at('shaft',stage(14,28,SUN),14,28,6,['foot']),
    at('neck',stage(28,41.4,CORAL),28,41.4,5,['shaft']),at('head',head,41.4,44,2.4,['neck'])]})
  return {kind:'drop',x,z,def,member:'shaft',seed:1}
}

// ---- Houses

// A name in big letters on the roof, on the side that `turn` quarters give.
export function roofSign(kit,b,text,turn,color,{size=null,h=2.1,back=TEAL}={}){
  const reach=(turn%2?b.w:b.d)*.5-1.1,w=size??Math.min((turn%2?b.d:b.w)*.86,h*.62*text.length),local=[part(0,2.1,reach,w+1,h+.9,.24,back,M.METAL),
    Object.assign(part(0,2.1,reach+.14,w,h,.018,color,M.SIGN,ID,'box',inscriptions.indexOf(text)),{cosmetic:true})]
  for(let i=0,n=Math.max(2,Math.round(w/5));i<=n;i++)local.push(part((i/n-.5)*w,.5,reach-.3,.18,1.1,.6,STEEL,M.METAL))
  for(let i=0,n=Math.round(w/.7);i<=n;i++)for(const s of [-1,1])local.push(cosmetic(part((i/n-.5)*(w+.7),2.1+s*(h+.6)/2,reach+.16,.15,.15,.15,BULB,M.GLOW,ID,'ball')))
  b.crown.push(...placed(local,vec(b.x,b.top,b.z),rot(0,turn*Math.PI/2)))
}
export const house=(kit,x,z,nx,nz,levels,style,name,kind,color,tint)=>kit.tower(x,z,{nx,nz,levels,style,site:{name,kind,color,tint}})

function houses(kit){
  const hotel=house(kit,751,309,6,5,9,4,'HOTEL SEAGLASS','hotel',TEAL,0xe8d9bd)
  roofSign(kit,hotel,'HOTEL SEAGLASS',2,CREAM,{h:2.7})
  roofSign(kit,hotel,'HOTEL SEAGLASS',3,CREAM,{h:2.7})
  const theater=house(kit,713,309,5,5,3,2,'TIDE THEATER','cinema',CORAL,0xd9a08c)
  roofSign(kit,theater,'TIDE THEATER',0,SUN,{back:0x7c3a33})
  const diner=house(kit,678,311,4,4,2,2,'SALTWATER GRILL','cafe',SKY,0xb9d2d6)
  roofSign(kit,diner,'SALTWATER GRILL',0,CREAM,{h:1.7,back:SKY})
  const cars=house(kit,612,309,5,4,2,2,'BUMPER HALL','arcade',SUN,0xe5bd6b)
  roofSign(kit,cars,'BUMPER HALL',1,SUN,{h:2.3,back:0x8d3e35})
  roofSign(kit,cars,'BUMPER HALL',2,SUN,{h:2.3,back:0x8d3e35})
}

// ---- The midway

export function lawn(kit,x,z,w,d){
  kit.box(x,.262,z,w,.03,d,LAWN,M.GRASS)
  for(const s of [-1,1]){
    kit.box(x,.29,z+s*(d/2+.1),w+.4,.14,.2,CREAM,M.CONCRETE)
    kit.box(x+s*(w/2+.1),.29,z,.2,.14,d,CREAM,M.CONCRETE)
  }
}
function midway(kit){
  kit.box(604,.236,252,69,.03,150,PATH,M.CONCRETE)
  // Lawns between the paths, each with a stone edge.
  for(const [x,z,w,d] of [[577,187,11,17],[633,212,10,42],[577.5,309,9,30],[632,297,14,11],[590,284.5,24,8]])lawn(kit,x,z,w,d)
  kit.box(706,.236,289,134,.03,9,PATH,M.CONCRETE)
  kit.box(706,.234,231,136,.03,101,LAWN,M.GRASS)
  arch(kit,572.5,252,-Math.PI/2,'BRIGHTWATER PIER',{w:14,h:8.8,name:'Park gate'})
  arch(kit,650,289,Math.PI/2,'WILD HERON',{w:8.4,h:5.6,color:TEAL,name:'Coaster gate'})
  const row=[['CANDY CLOUD',ROSE,232],['LEMON ICE',MINT,239],['TIN CAN ALLEY',CORAL,265],['HOT CORN',SUN,272]]
  for(const [text,color,z] of row)stall(kit,576.5,z,Math.PI/2,text,color)
  stall(kit,628,276,-Math.PI/2,'RING TOSS',SKY)
  stall(kit,628,268,-Math.PI/2,'FRIED DOUGH',TEAL)
  for(const s of [-1,1])hut(kit,581,252+s*9.5,Math.PI/2,CORAL,{text:'TICKETS'})
  for(const z of [245,259])strings(kit,[[582,z],[594,z],[606,z],[618,z]],{h:5,mix:true,colors:[CORAL,SUN]})
  strings(kit,[[575,284],[588,284],[601,284]],{h:5,colors:[TEAL,SUN],flags:true})
  strings(kit,[[656,285.2],[670,285.2],[684,285.2],[698,285.2],[712,285.2],[726,285.2],[740,285.2]],{h:4.8,mix:true,colors:[SKY,SUN]})
  for(let i=0;i<4;i++)bench(kit,590+(i%2)*28,248.4+Math.floor(i/2)*6,i>1?Math.PI:0,[TEAL,SUN][i%2])
  for(const [x,z] of [[585,247],[619,247],[634,284],[690,286.4]])bin(kit,x,z,CORAL)
  for(const [x,z,s] of [[572,182,1],[572,216,1],[636,182,1],[634,204,.9],[573,322,.9],[640,322,.9],[642,300,.8],[658,318,.8]])kit.tree(x,z,s)
  for(const [x,z] of [[690,214],[704,222],[722,212],[676,222],[668,208],[716,247.5]])kit.tree(x,z,.65+.25*kit.rng())
  for(let i=0;i<4;i++)flagpole(kit,570.5,[236,241,263,268][i],[SUN,CORAL,TEAL,SKY][i],{h:9.5})
  fence(kit,641,181.5,770,181.5,{color:WHITE,most:16.5})
  fence(kit,770.5,184,770.5,284,{color:WHITE,most:17})
  fence(kit,641,184,641,262,{color:WHITE,most:16})
}

export function park(kit){
  midway(kit)
  houses(kit)
  const spinners=[carousel(kit,592,204),swings(kit,616,228),dropTower(kit,590,300),teacups(kit,602,271)],track=coaster(kit)
  helterSkelter(kit,622,195)
  kit.place('Wild Heron',662,284,'crowd')
  kit.place('Carousel',592,214,'crowd')
  kit.place('The Plummet',590,308)
  return {spinners,coaster:track}
}
